/**
 * Inbound webhook router (PRD §4.6). Mounted under /api/v1/webhooks, which the
 * security plugin allow-lists from the IP rate limiter. Every provider's payload
 * is verified against its signing secret using the *raw* request bytes (captured
 * by the rawBody plugin) before any side effect runs. Handlers always return 2xx
 * quickly; heavy work is enqueued off the request path.
 */

import type { FastifyInstance, FastifyRequest } from 'fastify';
import { unauthorized } from '../../lib/errors.js';
import { applyBillingEvent } from '../billing/billing.service.js';
import { ingestCallEvent, normalizeRetellEvent } from '../calls/calls.service.js';

/** The exact bytes the signature was computed over (fallback re-serialises). */
function rawOf(request: FastifyRequest): Buffer {
  return request.rawBody ?? Buffer.from(JSON.stringify(request.body ?? {}), 'utf8');
}

export async function webhookRoutes(app: FastifyInstance): Promise<void> {
  const { db, integrations, queue } = app.ctx;

  // --- Retell telephony: call lifecycle events ------------------------------
  app.post('/retell', async (request, reply) => {
    const sig = request.headers['x-retell-signature'] as string | undefined;
    if (!integrations.telephony.verifyWebhook(rawOf(request), sig)) {
      throw unauthorized('Ungültige Webhook-Signatur.');
    }
    const evt = normalizeRetellEvent(request.body);
    if (!evt) return reply.code(202).send({ ignored: true });
    const result = await ingestCallEvent(db, integrations, queue, evt);
    return reply.code(202).send(result);
  });

  // --- Stripe billing: subscription lifecycle -------------------------------
  app.post('/stripe', async (request, reply) => {
    const sig = request.headers['stripe-signature'] as string | undefined;
    const event = integrations.payments.verifyWebhook(rawOf(request), sig);
    if (!event) throw unauthorized('Ungültige Webhook-Signatur.');
    await applyBillingEvent(db, event);
    return reply.code(202).send({ received: true });
  });

  // --- 360dialog WhatsApp: inbound messages / statuses ----------------------
  app.post('/dialog360', async (request, reply) => {
    const ok = integrations.whatsapp.verifyWebhook(
      rawOf(request),
      request.headers as Record<string, string | undefined>,
    );
    if (!ok) throw unauthorized('Ungültige Webhook-Signatur.');
    // Inbound WhatsApp conversation handling is post-MVP; acknowledge for now.
    return reply.code(202).send({ received: true });
  });
}
