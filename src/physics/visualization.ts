import { INNER_SURFACE_COMFORT_MIN_C, R_SE_WALL_VERTICAL, R_SI_WALL_VERTICAL } from "./constants";
import { evaluateWinterHygiene } from "./hygiene";
import {
  calculateTemperatureProfile,
  fetchOrderedLayerRows,
} from "./layers";
import { dewPointFromPartialPressurePa } from "./magnus";
import {
  DatabaseClient,
  LayerThermalRow,
  TemperatureProfileChartNode,
  WallSectionLayer,
} from "./types";

function chartNodeMeta(
  index: number,
  rows: LayerThermalRow[],
  layerResistances: number[],
  rSe: number = R_SE_WALL_VERTICAL
): Pick<TemperatureProfileChartNode, "label" | "interfaceName" | "layerResistanceM2K"> {
  const layerCount = rows.length;
  const asLayerInterfaceName = (name: string): string =>
    /\blayer\b/i.test(name) ? name : `${name} Layer`;

  if (index === 0) {
    return { label: "Indoor air", interfaceName: "Indoor Air", layerResistanceM2K: 0 };
  }
  if (index === 1) {
    return {
      label: "Inner surface (Rsi)",
      interfaceName: "Inner Surface",
      layerResistanceM2K: R_SI_WALL_VERTICAL,
    };
  }
  if (index >= 2 && index <= 1 + layerCount) {
    const layerIdx = index - 2;
    const layerName = rows[layerIdx]!.material_name;
    return {
      label: layerName,
      interfaceName: asLayerInterfaceName(layerName),
      layerResistanceM2K: layerResistances[layerIdx]!,
    };
  }
  return {
    label: "Outdoor air",
    interfaceName: "Outdoor Air",
    layerResistanceM2K: rSe,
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
 * assembly. X-axis is cumulative physical depth (mm) from the indoor side.
 *
 * @param rSe External surface resistance override (m²K/W). Defaults to
 *   R_SE_WALL_VERTICAL (0.04). Pass 0 for severe microclimate / wind-driven rain.
 */
export async function getTemperatureProfileChartData(
  partId: number,
  db: DatabaseClient,
  tin: number,
  tout: number,
  rhIn?: number,
  rSe: number = R_SE_WALL_VERTICAL
): Promise<TemperatureProfileChartNode[]> {
  const rows = await fetchOrderedLayerRows(partId, db);
  const layerResistances = rows.map((row) => row.thickness_m / row.lambda_w_mk);

  const profile = await calculateTemperatureProfile(partId, db, tin, tout, rSe);
  const { temperatures } = profile;

  const hygieneResult = evaluateWinterHygiene(profile, rows, tin, tout, rhIn);
  const { dewPointC, glaser } = hygieneResult;

  const resistanceSeries = [R_SI_WALL_VERTICAL, ...layerResistances, rSe];

  const nodes: TemperatureProfileChartNode[] = [];
  let cumR = 0;
  let cumThicknessMm = 0;

  for (let i = 0; i < temperatures.length; i++) {
    const { label, interfaceName, layerResistanceM2K } = chartNodeMeta(i, rows, layerResistances, rSe);
    const glaserNode = glaser.nodes[i];
    const layerThicknessMm = chartNodeThicknessMm(i, rows);

    const localVaporPressurePa = glaserNode?.vaporPressurePa;
    let dewPointTemp: number | undefined;
    if (localVaporPressurePa != null && localVaporPressurePa > 0) {
      try {
        dewPointTemp = dewPointFromPartialPressurePa(localVaporPressurePa, "glaser");
      } catch {
        dewPointTemp = undefined;
      }
    }

    nodes.push({
      cumulativeThicknessMm: glaserNode?.cumulativeThicknessMm ?? cumThicknessMm,
      cumulativeR: cumR,
      nodeIndex: i,
      interfaceTemperature: temperatures[i]!,
      indoorDewPoint: dewPointC,
      comfortThreshold: INNER_SURFACE_COMFORT_MIN_C,
      label,
      interfaceName,
      layerResistanceM2K,
      thicknessMm: layerThicknessMm,
      vaporPressurePa: localVaporPressurePa,
      saturationPressurePa: glaserNode?.saturationPressurePa,
      dewPointTemp,
    });

    if (layerThicknessMm != null) {
      cumThicknessMm += layerThicknessMm;
    }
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
