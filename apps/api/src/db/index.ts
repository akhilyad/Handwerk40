/**
 * Database bootstrap for the API process. Resolves the dev PGlite directory to
 * the monorepo root (so it is stable regardless of the process cwd), opens the
 * driver, and runs migrations on boot when AUTO_MIGRATE is enabled.
 */

import { existsSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { createDb, runMigrations, type Db, type DbHandle } from '@handwerk40/db';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';

function repoRoot(): string {
  let dir = process.cwd();
  for (let i = 0; i < 8; i++) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

let handle: DbHandle | null = null;

export async function initDatabase(): Promise<Db> {
  const pgliteDir = isAbsolute(env.PGLITE_DATA_DIR)
    ? env.PGLITE_DATA_DIR
    : resolve(repoRoot(), env.PGLITE_DATA_DIR);

  handle = await createDb({
    driver: env.DB_DRIVER,
    url: env.DATABASE_URL,
    pgliteDir: env.DB_DRIVER === 'pglite' ? pgliteDir : undefined,
  });

  if (env.AUTO_MIGRATE) {
    const applied = await runMigrations(handle);
    if (applied.length) logger.info({ applied }, 'database migrations applied');
  }
  logger.info({ driver: env.DB_DRIVER }, 'database ready');
  return handle.db;
}

export function getHandle(): DbHandle {
  if (!handle) throw new Error('Database not initialised — call initDatabase() first');
  return handle;
}

export async function closeDatabase(): Promise<void> {
  if (handle) await handle.close();
  handle = null;
}
