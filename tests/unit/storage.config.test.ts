import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import * as path from "path";
import { getStorageRoot, storagePath } from "../../src/configs/storage.config.ts";
import { configSqlite, resetConfigSqlite } from "../../src/configs/sqlite.config.ts";

const ORIGINAL_STORAGE_PATH = process.env.STORAGE_PATH;
const ORIGINAL_SQLITE_DB_PATH_1 = process.env.SQLITE_DB_PATH_1;

const restoreEnv = (key: string, original: string | undefined): void => {
  if (original === undefined) delete process.env[key];
  else process.env[key] = original;
};

beforeEach(() => {
  delete process.env.STORAGE_PATH;
  delete process.env.SQLITE_DB_PATH_1;
  resetConfigSqlite();
});

afterEach(() => {
  restoreEnv("STORAGE_PATH", ORIGINAL_STORAGE_PATH);
  restoreEnv("SQLITE_DB_PATH_1", ORIGINAL_SQLITE_DB_PATH_1);
  resetConfigSqlite();
});

describe("getStorageRoot / storagePath", () => {
  test("defaults to ./storages when STORAGE_PATH is unset", () => {
    expect(getStorageRoot()).toBe("./storages");
    expect(storagePath("logs")).toBe(path.join("./storages", "logs"));
  });

  test("uses STORAGE_PATH when set", () => {
    process.env.STORAGE_PATH = "/tmp/custom-storages";
    expect(getStorageRoot()).toBe("/tmp/custom-storages");
    expect(storagePath("logs")).toBe("/tmp/custom-storages/logs");
    expect(storagePath("database", "sqlite", "x.db")).toBe(
      "/tmp/custom-storages/database/sqlite/x.db",
    );
  });
});

describe("configSqlite default path honors STORAGE_PATH", () => {
  test("default dbPath lives under STORAGE_PATH when SQLITE_DB_PATH_1 is unset", () => {
    process.env.STORAGE_PATH = "/tmp/custom-storages";
    resetConfigSqlite();
    expect(configSqlite().sqlite1.dbPath).toBe(
      "/tmp/custom-storages/database/sqlite/sqlite1.dev.db",
    );
  });

  test("default dbPath lives under ./storages when both envs are unset", () => {
    expect(configSqlite().sqlite1.dbPath).toBe(
      path.join("./storages", "database/sqlite/sqlite1.dev.db"),
    );
  });

  test("SQLITE_DB_PATH_1 still overrides STORAGE_PATH", () => {
    process.env.STORAGE_PATH = "/tmp/custom-storages";
    process.env.SQLITE_DB_PATH_1 = ":memory:";
    resetConfigSqlite();
    expect(configSqlite().sqlite1.dbPath).toBe(":memory:");
  });
});