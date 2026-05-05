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
