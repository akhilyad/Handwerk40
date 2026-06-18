/**
 * Centralised error serialization. Domain errors (AppError), validation errors
 * (Zod), and the TKG greeting-compliance guard map to stable JSON envelopes;
 * everything else becomes a 500 with the detail logged but not leaked.
 */

import fp from 'fastify-plugin';
import { ZodError } from 'zod';
import { GreetingComplianceError } from '@handwerk40/shared';
import { AppError } from '../lib/errors.js';

interface HttpishError {
  statusCode?: number;
  code?: string;
  message?: string;
}

export const errorHandlerPlugin = fp(async (app) => {
  app.setErrorHandler((err, request, reply) => {
    if (err instanceof AppError) {
      return reply
        .code(err.statusCode)
        .send({ error: { code: err.code, message: err.message, details: err.details } });
    }

    if (err instanceof ZodError) {
      return reply
        .code(400)
        .send({ error: { code: 'VALIDATION', message: 'Eingabe ungültig.', details: err.flatten() } });
    }

    if (err instanceof GreetingComplianceError) {
      return reply
        .code(422)
        .send({ error: { code: 'GREETING_NONCOMPLIANT', message: err.message } });
    }

    // Fastify's own 4xx (body parsing, rate limit, etc.) — pass through.
    const e = err as HttpishError;
    if (e.statusCode && e.statusCode >= 400 && e.statusCode < 500) {
      return reply
        .code(e.statusCode)
        .send({ error: { code: e.code ?? 'BAD_REQUEST', message: e.message ?? 'Ungültige Anfrage.' } });
    }

    request.log.error({ err }, 'unhandled error');
    return reply.code(500).send({ error: { code: 'INTERNAL', message: 'Interner Serverfehler.' } });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Route nicht gefunden.' } });
  });
});
