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

/**
 * Orientation convention: 0° = North, 90° = East, 180° = South, 270° = West.
 * Used by the trigonometric directional irradiance interpolation engine.
 */
export const ORIENTATION_NORTH_DEG = 0;
