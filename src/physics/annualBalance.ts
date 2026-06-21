import {
  AIR_HEAT_CAPACITY_WH_M3K,
  DAYS_PER_MONTH,
  GROUND_REDUCTION_FACTOR,
  HEATING_REFERENCE_TEMP_C,
  HOURS_PER_DAY,
  INTERNAL_HEAT_GAIN_W_M2,
  PASSIVE_HOUSE_COOLING_DEMAND_THRESHOLD_KWH_M2A,
  PASSIVE_HOUSE_HEATING_DEMAND_THRESHOLD_KWH_M2A,
  WH_PER_KWH,
} from "./constants";
import {
  fetchClimateMonthlyRow,
  calculateSolarHeatGain,
  resolveIncidentIrradiance,
  fetchWindowTypology,
} from "./solar";
import { calculatePartPerformance } from "./layers";
import {
  AnnualCoolingDemandResult,
  AnnualEnergyBalanceResult,
  AnnualHeatingDemandResult,
  DatabaseClient,
  MonthlyCoolingBalance,
  MonthlyEnergyBalance,
  ProjectEnergyProfile,
} from "./types";

/**
 * Effective ventilation heat loss coefficient (W/K):
 *   Hv = V · n · 0.33 · (1 − ηHRV)
 */
export function calculateVentilationLossCoefficient(
  volumeM3: number,
  ach: number,
  hrvEfficiency: number
): number {
  if (volumeM3 <= 0) throw new Error("Interior volume must be positive (m³).");
  if (ach <= 0) throw new Error("Air changes per hour must be positive.");
  if (hrvEfficiency < 0 || hrvEfficiency > 1)
    throw new Error("HRV efficiency must be between 0 and 1.");
  return volumeM3 * ach * AIR_HEAT_CAPACITY_WH_M3K * (1 - hrvEfficiency);
}

/**
 * Total monthly internal free energy gains from occupants and appliances (Wh):
 *   QI = tfa · qI · (days · 24)
 */
export function calculateInternalGains(
  tfaM2: number,
  internalGainsWPerM2: number,
  daysInMonth: number
): number {
  if (tfaM2 <= 0) throw new Error("Treated floor area must be positive (m²).");
  return tfaM2 * internalGainsWPerM2 * daysInMonth * HOURS_PER_DAY;
}

/**
 * EN ISO 13790 monthly utilization factor η(γ, a):
 *
 *   a  = 1 + τ/15    (τ = thermal time constant in hours)
 *   if γ ≠ 1:  η = (1 − γ^a) / (1 − γ^(a+1))
 *   if γ = 1:  η = a / (a + 1)
 *
 * γ = QGain / QLoss (gain-to-loss ratio).
 * τ defaults to 50 h (medium-weight passive house construction) when not supplied.
 */
export function calculateMonthlyUtilizationFactor(
  gainToLossRatio: number,
  thermalTimeConstantHours = 50
): number {
  if (gainToLossRatio < 0) return 1; // Loss-only month — use all gains
  const a = 1 + thermalTimeConstantHours / 15;
  if (Math.abs(gainToLossRatio - 1) < 1e-6) {
    return a / (a + 1);
  }
  const gamma = gainToLossRatio;
  return (1 - Math.pow(gamma, a)) / (1 - Math.pow(gamma, a + 1));
}

/**
 * Fetches all data needed for the annual balance from the projects table.
 */
