/**
 * Append-only audit logging (DSGVO accountability + security forensics).
 * Failures here must never break the request, so writes are best-effort.
 */

import { type Db, auditLog } from '@handwerk40/db';
import { logger } from './logger.js';

export interface AuditEntry {
  tenantId?: string | null;
  actor: string;
  action: string;
  target?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}

export async function writeAudit(db: Db, entry: AuditEntry): Promise<void> {
  try {
    await db.insert(auditLog).values({
      tenantId: entry.tenantId ?? null,
      actor: entry.actor,
      action: entry.action,
      target: entry.target ?? null,
      metadata: entry.metadata ?? {},
      ip: entry.ip ?? null,
    });
  } catch (err) {
    logger.error({ err, action: entry.action }, 'audit write failed');
  }
}
