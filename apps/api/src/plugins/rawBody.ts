/**
 * Buffer-based JSON parser. Fastify's default JSON parser discards the original
 * bytes, but webhook signature verification (Retell, Stripe, 360dialog) needs
 * the exact payload. We parse JSON for normal handlers while stashing the raw
 * Buffer on `request.rawBody`.
 */

import fp from 'fastify-plugin';

export const rawBodyPlugin = fp(async (app) => {
  app.decorateRequest('rawBody', undefined);

  app.addContentTypeParser(
    'application/json',
    { parseAs: 'buffer' },
    (request, body: Buffer, done) => {
      request.rawBody = body;
      if (!body || body.length === 0) {
        done(null, undefined);
        return;
      }
      try {
        done(null, JSON.parse(body.toString('utf8')));
      } catch (err) {
        done(err as Error, undefined);
      }
    },
  );
});