async function fetchProjectEnergyProfile(
  projectId: number,
  db: DatabaseClient
): Promise<ProjectEnergyProfile> {
  const row = await db.get<{
    id: number;
    climate_zone_id: number | null;
    treated_floor_area_m2: number;
    interior_volume_m3: number;
    ventilation_ach: number;
    hrv_efficiency: number;
    internal_heat_gains_w_m2: number;
    indoor_rh_pct: number;
    cooling_setpoint_c: number;
  }>(
    `SELECT id, climate_zone_id, treated_floor_area_m2, interior_volume_m3,
            ventilation_ach, hrv_efficiency, internal_heat_gains_w_m2, indoor_rh_pct,
            cooling_setpoint_c
     FROM projects WHERE id = ?`,
    [projectId]
  );
  if (!row) throw new Error(`Project ${projectId} not found.`);
  return {
    projectId: row.id,
    climateZoneId: row.climate_zone_id,
    treatedFloorAreaM2: row.treated_floor_area_m2,
    interiorVolumeM3: row.interior_volume_m3,
    ventilationAch: row.ventilation_ach,
    hrvEfficiency: row.hrv_efficiency,
    internalHeatGainsWPerM2: row.internal_heat_gains_w_m2,
    indoorTin: HEATING_REFERENCE_TEMP_C,
    indoorRhPct: row.indoor_rh_pct,
    coolingSetpointC: row.cooling_setpoint_c,
  };
}

/**
 * Fetches all window parts for a project: part id, area, orientation, and window typology id.
 */
async function fetchWindowParts(
  projectId: number,
  db: DatabaseClient
): Promise<Array<{ partId: number; areaM2: number; orientationDeg: number | null; windowTypologyId: number | null }>> {
  const rows = await db.all<{
    id: number;
    surface_area_m2: number;
    orientation_deg: number | null;
    window_typology_id: number | null;
  }>(
    `SELECT id, surface_area_m2, orientation_deg, window_typology_id
     FROM construction_parts
     WHERE project_id = ? AND window_typology_id IS NOT NULL`,
    [projectId]
  );
  return rows.map((r) => ({
    partId: r.id,
    areaM2: r.surface_area_m2,
    orientationDeg: r.orientation_deg,
    windowTypologyId: r.window_typology_id,
  }));
}

/**
 * Calculates the Annual Space Heating Demand (kWh/m²·a) for a project using
 * the EN ISO 13790 monthly method.
 *
 * When `ach50` is supplied, the effective infiltration ACH is derived from the
 * blower-door result using the Passivhaus rule of thumb (n50 / 20), and the
 * larger of that and the hygienic ACH stored on the project is used:
 *   n_eff = max(ach50 / 20, project.ventilationAch)
 *
 * When `mvhrEfficiency` is supplied it overrides the project's hrv_efficiency
 * for the MVHR heat-recovery reduction term.
 *
 * Prerequisites:
 *  - The project must have a `climate_zone_id` set.
 *  - The project must have at least one opaque construction part with layers;
 *    its U-value is used for all opaque envelope components via procedural geometry.
 *
 * Returns a full month-by-month breakdown plus the final specific metric.
 */
