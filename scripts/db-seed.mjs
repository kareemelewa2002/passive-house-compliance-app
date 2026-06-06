import fs from "fs";
import path from "path";
import Database from "better-sqlite3";

const ROOT = process.cwd();
const DB_DIR = path.join(ROOT, "data");
const DB_PATH = path.join(DB_DIR, "app.db");
const SCHEMA_PATH = path.join(ROOT, "db", "schema.sql");
const SEED_CORE_PATH = path.join(ROOT, "db", "seed_core.sql");
const SEED_CLIMATE_PATH = path.join(ROOT, "db", "seed_climate.sql");

function execSqlFile(db, filePath) {
  db.exec(fs.readFileSync(filePath, "utf8"));
}

function tablesExist(db) {
  const row = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'materials'")
    .get();
  return row != null;
}

fs.mkdirSync(DB_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.pragma("foreign_keys = ON");

if (!tablesExist(db)) {
  execSqlFile(db, SCHEMA_PATH);
}

execSqlFile(db, SEED_CORE_PATH);
execSqlFile(db, SEED_CLIMATE_PATH);

const materialCount = db.prepare("SELECT COUNT(*) AS c FROM materials").get().c;
const bridgeCount = db.prepare("SELECT COUNT(*) AS c FROM thermal_bridges").get().c;
const windowCount = db.prepare("SELECT COUNT(*) AS c FROM window_typologies").get().c;

console.log(`Seeded ${DB_PATH}`);
console.log(`  materials: ${materialCount}`);
console.log(`  thermal_bridges: ${bridgeCount}`);
console.log(`  window_typologies: ${windowCount}`);

db.close();
