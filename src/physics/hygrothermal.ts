import { DEFAULT_INDOOR_RH_PCT } from "./constants";
import {
  dewPointC,
  saturationVaporPressurePa,
  saturationVaporPressureProfile,
} from "./magnus";
import { DewPointCheckResult, RiskZone, TemperatureProfileResult } from "./types";

/** @see saturationVaporPressurePa — thesis Magnus formula (Alduchov & Eskridge 1996). */
export function calculateSaturationVaporPressure(tempC: number): number {
  return saturationVaporPressurePa(tempC, "thesis");
}

/** @see dewPointC — Magnus inversion from air temperature and RH. */
export function calculateDewPoint(tempC: number, rhPct: number): number {
  return dewPointC(tempC, rhPct, "thesis");
}

export { saturationVaporPressureProfile };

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
 * Returns a DewPointCheckResult:
 *   - dewPointC         — dew point of indoor air
 *   - riskZones         — every flagged interface (index, temperature, margin)
 *   - isHygieneSafe     — true only when riskZones is empty
 */
export function checkCondensationRisk(
  profile: TemperatureProfileResult,
  rhIn: number = DEFAULT_INDOOR_RH_PCT
): DewPointCheckResult {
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
  };
}
