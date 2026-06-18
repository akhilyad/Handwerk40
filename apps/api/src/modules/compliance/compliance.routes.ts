/**
 * Compliance routes (DSGVO/GDPR). Lets the owner exercise data-subject rights on
 * behalf of callers (erasure), export the full data bundle, adjust the retention
 * window, and review the privacy posture (residency, encryption, sub-processors,
 * AVV version). All mutating actions are written to the append-only audit log.
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { loadTenant } from '../../http/guards.js';
import { writeAudit } from '../../lib/audit.js';
import {
  complianceOverview,
  exportTenantData,
  listErasures,
  requestErasure,
  setRetentionDays,
} from './compliance.service.js';

const erasureSchema = z.object({ caller_number: z.string().min(3).max(40) });
const retentionSchema = z.object({ days: z.number().int().min(7).max(365) });

export async function complianceRoutes(app: FastifyInstance): Promise<void> {
  const { db, integrations } = app.ctx;

  app.get('/overview', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    return complianceOverview(tenant);
  });

  app.post('/erasure', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const { caller_number } = erasureSchema.parse(request.body);
    const result = await requestErasure(db, integrations, tenant, caller_number.trim());
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: request.auth!.sub,
      action: 'compliance.erasure',
      target: caller_number,
      metadata: { recordsDeleted: result.recordsDeleted },
      ip: request.ip,
    });
    return result;
  });

  app.get('/erasures', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    return { items: await listErasures(db, tenant.id) };
  });

  app.get('/export', { preHandler: app.authenticate }, async (request, reply) => {
    const tenant = await loadTenant(db, request);
    const bundle = await exportTenantData(db, tenant);
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: request.auth!.sub,
      action: 'compliance.export',
      ip: request.ip,
    });
    reply.header('Content-Type', 'application/json; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="handwerk40-export-${tenant.id}.json"`);
    return reply.send(JSON.stringify(bundle, null, 2));
  });

  app.patch('/retention', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const { days } = retentionSchema.parse(request.body);
    const retentionDays = await setRetentionDays(db, tenant.id, days);
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: request.auth!.sub,
      action: 'compliance.retention_changed',
      metadata: { retentionDays },
      ip: request.ip,
    });
    return { retentionDays };
  });
}
