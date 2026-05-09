import {
  DEFAULT_INDOOR_RH_PCT,
  MAGNUS_A,
  MAGNUS_B,
  MAGNUS_BASE_PA,
} from "./constants";
import { HygieneResult, RiskZone, TemperatureProfileResult } from "./types";

/**
 * Saturation vapor pressure at a given temperature using the Magnus–Tetens
 * formula (Alduchov & Eskridge 1996):
 *
 *   P_sat(T) = 610.94 · exp( 17.625·T / (T + 243.04) )   [Pa]
 *
 * Valid range: −40 °C to +60 °C.
 */
export function calculateSaturationVaporPressure(tempC: number): number {
  if (!Number.isFinite(tempC)) {
    throw new Error("Temperature must be a finite number (°C).");
  }
  return MAGNUS_BASE_PA * Math.exp((MAGNUS_A * tempC) / (tempC + MAGNUS_B));
}

/**
 * Dew point temperature (°C) derived from the Magnus formula by inverting
 * P_sat to find the temperature at which saturation pressure equals the
 * actual partial vapor pressure of the air:
 *
 *   T_dp = b · ln(P_actual / 610.94) / (a − ln(P_actual / 610.94))
 *
 * where P_actual = (RH/100) · P_sat(T_air).
 */
export function calculateDewPoint(tempC: number, rhPct: number): number {
  if (!Number.isFinite(tempC)) {
    throw new Error("Air temperature must be a finite number (°C).");
  }
  if (!Number.isFinite(rhPct) || rhPct <= 0 || rhPct > 100) {
    throw new Error("Relative humidity must be between 0 (exclusive) and 100 (%).");
  }

  const pSat = calculateSaturationVaporPressure(tempC);
  const pActual = (rhPct / 100) * pSat;

  const ratio = Math.log(pActual / MAGNUS_BASE_PA);
  const dewPoint = (MAGNUS_B * ratio) / (MAGNUS_A - ratio);

  return dewPoint;
}

/**
 * Compares every interface temperature in a profile against the indoor
 * dew point.
 *
 * The profile array is ordered:
 *   [T_in_air, T_inner_surface, T_after_layer_0, ..., T_outer_surface, T_out_air]
 *
 * Interfaces at indices 1..n−2 are inside the assembly (not the air nodes).
 * Any interface where T_interface < T_dewpoint is a condensation risk zone.
 *
 * Returns a HygieneResult:
 *   - dewPointC         — dew point of indoor air
 *   - riskZones         — every flagged interface (index, temperature, margin)
 *   - isHygieneSafe     — true only when riskZones is empty
 */
export function checkCondensationRisk(
  profile: TemperatureProfileResult,
  rhIn: number = DEFAULT_INDOOR_RH_PCT
): HygieneResult {
  const { temperatures } = profile;

  if (temperatures.length < 2) {
    throw new Error(
      "Temperature profile must contain at least two nodes (T_in and T_out)."
    );
  }

  const tIn = temperatures[0]!;
  const dewPointC = calculateDewPoint(tIn, rhIn);
  const riskZones: RiskZone[] = [];

  // Skip index 0 (indoor air) and the last index (outdoor air).
  // All internal nodes — including surfaces and layer interfaces — are assessed.
  for (let i = 1; i < temperatures.length - 1; i++) {
    const tInterface = temperatures[i]!;
    const marginC = tInterface - dewPointC;

    if (tInterface < dewPointC) {
      riskZones.push({
        interfaceIndex: i,
        temperatureC: tInterface,
        dewPointC,
        marginC,
      });
    }
  }

  return {
    dewPointC,
    riskZones,
    isHygieneSafe: riskZones.length === 0,
  };
}
