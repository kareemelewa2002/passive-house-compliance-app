import {
  DEFAULT_INDOOR_RH_PCT,
  HEAT_ACCUMULATION_PER_K_DELTA_T,
  INNER_SURFACE_COMFORT_MIN_C,
  PASSIVE_RT_MAX,
  PASSIVE_RT_MIN,
  R_SE_WALL_VERTICAL,
  SUMMER_LAG_MIN_HOURS,
  SUMMER_MASS_MIN_J_PER_M2K,
} from "./constants";
import { evaluateWinterHygiene } from "./hygiene";
import {
  calculateHeatAccumulation,
  calculatePartPerformance,
  calculateTemperatureProfile,
  calculateThermalLag,
  fetchOrderedLayerRows,
  isInsulationExteriorToStructuralMass,
} from "./layers";
import {
  DatabaseClient,
  FullYearPartStatus,
  SummerHealthResult,
  WinterHealthResult,
} from "./types";

export async function getWinterHealth(
  partId: number,
  db: DatabaseClient,
  tin: number,
  tout: number,
  rhIn: number = DEFAULT_INDOOR_RH_PCT,
  rSe: number = R_SE_WALL_VERTICAL
): Promise<WinterHealthResult> {
  if (!Number.isInteger(partId) || partId <= 0) {
    throw new Error("partId must be a positive integer.");
  }
  if (!Number.isFinite(tin) || !Number.isFinite(tout)) {
    throw new Error("Tin and Tout must be finite numbers (°C).");
  }
  if (!Number.isFinite(rhIn) || rhIn <= 0 || rhIn > 100) {
    throw new Error("rhIn must be between 0 (exclusive) and 100 (%).");
  }

  const perf = await calculatePartPerformance(partId, db, rSe);
  const profile = await calculateTemperatureProfile(partId, db, tin, tout, rSe);
  const rows = await fetchOrderedLayerRows(partId, db);

  const rtWithinBand = perf.rt >= PASSIVE_RT_MIN && perf.rt <= PASSIVE_RT_MAX;
  const innerSurfaceTemp = profile.temperatures[1]!;
  const comfortCheck = innerSurfaceTemp > INNER_SURFACE_COMFORT_MIN_C;
  const hygiene = evaluateWinterHygiene(profile, rows, tin, tout, rhIn);

  return {
    rt: perf.rt,
    rtWithinBand,
    innerSurfaceTemp,
    comfortCheck,
    hygiene,
    compliant: rtWithinBand && comfortCheck && hygiene.isHygieneSafe,
  };
}

export async function getSummerHealth(
  partId: number,
  db: DatabaseClient,
  tin: number,
  tout: number
): Promise<SummerHealthResult> {
  if (!Number.isInteger(partId) || partId <= 0) {
    throw new Error("partId must be a positive integer.");
  }
  if (!Number.isFinite(tin) || !Number.isFinite(tout)) {
    throw new Error("Tin and Tout must be finite numbers (°C).");
  }

  const lag = await calculateThermalLag(partId, db, tin, tout);
  const massPerK = await calculateHeatAccumulation(
    partId,
    db,
    HEAT_ACCUMULATION_PER_K_DELTA_T
  );
  const rows = await fetchOrderedLayerRows(partId, db);
  const isInsulationOptimized = isInsulationExteriorToStructuralMass(rows);

  const lagCompliant = lag.tauHours >= SUMMER_LAG_MIN_HOURS;
  const massCompliant = massPerK.qTotalJPerM2 > SUMMER_MASS_MIN_J_PER_M2K;

  return {
    thermalLagHours: lag.tauHours,
    lagCompliant,
    heatAccumulationJPerM2K: massPerK.qTotalJPerM2,
    massCompliant,
    isInsulationOptimized,
    compliant: lagCompliant && massCompliant && isInsulationOptimized,
  };
}

export async function getPartFullYearStatus(
  partId: number,
  db: DatabaseClient,
  winterTin: number,
  winterTout: number,
  summerTin: number,
  summerTout: number
): Promise<FullYearPartStatus> {
  const [winter, summer] = await Promise.all([
    getWinterHealth(partId, db, winterTin, winterTout),
    getSummerHealth(partId, db, summerTin, summerTout),
  ]);

  return {
    winter,
    summer,
    fullYearCompliant: winter.compliant && summer.compliant,
  };
}
