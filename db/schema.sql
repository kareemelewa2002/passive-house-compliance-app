-- Passive House Checklist - Core Building Physics Schema

CREATE TABLE IF NOT EXISTS materials (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  lambda_w_mk REAL NOT NULL CHECK (lambda_w_mk > 0),
  density_kg_m3 REAL NOT NULL CHECK (density_kg_m3 > 0),
  specific_heat_j_kgk REAL NOT NULL CHECK (specific_heat_j_kgk > 0)
);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS construction_parts (
  id INTEGER PRIMARY KEY,
  project_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  surface_area_m2 REAL NOT NULL CHECK (surface_area_m2 > 0),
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
