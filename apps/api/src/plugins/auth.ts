/**
 * Authentication plugin. Decorates the instance with an `authenticate`
 * preHandler that accepts either an `Authorization: Bearer` token or the
 * httpOnly access cookie, verifies it, and exposes the claims on
 * `request.auth`. Role/feature gates build on top of this.
 */

import fp from 'fastify-plugin';
import { verifyAccessToken } from '../lib/jwt.js';
import { unauthorized } from '../lib/errors.js';
import { ACCESS_COOKIE } from '../http/cookies.js';

export const authPlugin = fp(async (app) => {
  app.decorateRequest('auth', undefined);
  app.decorateRequest('tenant', undefined);

  app.decorate('authenticate', async (request) => {
    const header = request.headers.authorization;
    const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    const token = bearer ?? request.cookies?.[ACCESS_COOKIE];
    if (!token) throw unauthorized();
    try {
      request.auth = await verifyAccessToken(token);
    } catch {
      throw unauthorized('Sitzung abgelaufen — bitte erneut anmelden.');
    }
  });
});
