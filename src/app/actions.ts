"use server";

import {
  calculatePartPerformance,
  calculateProjectEnergyBalance,
  fetchClimateMonthlyRow,
  getSummerHealth,
  getTemperatureProfileChartData,
  getWinterHealth,
  PASSIVE_HOUSE_COOLING_DEMAND_THRESHOLD_KWH_M2A,
  PASSIVE_HOUSE_HEATING_DEMAND_THRESHOLD_KWH_M2A,
} from "../physics/index";
import { R_SE_WALL_VERTICAL, SUMMER_LAG_MIN_HOURS, SUMMER_MASS_MIN_J_PER_M2K } from "../physics/constants";
import {
  applySimulationProjectUpdate,
  fetchClimateDesignTemps,
  fetchClimateZones,
  fetchFirstOpaquePartWithLayers,
  fetchMaterials,
  fetchWindowTypologies,
  getDb,
  replaceOpaqueWallLayers,
} from "../lib/db";

export interface WallLayerPayload {
  materialId: number;
  thickness_mm: number;
  name?: string;
  materialName?: string;
}

export interface SimulationPayload {
  climateZoneId: number;
  selectedMonthIndex: number;
  treatedFloorAreaM2: number;
  interiorVolumeM3: number;
  orientationDeg: number;
  ventilationAch: number;
  hrvEfficiency: number;
  indoorRhPct: number;
  windowTypologyId?: number;
  windowAreaM2?: number;
  shadingFactorPct?: number;
  wallLayers: WallLayerPayload[];
  /** Blower-door airtightness at 50 Pa (ACH). Effective infiltration = ach50 / 20. */
  ach50?: number;
  /** MVHR heat-recovery efficiency (0–1). Overrides hrv_efficiency from the project row. */
  mvhrEfficiency?: number;
  /**
   * When true, R_se is set to 0 (m²K/W) instead of the standard 0.04 to model
   * severe microclimate / wind-driven rain exposure (EN ISO 6946 severe condition).
   */
  isSevereMicroclimate?: boolean;
}

export type CertificationLevel = "year-round" | "winter" | "summer" | "non-compliant";

export interface SimulationKpis {
  annualHeatingKwhPerM2a: number;
  annualCoolingKwhPerM2a: number;
  effectiveUValue: number | null;
  winterHygieneLabel: string;
  summerHealthLabel: string;
  thermalMassJPerM2K: number;
  thermalLagHours: number;
  heatingStatus: "pass" | "fail";
  coolingStatus: "pass" | "fail";
  uValueStatus: "pass" | "fail" | "neutral";
  winterHygieneStatus: "pass" | "fail";
  summerHealthStatus: "pass" | "fail";
  heatingReason: string;
  coolingReason: string;
  hygieneReason: string;
  summerReason: string;
  uValueReason: string;
  heatingDetailedReport: string[];
  coolingDetailedReport: string[];
  hygieneDetailedReport: string[];
  summerDetailedReport: string[];
  uValueDetailedReport: string[];
  heatingSuggestions?: string[];
  coolingSuggestions?: string[];
  hygieneSuggestions?: string[];
  summerSuggestions?: string[];
  certificationLevel: CertificationLevel;
  certificationTitle: string;
  certificationMessage: string;
}

export interface SimulationCompliance {
  rtWithinBand: boolean;
  innerSurfaceComfort: boolean;
  noCondensation: boolean;
  thermalLagCompliant: boolean;
  heatingCompliant: boolean;
  coolingCompliant: boolean;
}

export interface SimulationChartPoint {
  nodeIndex: number;
  interfaceName: string;
  cumulativeR?: number;
  cumulativeThicknessMm: number;
  temp: number;
  dewPoint: number;
  label: string;
  layerResistanceM2K: number;
  thicknessMm: number | null;
  vaporPressurePa?: number;
  saturationPressurePa?: number;
  /** Local dew point temperature (°C) derived from Magnus inversion of the per-interface Glaser vapor pressure. */
  dewPointTemp?: number;
}

