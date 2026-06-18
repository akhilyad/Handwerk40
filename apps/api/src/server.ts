/**
 * Process entrypoint. Wires the runtime concerns the app itself stays free of:
 * opens the database (running migrations on boot), resolves the integration
 * adapters, creates the job queue, optionally seeds demo data, builds the
 * Fastify app, schedules the retention sweep, and listens — then shuts all of
 * it down cleanly on SIGINT/SIGTERM so no records or connections are orphaned.
 */

import { buildApp } from './app.js';
import { env } from './config/env.js';
import type { AppContext } from './context.js';
import { closeDatabase, initDatabase } from './db/index.js';
import { buildIntegrations } from './integrations/index.js';
import { scheduleRetention } from './jobs/retention.js';
import { createQueue } from './lib/queue.js';
import { logger } from './lib/logger.js';
import { seedIfEmpty } from './seed.js';

async function main(): Promise<void> {
  const db = await initDatabase();
  const integrations = buildIntegrations();
  const queue = createQueue();

  if (env.AUTO_SEED) {
    try {
      await seedIfEmpty(db, integrations, queue);
    } catch (err) {
      logger.error({ err }, 'demo seed failed (non-fatal)');
    }
  }

  const ctx: AppContext = { db, integrations, queue };
  const app = await buildApp(ctx);

  // Background data-retention enforcement (CR-4).
  scheduleRetention(queue, db, integrations);

  await app.listen({ port: env.API_PORT, host: '0.0.0.0' });
  logger.info(
    { port: env.API_PORT, env: env.NODE_ENV, url: env.PUBLIC_API_URL },
    'Handwerk40 API listening',
  );

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'shutting down gracefully');
    try {
      queue.stop();
    } catch (err) {
      logger.error({ err }, 'queue stop failed');
    }
    try {
      await app.close();
    } catch (err) {
      logger.error({ err }, 'app close failed');
    }
    try {
      await closeDatabase();
    } catch (err) {
      logger.error({ err }, 'database close failed');
    }
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error({ err }, 'fatal startup error');
  process.exit(1);
});
