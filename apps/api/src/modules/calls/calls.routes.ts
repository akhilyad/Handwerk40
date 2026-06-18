/**
 * Call log routes (PRD §4.3 Feature 5). Authenticated, tenant-scoped: paginated
 * list with filters, single-call detail with a signed recording link, and a
 * mark-as-handled toggle. The inbound telephony webhook lives in the webhooks
 * module (it is unauthenticated and signature-verified).
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, calls, count, desc, eq, gte, lte } from '@handwerk40/db';
import { callLogQuerySchema } from '@handwerk40/shared';
import { loadTenant } from '../../http/guards.js';
import { publicCall } from '../../http/presenters.js';
import { notFound } from '../../lib/errors.js';
import { signRecordingUrl } from './calls.service.js';

const handledSchema = z.object({ handled: z.boolean() });
const idParam = z.object({ id: z.string().uuid() });

export async function callRoutes(app: FastifyInstance): Promise<void> {
  const { db, integrations } = app.ctx;

  // Paginated, filterable call log for the caller's tenant.
  app.get('/', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const q = callLogQuerySchema.parse(request.query);

    const conds = [eq(calls.tenantId, tenant.id)];
    if (q.job_type) conds.push(eq(calls.jobType, q.job_type));
    if (q.urgency) conds.push(eq(calls.urgency, q.urgency));
    if (q.handled !== undefined) conds.push(eq(calls.handled, q.handled));
    if (q.from) conds.push(gte(calls.startedAt, new Date(q.from)));
    if (q.to) conds.push(lte(calls.startedAt, new Date(q.to)));
    const where = and(...conds);

    const totalRows = await db.select({ total: count() }).from(calls).where(where);
    const total = totalRows[0]?.total ?? 0;
    const rows = await db
      .select()
      .from(calls)
      .where(where)
      .orderBy(desc(calls.startedAt))
      .limit(q.page_size)
      .offset((q.page - 1) * q.page_size);

    return {
      items: rows.map(publicCall),
      page: q.page,
      page_size: q.page_size,
      total: Number(total),
    };
  });

  // Single call detail with a freshly signed recording URL (if present).
  app.get('/:id', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const { id } = idParam.parse(request.params);
    const [call] = await db
      .select()
      .from(calls)
      .where(and(eq(calls.id, id), eq(calls.tenantId, tenant.id)))
      .limit(1);
    if (!call) throw notFound('Anruf nicht gefunden.');

    const recordingUrl = call.recordingKey ? await signRecordingUrl(integrations, call.recordingKey) : null;
    return { call: publicCall(call), recordingUrl };
  });

  // Toggle the handled flag (owner triaged the call).
  app.post('/:id/handled', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const { id } = idParam.parse(request.params);
    const { handled } = handledSchema.parse(request.body);
    const [updated] = await db
      .update(calls)
      .set({ handled })
      .where(and(eq(calls.id, id), eq(calls.tenantId, tenant.id)))
      .returning();
    if (!updated) throw notFound('Anruf nicht gefunden.');
    return { call: publicCall(updated) };
  });
}