export interface SimulationResult {
  kpis: SimulationKpis;
  chartData: SimulationChartPoint[];
  monthlyData: Array<{ month: string; heating: number; cooling: number }>;
  compliance: SimulationCompliance;
}

function validatePayload(payload: SimulationPayload): void {
  if (!Number.isInteger(payload.climateZoneId) || payload.climateZoneId <= 0) {
    throw new Error("Select a valid climate zone.");
  }
  if (
    !Number.isInteger(payload.selectedMonthIndex) ||
    payload.selectedMonthIndex < 0 ||
    payload.selectedMonthIndex > 11
  ) {
    throw new Error("Selected month must be between Jan (0) and Dec (11).");
  }
  if (!Number.isFinite(payload.treatedFloorAreaM2) || payload.treatedFloorAreaM2 <= 0) {
    throw new Error("Treated floor area must be greater than 0.");
  }
  if (!Number.isFinite(payload.interiorVolumeM3) || payload.interiorVolumeM3 <= 0) {
    throw new Error("Interior volume must be greater than 0.");
  }
  if (!Number.isFinite(payload.orientationDeg) || payload.orientationDeg < 0 || payload.orientationDeg >= 360) {
    throw new Error("Orientation must be between 0° and 359°.");
  }
  if (!Number.isFinite(payload.ventilationAch) || payload.ventilationAch <= 0) {
    throw new Error("ACH must be greater than 0.");
  }
  if (!Number.isFinite(payload.hrvEfficiency) || payload.hrvEfficiency < 0 || payload.hrvEfficiency > 1) {
    throw new Error("HRV efficiency must be between 0 and 1.");
  }
  if (!Number.isFinite(payload.indoorRhPct) || payload.indoorRhPct <= 0 || payload.indoorRhPct > 100) {
    throw new Error("Indoor RH must be between 0 and 100%.");
  }
  if (payload.windowTypologyId != null && (!Number.isInteger(payload.windowTypologyId) || payload.windowTypologyId <= 0)) {
    throw new Error("Select a valid window typology.");
  }
  if (payload.windowAreaM2 != null && (!Number.isFinite(payload.windowAreaM2) || payload.windowAreaM2 < 0)) {
    throw new Error("Window area must be 0 or greater.");
  }
  if (!Array.isArray(payload.wallLayers) || payload.wallLayers.length < 1) {
    throw new Error("Wall assembly must include at least one layer.");
  }
  for (const layer of payload.wallLayers) {
    if (!Number.isInteger(layer.materialId) || layer.materialId <= 0) {
      throw new Error("Each wall layer must reference a valid material.");
    }
    if (!Number.isFinite(layer.thickness_mm) || layer.thickness_mm <= 0) {
      throw new Error("Each wall layer thickness must be greater than 0 mm.");
    }
  }
}

async function validateWallLayerMaterials(wallLayers: WallLayerPayload[]): Promise<void> {
  const materials = await fetchMaterials();
  const materialNamesById = new Map(materials.map((material) => [material.id, material.name]));

  for (const layer of wallLayers) {
    if (materialNamesById.has(layer.materialId)) {
      continue;
    }
    const fallbackName = layer.materialName?.trim() || layer.name?.trim() || `ID ${layer.materialId}`;
    throw new Error(
      `Material '${fallbackName}' not found in database. Please select a valid material.`
    );
  }
}

export async function getClimateZonesAction(): Promise<Array<{ id: number; name: string }>> {
  return fetchClimateZones();
}

export async function getWindowTypologiesAction(): Promise<Array<{ id: number; name: string }>> {
  return fetchWindowTypologies();
}

export async function getMaterialsAction(): Promise<
  Array<{ id: number; name: string; color_hex: string | null }>
> {
  return fetchMaterials();
}

export async function fetchAllMaterialsAction(): Promise<
  Array<{
    id: number;
    name: string;
    type: string;
    costPerM3: number | null;
    carbonPerM3: number | null;
  }>
