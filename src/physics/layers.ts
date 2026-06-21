import {
  R_SE_WALL_VERTICAL,
  R_SI_WALL_VERTICAL,
  SECONDS_PER_HOUR,
  STRUCTURAL_MASS_DENSITY_THRESHOLD_KG_M3,
} from "./constants";
import { interfaceTemperaturesFromSeries, resistanceSeriesFromLayers } from "./core";
import {
  DatabaseClient,
  HeatAccumulationResult,
  LayerThermalRow,
  PartPerformance,
  TemperatureProfileResult,
  ThermalLagResult,
} from "./types";

interface MaterialLambdaRow {
  lambda_w_mk: number;
}

interface MainInsulationInfo {
  orderIndex: number;
}

export async function fetchOrderedLayerRows(
  partId: number,
  db: DatabaseClient
): Promise<LayerThermalRow[]> {
  return db.all<LayerThermalRow>(
    `SELECT
       l.order_index,
       l.thickness_m,
       m.lambda_w_mk,
       m.density_kg_m3,
       m.specific_heat_j_kgk,
       m.name AS material_name,
       m.vapor_diffusion_resistance_mu
     FROM layers l
     JOIN materials m ON m.id = l.material_id
     WHERE l.part_id = ?
     ORDER BY l.order_index ASC`,
    [partId]
  );
}

export function validateLayerRow(row: LayerThermalRow, partId: number): void {
  if (!Number.isFinite(row.thickness_m) || row.thickness_m <= 0) {
    throw new Error(`Invalid thickness_m for part ${partId}.`);
  }
  if (!Number.isFinite(row.lambda_w_mk) || row.lambda_w_mk <= 0) {
    throw new Error(`Invalid lambda_w_mk for part ${partId}.`);
  }
  if (!Number.isFinite(row.density_kg_m3) || row.density_kg_m3 <= 0) {
    throw new Error(`Invalid density_kg_m3 for part ${partId}.`);
  }
  if (!Number.isFinite(row.specific_heat_j_kgk) || row.specific_heat_j_kgk <= 0) {
    throw new Error(`Invalid specific_heat_j_kgk for part ${partId}.`);
  }
}

export function sumLayerResistances(rows: LayerThermalRow[], partId: number): number {
  let rLayers = 0;
  for (const row of rows) {
    validateLayerRow(row, partId);
    rLayers += row.thickness_m / row.lambda_w_mk;
  }
  return rLayers;
}

/**
 * Dominant thermal-mass layer on the indoor side of the insulation pivot
 * (highest ρ·c·d among layers counted in heat accumulation).
 */
export function findDominantStorageLayer(
  rows: LayerThermalRow[],
  mainInsulationOrderIndex: number
): LayerThermalRow | null {
  let best: LayerThermalRow | null = null;
  let bestCapacity = 0;
  for (const row of rows) {
    if (row.order_index >= mainInsulationOrderIndex) {
      continue;
    }
    const capacity = row.density_kg_m3 * row.specific_heat_j_kgk * row.thickness_m;
    if (capacity > bestCapacity) {
      bestCapacity = capacity;
      best = row;
    }
  }
  return best;
}

/**
 * Dynamic coupling conductance for the storage layer (W/m²·K), h ≈ 2λ/d.
 * Used for thermal lag — not the steady-state assembly U (insulation makes U too small).
 */
export function storageLayerCouplingU(rows: LayerThermalRow[], mainInsulationOrderIndex: number): number | null {
  const storage = findDominantStorageLayer(rows, mainInsulationOrderIndex);
  if (!storage) {
    return null;
  }
  return (2 * storage.lambda_w_mk) / storage.thickness_m;
}

export function findMainInsulationLayer(rows: LayerThermalRow[]): MainInsulationInfo {
  let main = rows[0]!;
  for (const row of rows) {
    if (row.lambda_w_mk < main.lambda_w_mk) {
      main = row;
    }
  }
  return { orderIndex: main.order_index };
}

