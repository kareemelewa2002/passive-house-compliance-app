import {
  DEFAULT_INDOOR_RH_PCT,
  GLASER_MAGNUS_A,
  GLASER_MAGNUS_B,
  GLASER_MAGNUS_BASE_PA,
  OUTDOOR_RH_WINTER,
  R_SE_WALL_VERTICAL,
  R_SI_WALL_VERTICAL,
} from "./constants";
import { calculateDewPoint, checkCondensationRisk } from "./hygrothermal";
import {
  GlaserInterfaceNode,
  GlaserResult,
  HygieneResult,
  LayerThermalRow,
  TemperatureProfileResult,
} from "./types";

export interface GlaserLayerInput {
  name: string;
  thickness_m: number;
  mu: number;
}

/** Saturation vapor pressure for Glaser (EN ISO 13788 Magnus constants). */
export function glaserSaturationVaporPressure(tempC: number): number {
  if (!Number.isFinite(tempC)) {
    throw new Error("Temperature must be a finite number (°C).");
  }
  return (
    GLASER_MAGNUS_BASE_PA *
    Math.exp((GLASER_MAGNUS_A * tempC) / (tempC + GLASER_MAGNUS_B))
  );
}

function defaultMu(mu: number | null | undefined): number {
  return mu != null && Number.isFinite(mu) && mu >= 1 ? mu : 1;
}

function chartLabelsForProfile(layerCount: number, layerNames: string[]): string[] {
  const labels = ["Indoor air", "Inner surface (Rsi)"];
  for (let i = 0; i < layerCount; i++) {
    labels.push(layerNames[i] ?? `Layer ${i}`);
  }
  labels.push("Outdoor air");
  return labels;
}

function cumulativeSdAtInterfaces(
  layerCount: number,
  layerSdValues: number[]
): number[] {
  const sdAtNode: number[] = [0, 0];
  let cumSd = 0;
  for (let i = 0; i < layerCount; i++) {
    cumSd += layerSdValues[i] ?? 0;
    sdAtNode.push(cumSd);
  }
  sdAtNode.push(cumSd);
  return sdAtNode;
}

function cumulativeThicknessMmAtInterfaces(
  layerCount: number,
  layerThicknessM: number[]
): number[] {
  const depthAtNode: number[] = [0, 0];
  let cumMm = 0;
  for (let i = 0; i < layerCount; i++) {
    cumMm += (layerThicknessM[i] ?? 0) * 1000;
    depthAtNode.push(cumMm);
  }
  depthAtNode.push(cumMm);
  return depthAtNode;
}

/**
 * EN ISO 13788 Glaser steady-state vapor diffusion analysis.
 * Vapor pressure is interpolated in sd-space; condensation risk is flagged
 * when p exceeds p_sat(T) and p is capped for outward propagation.
 */
export function runGlaserAnalysis(
  layers: GlaserLayerInput[],
  temperatures: number[],
  tin: number,
  tout: number,
  indoorRhPct: number
): GlaserResult {
  if (layers.length === 0) {
    throw new Error("Glaser analysis requires at least one layer.");
  }
  const expectedNodes = layers.length + 3;
  if (temperatures.length !== expectedNodes) {
    throw new Error(
      `Temperature profile must have ${expectedNodes} nodes for ${layers.length} layer(s).`
    );
  }
  if (!Number.isFinite(tin) || !Number.isFinite(tout)) {
    throw new Error("Tin and Tout must be finite numbers (°C).");
  }
  if (!Number.isFinite(indoorRhPct) || indoorRhPct <= 0 || indoorRhPct > 100) {
    throw new Error("Indoor RH must be between 0 (exclusive) and 100 (%).");
  }

  const pInPa = glaserSaturationVaporPressure(tin) * (indoorRhPct / 100);
  const pOutPa = glaserSaturationVaporPressure(tout) * OUTDOOR_RH_WINTER;

  const layerSdValues = layers.map((layer) => layer.mu * layer.thickness_m);
  const totalSdM = layerSdValues.reduce((sum, sd) => sum + sd, 0);
  const sdAtNode = cumulativeSdAtInterfaces(layers.length, layerSdValues);
  const depthAtNode = cumulativeThicknessMmAtInterfaces(
    layers.length,
    layers.map((layer) => layer.thickness_m)
  );
  const labels = chartLabelsForProfile(
    layers.length,
    layers.map((layer) => layer.name)
  );

  const nodes: GlaserInterfaceNode[] = [];
  let pInner = pInPa;
  let sdInner = 0;

  for (let i = 0; i < temperatures.length; i++) {
    const sdCum = sdAtNode[i] ?? 0;
    const sdRemaining = totalSdM - sdInner;
    let vaporPressurePa: number;

    if (i === 0) {
      vaporPressurePa = pInPa;
    } else if (totalSdM <= 0 || sdRemaining <= 0) {
      vaporPressurePa = pOutPa;
    } else {
      const fraction = (sdCum - sdInner) / sdRemaining;
      vaporPressurePa = pInner - (pInner - pOutPa) * fraction;
    }

    const temperatureC = temperatures[i]!;
    const saturationPressurePa = glaserSaturationVaporPressure(temperatureC);
    const hasCondensationRisk =
      i > 0 && i < temperatures.length - 1 && vaporPressurePa > saturationPressurePa;

    if (hasCondensationRisk) {
      vaporPressurePa = saturationPressurePa;
      pInner = saturationPressurePa;
      sdInner = sdCum;
    }

    nodes.push({
      interfaceIndex: i,
      label: labels[i] ?? `Interface ${i}`,
      cumulativeThicknessMm: depthAtNode[i] ?? 0,
      temperatureC,
      vaporPressurePa,
      saturationPressurePa,
      sdCumulativeM: sdCum,
      hasCondensationRisk,
    });
  }

  const riskZones = nodes.filter((node) => node.hasCondensationRisk);

  return {
    pInPa,
    pOutPa,
    totalSdM,
    nodes,
    isHygieneSafe: riskZones.length === 0,
    riskZones,
  };
}

export function layerRowsToGlaserInputs(rows: LayerThermalRow[]): GlaserLayerInput[] {
  return rows.map((row) => ({
    name: row.material_name,
    thickness_m: row.thickness_m,
    mu: defaultMu(row.vapor_diffusion_resistance_mu),
  }));
}

/**
 * Winter hygiene assessment: Glaser primary, dew-point supplementary.
 */
export function evaluateWinterHygiene(
  profile: TemperatureProfileResult,
  rows: LayerThermalRow[],
  tin: number,
  tout: number,
  rhIn: number = DEFAULT_INDOOR_RH_PCT
): HygieneResult {
  const dewPointResult = checkCondensationRisk(profile, rhIn);
  const glaserLayers = layerRowsToGlaserInputs(rows);
  const glaser = runGlaserAnalysis(
    glaserLayers,
    profile.temperatures,
    tin,
    tout,
    rhIn
  );

  return {
    dewPointC: dewPointResult.dewPointC,
    riskZones: dewPointResult.riskZones,
    glaser,
    isHygieneSafe: glaser.isHygieneSafe,
  };
}

/** @internal Exported for chart label alignment with temperature profile nodes. */
export function profileNodeLabels(rows: LayerThermalRow[]): string[] {
  return chartLabelsForProfile(rows.length, rows.map((row) => row.material_name));
}

/** Cumulative physical depth (mm) at each temperature-profile node. */
export function cumulativeThicknessMmForProfile(rows: LayerThermalRow[]): number[] {
  return cumulativeThicknessMmAtInterfaces(
    rows.length,
    rows.map((row) => row.thickness_m)
  );
}