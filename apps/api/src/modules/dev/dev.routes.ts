/**
 * Development-only helpers. Registered solely when NODE_ENV !== 'production'.
 * `simulate-call` synthesises a Retell-shaped payload and runs it through the
 * real ingestion pipeline, so the whole call → qualify → notify → dashboard flow
 * can be exercised with zero telephony credentials.
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { loadTenant } from '../../http/guards.js';
import { randomToken } from '../../lib/crypto.js';
import { ingestCallEvent, normalizeRetellEvent } from '../calls/calls.service.js';

const simSchema = z.object({
  caller_name: z.string().default('Familie Schmidt'),
  caller_number: z.string().default('+49 170 1234567'),
  problem_description: z.string().default('Heizung komplett ausgefallen, kein Warmwasser im ganzen Haus.'),
  emergency: z.boolean().default(false),
  duration_seconds: z.number().int().min(10).max(3600).default(95),
});

export async function devRoutes(app: FastifyInstance): Promise<void> {
  const { db, integrations, queue } = app.ctx;

  app.post('/simulate-call', { preHandler: app.authenticate }, async (request, reply) => {
    const tenant = await loadTenant(db, request);
    const input = simSchema.parse(request.body ?? {});

    const problem = input.emergency
      ? `NOTFALL: ${input.problem_description}`
      : input.problem_description;
    const now = Date.now();
    const callId = `sim_${randomToken(8)}`;

    const payload = {
      event: 'call_analyzed',
      call: {
        call_id: callId,
        from_number: input.caller_number,
        to_number: tenant.virtualNumber ?? undefined,
        start_timestamp: now - input.duration_seconds * 1000,
        end_timestamp: now,
        transcript:
          `Agent: Guten Tag, Sie sind mit dem KI-Empfang von ${tenant.businessName} verbunden. Wie kann ich helfen?\n` +
          `Kunde: ${problem}\n` +
          `Agent: Das tut mir leid. Darf ich Ihren Namen und eine Rückrufnummer notieren?\n` +
          `Kunde: ${input.caller_name}, ${input.caller_number}.`,
        call_analysis: {
          custom_analysis_data: {
            caller_name: input.caller_name,
            callback_number: input.caller_number,
            problem_description: problem,
          },
        },
        metadata: { tenant_id: tenant.id },
      },
    };

    const evt = normalizeRetellEvent(payload);
    if (!evt) return reply.code(400).send({ error: { code: 'BAD_REQUEST', message: 'Simulation fehlgeschlagen.' } });
    const result = await ingestCallEvent(db, integrations, queue, evt);
    return reply.code(201).send(result);
  });
}
