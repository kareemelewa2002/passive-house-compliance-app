import { INNER_SURFACE_COMFORT_MIN_C, R_SE_WALL_VERTICAL, R_SI_WALL_VERTICAL } from "./constants";
import { checkCondensationRisk } from "./hygrothermal";
import {
  calculateTemperatureProfile,
  fetchOrderedLayerRows,
} from "./layers";
import {
  DatabaseClient,
  LayerThermalRow,
  TemperatureProfileChartNode,
  WallSectionLayer,
} from "./types";

function chartNodeMeta(
  index: number,
  rows: LayerThermalRow[],
  layerResistances: number[]
): Pick<TemperatureProfileChartNode, "label" | "layerResistanceM2K"> {
  const layerCount = rows.length;

  if (index === 0) {
    return { label: "Indoor air", layerResistanceM2K: 0 };
  }
  if (index === 1) {
    return {
      label: "Inner surface (Rsi)",
      layerResistanceM2K: R_SI_WALL_VERTICAL,
    };
  }
  if (index >= 2 && index <= 1 + layerCount) {
    const layerIdx = index - 2;
    return {
      label: rows[layerIdx]!.material_name,
      layerResistanceM2K: layerResistances[layerIdx]!,
    };
  }
  // Final node is outdoor air after the exterior surface film (R_se).
  return {
    label: "Outdoor air",
    layerResistanceM2K: R_SE_WALL_VERTICAL,
  };
}

function chartNodeThicknessMm(
  index: number,
  rows: LayerThermalRow[]
): number | null {
  if (index === 0 || index === 1) {
    return null;
  }
  if (index >= 2 && index <= 1 + rows.length) {
    const layerIdx = index - 2;
    return rows[layerIdx]!.thickness_m * 1000;
  }
  return null;
}

interface LayerWithMaterialRow {
  id: number;
  order_index: number;
  thickness_m: number;
  name: string;
  color_hex: string | null;
}

/**
 * Builds chart data for a steady-state temperature profile across the wall
 * assembly. Each node corresponds to one interface (air nodes included) and
 * carries the cumulative thermal resistance as the x-axis value.
 *
 * Resistance series (left to right): R_si, R_layer_0, …, R_layer_n, R_se
 * Node 0 (indoor air) starts at cumulativeR = 0.
 */
export async function getTemperatureProfileChartData(
  partId: number,
  db: DatabaseClient,
  tin: number,
  tout: number,
  rhIn?: number
): Promise<TemperatureProfileChartNode[]> {
  const rows = await fetchOrderedLayerRows(partId, db);
  const layerResistances = rows.map((row) => row.thickness_m / row.lambda_w_mk);

  const profile = await calculateTemperatureProfile(partId, db, tin, tout);
  const { temperatures } = profile;

  const hygieneResult = checkCondensationRisk(profile, rhIn);
  const { dewPointC } = hygieneResult;

  const resistanceSeries = [R_SI_WALL_VERTICAL, ...layerResistances, R_SE_WALL_VERTICAL];

  const nodes: TemperatureProfileChartNode[] = [];
  let cumR = 0;

  for (let i = 0; i < temperatures.length; i++) {
    const { label, layerResistanceM2K } = chartNodeMeta(i, rows, layerResistances);
    nodes.push({
      cumulativeR: cumR,
      interfaceTemperature: temperatures[i]!,
      indoorDewPoint: dewPointC,
      comfortThreshold: INNER_SURFACE_COMFORT_MIN_C,
      label,
      layerResistanceM2K,
      thicknessMm: chartNodeThicknessMm(i, rows),
    });
    if (i < resistanceSeries.length) {
      cumR += resistanceSeries[i]!;
    }
  }

  return nodes;
}

/**
 * Returns ordered layer metadata for wall-section visualization, including
 * material display name, thickness in mm, and assigned hex color.
 */
export async function getWallSectionData(
  partId: number,
  db: DatabaseClient
): Promise<WallSectionLayer[]> {
  const rows = await db.all<LayerWithMaterialRow>(
    `SELECT
       l.id,
       l.order_index,
       l.thickness_m,
       m.name,
       m.color_hex
     FROM layers l
     JOIN materials m ON m.id = l.material_id
     WHERE l.part_id = ?
     ORDER BY l.order_index ASC`,
    [partId]
  );

  return rows.map((row) => ({
    layerId: row.id,
    materialName: row.name,
    thicknessMm: row.thickness_m * 1000,
    colorHex: row.color_hex ?? null,
    orderIndex: row.order_index,
  }));
}
