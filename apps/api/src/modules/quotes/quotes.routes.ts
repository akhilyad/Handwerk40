/**
 * Quote routes (PRD §4.3 Feature 6). Authenticated, tenant-scoped, and gated on
 * the QUOTE_MODULE plan feature. Create returns the persisted quote plus a
 * signed PDF link; status transitions drive the DRAFT → SENT → ACCEPTED/DECLINED
 * lifecycle.
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { QUOTE_STATUSES, createQuoteSchema } from '@handwerk40/shared';
import { assertFeature, loadTenant } from '../../http/guards.js';
import { publicQuote } from '../../http/presenters.js';
import { writeAudit } from '../../lib/audit.js';
import { notFound } from '../../lib/errors.js';
import {
  createQuote,
  ensureQuotePdf,
  getQuote,
  listQuotes,
  setQuoteStatus,
} from './quotes.service.js';

const idParam = z.object({ id: z.string().uuid() });
const statusSchema = z.object({ status: z.enum(QUOTE_STATUSES) });

export async function quoteRoutes(app: FastifyInstance): Promise<void> {
  const { db, integrations } = app.ctx;

  app.post('/', { preHandler: app.authenticate }, async (request, reply) => {
    const tenant = await loadTenant(db, request);
    assertFeature(tenant, 'QUOTE_MODULE', 'Angebots-Modul');
    const input = createQuoteSchema.parse(request.body);
    const quote = await createQuote(db, integrations, tenant, input);
    const pdfUrl = await ensureQuotePdf(db, integrations, tenant, quote);
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: request.auth!.sub,
      action: 'quote.created',
      target: quote.id,
      metadata: { quoteNumber: quote.quoteNumber, totalCents: quote.totalCents },
      ip: request.ip,
    });
    return reply.code(201).send({ quote: publicQuote(quote), pdfUrl });
  });

  app.get('/', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    assertFeature(tenant, 'QUOTE_MODULE', 'Angebots-Modul');
    const rows = await listQuotes(db, tenant.id);
    return { items: rows.map(publicQuote) };
  });

  app.get('/:id', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    assertFeature(tenant, 'QUOTE_MODULE', 'Angebots-Modul');
    const { id } = idParam.parse(request.params);
    const quote = await getQuote(db, tenant.id, id);
    const pdfUrl = await ensureQuotePdf(db, integrations, tenant, quote);
    return { quote: publicQuote(quote), pdfUrl };
  });

  app.patch('/:id/status', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    assertFeature(tenant, 'QUOTE_MODULE', 'Angebots-Modul');
    const { id } = idParam.parse(request.params);
    const { status } = statusSchema.parse(request.body);
    const quote = await setQuoteStatus(db, tenant.id, id, status);
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: request.auth!.sub,
      action: 'quote.status_changed',
      target: quote.id,
      metadata: { status },
      ip: request.ip,
    });
    return { quote: publicQuote(quote) };
  });

  // Redirect to a freshly signed PDF link (or 404 if it can't be produced).
  app.get('/:id/pdf', { preHandler: app.authenticate }, async (request, reply) => {
    const tenant = await loadTenant(db, request);
    assertFeature(tenant, 'QUOTE_MODULE', 'Angebots-Modul');
    const { id } = idParam.parse(request.params);
    const quote = await getQuote(db, tenant.id, id);
    const pdfUrl = await ensureQuotePdf(db, integrations, tenant, quote);
    if (!pdfUrl) throw notFound('PDF nicht verfügbar.');
    return reply.redirect(pdfUrl);
  });
}