> {
  const db = getDb();
  return db.all<{
    id: number;
    name: string;
    type: string;
    costPerM3: number | null;
    carbonPerM3: number | null;
  }>(
    `SELECT
       id,
       name,
       cost_per_m3 AS costPerM3,
       embodied_carbon_kg_co2e_per_m3 AS carbonPerM3,
       CASE
         WHEN LOWER(name) LIKE '%wool%'
           OR LOWER(name) LIKE '%insulation%'
           OR LOWER(name) LIKE 'eps%'
           OR LOWER(name) LIKE 'xps%'
           OR LOWER(name) LIKE '%foam%'
           OR LOWER(name) LIKE '%cellulose%'
         THEN 'Insulation'
         WHEN LOWER(name) LIKE '%brick%'
           OR LOWER(name) LIKE '%concrete%'
           OR LOWER(name) LIKE '%aac%'
         THEN 'Masonry & Concrete'
         WHEN LOWER(name) LIKE '%timber%'
           OR LOWER(name) LIKE '%wood%'
           OR LOWER(name) LIKE '%osb%'
           OR LOWER(name) LIKE '%plywood%'
           OR LOWER(name) LIKE '%board%'
         THEN 'Wood & Boards'
         WHEN LOWER(name) LIKE '%plaster%'
           OR LOWER(name) LIKE '%gypsum%'
         THEN 'Plasters & Finishes'
         WHEN LOWER(name) LIKE '%membrane%'
           OR LOWER(name) LIKE '%vapor%'
         THEN 'Membranes'
         ELSE 'Other'
       END AS type
     FROM materials
     ORDER BY type ASC, name ASC`
  );
}