export async function calculateAnnualHeatingDemand(
  projectId: number,
  db: DatabaseClient,
  shadingFactorPct = 0,
  ach50?: number,
  mvhrEfficiency?: number
): Promise<AnnualHeatingDemandResult> {
  const profile = await fetchProjectEnergyProfile(projectId, db);

  if (!profile.climateZoneId) {
    throw new Error(
      `Project ${projectId} has no climate_zone_id. Assign a climate zone before running the annual balance.`
    );
  }

  const nEff =
    ach50 != null
      ? Math.max(ach50 / 20, profile.ventilationAch)
      : profile.ventilationAch;
  const effectiveMvhr = mvhrEfficiency ?? profile.hrvEfficiency;

  const hvWPerK = calculateVentilationLossCoefficient(
    profile.interiorVolumeM3,
    nEff,
    effectiveMvhr
  );

  const windowParts = await fetchWindowParts(projectId, db);

  // ── Procedural shoebox geometry (Fix 1) ────────────────────────────────────
  // Derive envelope component areas from TFA and interior volume so the result
  // is independent of the single 12 m² demo wall stored in construction_parts.
  const assumedHeight = profile.interiorVolumeM3 / profile.treatedFloorAreaM2;
  const assumedSideLength = Math.sqrt(profile.treatedFloorAreaM2);
  const roofArea = profile.treatedFloorAreaM2;
  const floorArea = profile.treatedFloorAreaM2;
  const windowAreaM2Total = windowParts.reduce((sum, wp) => sum + wp.areaM2, 0);
  const grossWallArea = assumedSideLength * 4 * assumedHeight;
  const netWallArea = Math.max(0, grossWallArea - windowAreaM2Total);
  const totalEnvelopeArea = roofArea + floorArea + netWallArea + windowAreaM2Total;

  // ── Opaque assembly U-value (Fix 2) ──────────────────────────────────────
  // Get U from the first opaque part's layer assembly; cap at Passivhaus 0.15 W/m²K
  // only as a fallback when no layers exist.
  const PASSIVHAUS_U_CAP_W_M2K = 0.15;
  let opaqueUValue = PASSIVHAUS_U_CAP_W_M2K;
  const firstOpaquePartRow = await db.get<{ id: number }>(
    `SELECT id FROM construction_parts
     WHERE project_id = ? AND window_typology_id IS NULL
     ORDER BY id ASC LIMIT 1`,
    [projectId]
  );
  if (firstOpaquePartRow) {
    const opaquePerf = await calculatePartPerformance(firstOpaquePartRow.id, db);
    opaqueUValue = opaquePerf.uValue;
  }

  // ── Window heat-loss coefficient precomputed (W/K) ──────────────────────
  // Σ(Uw_i · A_i) using the ISO 10077 composite Uw for each window part.
  let windowHdWPerK = 0;
  for (const wp of windowParts) {
    if (!wp.windowTypologyId) continue;
    const typology = await fetchWindowTypology(wp.windowTypologyId, db);
    if (!typology) continue;
    const lSpacerM = 4 * Math.sqrt(wp.areaM2);
    const uw =
      (1 - typology.frameFraction) * typology.uGlazing +
      typology.frameFraction * typology.uFrame +
      (typology.psiSpacer * lSpacerM) / wp.areaM2;
    windowHdWPerK += uw * wp.areaM2;
  }

  // ── Diagnostic audit log ─────────────────────────────────────────────────
  console.log("📐 ENVELOPE AUDIT (heating):");
  console.log("  Net Wall Area:", netWallArea.toFixed(2), "m²");
  console.log("  Roof Area:", roofArea.toFixed(2), "m²");
  console.log("  Floor Area:", floorArea.toFixed(2), "m²");
  console.log("  Window Area:", windowAreaM2Total.toFixed(2), "m²");
  console.log("  Total Envelope Area:", totalEnvelopeArea.toFixed(2), "m²");
  console.log("  Applied Opaque U-Value:", opaqueUValue.toFixed(4), "W/m²K");
  console.log("  Window HD:", windowHdWPerK.toFixed(3), "W/K");

  const monthlyResults: MonthlyEnergyBalance[] = [];
  let totalAnnualKwh = 0;

  for (let m = 0; m < 12; m++) {
    const days = DAYS_PER_MONTH[m]!;
    const hoursInMonth = days * HOURS_PER_DAY;

    const climate = await fetchClimateMonthlyRow(profile.climateZoneId, m, db);
    const avgTout = climate ? climate.avgTout : 0;
    const deltaT = profile.indoorTin - avgTout;

    if (deltaT <= 0) {
      // No heating required this month
      monthlyResults.push({
        monthIndex: m,
        daysInMonth: days,
        avgToutC: avgTout,
        deltaTK: deltaT,
        transmissionLossKwh: 0,
        ventilationLossKwh: 0,
        totalLossKwh: 0,
        solarGainKwh: 0,
        internalGainKwh: 0,
        totalGainKwh: 0,
        gainToLossRatio: 0,
        utilizationFactor: 0,
        netHeatingDemandKwh: 0,
      });
      continue;
    }

    // --- Transmission losses (procedural geometry) ---
    // Each envelope component uses the opaque assembly U-value.
    // Floor heat loss is reduced by the ISO 13790 §7.2.1 ground factor b = 0.6.
    const wallLossWh    = opaqueUValue * netWallArea * deltaT * hoursInMonth;
    const roofLossWh    = opaqueUValue * roofArea    * deltaT * hoursInMonth;
    const floorLossWh   = opaqueUValue * floorArea   * GROUND_REDUCTION_FACTOR * deltaT * hoursInMonth;
    const windowLossWh  = windowHdWPerK              * deltaT * hoursInMonth;
    const transmissionLossKwh = (wallLossWh + roofLossWh + floorLossWh + windowLossWh) / WH_PER_KWH;

    // --- Ventilation losses ---
    const ventilationLossWh = hvWPerK * deltaT * hoursInMonth;
    const ventilationLossKwh = ventilationLossWh / WH_PER_KWH;

    const totalLossKwh = transmissionLossKwh + ventilationLossKwh;

    // --- Solar gains (windows only) ---
    const shadingMultiplier = 1 - Math.max(0, Math.min(100, shadingFactorPct)) / 100;
    let solarGainWh = 0;
    for (const wp of windowParts) {
      if (!wp.windowTypologyId || !climate) continue;
      const typology = await fetchWindowTypology(wp.windowTypologyId, db);
      if (!typology) continue;
      const iIncident = resolveIncidentIrradiance(
        climate,
        wp.orientationDeg ?? 180, // default south if not specified
        false
      );
      const { qSolarW } = calculateSolarHeatGain(wp.areaM2, typology, iIncident);
      solarGainWh += qSolarW * hoursInMonth * shadingMultiplier;
    }
    const solarGainKwh = solarGainWh / WH_PER_KWH;

    // --- Internal gains ---
    // Fall back to the ISO 13790 standard 2.1 W/m² when the project row has no value set.
    const effectiveIhgWPerM2 =
      profile.internalHeatGainsWPerM2 > 0
        ? profile.internalHeatGainsWPerM2
        : INTERNAL_HEAT_GAIN_W_M2;
    const internalGainWh = calculateInternalGains(
      profile.treatedFloorAreaM2,
      effectiveIhgWPerM2,
      days
    );
    const internalGainKwh = internalGainWh / WH_PER_KWH;

    const totalGainKwh = solarGainKwh + internalGainKwh;

    // --- Utilization factor ---
    const gamma = totalLossKwh > 0 ? totalGainKwh / totalLossKwh : 0;
    const eta = calculateMonthlyUtilizationFactor(gamma);

    // --- Net monthly heating demand ---
    const netKwh = Math.max(0, totalLossKwh - eta * totalGainKwh);
    totalAnnualKwh += netKwh;

    monthlyResults.push({
      monthIndex: m,
      daysInMonth: days,
      avgToutC: avgTout,
      deltaTK: deltaT,
      transmissionLossKwh,
      ventilationLossKwh,
      totalLossKwh,
      solarGainKwh,
      internalGainKwh,
      totalGainKwh,
      gainToLossRatio: gamma,
      utilizationFactor: eta,
      netHeatingDemandKwh: netKwh,
    });
  }

  // Specific demand (kWh/m²·a): divide absolute annual total by TFA exactly once.
  const specificDemandKwhPerM2a = totalAnnualKwh / profile.treatedFloorAreaM2;

  return {
    projectId,
    annualDemandKwh: totalAnnualKwh,
    specificDemandKwhPerM2a,
    meetsPassiveHouseStandard:
      specificDemandKwhPerM2a <= PASSIVE_HOUSE_HEATING_DEMAND_THRESHOLD_KWH_M2A,
    months: monthlyResults,
  };
}

