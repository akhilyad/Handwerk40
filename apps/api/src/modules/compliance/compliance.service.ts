/**
 * Compliance service (DSGVO/GDPR + TKG). Implements the data-subject rights the
 * platform must honour:
 *  - Right to erasure (Art. 17): redact every record tied to a caller number and
 *    delete their recordings from storage (CR-4).
 *  - Right to access/portability (Art. 15/20): export the tenant's data bundle.
 *  - Transparency (Art. 13/30): surface the AVV version, sub-processors, data
 *    residency, encryption posture, and retention window.
 */

import {
  type Db,
  type Tenant,
  and,
  callerErasures,
  calls,
  desc,
  eq,
  quotes,
  tenants,
  usageRecords,
} from '@handwerk40/db';
import { AVV_VERSION, SUB_PROCESSORS } from '@handwerk40/shared';
import type { Integrations } from '../../integrations/index.js';
import { publicCall, publicQuote, publicTenant } from '../../http/presenters.js';
import { logger } from '../../lib/logger.js';

/** GDPR allows up to one month; we act immediately and record the deadline. */
const ERASURE_DUE_DAYS = 30;

export interface ComplianceOverview {
  dataResidency: string;
  encryptionAtRest: string;
  encryptionInTransit: string;
  tkgDisclosure: boolean;
  retentionDays: number;
  avvAccepted: boolean;
  avvAcceptedAt: Date | null;
  avvVersionAccepted: string | null;
  avvVersionCurrent: string;
  avvOutdated: boolean;
  subProcessors: ReadonlyArray<{ name: string; purpose: string; dpa: boolean }>;
}

export function complianceOverview(tenant: Tenant): ComplianceOverview {
  return {
    dataResidency: 'EU (Deutschland / EU-West)',
    encryptionAtRest: 'AES-256-GCM',
    encryptionInTransit: 'TLS 1.2+',
    tkgDisclosure: true,
    retentionDays: tenant.retentionDays,
    avvAccepted: Boolean(tenant.avvAcceptedAt),
    avvAcceptedAt: tenant.avvAcceptedAt,
    avvVersionAccepted: tenant.avvVersion,
    avvVersionCurrent: AVV_VERSION,
    avvOutdated: tenant.avvVersion !== AVV_VERSION,
    subProcessors: SUB_PROCESSORS,
  };
}

export interface ErasureResult {
  id: string;
  callerNumber: string;
  recordsDeleted: number;
  fulfilledAt: Date | null;
  dueAt: Date;
}

/**
 * Record and immediately fulfil a right-to-erasure request for a caller number.
 * Recordings are deleted from storage; PII columns on matching calls are nulled
 * while the row itself is retained (anonymised) for billing/usage integrity.
 */
export async function requestErasure(
  db: Db,
  integrations: Integrations,
  tenant: Tenant,
  callerNumber: string,
): Promise<ErasureResult> {
  const dueAt = new Date(Date.now() + ERASURE_DUE_DAYS * 86_400_000);
  const [req] = await db
    .insert(callerErasures)
    .values({ tenantId: tenant.id, callerNumber, dueAt })
    .returning();

  const matching = await db
    .select({ id: calls.id, recordingKey: calls.recordingKey })
    .from(calls)
    .where(and(eq(calls.tenantId, tenant.id), eq(calls.callerNumber, callerNumber)));

  let recordsDeleted = 0;
  for (const c of matching) {
    if (c.recordingKey) {
      try {
        await integrations.storage.delete(c.recordingKey);
      } catch (err) {
        logger.error({ err, callId: c.id }, 'erasure: recording delete failed');
      }
    }
    await db
      .update(calls)
      .set({
        callerNumber: null,
        callerName: null,
        problemDescription: null,
        transcript: null,
        address: null,
        structuredData: {},
        recordingKey: null,
        recordingExpiresAt: null,
      })
      .where(eq(calls.id, c.id));
    recordsDeleted += 1;
  }

  const [done] = await db
    .update(callerErasures)
    .set({ fulfilledAt: new Date(), recordsDeleted })
    .where(eq(callerErasures.id, req!.id))
    .returning();

  return {
    id: req!.id,
    callerNumber,
    recordsDeleted,
    fulfilledAt: done?.fulfilledAt ?? null,
    dueAt,
  };
}

export async function listErasures(db: Db, tenantId: string, limit = 100) {
  return db
    .select()
    .from(callerErasures)
    .where(eq(callerErasures.tenantId, tenantId))
    .orderBy(desc(callerErasures.requestedAt))
    .limit(limit);
}

/** Full data-portability export bundle (Art. 15/20). */
export async function exportTenantData(db: Db, tenant: Tenant) {
  const [callRows, quoteRows, usageRows] = await Promise.all([
    db.select().from(calls).where(eq(calls.tenantId, tenant.id)).orderBy(desc(calls.startedAt)),
    db.select().from(quotes).where(eq(quotes.tenantId, tenant.id)).orderBy(desc(quotes.createdAt)),
    db.select().from(usageRecords).where(eq(usageRecords.tenantId, tenant.id)),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: 1,
    tenant: publicTenant(tenant),
    calls: callRows.map(publicCall),
    quotes: quoteRows.map(publicQuote),
    usage: usageRows.map((u) => ({
      periodStart: u.periodStart,
      periodEnd: u.periodEnd,
      secondsUsed: u.secondsUsed,
      callsCount: u.callsCount,
      overageCents: u.overageCents,
    })),
  };
}

/** Set the PII retention window (clamped to a sane, lawful range). */
export async function setRetentionDays(db: Db, tenantId: string, days: number): Promise<number> {
  const clamped = Math.min(365, Math.max(7, Math.round(days)));
  await db
    .update(tenants)
    .set({ retentionDays: clamped, updatedAt: new Date() })
    .where(eq(tenants.id, tenantId));
  return clamped;
}
