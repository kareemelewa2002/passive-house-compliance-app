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

export function resistanceSeriesFromLayers(
  rows: LayerThermalRow[],
  rSe: number = R_SE_WALL_VERTICAL
): number[] {
  const resistances: number[] = [R_SI_WALL_VERTICAL];
  for (const row of rows) {
    resistances.push(row.thickness_m / row.lambda_w_mk);
  }
  resistances.push(rSe);
  return resistances;
}

/**
 * Steady-state temperatures at each node from inside air to outside air (°C).
 *
 * For n material layers the resistance series has length n + 2 (R_si + layers + R_se)
 * and the returned profile has length n + 3:
 *   [T_in, T_inner_surface, …layer interfaces…, T_outer_surface, T_out]
 *
 * Closure: |temperatures[n + 2] − T_out| ≤ TEMPERATURE_PROFILE_TOLERANCE_C.
 */
export function interfaceTemperaturesFromSeries(
  resistances: number[],
  rt: number,
  tin: number,
  tout: number
): number[] {
  if (resistances.length < 2) {
    throw new Error(
      "Resistance series must contain at least R_si and R_se (length ≥ 2)."
    );
  }
  if (!Number.isFinite(rt) || rt <= 0) {
    throw new Error("Total thermal resistance R_T must be positive.");
  }
  if (!Number.isFinite(tin) || !Number.isFinite(tout)) {
    throw new Error("T_in and T_out must be finite numbers (°C).");
  }

  const expectedLength = resistances.length + 1;
  const deltaTotal = tin - tout;
  const temperatures: number[] = [tin];
  let t = tin;

  for (const r of resistances) {
    if (!Number.isFinite(r) || r < 0) {
      throw new Error("Each resistance segment must be a non-negative finite number.");
    }
    const drop = deltaTotal * (r / rt);
    t -= drop;
    temperatures.push(t);
  }

  if (temperatures.length !== expectedLength) {
    throw new Error(
      `Internal error: expected temperature profile length ${expectedLength} for ${resistances.length} resistance segments.`
    );
  }

  if (Math.abs(temperatures[0]! - tin) > TEMPERATURE_PROFILE_TOLERANCE_C) {
    throw new Error("Internal error: profile does not start at T_in.");
  }

  const closureIndex = temperatures.length - 1;
  const closureTemp = temperatures[closureIndex]!;
  if (Math.abs(closureTemp - tout) > TEMPERATURE_PROFILE_TOLERANCE_C) {
    throw new Error(
      `Internal error: temperature profile closure failed at index ${closureIndex}: ` +
        `expected T_out=${tout}°C, got ${closureTemp}°C ` +
        `(|Δ|>${TEMPERATURE_PROFILE_TOLERANCE_C}).`
    );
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
