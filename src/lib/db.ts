import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import type { DatabaseClient } from "../physics/types";

const DB_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DB_DIR, "app.db");
const SCHEMA_PATH = path.join(process.cwd(), "db", "schema.sql");
const SEED_CORE_PATH = path.join(process.cwd(), "db", "seed_core.sql");
const SEED_CLIMATE_PATH = path.join(process.cwd(), "db", "seed_climate.sql");

let rawDb: Database.Database | null = null;
let clientDb: DatabaseClient | null = null;

function execSqlFile(raw: Database.Database, filePath: string): void {
  raw.exec(fs.readFileSync(filePath, "utf8"));
}

function tablesExist(raw: Database.Database): boolean {
  const row = raw
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'materials'"
    )
    .get();
  return row != null;
}

function materialNotFoundError(name: string): Error {
  return new Error(
    `Material '${name}' not found in database. Please select a valid material.`
  );
}

function materialId(raw: Database.Database, name: string): number {
  const row = raw
    .prepare("SELECT id FROM materials WHERE name = ?")
    .get(name) as { id: number } | undefined;
  if (!row) {
    throw materialNotFoundError(name);
  }
  return row.id;
}

function assertMaterialIdExists(
  raw: Database.Database,
  id: number,
  fallbackName?: string
): void {
  const row = raw
    .prepare("SELECT id FROM materials WHERE id = ?")
    .get(id) as { id: number } | undefined;
  if (!row) {
    throw materialNotFoundError(fallbackName?.trim() || `ID ${id}`);
  }
}

/** [cost_per_m3, embodied_carbon_kg_co2e_per_m3, material_id] */
const COST_CARBON_DEFAULTS: ReadonlyArray<readonly [number, number, number]> = [
  [60,  35,   101], // Mineral Wool
  [75,  40,   102], // EPS
  [95,  55,   103], // XPS
  [180, 90,   104], // PUR/PIR Rigid Foam
  [70,  -150, 105], // Cellulose Fiber Insulation
  [200, -50,  106], // Wood Fiber Board
  [120, 350,  111], // Reinforced Concrete
  [100, 120,  112], // AAC
  [90,  180,  113], // Solid Brick
  [85,  160,  114], // Hollow Brick (Poroton)
  [150, -200, 121], // Timber Softwood
  [120, 50,   122], // OSB Board
  [140, 50,   123], // Plywood
  [90,  100,  124], // Gypsum Board
  [80,  120,  131], // Gypsum Plaster
  [70,  110,  132], // Cement/Lime Plaster
  [5,   2,    141], // PE Vapor Barrier Foil
  [0,   0,    151], // Unventilated Air Cavity
];

function applyCostCarbonDefaults(raw: Database.Database): void {
  const stmt = raw.prepare(
    `UPDATE materials
     SET cost_per_m3 = ?, embodied_carbon_kg_co2e_per_m3 = ?
     WHERE id = ? AND cost_per_m3 IS NULL AND embodied_carbon_kg_co2e_per_m3 IS NULL`
  );
  for (const [cost, carbon, id] of COST_CARBON_DEFAULTS) {
    stmt.run(cost, carbon, id);
  }
}

function ensureViabilityColumns(raw: Database.Database): void {
  const columns = raw.prepare("PRAGMA table_info(materials)").all() as Array<{ name: string }>;
  const columnNames = new Set(columns.map((c) => c.name));

  let columnsAdded = false;
  if (!columnNames.has("cost_per_m3")) {
    raw.exec("ALTER TABLE materials ADD COLUMN cost_per_m3 REAL DEFAULT NULL");
    columnsAdded = true;
  }
  if (!columnNames.has("embodied_carbon_kg_co2e_per_m3")) {
    raw.exec(
      "ALTER TABLE materials ADD COLUMN embodied_carbon_kg_co2e_per_m3 REAL DEFAULT NULL"
    );
    columnsAdded = true;
  }

  // Populate defaults when columns are first added to an existing DB.
  // For new DBs the seed SQL file's UPDATE block handles this already.
  if (columnsAdded) {
    applyCostCarbonDefaults(raw);
  }
}

function ensureWindowTypologies(raw: Database.Database): void {
  raw.exec(`
    REPLACE INTO window_typologies (
      id, name, u_glazing, u_frame, psi_spacer, g_value, frame_fraction
    ) VALUES
      (1, 'Single Glazed Air', 5.80, 5.20, 0.065, 0.85, 0.18),
      (2, 'Double Glazed Air', 2.70, 2.40, 0.045, 0.75, 0.20),
      (3, 'Double Glazed Argon', 1.20, 1.45, 0.040, 0.60, 0.24),
      (4, 'Triple Glazed Argon', 0.80, 1.05, 0.035, 0.50, 0.25),
      (5, 'PH-Certified Triple Wood', 0.70, 0.85, 0.030, 0.50, 0.25),
      (6, 'Double Glazed Low-E Argon', 0.90, 1.10, 0.038, 0.55, 0.22),
      (7, 'Quadruple Glazed Krypton', 0.45, 0.75, 0.030, 0.45, 0.26),
      (8, 'Aluminum Frame Thermal Break', 1.10, 1.80, 0.042, 0.58, 0.28)
  `);
}

