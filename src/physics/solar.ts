import { R_SI_WALL_VERTICAL, R_SE_WALL_VERTICAL } from "./constants";
import {
  ClimateMonthlyRow,
  DatabaseClient,
  SolarHeatGainResult,
  WindowPerformance,
  WindowTypologyRow,
} from "./types";

/**
 * Fetches a window typology row by its id.
 * Returns null if no row is found.
 */
export async function fetchWindowTypology(
  typologyId: number,
  db: DatabaseClient
): Promise<WindowTypologyRow | null> {
  const row = await db.get<{
    id: number;
    name: string;
    u_glazing: number;
    u_frame: number;
    psi_spacer: number;
    g_value: number;
    frame_fraction: number;
  }>(
    `SELECT id, name, u_glazing, u_frame, psi_spacer, g_value, frame_fraction
     FROM window_typologies WHERE id = ?`,
    [typologyId]
  );
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    uGlazing: row.u_glazing,
    uFrame: row.u_frame,
    psiSpacer: row.psi_spacer,
    gValue: row.g_value,
    frameFraction: row.frame_fraction,
  };
}

/**
 * Fetches a climate monthly data row for a given zone and month.
 * Returns null if no row is found.
 */
export async function fetchClimateMonthlyRow(
  climateZoneId: number,
  monthIndex: number,
  db: DatabaseClient
): Promise<ClimateMonthlyRow | null> {
  const row = await db.get<{
    climate_zone_id: number;
    month_index: number;
    avg_tout: number;
    irradiance_north: number;
    irradiance_east: number;
    irradiance_south: number;
    irradiance_west: number;
    irradiance_horizontal: number;
  }>(
    `SELECT climate_zone_id, month_index, avg_tout,
            irradiance_north, irradiance_east, irradiance_south,
            irradiance_west, irradiance_horizontal
     FROM climate_monthly_data
     WHERE climate_zone_id = ? AND month_index = ?`,
    [climateZoneId, monthIndex]
  );
  if (!row) return null;
  return {
    climateZoneId: row.climate_zone_id,
    monthIndex: row.month_index,
    avgTout: row.avg_tout,
    irradianceNorth: row.irradiance_north,
    irradianceEast: row.irradiance_east,
    irradianceSouth: row.irradiance_south,
    irradianceWest: row.irradiance_west,
    irradianceHorizontal: row.irradiance_horizontal,
  };
}

/**
 * Calculates the composite whole-window U-value (Uw) using ISO 10077 formula:
 *
 *   Uw = (1 − ff)·Ug + ff·Uf + (ψg·Lspacer) / A
 *
 * Lspacer is approximated from the total window area using a square baseline:
 *   Lspacer = 4·√A
 */
export function calculateWindowUw(
  typology: WindowTypologyRow,
  areaM2: number
): WindowPerformance {
  if (areaM2 <= 0) {
    throw new Error("Window area must be positive (m²).");
  }
  const lSpacerM = 4 * Math.sqrt(areaM2);
  const uw =
    (1 - typology.frameFraction) * typology.uGlazing +
    typology.frameFraction * typology.uFrame +
    (typology.psiSpacer * lSpacerM) / areaM2;
  return { uw, lSpacerM };
}

/**
 * Resolves the incident solar irradiance (W/m²) on a vertical facade at a
 * given orientation using trigonometric vector-weighted interpolation.
 *
 * Convention: 0° = North, 90° = East, 180° = South, 270° = West.
 *
 * cos(θ) ≥ 0  → north-bias component  = cos(θ)·IN
 * cos(θ) < 0  → south-bias component  = |cos(θ)|·IS
 * sin(θ) ≥ 0  → east-bias component   = sin(θ)·IE
 * sin(θ) < 0  → west-bias component   = |sin(θ)|·IW
 *
 * Iincident = (sum of vertical components) / (|cos(θ)| + |sin(θ)|)
 *
 * Edge case: if |cos| + |sin| ≈ 0 (should not occur for any real θ),
 * returns the simple average of all four cardinal values.
 *
 * For flat roofs (isFlatRoof = true), irradianceHorizontal is returned directly.
 */
export function resolveIncidentIrradiance(
  climate: ClimateMonthlyRow,
  orientationDeg: number,
  isFlatRoof = false
): number {
  if (isFlatRoof) {
    return climate.irradianceHorizontal;
  }

  const thetaRad = (orientationDeg * Math.PI) / 180;
  const cosT = Math.cos(thetaRad);
  const sinT = Math.sin(thetaRad);

  const verticalComponent =
    (cosT >= 0 ? Math.abs(cosT) * climate.irradianceNorth : Math.abs(cosT) * climate.irradianceSouth) +
    (sinT >= 0 ? sinT * climate.irradianceEast  : Math.abs(sinT) * climate.irradianceWest);

  const denominator = Math.abs(cosT) + Math.abs(sinT);

  if (denominator < 1e-9) {
    return (
      (climate.irradianceNorth +
        climate.irradianceEast +
        climate.irradianceSouth +
        climate.irradianceWest) /
      4
    );
  }

  return verticalComponent / denominator;
}

/**
 * Calculates instantaneous net solar power (W) entering through a window part.
 *
 *   Qsolar = A · (1 − ff) · g · Iincident
 *
 * Returns isOpaque = true and qSolarW = 0 when no window typology is linked.
 */
export function calculateSolarHeatGain(
  areaM2: number,
  typology: WindowTypologyRow | null,
  iIncidentWPerM2: number
): SolarHeatGainResult {
  if (!typology) {
    return { iIncidentWPerM2, qSolarW: 0, isOpaque: true };
  }
  const qSolarW =
    areaM2 * (1 - typology.frameFraction) * typology.gValue * iIncidentWPerM2;
  return { iIncidentWPerM2, qSolarW, isOpaque: false };
}
