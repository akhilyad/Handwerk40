/**
 * Per-tenant minute accounting (PRD §4.8). Each handled call adds its duration
 * to the current month's usage record; overage cents are recomputed from the
 * tenant's plan. The unique (tenant, period_start) index makes the upsert
 * idempotent under concurrency.
 */

import { type Db, and, eq, sql, usageRecords } from '@handwerk40/db';
import { computeOverageCents, type Tier } from '@handwerk40/shared';
import { currentPeriod } from './period.js';

export async function recordCallUsage(
  db: Db,
  tenantId: string,
  tier: Tier,
  durationSeconds: number,
): Promise<{ secondsUsed: number; overageCents: number }> {
  const { start, end } = currentPeriod();

  await db
    .insert(usageRecords)
    .values({
      tenantId,
      periodStart: start,
      periodEnd: end,
      secondsUsed: durationSeconds,
      callsCount: 1,
    })
    .onConflictDoUpdate({
      target: [usageRecords.tenantId, usageRecords.periodStart],
      set: {
        secondsUsed: sql`${usageRecords.secondsUsed} + ${durationSeconds}`,
        callsCount: sql`${usageRecords.callsCount} + 1`,
        updatedAt: new Date(),
      },
    });

  const [row] = await db
    .select()
    .from(usageRecords)
    .where(and(eq(usageRecords.tenantId, tenantId), eq(usageRecords.periodStart, start)))
    .limit(1);

  const secondsUsed = row?.secondsUsed ?? durationSeconds;
  const overageCents = computeOverageCents(tier, secondsUsed / 60);

  if (row && row.overageCents !== overageCents) {
    await db.update(usageRecords).set({ overageCents }).where(eq(usageRecords.id, row.id));
  }
  return { secondsUsed, overageCents };
}
