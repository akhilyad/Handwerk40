/**
 * Signed file serving (FR-2.5, CR-1). In local-storage (dev) mode, recordings
 * and quote PDFs are served here behind an HMAC-signed, time-limited token —
 * the same URL shape the storage adapter mints. In R2 mode the signed URL points
 * straight at the EU bucket, so this route is a no-op (404).
 *
 * The route is public (no session) because the signed token *is* the
 * authorization; it is allow-listed from the rate limiter so large recordings
 * download cleanly.
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { localStorage, verifyFileToken } from '../../integrations/storage.js';
import { notFound, unauthorized } from '../../lib/errors.js';

const FILES_PREFIX = '/api/v1/files/';

const querySchema = z.object({
  exp: z.coerce.number().int().positive(),
  sig: z.string().min(16),
});

function contentTypeFor(key: string): string {
  if (key.endsWith('.pdf')) return 'application/pdf';
  if (key.endsWith('.wav')) return 'audio/wav';
  if (key.endsWith('.mp3')) return 'audio/mpeg';
  return 'application/octet-stream';
}

export async function fileRoutes(app: FastifyInstance): Promise<void> {
  // Wildcard so storage keys containing "/" resolve as a single logical path.
  app.get('/*', async (request, reply) => {
    if (env.STORAGE_DRIVER !== 'local') throw notFound('Datei nicht verfügbar.');

    // Derive the exact (decoded) storage key from the raw URL so it matches what
    // was HMAC-signed (the storage adapter signs the un-encoded key).
    const path = (request.raw.url ?? request.url).split('?')[0] ?? '';
    const idx = path.indexOf(FILES_PREFIX);
    const encoded = idx >= 0 ? path.slice(idx + FILES_PREFIX.length) : path.replace(/^\/+/u, '');
    const key = decodeURIComponent(encoded);
    if (!key || key.includes('..')) throw notFound('Datei nicht gefunden.');

    const { exp, sig } = querySchema.parse(request.query);
    if (!verifyFileToken(key, exp, sig)) throw unauthorized('Ungültiger oder abgelaufener Link.');

    let body: Buffer;
    try {
      body = await localStorage.read(key);
    } catch {
      throw notFound('Datei nicht gefunden.');
    }

    reply.header('Content-Type', contentTypeFor(key));
    reply.header('Cache-Control', 'private, no-store');
    reply.header('Content-Length', String(body.length));
    return reply.send(body);
  });
}