export function isInsulationExteriorToStructuralMass(rows: LayerThermalRow[]): boolean {
  if (rows.length === 0) {
    return false;
  }

  // Exclude ultra-thin membranes (< 10 mm) so they don't distort insulation/mass placement logic.
  const primaryLayers = rows.filter((row) => row.thickness_m >= 0.010);
  const workingRows = primaryLayers.length > 0 ? primaryLayers : rows;

  const mainInsulation = findMainInsulationLayer(workingRows);
  const structuralMassLayers = workingRows.filter(
    (r) =>
      r.density_kg_m3 >= STRUCTURAL_MASS_DENSITY_THRESHOLD_KG_M3 &&
      r.order_index !== mainInsulation.orderIndex
  );

  if (structuralMassLayers.length === 0) {
    const maxOrder = workingRows[workingRows.length - 1]!.order_index;
    return mainInsulation.orderIndex >= Math.floor(maxOrder / 2);
  }

  const maxMassOrder = Math.max(...structuralMassLayers.map((r) => r.order_index));
  return mainInsulation.orderIndex > maxMassOrder;
}

/**
 * Calculates thermal resistance for a single layer:
 * R_m = d / lambda
 */
export async function calculateLayerResistance(
  thickness: number,
  materialId: number,
  db: DatabaseClient
): Promise<number> {
  if (!Number.isFinite(thickness) || thickness <= 0) {
    throw new Error("thickness must be a positive number in meters.");
  }
  if (!Number.isInteger(materialId) || materialId <= 0) {
    throw new Error("materialId must be a positive integer.");
  }

  const row = await db.get<MaterialLambdaRow & { name?: string }>(
    "SELECT lambda_w_mk, name FROM materials WHERE id = ?",
    [materialId]
  );
  if (!row) {
    throw new Error(
      `Material 'ID ${materialId}' not found in database. Please select a valid material.`
    );
  }
  if (!Number.isFinite(row.lambda_w_mk) || row.lambda_w_mk <= 0) {
    throw new Error(`Invalid lambda value for material ${materialId}.`);
  }

  return thickness / row.lambda_w_mk;
}

interface PartWindowRow {
  surface_area_m2: number;
  u_glazing: number | null;
  u_frame: number | null;
  psi_spacer: number | null;
  g_value: number | null;
  frame_fraction: number | null;
}

/**
 * R_T = R_si + Σ(d_i / λ_i) + R_se
 * U = 1 / R_T
 *
 * When the part has a linked window_typology_id, returns the composite
 * whole-window Uw via the ISO 10077 inline formula instead of the layer path.
 *
 * @param rSe External surface resistance override (m²K/W). Defaults to
 *   R_SE_WALL_VERTICAL (0.04). Pass 0 for severe microclimate / wind-driven rain.
 */
export async function calculatePartPerformance(
  partId: number,
  db: DatabaseClient,
  rSe: number = R_SE_WALL_VERTICAL
): Promise<PartPerformance> {
  if (!Number.isInteger(partId) || partId <= 0) {
    throw new Error("partId must be a positive integer.");
  }

  // Check for a linked window typology before the layer path.
  const partRow = await db.get<PartWindowRow>(
    `SELECT cp.surface_area_m2,
            wt.u_glazing, wt.u_frame, wt.psi_spacer, wt.g_value, wt.frame_fraction
     FROM construction_parts cp
     LEFT JOIN window_typologies wt ON wt.id = cp.window_typology_id
     WHERE cp.id = ?`,
    [partId]
  );

  if (
    partRow &&
    partRow.u_glazing !== null &&
    partRow.u_frame !== null &&
    partRow.psi_spacer !== null &&
    partRow.frame_fraction !== null
  ) {
    const areaM2 = partRow.surface_area_m2;
    if (areaM2 <= 0) {
      throw new Error(`Window area must be positive for part ${partId}.`);
    }
    // Inline window Uw computation (avoids circular import with solar.ts)
    const lSpacerM = 4 * Math.sqrt(areaM2);
    const uw =
      (1 - partRow.frame_fraction) * partRow.u_glazing +
      partRow.frame_fraction * partRow.u_frame +
      (partRow.psi_spacer * lSpacerM) / areaM2;

    if (!Number.isFinite(uw) || uw <= 0) {
      throw new Error(`Computed window Uw is invalid for part ${partId}.`);
    }

    return {
      rt: 1 / uw,
      uValue: uw,
      r_si: 0,
      r_se: 0,
      rLayers: 1 / uw,
    };
  }

  const rows = await fetchOrderedLayerRows(partId, db);
  const rLayers = sumLayerResistances(rows, partId);
  const rt = R_SI_WALL_VERTICAL + rLayers + rSe;

  if (!Number.isFinite(rt) || rt <= 0) {
    throw new Error("Total thermal resistance R_T must be positive.");
  }

  return {
    rt,
    uValue: 1 / rt,
    r_si: R_SI_WALL_VERTICAL,
    r_se: rSe,
    rLayers,
  };
}

