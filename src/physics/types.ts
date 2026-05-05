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

export interface WinterHealthResult {
  rt: number;
  rtWithinBand: boolean;
  innerSurfaceTemp: number;
  comfortCheck: boolean;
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
