-- Passive House Checklist - Core Building Physics Schema

CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  lambda_w_mk REAL NOT NULL CHECK (lambda_w_mk > 0),
  density_kg_m3 REAL NOT NULL CHECK (density_kg_m3 > 0),
  specific_heat_j_kgk REAL NOT NULL CHECK (specific_heat_j_kgk > 0),
  -- Vapor diffusion resistance factor (dimensionless). NULL = unknown.
  -- Required for the future Glaser Method (EN ISO 13788) interstitial
  -- condensation analysis. μ = 1 means no resistance (e.g. mineral wool);
  -- higher values indicate stronger vapor barriers (e.g. PE foil μ ≈ 100 000).
  vapor_diffusion_resistance_mu REAL CHECK (
    vapor_diffusion_resistance_mu IS NULL
    OR vapor_diffusion_resistance_mu >= 1
  ),
  -- Hex color string (e.g. '#FFCC80') used for UI layer rendering. NULL = no color assigned.
  color_hex TEXT,
  -- Estimated material cost (USD/m³). NULL = not yet assigned.
  cost_per_m3 REAL DEFAULT NULL,
  -- Embodied carbon (kg CO₂e/m³). Negative values indicate carbon sequestration. NULL = not yet assigned.
  embodied_carbon_kg_co2e_per_m3 REAL DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  -- Indoor relative humidity (%) used for dew-point and condensation checks.
  -- Defaults to 50 % (typical temperate climate office/residential).
  indoor_rh_pct REAL NOT NULL DEFAULT 50.0 CHECK (
    indoor_rh_pct > 0 AND indoor_rh_pct <= 100
  )
);

CREATE TABLE IF NOT EXISTS construction_parts (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  surface_area_m2 REAL NOT NULL CHECK (surface_area_m2 > 0),
  orientation_deg REAL CHECK (
    orientation_deg IS NULL
    OR (orientation_deg >= 0 AND orientation_deg < 360)
  ),
  FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE,
  UNIQUE (project_id, name)
);

CREATE TABLE IF NOT EXISTS layers (
  id INTEGER PRIMARY KEY,
  part_id INTEGER NOT NULL,
  material_id INTEGER NOT NULL,
  thickness_m REAL NOT NULL CHECK (thickness_m > 0),
  order_index INTEGER NOT NULL CHECK (order_index >= 0),
  FOREIGN KEY (part_id) REFERENCES construction_parts (id) ON DELETE CASCADE,
  FOREIGN KEY (material_id) REFERENCES materials (id),
  UNIQUE (part_id, order_index)
);

CREATE TABLE IF NOT EXISTS thermal_bridges (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  linear_coefficient_psi REAL NOT NULL CHECK (linear_coefficient_psi >= 0)
);

CREATE TABLE IF NOT EXISTS part_thermal_bridges (
  id INTEGER PRIMARY KEY,
  part_id INTEGER NOT NULL,
  bridge_id INTEGER NOT NULL,
  length_m REAL NOT NULL CHECK (length_m >= 0),
  FOREIGN KEY (part_id) REFERENCES construction_parts (id) ON DELETE CASCADE,
  FOREIGN KEY (bridge_id) REFERENCES thermal_bridges (id) ON DELETE CASCADE,
  UNIQUE (part_id, bridge_id)
);

CREATE INDEX IF NOT EXISTS idx_layers_part_order
  ON layers (part_id, order_index);

CREATE INDEX IF NOT EXISTS idx_part_bridges_part
  ON part_thermal_bridges (part_id);

CREATE TABLE IF NOT EXISTS window_typologies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  -- Ug: Center-of-glass thermal transmittance (W/m²·K)
  u_glazing REAL NOT NULL CHECK (u_glazing > 0),
  -- Uf: Frame thermal transmittance (W/m²·K)
  u_frame REAL NOT NULL CHECK (u_frame > 0),
  -- ψg: Linear thermal bridge coefficient of glass spacer rim (W/m·K)
  psi_spacer REAL NOT NULL CHECK (psi_spacer >= 0),
  -- SHGC / Solar Heat Gain Coefficient (dimensionless, 0–1)
  g_value REAL NOT NULL CHECK (g_value BETWEEN 0.0 AND 1.0),
  -- ff: Frame area fraction (dimensionless, 0–1)
  frame_fraction REAL NOT NULL CHECK (frame_fraction BETWEEN 0.0 AND 1.0)
);

CREATE TABLE IF NOT EXISTS climate_zones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  -- Extreme low design temperature for steady-state winter checks (°C)
  design_winter_tout REAL NOT NULL,
  -- Extreme high design temperature for summer checks (°C)
  design_summer_tout REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS climate_monthly_data (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  climate_zone_id INTEGER NOT NULL,
  -- 0 = January … 11 = December
  month_index INTEGER NOT NULL CHECK (month_index BETWEEN 0 AND 11),
  avg_tout REAL NOT NULL,
  irradiance_north REAL NOT NULL CHECK (irradiance_north >= 0),
  irradiance_east REAL NOT NULL CHECK (irradiance_east >= 0),
  irradiance_south REAL NOT NULL CHECK (irradiance_south >= 0),
  irradiance_west REAL NOT NULL CHECK (irradiance_west >= 0),
  irradiance_horizontal REAL NOT NULL CHECK (irradiance_horizontal >= 0),
  FOREIGN KEY (climate_zone_id) REFERENCES climate_zones (id) ON DELETE CASCADE,
  UNIQUE (climate_zone_id, month_index)
);

ALTER TABLE projects ADD COLUMN climate_zone_id INTEGER REFERENCES climate_zones (id);
ALTER TABLE construction_parts ADD COLUMN window_typology_id INTEGER REFERENCES window_typologies (id);

CREATE INDEX IF NOT EXISTS idx_climate_monthly_zone
  ON climate_monthly_data (climate_zone_id, month_index);

ALTER TABLE projects ADD COLUMN treated_floor_area_m2 REAL NOT NULL DEFAULT 100.0;
ALTER TABLE projects ADD COLUMN interior_volume_m3 REAL NOT NULL DEFAULT 250.0;
ALTER TABLE projects ADD COLUMN ventilation_ach REAL NOT NULL DEFAULT 0.3 CHECK (ventilation_ach > 0);
ALTER TABLE projects ADD COLUMN hrv_efficiency REAL NOT NULL DEFAULT 0.85 CHECK (hrv_efficiency BETWEEN 0.0 AND 1.0);
ALTER TABLE projects ADD COLUMN internal_heat_gains_w_m2 REAL NOT NULL DEFAULT 2.1 CHECK (internal_heat_gains_w_m2 >= 0);
ALTER TABLE projects ADD COLUMN cooling_setpoint_c REAL NOT NULL DEFAULT 25.0;
