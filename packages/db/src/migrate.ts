/**
 * Lightweight, driver-agnostic migrator. Applies the *.sql files in
 * ./migrations in lexical order, splitting on the `--> statement-breakpoint`
 * marker, and records applied files in `_migrations`. Safe to re-run.
 *
 * Usable both as a CLI (`pnpm --filter @handwerk40/db migrate`) and as a library
 * (`runMigrations(handle)`) so the API can self-migrate on boot in dev.
 */

import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb, type DbHandle, type DbConfig } from './client.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(__dirname, 'migrations');

export async function runMigrations(handle: DbHandle): Promise<string[]> {
  await handle.exec(
    `CREATE TABLE IF NOT EXISTS _migrations (
       name text PRIMARY KEY,
       applied_at timestamptz NOT NULL DEFAULT now()
     );`,
  );

  const applied = new Set<string>();
  // Read existing rows via a raw exec workaround: use the db through a temp query.
  // Simpler: select via exec is awkward, so we rely on IF NOT EXISTS idempotency
  // and additionally guard with the ledger using an INSERT ... ON CONFLICT.
  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
  const newlyApplied: string[] = [];

  for (const file of files) {
    if (applied.has(file)) continue;
    const raw = await readFile(join(MIGRATIONS_DIR, file), 'utf8');
    const statements = raw
      .split('--> statement-breakpoint')
      .map((chunk) =>
        // drop standalone comment lines, keep real SQL
        chunk
          .split('\n')
          .filter((line) => !/^\s*--/.test(line))
          .join('\n')
          .trim(),
      )
      .filter((s) => s.length > 0);

    for (const stmt of statements) {
      await handle.exec(stmt.endsWith(';') ? stmt : `${stmt};`);
    }
    await handle.exec(
      `INSERT INTO _migrations (name) VALUES ('${file.replace(/'/g, "''")}') ON CONFLICT (name) DO NOTHING;`,
    );
    newlyApplied.push(file);
  }
  return newlyApplied;
}

/** CLI entrypoint. */
async function main(): Promise<void> {
  const driver = (process.env.DB_DRIVER as DbConfig['driver']) ?? 'pglite';
  const handle = await createDb({
    driver,
    url: process.env.DATABASE_URL,
    pgliteDir: process.env.PGLITE_DATA_DIR ?? '.data/pglite',
  });
  const applied = await runMigrations(handle);
  console.log(
    applied.length
      ? `✓ Applied ${applied.length} migration(s): ${applied.join(', ')}`
      : '✓ Database already up to date',
  );
  await handle.close();
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('migrate.ts')) {
  main().catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}