export async function runSimulationAction(
  payload: SimulationPayload
): Promise<SimulationResult> {
  validatePayload(payload);
  await validateWallLayerMaterials(payload.wallLayers);

  const db = getDb();
  applySimulationProjectUpdate({
    climateZoneId: payload.climateZoneId,
    treatedFloorAreaM2: payload.treatedFloorAreaM2,
    interiorVolumeM3: payload.interiorVolumeM3,
    ventilationAch: payload.ventilationAch,
    hrvEfficiency: payload.hrvEfficiency,
    indoorRhPct: payload.indoorRhPct,
    orientationDeg: payload.orientationDeg,
    windowTypologyId: payload.windowTypologyId,
    windowAreaM2: payload.windowAreaM2,
  });

  replaceOpaqueWallLayers(1, payload.wallLayers);

  const { designSummerTout } = await fetchClimateDesignTemps(payload.climateZoneId);
  const selectedMonthClimate = await fetchClimateMonthlyRow(
    payload.climateZoneId,
    payload.selectedMonthIndex,
    db
  );
  if (!selectedMonthClimate) {
    throw new Error(
      `Monthly climate data not found for zone ${payload.climateZoneId} and month index ${payload.selectedMonthIndex}.`
    );
  }
  const selectedMonthTout = selectedMonthClimate.avgTout;

  const partId = await fetchFirstOpaquePartWithLayers(1);
  const indoorTin = 20;
  const summerTin = 25;
  const rSe = payload.isSevereMicroclimate ? 0 : R_SE_WALL_VERTICAL;

  const [energyBalance, chartNodes, winterHealth, summerHealth, opaqueWall] =
    await Promise.all([
      calculateProjectEnergyBalance(1, db, payload.shadingFactorPct ?? 0, payload.ach50, payload.mvhrEfficiency),
      getTemperatureProfileChartData(
        partId,
        db,
        indoorTin,
        selectedMonthTout,
        payload.indoorRhPct,
        rSe
      ),
      getWinterHealth(
        partId,
        db,
        indoorTin,
        selectedMonthTout,
        payload.indoorRhPct,
        rSe
      ),
      getSummerHealth(partId, db, summerTin, designSummerTout),
      calculatePartPerformance(partId, db, rSe),
    ]);

  // Already kWh/m²·a from annual balance (one division by TFA there only).
  const heatingDemand = energyBalance.heating.specificDemandKwhPerM2a;
  const coolingDemand = energyBalance.cooling.specificDemandKwhPerM2a;
  // KPI: opaque wall U = 1/R_T (excludes windows and ψ-bridge area weighting).
  const effectiveU = opaqueWall.uValue;

  const winterHygieneLabel = winterHealth.hygiene.isHygieneSafe
    ? "PASS - No Condensation"
    : `FAIL - ${winterHealth.hygiene.glaser.riskZones.length} Glaser risk zone(s)`;

  const summerHealthLabel = summerHealth.compliant
    ? `PASS - Lag: ${summerHealth.thermalLagHours.toFixed(1)}h, Mass: ${(summerHealth.heatAccumulationJPerM2K / 1_000_000).toFixed(1)}M J/m²K`
    : `FAIL - Lag: ${summerHealth.thermalLagHours.toFixed(1)}h, Mass: ${(summerHealth.heatAccumulationJPerM2K / 1_000_000).toFixed(1)}M J/m²K`;

  const heatingReason =
    heatingDemand > PASSIVE_HOUSE_HEATING_DEMAND_THRESHOLD_KWH_M2A
      ? "Fails: High transmission losses."
      : heatingDemand === 0
        ? "Pass: Solar & internal gains fully offset losses."
        : "Pass: Heating demand remains within target.";
  const coolingReason =
    coolingDemand > PASSIVE_HOUSE_COOLING_DEMAND_THRESHOLD_KWH_M2A
      ? "Fails: High solar heat gain."
      : "Pass: Cooling demand remains within target.";
  const minInterfaceTemp = Math.min(
    ...chartNodes.map((node) => node.interfaceTemperature)
  );
  const dewPoint = chartNodes[0]?.indoorDewPoint;
  const glaser = winterHealth.hygiene.glaser;
  const isReverseVaporDrive = glaser.pOutPa > glaser.pInPa;
  const vaporDriveContext = isReverseVaporDrive
    ? "Summer reverse vapor drive (outside-to-inside moisture migration)."
    : "Winter vapor drive (inside-to-outside moisture migration).";
  const dewPointSupplementaryText = isReverseVaporDrive
    ? "Indoor dew point is supplementary in reverse-drive mode; interface Glaser pressure crossover remains the governing check."
    : "Indoor dew point is supplementary to the winter vapor-drive Glaser check.";
  const hygieneReason = winterHealth.hygiene.isHygieneSafe
    ? `Pass: Glaser analysis — ${glaser.riskZones.length} condensation interface(s); lowest T ${minInterfaceTemp.toFixed(1)}°C${dewPoint != null ? ` (dew point ${dewPoint.toFixed(1)}°C).` : "."}`
    : isReverseVaporDrive
      ? "Fail: Summer reverse vapor drive detected. Warm outdoor moisture is condensing on cooler interior layers."
      : `Fail: Glaser analysis — ${glaser.riskZones.length} condensation interface(s); lowest T ${minInterfaceTemp.toFixed(1)}°C${dewPoint != null ? ` (dew point ${dewPoint.toFixed(1)}°C).` : "."}`;
  const summerReason = summerHealth.compliant
    ? `Pass: Lag ${summerHealth.thermalLagHours.toFixed(1)} h and interior mass meet summer comfort criteria.`
    : `Fail: Lag ${summerHealth.thermalLagHours.toFixed(1)} h and/or interior mass fall short of summer criteria.`;
  const uValueReason =
    effectiveU == null
      ? "Neutral: Effective U-value unavailable."
      : effectiveU < 0.15
        ? "Pass: Effective U-value meets 0.15 W/m²K target."
        : "Fails: Effective U-value exceeds 0.15 W/m²K target.";

  const heatingTransmissionLossKwh = energyBalance.heating.months.reduce(
    (sum, month) => sum + month.transmissionLossKwh,
    0
  );
  const heatingVentilationLossKwh = energyBalance.heating.months.reduce(
    (sum, month) => sum + month.ventilationLossKwh,
    0
  );
  const heatingSolarGainKwh = energyBalance.heating.months.reduce(
    (sum, month) => sum + month.solarGainKwh,
    0
  );
  const heatingInternalGainKwh = energyBalance.heating.months.reduce(
    (sum, month) => sum + month.internalGainKwh,
    0
  );

  const coolingTransmissionLossKwh = energyBalance.cooling.months.reduce(
    (sum, month) => sum + month.transmissionLossKwh,
    0
  );
  const coolingVentilationLossKwh = energyBalance.cooling.months.reduce(
    (sum, month) => sum + month.ventilationLossKwh,
    0
  );
  const coolingSolarGainKwh = energyBalance.cooling.months.reduce(
    (sum, month) => sum + month.solarGainKwh,
    0
  );
  const coolingInternalGainKwh = energyBalance.cooling.months.reduce(
    (sum, month) => sum + month.internalGainKwh,
    0
  );

  const heatingDetailedReport = [
    `Treated floor area (TFA): ${payload.treatedFloorAreaM2.toFixed(2)} m².`,
    `Annual heating demand: ${energyBalance.heating.annualDemandKwh.toFixed(2)} kWh.`,
    `Specific heating demand: ${heatingDemand.toFixed(2)} kWh/m²a (target ≤ ${PASSIVE_HOUSE_HEATING_DEMAND_THRESHOLD_KWH_M2A.toFixed(1)}).`,
    `Transmission losses (annual sum): ${heatingTransmissionLossKwh.toFixed(2)} kWh.`,
    `Ventilation losses (annual sum): ${heatingVentilationLossKwh.toFixed(2)} kWh.`,
    `Solar + internal gains (annual sums): ${heatingSolarGainKwh.toFixed(2)} + ${heatingInternalGainKwh.toFixed(2)} kWh.`,
    "Peak-load/heating-power diagnostics are not exposed by current solver output.",
  ];

  const coolingDetailedReport = [
    `Treated floor area (TFA): ${payload.treatedFloorAreaM2.toFixed(2)} m².`,
    `Annual cooling demand: ${energyBalance.cooling.annualDemandKwh.toFixed(2)} kWh.`,
    `Specific cooling demand: ${coolingDemand.toFixed(2)} kWh/m²a (target ≤ ${PASSIVE_HOUSE_COOLING_DEMAND_THRESHOLD_KWH_M2A.toFixed(1)}).`,
    `Transmission heat rejection (annual sum): ${coolingTransmissionLossKwh.toFixed(2)} kWh.`,
    `Ventilation heat rejection (annual sum): ${coolingVentilationLossKwh.toFixed(2)} kWh.`,
    `Solar + internal gains (annual sums): ${coolingSolarGainKwh.toFixed(2)} + ${coolingInternalGainKwh.toFixed(2)} kWh.`,
    "Hourly overheating/peak cooling diagnostics are not exposed by current solver output.",
  ];

  const hygieneDetailedReport = [
    `Glaser p_in: ${glaser.pInPa.toFixed(1)} Pa; p_out: ${glaser.pOutPa.toFixed(1)} Pa.`,
    `Vapor-drive context: ${vaporDriveContext}`,
    `Total vapor diffusion thickness Sd: ${glaser.totalSdM.toFixed(4)} m.`,
    `Indoor dew point (supplementary): ${dewPoint != null ? `${dewPoint.toFixed(2)}°C` : "n/a"}. ${dewPointSupplementaryText}`,
    `Minimum interface temperature: ${Number.isFinite(minInterfaceTemp) ? `${minInterfaceTemp.toFixed(2)}°C` : "n/a"}.`,
    glaser.riskZones.length === 0
      ? "Glaser condensation risk interfaces: none."
      : `Glaser condensation risk interfaces: ${glaser.riskZones
          .map(
            (zone) =>
              `${zone.label} @ ${zone.cumulativeThicknessMm.toFixed(0)} mm (p=${zone.vaporPressurePa.toFixed(0)} Pa, p_sat=${zone.saturationPressurePa.toFixed(0)} Pa)`
          )
          .join("; ")}.`,
    `Hygiene status: ${winterHealth.hygiene.isHygieneSafe ? "PASS" : "FAIL"}.`,
  ];

  const summerDetailedReport = [
    `Thermal lag: ${summerHealth.thermalLagHours.toFixed(2)} h (target ≥ ${SUMMER_LAG_MIN_HOURS} h).`,
    `Heat accumulation (mass): ${summerHealth.heatAccumulationJPerM2K.toFixed(2)} J/m²K (target > ${SUMMER_MASS_MIN_J_PER_M2K.toLocaleString()} J/m²K).`,
    `Lag criterion: ${summerHealth.lagCompliant ? "PASS" : "FAIL"}.`,
    `Mass criterion: ${summerHealth.massCompliant ? "PASS" : "FAIL"}.`,
    `Insulation placement check: ${summerHealth.isInsulationOptimized ? "PASS" : "FAIL"}.`,
    `Overall summer health: ${summerHealth.compliant ? "PASS" : "FAIL"}.`,
  ];

  const uValueDetailedReport =
    effectiveU != null
      ? [
          `Opaque wall total resistance (R_total): ${opaqueWall.rt.toFixed(3)} m²K/W.`,
          `Computed opaque wall U-value: ${effectiveU.toFixed(3)} W/m²K.`,
          `Check: U = 1 / R_total = ${(1 / opaqueWall.rt).toFixed(3)} W/m²K.`,
          "This KPI is for the selected opaque wall only (not area-weighted project U).",
        ]
      : [
          "Opaque wall R_total is not exposed by current solver output.",
          "Opaque wall U-value is not exposed by current solver output.",
        ];

  const heatingFailed =
    heatingDemand > PASSIVE_HOUSE_HEATING_DEMAND_THRESHOLD_KWH_M2A;
  const coolingFailed =
    coolingDemand > PASSIVE_HOUSE_COOLING_DEMAND_THRESHOLD_KWH_M2A;
  const hygieneFailed = !winterHealth.hygiene.isHygieneSafe;
  const summerFailed = !summerHealth.compliant;

  const passesWinter = !heatingFailed;
  const passesSummer =
    !coolingFailed &&
    summerHealth.thermalLagHours >= 10 &&
    winterHealth.hygiene.isHygieneSafe;

  let certificationLevel: CertificationLevel;
  let certificationTitle: string;
  let certificationMessage: string;

  if (passesWinter && passesSummer) {
    certificationLevel = "year-round";
    certificationTitle = "True Year-Round Passivhaus";
    certificationMessage =
      "YES. This envelope complies with Passivhaus standards for both heating and cooling seasons.";
  } else if (passesWinter && !passesSummer) {
    certificationLevel = "winter";
    certificationTitle = "Seasonal: Winter-Only Passivhaus";
    certificationMessage =
      "PARTIAL. This envelope meets winter heating targets but fails summer overheating/health criteria.";
  } else if (!passesWinter && passesSummer) {
    certificationLevel = "summer";
    certificationTitle = "Seasonal: Summer-Only Passivhaus";
    certificationMessage =
      "PARTIAL. This envelope is optimized for summer cooling but fails winter heat retention targets.";
  } else {
    certificationLevel = "non-compliant";
    certificationTitle = "Non-Compliant";
    certificationMessage =
      "NO. This envelope fails both seasonal Passivhaus performance targets.";
  }

  const heatingSuggestions = heatingFailed
    ? heatingTransmissionLossKwh > heatingVentilationLossKwh
      ? [
          `Suggestion: Envelope bleed is too high. Increase primary insulation thickness or upgrade windows. Current Effective U-Value is ${
            effectiveU != null ? effectiveU.toFixed(2) : "n/a"
          }.`,
        ]
      : [
          `Suggestion: Ventilation losses dominate. Ensure HRV efficiency is >80% (Current: ${(
            payload.hrvEfficiency * 100
          ).toFixed(1)}%) and check building tightness.`,
        ]
    : undefined;

  const windowArea = payload.windowAreaM2 ?? 0;
  const coolingSolarDominated =
    coolingSolarGainKwh > coolingInternalGainKwh &&
    coolingSolarGainKwh > coolingTransmissionLossKwh + coolingVentilationLossKwh;
  const shadingPct = payload.shadingFactorPct ?? 0;
  const coolingSuggestions =
    coolingFailed && (windowArea > 20 || coolingSolarDominated)
      ? [
          `Suggestion: Massive solar heat gain detected. ${
            shadingPct < 50
              ? `Increase External Shading Factor above 50% (currently ${shadingPct.toFixed(0)}%) or r`
              : "R"
          }educe window area (Current: ${windowArea.toFixed(1)}m²) or shift orientation away from East/West.`,
        ]
      : undefined;

  const firstRiskZone = glaser.riskZones[0];
  const hygieneSuggestions =
    hygieneFailed && firstRiskZone
      ? [
          `Suggestion: Condensation detected at the ${firstRiskZone.label} interface. Install a high-resistance vapor barrier on the warm side of the insulation to block moisture diffusion.`,
        ]
      : undefined;

  const actualMassMJ = summerHealth.heatAccumulationJPerM2K / 1_000_000;
  const targetMassMJ = SUMMER_MASS_MIN_J_PER_M2K / 1_000_000;
  const summerSuggestions = summerFailed
    ? [
        `Suggestion: Insufficient thermal mass to buffer daytime heat. Consider swapping lightweight interior layers for high-density materials like concrete (Target mass > ${targetMassMJ.toFixed(2)} MJ/m²K, Current: ${actualMassMJ.toFixed(2)} MJ/m²K).`,
      ]
    : undefined;

  const kpis: SimulationKpis = {
    annualHeatingKwhPerM2a: heatingDemand,
    annualCoolingKwhPerM2a: coolingDemand,
    effectiveUValue: effectiveU,
    winterHygieneLabel,
    summerHealthLabel,
    thermalMassJPerM2K: summerHealth.heatAccumulationJPerM2K,
    thermalLagHours: summerHealth.thermalLagHours,
    heatingStatus: heatingFailed ? "fail" : "pass",
    coolingStatus: coolingFailed ? "fail" : "pass",
    uValueStatus:
      effectiveU != null && effectiveU < 0.15 ? "pass" : effectiveU != null ? "fail" : "neutral",
    winterHygieneStatus: winterHealth.hygiene.isHygieneSafe ? "pass" : "fail",
    summerHealthStatus: summerHealth.compliant ? "pass" : "fail",
    heatingReason,
    coolingReason,
    hygieneReason,
    summerReason,
    uValueReason,
    heatingDetailedReport,
    coolingDetailedReport,
    hygieneDetailedReport,
    summerDetailedReport,
    uValueDetailedReport,
    heatingSuggestions,
    coolingSuggestions,
    hygieneSuggestions,
    summerSuggestions,
    certificationLevel,
    certificationTitle,
    certificationMessage,
  };

  const chartData: SimulationChartPoint[] = chartNodes.map((node) => ({
    nodeIndex: node.nodeIndex ?? 0,
    interfaceName: node.interfaceName,
    cumulativeR: node.cumulativeR,
    cumulativeThicknessMm: node.cumulativeThicknessMm,
    temp: node.interfaceTemperature,
    dewPoint: node.indoorDewPoint,
    label: node.label,
    layerResistanceM2K: node.layerResistanceM2K ?? 0,
    thicknessMm: node.thicknessMm,
    vaporPressurePa: node.vaporPressurePa,
    saturationPressurePa: node.saturationPressurePa,
    dewPointTemp: node.dewPointTemp,
  }));

  const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const tfa = payload.treatedFloorAreaM2;
  const monthlyData = energyBalance.heating.months.map((month, index) => ({
    month: monthLabels[index] ?? `M${index + 1}`,
    // Per m² so bar totals match the annual specific-demand KPI (single /TFA in engine).
    heating: month.netHeatingDemandKwh / tfa,
    cooling: (energyBalance.cooling.months[index]?.netCoolingDemandKwh ?? 0) / tfa,
  }));

  const compliance: SimulationCompliance = {
    rtWithinBand: winterHealth.rtWithinBand,
    innerSurfaceComfort: winterHealth.comfortCheck,
    noCondensation: winterHealth.hygiene.isHygieneSafe,
    thermalLagCompliant: summerHealth.lagCompliant,
    heatingCompliant: energyBalance.heating.meetsPassiveHouseStandard,
    coolingCompliant: energyBalance.cooling.meetsPassiveHouseStandard,
  };

  return { kpis, chartData, monthlyData, compliance };
}
