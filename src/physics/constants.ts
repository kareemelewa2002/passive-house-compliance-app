/** Vertical wall surface resistances (EN ISO 6946 style), m²·K/W */
export const R_SI_WALL_VERTICAL = 0.13;
export const R_SE_WALL_VERTICAL = 0.04;

/** Passive House–style opaque-element resistance target band (m²·K/W) */
export const PASSIVE_RT_MIN = 10.0;
export const PASSIVE_RT_MAX = 12.0;

/** Inner surface comfort limit to limit cold radiation discomfort (°C) */
export const INNER_SURFACE_COMFORT_MIN_C = 17;

/** Summer thermal lag criterion (hours) */
export const SUMMER_LAG_MIN_HOURS = 10;

/** Summer mass criterion for inner-side mass (J/m².K) */
export const SUMMER_MASS_MIN_J_PER_M2K = 60_000;

/**
 * Practical threshold for "structural mass" layers.
 * Used for insulation placement heuristic.
 */
export const STRUCTURAL_MASS_DENSITY_THRESHOLD_KG_M3 = 800;

/**
 * ΔT used to express heat accumulation per Kelvin (J/m²·K).
 * Multiplying Q = ρ·c·d·ΔT by ΔT = 1 K normalizes the result to a per-K basis.
 */
export const HEAT_ACCUMULATION_PER_K_DELTA_T = 1;

/** Seconds in one hour, used to convert q-derived τ from seconds to hours. */
export const SECONDS_PER_HOUR = 3600;

/**
 * Floating-point tolerance for verifying that the temperature profile
 * exits at exactly T_out after summing all proportional drops.
 */
export const TEMPERATURE_PROFILE_TOLERANCE_C = 1e-6;

// ---------------------------------------------------------------------------
// Magnus–Tetens formula: P_sat = 610.94 * exp(a * T / (T + b))
// Coefficients from the improved Magnus formula (Alduchov & Eskridge 1996).
// Valid range: −40 °C to +60 °C.
// ---------------------------------------------------------------------------

/** Magnus coefficient a — dimensionless. */
export const MAGNUS_A = 17.625;

/** Magnus coefficient b — units: °C. */
export const MAGNUS_B = 243.04;

/** Base saturation vapor pressure at 0 °C (Pa). */
export const MAGNUS_BASE_PA = 610.94;

/** Default indoor relative humidity (%) used when no project value is set. */
export const DEFAULT_INDOOR_RH_PCT = 50.0;

/** Winter outdoor relative humidity for Glaser boundary (EN ISO 13788). */
export const OUTDOOR_RH_WINTER = 0.8;

// ---------------------------------------------------------------------------
// Glaser (EN ISO 13788) Magnus–Tetens: P_sat = 610.5 * exp(a * T / (T + b))
// ---------------------------------------------------------------------------

/** Glaser Magnus coefficient a — dimensionless. */
export const GLASER_MAGNUS_A = 17.27;

/** Glaser Magnus coefficient b — units: °C. */
export const GLASER_MAGNUS_B = 237.3;

/** Glaser base saturation vapor pressure at 0 °C (Pa). */
export const GLASER_MAGNUS_BASE_PA = 610.5;

/**
 * Orientation convention: 0° = North, 90° = East, 180° = South, 270° = West.
 * Used by the trigonometric directional irradiance interpolation engine.
 */
export const ORIENTATION_NORTH_DEG = 0;

// ---------------------------------------------------------------------------
// Annual Energy Balance — EN ISO 13790 constants
// ---------------------------------------------------------------------------

/** Air volumetric heat capacity (J/m³·K). Equal to AIR_HEAT_CAPACITY_WH_M3K × 3600. */
export const AIR_HEAT_CAPACITY_J_M3K = 1200;

/** Air volumetric heat capacity (Wh/m³·K). Used in ventilation loss: Hv = V·n·0.33·(1−ηHRV). */
export const AIR_HEAT_CAPACITY_WH_M3K = 0.33;

/** Indoor reference temperature for heating season calculations (°C). */
export const HEATING_REFERENCE_TEMP_C = 20.0;

/** Passive House specific heating demand threshold (kWh/m²·a). */
export const PASSIVE_HOUSE_HEATING_DEMAND_THRESHOLD_KWH_M2A = 15.0;

/**
 * Standard days per month (non-leap year).
 * Index 0 = January, index 11 = December.
 */
export const DAYS_PER_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

/** Hours per day. */
export const HOURS_PER_DAY = 24;

/** Watt-hours per kilowatt-hour. */
export const WH_PER_KWH = 1000;

/** Default indoor cooling setpoint temperature (°C). */
export const COOLING_SETPOINT_C = 25.0;

/** Passive House specific cooling demand threshold (kWh/m²·a). */
export const PASSIVE_HOUSE_COOLING_DEMAND_THRESHOLD_KWH_M2A = 15.0;

/**
 * EN ISO 13790 §9: Standard combined internal heat gains from occupants and
 * appliances (W per m² of treated floor area). Used as a fallback default when
 * the project record has internal_heat_gains_w_m2 = 0.
 */
export const INTERNAL_HEAT_GAIN_W_M2 = 2.1;

/**
 * ISO 13790 §7.2.1: Reduction factor b for floor-to-ground transmission.
 * Accounts for the lower effective temperature difference between the heated
 * space and the ground compared to the external air.
 */
export const GROUND_REDUCTION_FACTOR = 0.6;
