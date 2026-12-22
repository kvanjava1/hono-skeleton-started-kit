import * as path from "path";
import { getEnv } from "./env.ts";

/**
 * Root folder for writable storage (logs and SQLite DB files).
 *
 * Defaults to `./storages`, which is relative to the current working
 * directory. A compiled binary (`bun build --compile`) run from another
 * folder would therefore write its storage next to that folder, not the
 * project. Set `STORAGE_PATH` to a fixed (ideally absolute) path to pin the
 * storage location regardless of where the process is launched.
 *
 * Read at call time so env changes (e.g. in tests) take effect without a
 * module reload.
 */
export const getStorageRoot = (): string => getEnv("STORAGE_PATH", "./storages");

/** Join path segments onto the storage root (e.g. storagePath("logs")). */
export const storagePath = (...segments: string[]): string =>
  path.join(getStorageRoot(), ...segments);