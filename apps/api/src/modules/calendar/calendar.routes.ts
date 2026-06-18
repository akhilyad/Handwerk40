/**
 * Calendar routes (PRD §4.3 Feature 4). OAuth connect/disconnect, availability
 * lookup, and booking — all gated behind the CALENDAR_BOOKING plan feature
 * except the Google redirect callback, which is public (it carries a signed
 * state) and the connection-status probe.
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { and, calls, eq, oauthTokens } from '@handwerk40/db';
import { TRADE_LABELS_DE } from '@handwerk40/shared';
import { env } from '../../config/env.js';
import { assertFeature, loadTenant } from '../../http/guards.js';
import { notFound } from '../../lib/errors.js';
import { writeAudit } from '../../lib/audit.js';
import {
  authUrl,
  bookEvent,
  disconnectCalendar,
  getAvailability,
  handleCallback,
} from './calendar.service.js';

const availabilityQuery = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
});

const bookSchema = z.object({
  call_id: z.string().uuid().optional(),
  start: z.string().datetime(),
  end: z.string().datetime(),
  summary: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).optional(),
});

export async function calendarRoutes(app: FastifyInstance): Promise<void> {
  const { db, integrations } = app.ctx;

  // Begin the OAuth flow — returns the Google consent URL for the SPA to open.
  app.get('/connect', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    assertFeature(tenant, 'CALENDAR_BOOKING', 'Kalender-Anbindung');
    return { url: authUrl(integrations, tenant.id) };
  });

  // Public OAuth redirect target (state is signed). Redirects back to the SPA.
  app.get('/google/callback', async (request, reply) => {
    const { code, state, error } = (request.query ?? {}) as Record<string, string | undefined>;
    const base = env.PUBLIC_WEB_URL.replace(/\/$/u, '');
    if (error || !code || !state) {
      return reply.redirect(`${base}/settings?calendar=error`);
    }
    try {
      const tenantId = await handleCallback(db, integrations, code, state);
      await writeAudit(db, { tenantId, actor: 'oauth:google', action: 'calendar.connected', ip: request.ip });
      return reply.redirect(`${base}/settings?calendar=connected`);
    } catch {
      return reply.redirect(`${base}/settings?calendar=error`);
    }
  });

  // Connection status + linked account email.
  app.get('/status', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const [row] = await db
      .select({ email: oauthTokens.accountEmail })
      .from(oauthTokens)
      .where(and(eq(oauthTokens.tenantId, tenant.id), eq(oauthTokens.provider, 'google')))
      .limit(1);
    return { connected: Boolean(row), email: row?.email ?? null };
  });

  // Suggested free slots in a window.
  app.get('/availability', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    assertFeature(tenant, 'CALENDAR_BOOKING', 'Kalender-Anbindung');
    const { from, to } = availabilityQuery.parse(request.query);
    return getAvailability(db, integrations, tenant.id, from, to);
  });

  // Book an appointment, optionally linking it back to a call.
  app.post('/book', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    assertFeature(tenant, 'CALENDAR_BOOKING', 'Terminbuchung');
    const input = bookSchema.parse(request.body);

    let summary = input.summary ?? 'Handwerk40 Termin';
    let description = input.description ?? '';
    let call: typeof calls.$inferSelect | undefined;

    if (input.call_id) {
      [call] = await db
        .select()
        .from(calls)
        .where(and(eq(calls.id, input.call_id), eq(calls.tenantId, tenant.id)))
        .limit(1);
      if (!call) throw notFound('Anruf nicht gefunden.');
      const jobLabel = call.jobType ? TRADE_LABELS_DE[call.jobType] : 'Auftrag';
      const addr = call.address
        ? [call.address.street, call.address.house_number, call.address.plz, call.address.city]
            .filter(Boolean)
            .join(' ')
        : '';
      if (!input.summary) summary = `${jobLabel}: ${call.callerName ?? 'Kunde'}`;
      if (!input.description) {
        description = [
          call.problemDescription ? `Problem: ${call.problemDescription}` : '',
          addr ? `Adresse: ${addr}` : '',
          call.callerNumber ? `Telefon: ${call.callerNumber}` : '',
          'Gebucht über Handwerk40.',
        ]
          .filter(Boolean)
          .join('\n');
      }
    }

    const result = await bookEvent(db, integrations, tenant.id, {
      startISO: input.start,
      endISO: input.end,
      summary,
      description,
    });

    if (call) {
      await db.update(calls).set({ calendarEventId: result.eventId, handled: true }).where(eq(calls.id, call.id));
    }

    await writeAudit(db, {
      tenantId: tenant.id,
      actor: request.auth!.sub,
      action: 'calendar.booked',
      target: input.call_id ?? null,
      metadata: { eventId: result.eventId },
      ip: request.ip,
    });

    return { eventId: result.eventId, htmlLink: result.htmlLink };
  });

  // Disconnect the calendar.
  app.delete('/', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    await disconnectCalendar(db, tenant.id);
    await writeAudit(db, { tenantId: tenant.id, actor: request.auth!.sub, action: 'calendar.disconnected', ip: request.ip });
    return { ok: true };
  });
}