/**
 * [T_in, T_inner_surface, T_interface_1, ..., T_outer_surface, T_out]
 *
 * @param rSe External surface resistance override (m²K/W). Defaults to
 *   R_SE_WALL_VERTICAL (0.04). Pass 0 for severe microclimate / wind-driven rain.
 */
export async function calculateTemperatureProfile(
  partId: number,
  db: DatabaseClient,
  tin: number,
  tout: number,
  rSe: number = R_SE_WALL_VERTICAL
): Promise<TemperatureProfileResult> {
  if (!Number.isFinite(tin) || !Number.isFinite(tout)) {
    throw new Error("Tin and Tout must be finite numbers (°C).");
  }

  const rows = await fetchOrderedLayerRows(partId, db);
  const rLayers = sumLayerResistances(rows, partId);
  const rt = R_SI_WALL_VERTICAL + rLayers + rSe;
  const resistances = resistanceSeriesFromLayers(rows, rSe);
  const temperatures = interfaceTemperaturesFromSeries(resistances, rt, tin, tout);

  return { temperatures, rt };
}

/**
 * Q = Σ(ρ * c * d * ΔT), for layers interior to the main insulation layer.
 */
export async function calculateHeatAccumulation(
  partId: number,
  db: DatabaseClient,
  deltaT: number
): Promise<HeatAccumulationResult> {
  if (!Number.isInteger(partId) || partId <= 0) {
    throw new Error("partId must be a positive integer.");
  }
  if (!Number.isFinite(deltaT)) {
    throw new Error("deltaT must be a finite number (K or °C difference).");
  }

  const rows = await fetchOrderedLayerRows(partId, db);
  if (rows.length === 0) {
    throw new Error(`No layers found for part ${partId}.`);
  }

  for (const row of rows) {
    validateLayerRow(row, partId);
  }

  const mainInsulation = findMainInsulationLayer(rows);
  let qTotalJPerM2 = 0;
  for (const row of rows) {
    if (row.order_index >= mainInsulation.orderIndex) {
      continue;
    }
    qTotalJPerM2 +=
      row.density_kg_m3 * row.specific_heat_j_kgk * row.thickness_m * deltaT;
  }

  return {
    mainInsulationOrderIndex: mainInsulation.orderIndex,
    qTotalJPerM2,
  };
}

/**
 * τ = Q / q [s], then τ_h = τ / 3600, where Q is heat accumulation (J/m²)
 * and q = u_lag · |Tin − Tout| (W/m²).
 *
 * u_lag is the storage-layer coupling h ≈ 2λ/d (primary mass leaf), not assembly U:
 * including insulation in U drives τ to hundreds of hours for typical PH walls.
 */
export async function calculateThermalLag(
  partId: number,
  db: DatabaseClient,
  tin: number,
  tout: number
): Promise<ThermalLagResult> {
  if (!Number.isFinite(tin) || !Number.isFinite(tout)) {
    throw new Error("Tin and Tout must be finite numbers (°C).");
  }

  const rows = await fetchOrderedLayerRows(partId, db);
  const mainInsulation = findMainInsulationLayer(rows);
  const uLag =
    storageLayerCouplingU(rows, mainInsulation.orderIndex) ??
    (await calculatePartPerformance(partId, db)).uValue;

  const deltaTAbs = Math.abs(tin - tout);
  const heatFluxWPerM2 = uLag * deltaTAbs;
  if (heatFluxWPerM2 <= 0) {
    throw new Error("Heat flux q must be positive to compute thermal lag.");
  }

  const accumulation = await calculateHeatAccumulation(partId, db, deltaTAbs);
  const qJPerM2 = Math.abs(accumulation.qTotalJPerM2);
  const tauSeconds = qJPerM2 / heatFluxWPerM2;
  const tauHours = tauSeconds / SECONDS_PER_HOUR;

  return { qJPerM2, heatFluxWPerM2, tauHours };
}
