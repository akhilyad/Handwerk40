/**
 * Data-retention sweep (CR-4). Runs on an interval and enforces two limits:
 *  1. Recordings past their explicit `recording_expires_at` are deleted from
 *     storage and unlinked.
 *  2. Calls older than their tenant's `retention_days` have all PII columns
 *     (transcript, caller identity, address, structured data) redacted and any
 *     remaining recording removed.
 *
 * Redacted rows are detected by a still-present transcript, so the sweep is
 * idempotent — already-processed rows are skipped on subsequent runs.
 */

import {
  type Db,
  and,
  calls,
  eq,
  isNotNull,
  lt,
  lte,
  tenants,
} from '@handwerk40/db';
import type { Integrations } from '../integrations/index.js';
import type { JobQueue } from '../lib/queue.js';
import { logger } from '../lib/logger.js';

const SWEEP_INTERVAL_MS = 6 * 60 * 60 * 1000; // every 6 hours
const DAY_MS = 86_400_000;

export interface RetentionResult {
  recordingsPurged: number;
  callsRedacted: number;
}

export async function runRetentionSweep(
  db: Db,
  integrations: Integrations,
): Promise<RetentionResult> {
  const now = new Date();
  let recordingsPurged = 0;
  let callsRedacted = 0;

  // 1) Recordings past their explicit expiry.
  const expired = await db
    .select({ id: calls.id, recordingKey: calls.recordingKey })
    .from(calls)
    .where(
      and(
        isNotNull(calls.recordingKey),
        isNotNull(calls.recordingExpiresAt),
        lte(calls.recordingExpiresAt, now),
      ),
    );
  for (const c of expired) {
    if (c.recordingKey) {
      try {
        await integrations.storage.delete(c.recordingKey);
      } catch (err) {
        logger.error({ err, callId: c.id }, 'retention: recording delete failed');
      }
    }
    await db
      .update(calls)
      .set({ recordingKey: null, recordingExpiresAt: null })
      .where(eq(calls.id, c.id));
    recordingsPurged += 1;
  }

  // 2) Redact PII on calls older than each tenant's retention window.
  const tenantRows = await db
    .select({ id: tenants.id, retentionDays: tenants.retentionDays })
    .from(tenants);
  for (const t of tenantRows) {
    const cutoff = new Date(now.getTime() - t.retentionDays * DAY_MS);
    const stale = await db
      .select({ id: calls.id, recordingKey: calls.recordingKey })
      .from(calls)
      .where(
        and(eq(calls.tenantId, t.id), lt(calls.startedAt, cutoff), isNotNull(calls.transcript)),
      );
    for (const c of stale) {
      if (c.recordingKey) {
        try {
          await integrations.storage.delete(c.recordingKey);
        } catch (err) {
          logger.error({ err, callId: c.id }, 'retention: stale recording delete failed');
        }
      }
      await db
        .update(calls)
        .set({
          transcript: null,
          problemDescription: null,
          callerName: null,
          callerNumber: null,
          address: null,
          structuredData: {},
          recordingKey: null,
          recordingExpiresAt: null,
        })
        .where(eq(calls.id, c.id));
      callsRedacted += 1;
    }
  }

  if (recordingsPurged || callsRedacted) {
    logger.info({ recordingsPurged, callsRedacted }, 'retention sweep complete');
  }
  return { recordingsPurged, callsRedacted };
}

/** Register the recurring retention sweep on the job queue. */
export function scheduleRetention(queue: JobQueue, db: Db, integrations: Integrations): void {
  queue.scheduleRepeating('retention', SWEEP_INTERVAL_MS, async () => {
    await runRetentionSweep(db, integrations);
  });
}
