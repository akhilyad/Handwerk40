/**
 * Webhook idempotency ledger. Providers retry deliveries, so every inbound
 * event is recorded by (provider, external_id); a duplicate insert is rejected
 * by the unique index and the handler short-circuits. Returns true when the
 * event is new and should be processed.
 */

import { type Db, webhookEvents } from '@handwerk40/db';

export async function claimWebhookEvent(
  db: Db,
  provider: string,
  externalId: string,
): Promise<boolean> {
  const inserted = await db
    .insert(webhookEvents)
    .values({ provider, externalId })
    .onConflictDoNothing({ target: [webhookEvents.provider, webhookEvents.externalId] })
    .returning({ id: webhookEvents.id });
  return inserted.length > 0;
}
