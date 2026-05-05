import { buildPartHeatLossCoefficients } from "./core";
import { calculatePartPerformance } from "./layers";
import { DatabaseClient, ProjectPartLossBreakdown, ProjectTotalLossResult } from "./types";

interface BridgeLengthRow {
  linear_coefficient_psi: number;
  length_m: number;
}

interface ProjectPartRow {
  id: number;
  name: string;
  surface_area_m2: number;
}

async function fetchPartBridgeRows(
  partId: number,
  db: DatabaseClient
): Promise<BridgeLengthRow[]> {
  return db.all<BridgeLengthRow>(
    `SELECT tb.linear_coefficient_psi, ptb.length_m
     FROM part_thermal_bridges ptb
     JOIN thermal_bridges tb ON tb.id = ptb.bridge_id
     WHERE ptb.part_id = ?`,
    [partId]
  );
}

function sumBridgeLossCoefficientWPerK(rows: BridgeLengthRow[], partId: number): number {
  let sum = 0;
  for (const row of rows) {
    if (!Number.isFinite(row.linear_coefficient_psi) || row.linear_coefficient_psi < 0) {
      throw new Error(`Invalid bridge psi for part ${partId}.`);
    }
    if (!Number.isFinite(row.length_m) || row.length_m < 0) {
      throw new Error(`Invalid bridge length for part ${partId}.`);
    }
    sum += row.linear_coefficient_psi * row.length_m;
  }
  return sum;
}

/**
 * H_part = (Area * U * ΔT) + Σ(Length * ψ * ΔT)
 * Ū = H_D / Area, where H_D = (Area * U) + Σ(l * ψ)
 */
export async function calculateProjectTotalLoss(
  projectId: number,
  db: DatabaseClient,
  tin: number,
  tout: number
): Promise<ProjectTotalLossResult> {
  if (!Number.isInteger(projectId) || projectId <= 0) {
    throw new Error("projectId must be a positive integer.");
  }
  if (!Number.isFinite(tin) || !Number.isFinite(tout)) {
    throw new Error("Tin and Tout must be finite numbers (°C).");
  }

  const partRows = await db.all<ProjectPartRow>(
    `SELECT id, name, surface_area_m2
     FROM construction_parts
     WHERE project_id = ?`,
    [projectId]
  );

  const deltaT = tin - tout;
  const parts: ProjectPartLossBreakdown[] = [];
  let totalHdWPerK = 0;
  let totalAreaM2 = 0;
  let totalWatts = 0;

  for (const part of partRows) {
    if (!Number.isFinite(part.surface_area_m2) || part.surface_area_m2 <= 0) {
      throw new Error(`Invalid surface_area_m2 for part ${part.id}.`);
    }

    const perf = await calculatePartPerformance(part.id, db);
    const bridgeRows = await fetchPartBridgeRows(part.id, db);
    const hdBridgeWPerK = sumBridgeLossCoefficientWPerK(bridgeRows, part.id);
    const coeffs = buildPartHeatLossCoefficients(
      part.surface_area_m2,
      perf.uValue,
      hdBridgeWPerK
    );

    const areaLossW = coeffs.hdOpaqueWPerK * deltaT;
    const bridgeLossW = coeffs.hdBridgeWPerK * deltaT;
    const totalPartLossW = areaLossW + bridgeLossW;

    parts.push({
      partId: part.id,
      partName: part.name,
      areaM2: part.surface_area_m2,
      uValue: perf.uValue,
      hdOpaqueWPerK: coeffs.hdOpaqueWPerK,
      hdBridgeWPerK: coeffs.hdBridgeWPerK,
      hdTotalWPerK: coeffs.hdTotalWPerK,
      effectiveUValue: coeffs.effectiveUValue,
      areaLossW,
      bridgeLossW,
      totalPartLossW,
    });

    totalHdWPerK += coeffs.hdTotalWPerK;
    totalAreaM2 += part.surface_area_m2;
    totalWatts += totalPartLossW;
  }

  const averageEffectiveUValue =
    totalAreaM2 > 0 ? totalHdWPerK / totalAreaM2 : null;

  return {
    totalHdWPerK,
    averageEffectiveUValue,
    totalAreaM2,
    totalWatts,
    totalWattsAbs: Math.abs(totalWatts),
    parts,
  };
}
