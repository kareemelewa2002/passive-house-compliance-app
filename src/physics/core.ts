import {
  R_SE_WALL_VERTICAL,
  R_SI_WALL_VERTICAL,
  TEMPERATURE_PROFILE_TOLERANCE_C,
} from "./constants";
import { LayerThermalRow } from "./types";

export interface PartHeatLossCoefficients {
  hdOpaqueWPerK: number;
  hdBridgeWPerK: number;
  hdTotalWPerK: number;
  effectiveUValue: number | null;
}

export function resistanceSeriesFromLayers(rows: LayerThermalRow[]): number[] {
  const resistances: number[] = [R_SI_WALL_VERTICAL];
  for (const row of rows) {
    resistances.push(row.thickness_m / row.lambda_w_mk);
  }
  resistances.push(R_SE_WALL_VERTICAL);
  return resistances;
}

/**
 * Steady-state temperatures at each node from inside air to outside air (°C).
 * Works in both winter and summer because (tin - tout) keeps the direction sign.
 */
export function interfaceTemperaturesFromSeries(
  resistances: number[],
  rt: number,
  tin: number,
  tout: number
): number[] {
  const deltaTotal = tin - tout;
  const temperatures: number[] = [tin];
  let t = tin;

  for (const r of resistances) {
    const drop = deltaTotal * (r / rt);
    t -= drop;
    temperatures.push(t);
  }

  const last = temperatures[temperatures.length - 1]!;
  if (Math.abs(last - tout) > TEMPERATURE_PROFILE_TOLERANCE_C) {
    throw new Error("Internal error: profile does not close to T_out.");
  }

  return temperatures;
}

/**
 * Ū = H_D / Area, where H_D = (Area * U) + Σ(l * ψ)
 */
export function buildPartHeatLossCoefficients(
  areaM2: number,
  uValue: number,
  hdBridgeWPerK: number
): PartHeatLossCoefficients {
  if (!Number.isFinite(areaM2) || areaM2 <= 0) {
    throw new Error("Area must be a positive number.");
  }
  if (!Number.isFinite(uValue) || uValue <= 0) {
    throw new Error("U-value must be positive.");
  }
  if (!Number.isFinite(hdBridgeWPerK) || hdBridgeWPerK < 0) {
    throw new Error("Bridge coefficient must be non-negative.");
  }

  const hdOpaqueWPerK = areaM2 * uValue;
  const hdTotalWPerK = hdOpaqueWPerK + hdBridgeWPerK;
  const effectiveUValue = hdTotalWPerK / areaM2;

  return {
    hdOpaqueWPerK,
    hdBridgeWPerK,
    hdTotalWPerK,
    effectiveUValue,
  };
}
