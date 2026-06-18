/**
 * Database client factory. One schema, two drivers:
 *  - `pglite`   embedded WASM Postgres — zero-setup local dev / tests
 *  - `postgres` node-postgres pool — production (Supabase EU, etc.)
 *
 * The app depends only on the exported `Db` type, so swapping drivers never
 * touches feature code.
 */

import { mkdirSync } from 'node:fs';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import * as schema from './schema.js';

export type Db = NodePgDatabase<typeof schema>;
export { schema };

export interface DbConfig {
  driver: 'pglite' | 'postgres';
  /** Connection string (postgres driver) — required when driver==='postgres'. */
  url?: string;
  /** Directory for PGlite persistence; omit for an in-memory database. */
  pgliteDir?: string;
}

export interface DbHandle {
  db: Db;
  /** Execute raw SQL (used by the migrator). Accepts multiple statements. */
  exec: (sql: string) => Promise<void>;
  close: () => Promise<void>;
}

export async function createDb(cfg: DbConfig): Promise<DbHandle> {
  if (cfg.driver === 'postgres') {
    if (!cfg.url) throw new Error('DATABASE_URL is required when DB_DRIVER=postgres');
    const needsSsl = !/localhost|127\.0\.0\.1/.test(cfg.url);
    const pool = new pg.Pool({
      connectionString: cfg.url,
      max: 10,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    const db = drizzlePg(pool, { schema });
    return {
      db,
      exec: async (sql) => {
        await pool.query(sql);
      },
      close: async () => {
        await pool.end();
      },
    };
  }

  if (cfg.pgliteDir) {
    // PGlite's NodeFS does a non-recursive mkdir; ensure the tree exists first.
    mkdirSync(cfg.pgliteDir, { recursive: true });
  }
  const client = new PGlite(cfg.pgliteDir);
  await client.waitReady;
  const db = drizzlePglite(client, { schema }) as unknown as Db;
  return {
    db,
    exec: async (sql) => {
      await client.exec(sql);
    },
    close: async () => {
      await client.close();
    },
  };
}
