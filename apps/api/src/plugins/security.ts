/**
 * Baseline HTTP hardening: Helmet headers, CORS scoped to the dashboard origin
 * (credentials enabled for cookie auth), cookie parsing, and IP rate limiting.
 * Webhooks and the health probe are exempt from the limiter.
 */

import fp from 'fastify-plugin';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import { env } from '../config/env.js';

export const securityPlugin = fp(async (app) => {
  await app.register(helmet, {
    // The API serves JSON + signed file downloads, not HTML, so a strict CSP
    // and CORP would only get in the way of the separate web origin.
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: false,
  });

  await app.register(cors, {
    origin: [env.PUBLIC_WEB_URL],
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await app.register(cookie);

  await app.register(rateLimit, {
    max: 300,
    timeWindow: '1 minute',
    allowList: (request) =>
      request.url.startsWith('/api/v1/webhooks') || request.url.startsWith('/health'),
  });
});