/**
 * ISO 13790 monthly cooling utilization factor ηc(λ, a).
 *
 * The cooling factor uses the inverted ratio λ = QLoss / QGain
 * (heat that naturally escapes relative to heat that enters).
 *
 *   a  = 1 + τ/15
 *   if λ ≠ 1:  ηc = (1 − λ^a) / (1 − λ^(a+1))
 *   if λ = 1:  ηc = a / (a + 1)
 */
export function calculateCoolingUtilizationFactor(
  lossToGainRatio: number,
  thermalTimeConstantHours = 50
): number {
  if (lossToGainRatio < 0) return 1;
  const a = 1 + thermalTimeConstantHours / 15;
  if (Math.abs(lossToGainRatio - 1) < 1e-6) {
    return a / (a + 1);
  }
  const lambda = lossToGainRatio;
  return (1 - Math.pow(lambda, a)) / (1 - Math.pow(lambda, a + 1));
}

/**
 * Calculates the Annual Space Cooling Demand (kWh/m²·a) for a project
 * using the ISO 13790 monthly method (inverted for cooling).
 *
 * When `ach50` is supplied the effective infiltration ACH is derived via the
 * Passivhaus rule of thumb (n50 / 20) and combined with the hygienic ACH:
 *   n_eff = max(ach50 / 20, project.ventilationAch)
 *
 * When `mvhrEfficiency` is supplied it overrides the project's hrv_efficiency.
 *
 * A month contributes cooling demand only when avg_tout > coolingSetpointC.
 * Net monthly cooling demand = QGain − (ηc · QLoss).
 */
