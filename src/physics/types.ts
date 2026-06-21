export interface DatabaseClient {
  get<T>(sql: string, params?: unknown[]): Promise<T | undefined>;
  all<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface LayerThermalRow {
  order_index: number;
  thickness_m: number;
  lambda_w_mk: number;
  density_kg_m3: number;
  specific_heat_j_kgk: number;
  material_name: string;
  /** Vapor diffusion resistance factor μ; null defaults to 1 in Glaser analysis. */
  vapor_diffusion_resistance_mu: number | null;
}

export interface PartPerformance {
  rt: number;
  uValue: number;
  r_si: number;
  r_se: number;
  rLayers: number;
}

export interface TemperatureProfileResult {
  temperatures: number[];
  rt: number;
}

/**
 * A single interface inside the wall assembly where T_interface < T_dewpoint.
 * marginC is negative — its absolute value tells you how far below dew point.
 */
export interface RiskZone {
  /** Index into the temperatures array (1 = inner surface, 2+ = layer interfaces). */
  interfaceIndex: number;
  /** Actual temperature at this interface (°C). */
  temperatureC: number;
  /** Indoor dew point used for comparison (°C). */
  dewPointC: number;
  /** temperatureC − dewPointC. Negative means condensation risk. */
  marginC: number;
}

export interface GlaserInterfaceNode {
  interfaceIndex: number;
  label: string;
  cumulativeThicknessMm: number;
  temperatureC: number;
  vaporPressurePa: number;
  saturationPressurePa: number;
  sdCumulativeM: number;
  hasCondensationRisk: boolean;
}

export interface GlaserResult {
  pInPa: number;
  pOutPa: number;
  totalSdM: number;
  nodes: GlaserInterfaceNode[];
  isHygieneSafe: boolean;
  riskZones: GlaserInterfaceNode[];
}

export interface DewPointCheckResult {
  /** Dew point of indoor air calculated from T_in and indoor RH (°C). */
  dewPointC: number;
  /** Interfaces where T_interface < dew point (supplementary diagnostic). */
  riskZones: RiskZone[];
}

export interface HygieneResult extends DewPointCheckResult {
  /** EN ISO 13788 Glaser vapor-pressure analysis. */
  glaser: GlaserResult;
  /** True when Glaser analysis finds no condensation risk. */
  isHygieneSafe: boolean;
}

export interface WinterHealthResult {
  rt: number;
  rtWithinBand: boolean;
  innerSurfaceTemp: number;
  comfortCheck: boolean;
  /** Indoor dew point and interstitial condensation risk across every interface. */
  hygiene: HygieneResult;
  /** True only when rtWithinBand, comfortCheck, AND isHygieneSafe are all true. */
  compliant: boolean;
}

export interface HeatAccumulationResult {
  mainInsulationOrderIndex: number;
  qTotalJPerM2: number;
}

export interface ThermalLagResult {
  qJPerM2: number;
  heatFluxWPerM2: number;
  tauHours: number;
}

export interface SummerHealthResult {
  thermalLagHours: number;
  lagCompliant: boolean;
  heatAccumulationJPerM2K: number;
  massCompliant: boolean;
  isInsulationOptimized: boolean;
  compliant: boolean;
}

export interface FullYearPartStatus {
  winter: WinterHealthResult;
  summer: SummerHealthResult;
  fullYearCompliant: boolean;
}

export interface ProjectPartLossBreakdown {
  partId: number;
  partName: string;
  areaM2: number;
  uValue: number;
  /** H_opaque = Area * U (W/K) */
  hdOpaqueWPerK: number;
  /** H_bridge = Σ(l * psi) (W/K) */
  hdBridgeWPerK: number;
  /** H_D = H_opaque + H_bridge (W/K) */
  hdTotalWPerK: number;
  /** Ū = H_D / Area (W/(m².K)) */
  effectiveUValue: number | null;
  areaLossW: number;
  bridgeLossW: number;
  totalPartLossW: number;
}

export interface ProjectTotalLossResult {
  /** Building total H_D coefficient (W/K) */
  totalHdWPerK: number;
  /** Building average Ū = total H_D / total area (W/(m².K)) */
  averageEffectiveUValue: number | null;
  totalAreaM2: number;
  totalWatts: number;
  totalWattsAbs: number;
  parts: ProjectPartLossBreakdown[];
}

export interface TemperatureProfileChartNode {
  /** Cumulative physical depth from indoor side (mm). Primary chart x-axis. */
  cumulativeThicknessMm: number;
  /** @deprecated Legacy thermal-resistance x-axis; kept for backward compatibility. */
  cumulativeR?: number;
  /** Stable categorical position for equidistant chart rendering. */
  nodeIndex?: number;
  interfaceTemperature: number;
  indoorDewPoint: number;
  comfortThreshold: number;
  /** Human-readable label for this node (e.g. "Indoor air", "Inner surface (Rsi)"). */
  label: string;
  /** Explicit interface name for chart category axis and tooltips. */
  interfaceName: string;
  /** Thermal resistance segment ending at this node (m²·K/W); 0 for air nodes. */
  layerResistanceM2K?: number;
  /** Physical thickness of the layer ending at this node (mm). Null for air/surface-only nodes. */
  thicknessMm: number | null;
  /** Glaser vapor partial pressure at this interface (Pa). */
  vaporPressurePa?: number;
  /** Glaser saturation vapor pressure at interface temperature (Pa). */
  saturationPressurePa?: number;
  /**
   * Local dew point temperature at this interface (°C), computed by inverting
   * the Magnus formula on the local Glaser vapor pressure p_v.
   * Varies through the wall because p_v drops across materials with differing μ.
   */
  dewPointTemp?: number;
}

export interface WallSectionLayer {
  layerId: number;
  materialName: string;
  thicknessMm: number;
  colorHex: string | null;
  orderIndex: number;
}

/** Row returned by a window_typologies query. */
export interface WindowTypologyRow {
  id: number;
  name: string;
  uGlazing: number;
  uFrame: number;
  psiSpacer: number;
  gValue: number;
  frameFraction: number;
}

/** Monthly climate row from climate_monthly_data joined with climate_zones. */
export interface ClimateMonthlyRow {
  climateZoneId: number;
  monthIndex: number;
  avgTout: number;
  irradianceNorth: number;
  irradianceEast: number;
  irradianceSouth: number;
  irradianceWest: number;
  irradianceHorizontal: number;
}

/** Result of the composite window U-value calculation. */
export interface WindowPerformance {
  /** Composite whole-window U-value (W/m²·K). */
  uw: number;
  /** Spacer perimeter length used (m). */
  lSpacerM: number;
}

/** Result of the solar heat gain calculation for a part. */
export interface SolarHeatGainResult {
  /** Incident solar irradiance on the facade (W/m²). */
  iIncidentWPerM2: number;
  /** Net instantaneous solar power entering through the window (W). */
  qSolarW: number;
  /** True when the part is opaque (qSolarW will be 0). */
  isOpaque: boolean;
}

/** Project-level inputs needed for the annual energy balance calculation. */
export interface ProjectEnergyProfile {
  projectId: number;
  climateZoneId: number | null;
  treatedFloorAreaM2: number;
  interiorVolumeM3: number;
  ventilationAch: number;
  hrvEfficiency: number;
  internalHeatGainsWPerM2: number;
  indoorTin: number;
  indoorRhPct: number;
  coolingSetpointC: number;
}

/** Result for a single calendar month in the energy balance. */
export interface MonthlyEnergyBalance {
  monthIndex: number;
  daysInMonth: number;
  avgToutC: number;
  deltaTK: number;
  transmissionLossKwh: number;
  ventilationLossKwh: number;
  totalLossKwh: number;
  solarGainKwh: number;
  internalGainKwh: number;
  totalGainKwh: number;
  gainToLossRatio: number;
  utilizationFactor: number;
  netHeatingDemandKwh: number;
}

/** Final result of calculateAnnualHeatingDemand. */
export interface AnnualHeatingDemandResult {
  projectId: number;
  annualDemandKwh: number;
  /** Specific annual heating demand — the primary Passive House metric. */
  specificDemandKwhPerM2a: number;
  /** Passive House threshold: ≤ 15 kWh/m²a. */
  meetsPassiveHouseStandard: boolean;
  months: MonthlyEnergyBalance[];
}

/** Result for a single calendar month in the cooling energy balance. */
export interface MonthlyCoolingBalance {
  monthIndex: number;
  daysInMonth: number;
  avgToutC: number;
  deltaTCoolingK: number;
  transmissionLossKwh: number;
  ventilationLossKwh: number;
  totalLossKwh: number;
  solarGainKwh: number;
  internalGainKwh: number;
  totalGainKwh: number;
  lossToGainRatio: number;
  coolingUtilizationFactor: number;
  netCoolingDemandKwh: number;
}

/** Final result of calculateAnnualCoolingDemand. */
export interface AnnualCoolingDemandResult {
  projectId: number;
  annualDemandKwh: number;
  /** Specific annual cooling demand (kWh/m²·a). */
  specificDemandKwhPerM2a: number;
  /** Passive House cooling threshold: ≤ 15 kWh/m²·a. */
  meetsPassiveHouseStandard: boolean;
  months: MonthlyCoolingBalance[];
}

/**
 * Combined annual energy balance result containing both heating and cooling
 * demands and a composite primary energy indicator.
 */
export interface AnnualEnergyBalanceResult {
  projectId: number;
  heating: AnnualHeatingDemandResult;
  cooling: AnnualCoolingDemandResult;
  /**
   * Simple sum of specific heating + cooling demand (kWh/m²·a).
   * Useful as a first-pass primary energy proxy.
   */
  specificTotalDemandKwhPerM2a: number;
  meetsPassiveHouseStandard: boolean;
}