export function ensureSimulationProject(raw: Database.Database): void {
  const existingProject = raw
    .prepare("SELECT id FROM projects WHERE id = 1")
    .get() as { id: number } | undefined;

  if (!existingProject) {
    raw
      .prepare(
        `INSERT INTO projects (
           id, name, description, indoor_rh_pct, climate_zone_id,
           treated_floor_area_m2, interior_volume_m3,
           ventilation_ach, hrv_efficiency, internal_heat_gains_w_m2
         ) VALUES (
           1, 'Simulation Project', 'Dashboard demo wall assembly',
           50.0, 2, 150.0, 375.0, 0.3, 0.85, 2.1
         )`
      )
      .run();
  }

  const opaquePart = raw
    .prepare(
      `SELECT id FROM construction_parts
       WHERE project_id = 1 AND window_typology_id IS NULL
       ORDER BY id ASC
       LIMIT 1`
    )
    .get() as { id: number } | undefined;

  let partId = opaquePart?.id;

  if (partId == null) {
    raw
      .prepare(
        `INSERT INTO construction_parts (project_id, name, surface_area_m2, orientation_deg)
         VALUES (1, 'Demo North Wall', 12.0, 180.0)`
      )
      .run();
    partId = (
      raw.prepare("SELECT last_insert_rowid() AS id").get() as { id: number }
    ).id;
  }

  const layerCount = (
    raw
      .prepare("SELECT COUNT(*) AS c FROM layers WHERE part_id = ?")
      .get(partId) as { c: number }
  ).c;

  if (layerCount === 0) {
    const plasterId = materialId(raw, "Gypsum Plaster");
    const brickId = materialId(raw, "Solid Brick");
    const insulationId = materialId(raw, "Mineral Wool");

    raw
      .prepare(
        `INSERT INTO layers (part_id, material_id, thickness_m, order_index) VALUES (?, ?, 0.015, 0)`
      )
      .run(partId, plasterId);
    raw
      .prepare(
        `INSERT INTO layers (part_id, material_id, thickness_m, order_index) VALUES (?, ?, 0.240, 1)`
      )
      .run(partId, brickId);
    raw
      .prepare(
        `INSERT INTO layers (part_id, material_id, thickness_m, order_index) VALUES (?, ?, 0.300, 2)`
      )
      .run(partId, insulationId);
  }
}

function initDb(): void {
  fs.mkdirSync(DB_DIR, { recursive: true });

  const raw = new Database(DB_PATH);
  raw.pragma("foreign_keys = ON");

  if (!tablesExist(raw)) {
    execSqlFile(raw, SCHEMA_PATH);
    execSqlFile(raw, SEED_CORE_PATH);
    execSqlFile(raw, SEED_CLIMATE_PATH);
  }

  ensureViabilityColumns(raw);
  ensureWindowTypologies(raw);
  ensureSimulationProject(raw);

  rawDb = raw;
  clientDb = {
    get: <T>(sql: string, params: unknown[] = []): Promise<T | undefined> =>
      Promise.resolve(
        (raw.prepare(sql).get as (...args: unknown[]) => T | undefined)(...params)
      ),
    all: <T>(sql: string, params: unknown[] = []): Promise<T[]> =>
      Promise.resolve(
        (raw.prepare(sql).all as (...args: unknown[]) => T[])(...params)
      ),
  };
}

export function getDb(): DatabaseClient {
  if (!clientDb) {
    initDb();
  }
  return clientDb!;
}

function getRawDb(): Database.Database {
  if (!rawDb) {
    initDb();
  }
  return rawDb!;
}

export interface SimulationProjectUpdate {
  climateZoneId: number;
  treatedFloorAreaM2: number;
  interiorVolumeM3: number;
  ventilationAch: number;
  hrvEfficiency: number;
  indoorRhPct: number;
  orientationDeg: number;
  windowTypologyId?: number;
  windowAreaM2?: number;
}

export function applySimulationProjectUpdate(update: SimulationProjectUpdate): void {
  const raw = getRawDb();

  raw
    .prepare(
      `UPDATE projects SET
         climate_zone_id = ?,
         treated_floor_area_m2 = ?,
         interior_volume_m3 = ?,
         ventilation_ach = ?,
         hrv_efficiency = ?,
         indoor_rh_pct = ?
       WHERE id = 1`
    )
    .run(
      update.climateZoneId,
      update.treatedFloorAreaM2,
      update.interiorVolumeM3,
      update.ventilationAch,
      update.hrvEfficiency,
      update.indoorRhPct
    );

  raw
    .prepare(
      `UPDATE construction_parts
       SET orientation_deg = ?
       WHERE project_id = 1 AND window_typology_id IS NULL
       AND id = (
         SELECT id FROM construction_parts
         WHERE project_id = 1 AND window_typology_id IS NULL
         ORDER BY id ASC
         LIMIT 1
       )`
    )
    .run(update.orientationDeg);

  if (update.windowTypologyId != null) {
    const areaM2 = update.windowAreaM2 ?? 12;
    const existingWindow = raw
      .prepare(
        `SELECT id FROM construction_parts
         WHERE project_id = 1 AND window_typology_id IS NOT NULL
         ORDER BY id ASC
         LIMIT 1`
      )
      .get() as { id: number } | undefined;

    if (existingWindow) {
      raw
        .prepare(
          `UPDATE construction_parts
           SET window_typology_id = ?, surface_area_m2 = ?, orientation_deg = ?
           WHERE id = ?`
        )
        .run(
          update.windowTypologyId,
          areaM2,
          update.orientationDeg,
          existingWindow.id
        );
    } else {
      raw
        .prepare(
          `INSERT INTO construction_parts (
             project_id, name, surface_area_m2, orientation_deg, window_typology_id
           ) VALUES (1, 'Demo Window', ?, ?, ?)`
        )
        .run(areaM2, update.orientationDeg, update.windowTypologyId);
    }
  }
}