export async function calculateAnnualCoolingDemand(
  projectId: number,
  db: DatabaseClient,
  shadingFactorPct = 0,
  ach50?: number,
  mvhrEfficiency?: number
): Promise<AnnualCoolingDemandResult> {
  const profile = await fetchProjectEnergyProfile(projectId, db);

  if (!profile.climateZoneId) {
    throw new Error(
      `Project ${projectId} has no climate_zone_id. Assign a climate zone before running the annual balance.`
    );
  }

  const nEff =
    ach50 != null
      ? Math.max(ach50 / 20, profile.ventilationAch)
      : profile.ventilationAch;
  const effectiveMvhr = mvhrEfficiency ?? profile.hrvEfficiency;

  const hvWPerK = calculateVentilationLossCoefficient(
    profile.interiorVolumeM3,
    nEff,
    effectiveMvhr
  );

  const windowParts = await fetchWindowParts(projectId, db);

  // ── Procedural shoebox geometry (Fix 1, cooling path) ─────────────────────
  const coolingAssumedHeight = profile.interiorVolumeM3 / profile.treatedFloorAreaM2;
  const coolingAssumedSideLength = Math.sqrt(profile.treatedFloorAreaM2);
  const coolingRoofArea = profile.treatedFloorAreaM2;
  const coolingFloorArea = profile.treatedFloorAreaM2;
  const coolingWindowAreaM2Total = windowParts.reduce((sum, wp) => sum + wp.areaM2, 0);
  const coolingGrossWallArea = coolingAssumedSideLength * 4 * coolingAssumedHeight;
  const coolingNetWallArea = Math.max(0, coolingGrossWallArea - coolingWindowAreaM2Total);
  const coolingTotalEnvelopeArea =
    coolingRoofArea + coolingFloorArea + coolingNetWallArea + coolingWindowAreaM2Total;

  // ── Opaque assembly U-value (Fix 2, cooling path) ─────────────────────────
  const COOLING_PASSIVHAUS_U_CAP_W_M2K = 0.15;
  let coolingOpaqueUValue = COOLING_PASSIVHAUS_U_CAP_W_M2K;
  const coolingFirstOpaquePartRow = await db.get<{ id: number }>(
    `SELECT id FROM construction_parts
     WHERE project_id = ? AND window_typology_id IS NULL
     ORDER BY id ASC LIMIT 1`,
    [projectId]
  );
  if (coolingFirstOpaquePartRow) {
    const coolingOpaquePerf = await calculatePartPerformance(coolingFirstOpaquePartRow.id, db);
    coolingOpaqueUValue = coolingOpaquePerf.uValue;
  }

  // ── Window HD for natural cooling (W/K) ──────────────────────────────────
  let coolingWindowHdWPerK = 0;
  for (const wp of windowParts) {
    if (!wp.windowTypologyId) continue;
    const typology = await fetchWindowTypology(wp.windowTypologyId, db);
    if (!typology) continue;
    const lSpacerM = 4 * Math.sqrt(wp.areaM2);
    const uw =
      (1 - typology.frameFraction) * typology.uGlazing +
      typology.frameFraction * typology.uFrame +
      (typology.psiSpacer * lSpacerM) / wp.areaM2;
    coolingWindowHdWPerK += uw * wp.areaM2;
  }

  // ── Diagnostic audit log ─────────────────────────────────────────────────
  console.log("📐 ENVELOPE AUDIT (cooling):");
  console.log("  Net Wall Area:", coolingNetWallArea.toFixed(2), "m²");
  console.log("  Roof Area:", coolingRoofArea.toFixed(2), "m²");
  console.log("  Floor Area:", coolingFloorArea.toFixed(2), "m²");
  console.log("  Window Area:", coolingWindowAreaM2Total.toFixed(2), "m²");
  console.log("  Total Envelope Area:", coolingTotalEnvelopeArea.toFixed(2), "m²");
  console.log("  Applied Opaque U-Value:", coolingOpaqueUValue.toFixed(4), "W/m²K");
  console.log("  Window HD:", coolingWindowHdWPerK.toFixed(3), "W/K");

  const monthlyResults: MonthlyCoolingBalance[] = [];
  let totalAnnualKwh = 0;

  for (let m = 0; m < 12; m++) {
    const days = DAYS_PER_MONTH[m]!;
    const hoursInMonth = days * HOURS_PER_DAY;

    const climate = await fetchClimateMonthlyRow(profile.climateZoneId, m, db);
    const avgTout = climate ? climate.avgTout : 0;
    const deltaTCooling = avgTout - profile.coolingSetpointC;

    if (deltaTCooling <= 0) {
      // No cooling required this month
      monthlyResults.push({
        monthIndex: m,
        daysInMonth: days,
        avgToutC: avgTout,
        deltaTCoolingK: deltaTCooling,
        transmissionLossKwh: 0,
        ventilationLossKwh: 0,
        totalLossKwh: 0,
        solarGainKwh: 0,
        internalGainKwh: 0,
        totalGainKwh: 0,
        lossToGainRatio: 0,
        coolingUtilizationFactor: 0,
        netCoolingDemandKwh: 0,
      });
      continue;
    }

    // --- Natural cooling via transmission (heat escaping through envelope) ---
    // Uses procedural shoebox geometry; floor reduction factor b=0.6 also applies
    // in summer because the ground provides a cooler heat sink.
    const coolingWallLossWh   = coolingOpaqueUValue * coolingNetWallArea * deltaTCooling * hoursInMonth;
    const coolingRoofLossWh   = coolingOpaqueUValue * coolingRoofArea    * deltaTCooling * hoursInMonth;
    const coolingFloorLossWh  = coolingOpaqueUValue * coolingFloorArea   * GROUND_REDUCTION_FACTOR * deltaTCooling * hoursInMonth;
    const coolingWindowLossWh = coolingWindowHdWPerK                     * deltaTCooling * hoursInMonth;
    const transmissionLossKwh =
      (coolingWallLossWh + coolingRoofLossWh + coolingFloorLossWh + coolingWindowLossWh) / WH_PER_KWH;

    // --- Natural cooling via ventilation ---
    const ventilationLossKwh = (hvWPerK * deltaTCooling * hoursInMonth) / WH_PER_KWH;

    const totalLossKwh = transmissionLossKwh + ventilationLossKwh;

    // --- Solar gains (windows only) ---
    const shadingMultiplier = 1 - Math.max(0, Math.min(100, shadingFactorPct)) / 100;
    let solarGainWh = 0;
    for (const wp of windowParts) {
      if (!wp.windowTypologyId || !climate) continue;
      const typology = await fetchWindowTypology(wp.windowTypologyId, db);
      if (!typology) continue;
      const iIncident = resolveIncidentIrradiance(
        climate,
        wp.orientationDeg ?? 180,
        false
      );
      const { qSolarW } = calculateSolarHeatGain(wp.areaM2, typology, iIncident);
      solarGainWh += qSolarW * hoursInMonth * shadingMultiplier;
    }
    const solarGainKwh = solarGainWh / WH_PER_KWH;

    // --- Internal gains (IHG adds heat — increases cooling load) ---
    // Fall back to the ISO 13790 standard 2.1 W/m² when the project row has no value set.
    const effectiveIhgWPerM2 =
      profile.internalHeatGainsWPerM2 > 0
        ? profile.internalHeatGainsWPerM2
        : INTERNAL_HEAT_GAIN_W_M2;
    const internalGainWh = calculateInternalGains(
      profile.treatedFloorAreaM2,
      effectiveIhgWPerM2,
      days
    );
    const internalGainKwh = internalGainWh / WH_PER_KWH;

    const totalGainKwh = solarGainKwh + internalGainKwh;

    // --- Cooling utilization factor ---
    const lambda = totalGainKwh > 0 ? totalLossKwh / totalGainKwh : 0;
    const etaC = calculateCoolingUtilizationFactor(lambda);

    // --- Net monthly cooling demand ---
    const netKwh = Math.max(0, totalGainKwh - etaC * totalLossKwh);
    totalAnnualKwh += netKwh;

    monthlyResults.push({
      monthIndex: m,
      daysInMonth: days,
      avgToutC: avgTout,
      deltaTCoolingK: deltaTCooling,
      transmissionLossKwh,
      ventilationLossKwh,
      totalLossKwh,
      solarGainKwh,
      internalGainKwh,
      totalGainKwh,
      lossToGainRatio: lambda,
      coolingUtilizationFactor: etaC,
      netCoolingDemandKwh: netKwh,
    });
  }

  const specificDemandKwhPerM2a = totalAnnualKwh / profile.treatedFloorAreaM2;

  return {
    projectId,
    annualDemandKwh: totalAnnualKwh,
    specificDemandKwhPerM2a,
    meetsPassiveHouseStandard:
      specificDemandKwhPerM2a <= PASSIVE_HOUSE_COOLING_DEMAND_THRESHOLD_KWH_M2A,
    months: monthlyResults,
  };
}

/**
 * Runs the full annual energy balance for a project — both heating and cooling —
 * and returns a combined result including the composite specific total demand.
 *
 * Optional `ach50` and `mvhrEfficiency` override the ventilation parameters
 * stored on the project row (see `calculateAnnualHeatingDemand` for details).
 */
export async function calculateProjectEnergyBalance(
  projectId: number,
  db: DatabaseClient,
  shadingFactorPct = 0,
  ach50?: number,
  mvhrEfficiency?: number
): Promise<AnnualEnergyBalanceResult> {
  const [heating, cooling] = await Promise.all([
    calculateAnnualHeatingDemand(projectId, db, shadingFactorPct, ach50, mvhrEfficiency),
    calculateAnnualCoolingDemand(projectId, db, shadingFactorPct, ach50, mvhrEfficiency),
  ]);
  const specificTotal =
    heating.specificDemandKwhPerM2a + cooling.specificDemandKwhPerM2a;
  return {
    projectId,
    heating,
    cooling,
    specificTotalDemandKwhPerM2a: specificTotal,
    meetsPassiveHouseStandard:
      heating.meetsPassiveHouseStandard && cooling.meetsPassiveHouseStandard,
  };
}
