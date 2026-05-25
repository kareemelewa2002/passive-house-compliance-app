import Database from "better-sqlite3";
import * as fs from "fs";
import { DatabaseClient } from "../physics/types";

/**
 * Wraps a better-sqlite3 synchronous database instance in the async
 * DatabaseClient interface expected by the physics engine.
 *
 * DatabaseClient only declares `get` and `all`, so the wrapper is minimal.
 * Use the returned `raw` handle directly for setup operations (exec, prepare, run).
 */
export function createTestDb(sqlitePath = ":memory:"): {
  db: DatabaseClient;
  raw: Database.Database;
} {
  const raw = new Database(sqlitePath);
  raw.pragma("foreign_keys = ON");

  const db: DatabaseClient = {
    get: <T>(sql: string, params: unknown[] = []): Promise<T | undefined> =>
      Promise.resolve(
        (raw.prepare(sql).get as (...args: unknown[]) => T | undefined)(
          ...params
        )
      ),
    all: <T>(sql: string, params: unknown[] = []): Promise<T[]> =>
      Promise.resolve(
        (raw.prepare(sql).all as (...args: unknown[]) => T[])(...params)
      ),
  };

  return { db, raw };
}

/** Reads and executes a SQL file against the raw database. */
export function execSqlFile(raw: Database.Database, filePath: string): void {
  const sql = fs.readFileSync(filePath, "utf8");
  raw.exec(sql);
}