export async function fetchClimateDesignTemps(
  climateZoneId: number
): Promise<{ designWinterTout: number; designSummerTout: number }> {
  const db = getDb();
  const row = await db.get<{
    design_winter_tout: number;
    design_summer_tout: number;
  }>(
    `SELECT design_winter_tout, design_summer_tout
     FROM climate_zones WHERE id = ?`,
    [climateZoneId]
  );
  if (!row) {
    throw new Error(`Climate zone ${climateZoneId} not found.`);
  }
  return {
    designWinterTout: row.design_winter_tout,
    designSummerTout: row.design_summer_tout,
  };
}

export async function fetchFirstOpaquePartWithLayers(
  projectId: number
): Promise<number> {
  const db = getDb();
  const row = await db.get<{ id: number }>(
    `SELECT cp.id
     FROM construction_parts cp
     INNER JOIN layers l ON l.part_id = cp.id
     WHERE cp.project_id = ? AND cp.window_typology_id IS NULL
     ORDER BY cp.id ASC
     LIMIT 1`,
    [projectId]
  );
  if (!row) {
    throw new Error(`No opaque construction part with layers found for project ${projectId}.`);
  }
  return row.id;
}

export async function fetchClimateZones(): Promise<Array<{ id: number; name: string }>> {
  const db = getDb();
  return db.all<{ id: number; name: string }>(
    "SELECT id, name FROM climate_zones ORDER BY id ASC"
  );
}

export async function fetchWindowTypologies(): Promise<Array<{ id: number; name: string }>> {
  const db = getDb();
  return db.all<{ id: number; name: string }>(
    "SELECT id, name FROM window_typologies ORDER BY id ASC"
  );
}

export async function fetchMaterials(): Promise<
  Array<{
    id: number;
    name: string;
    color_hex: string | null;
    cost_per_m3: number | null;
    embodied_carbon_kg_co2e_per_m3: number | null;
  }>
> {
  const db = getDb();
  return db.all<{
    id: number;
    name: string;
    color_hex: string | null;
    cost_per_m3: number | null;
    embodied_carbon_kg_co2e_per_m3: number | null;
  }>(
    "SELECT id, name, color_hex, cost_per_m3, embodied_carbon_kg_co2e_per_m3 FROM materials ORDER BY name ASC"
  );
}

export function getPrimaryOpaquePartId(projectId: number): number {
  const raw = getRawDb();
  ensureSimulationProject(raw);

  const opaquePart = raw
    .prepare(
      `SELECT id FROM construction_parts
       WHERE project_id = ? AND window_typology_id IS NULL
       ORDER BY id ASC
       LIMIT 1`
    )
    .get(projectId) as { id: number } | undefined;

  if (!opaquePart) {
    throw new Error(`No opaque construction part found for project ${projectId}.`);
  }

  return opaquePart.id;
}

export interface WallLayerInput {
  materialId: number;
  thickness_mm: number;
  name?: string;
}

export function replaceOpaqueWallLayers(
  projectId: number,
  wallLayers: WallLayerInput[]
): number {
  const raw = getRawDb();
  const partId = getPrimaryOpaquePartId(projectId);

  for (const layer of wallLayers) {
    assertMaterialIdExists(raw, layer.materialId, layer.name);
  }

  const deleteLayers = raw.prepare("DELETE FROM layers WHERE part_id = ?");
  const insertLayer = raw.prepare(
    `INSERT INTO layers (part_id, material_id, thickness_m, order_index)
     VALUES (?, ?, ?, ?)`
  );

  const replace = raw.transaction((layers: WallLayerInput[]) => {
    deleteLayers.run(partId);
    layers.forEach((layer, index) => {
      insertLayer.run(
        partId,
        layer.materialId,
        layer.thickness_mm / 1000,
        index
      );
    });
  });

  replace(wallLayers);
  return partId;
}

export function materialIdsExist(materialIds: number[]): boolean {
  if (materialIds.length === 0) return true;
  const raw = getRawDb();
  const placeholders = materialIds.map(() => "?").join(", ");
  const row = raw
    .prepare(
      `SELECT COUNT(*) AS c FROM materials WHERE id IN (${placeholders})`
    )
    .get(...materialIds) as { c: number };
  return row.c === materialIds.length;
}
