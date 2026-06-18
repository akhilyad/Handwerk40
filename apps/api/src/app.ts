/**
 * Fastify application assembly. Builds the HTTP app from an {@link AppContext}
 * (db, integrations, queue): registers the raw-body parser, security hardening,
 * auth, and the centralised error handler, then mounts every feature module
 * under /api/v1. Process concerns (DB init, migrations, listening) live in
 * server.ts so the app itself stays trivially testable.
 */

import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import { env } from './config/env.js';
import type { AppContext } from './context.js';
import { logger } from './lib/logger.js';
import { authPlugin } from './plugins/auth.js';
import { errorHandlerPlugin } from './plugins/errorHandler.js';
import { rawBodyPlugin } from './plugins/rawBody.js';
import { securityPlugin } from './plugins/security.js';

import { authRoutes } from './modules/auth/auth.routes.js';
import { tenantRoutes } from './modules/tenants/tenants.routes.js';
import { callRoutes } from './modules/calls/calls.routes.js';
import { calendarRoutes } from './modules/calendar/calendar.routes.js';
import { quoteRoutes } from './modules/quotes/quotes.routes.js';
import { billingRoutes } from './modules/billing/billing.routes.js';
import { analyticsRoutes } from './modules/analytics/analytics.routes.js';
import { complianceRoutes } from './modules/compliance/compliance.routes.js';
import { webhookRoutes } from './modules/webhooks/webhooks.routes.js';
import { fileRoutes } from './modules/files/files.routes.js';
import { devRoutes } from './modules/dev/dev.routes.js';

export async function buildApp(ctx: AppContext): Promise<FastifyInstance> {
  const app = Fastify({
    // Widen to FastifyBaseLogger so the instance type matches FastifyInstance:
    // passing the concrete pino instance would specialise the Logger type param.
    loggerInstance: logger as FastifyBaseLogger,
    trustProxy: true,
    bodyLimit: 5 * 1024 * 1024, // 5 MB — accommodates webhook payloads
    disableRequestLogging: env.NODE_ENV === 'test',
  });

  app.decorate('ctx', ctx);

  // Order matters: rawBody parser must be registered before routes consume
  // bodies; security + auth decorate the instance the routes rely on.
  await app.register(rawBodyPlugin);
  await app.register(securityPlugin);
  await app.register(authPlugin);
  await app.register(errorHandlerPlugin);

  app.get('/health', async () => ({
    status: 'ok',
    service: 'handwerk40-api',
    time: new Date().toISOString(),
    integrations: {
      telephony: ctx.integrations.telephony.mode,
      voice: ctx.integrations.voice.mode,
      calendar: ctx.integrations.calendar.mode,
      payments: ctx.integrations.payments.mode,
      email: ctx.integrations.email.mode,
      sms: ctx.integrations.sms.mode,
      whatsapp: ctx.integrations.whatsapp.mode,
      storage: ctx.integrations.storage.mode,
    },
  }));

  await app.register(
    async (v1) => {
      await v1.register(authRoutes, { prefix: '/auth' });
      await v1.register(tenantRoutes, { prefix: '/tenant' });
      await v1.register(callRoutes, { prefix: '/calls' });
      await v1.register(calendarRoutes, { prefix: '/calendar' });
      await v1.register(quoteRoutes, { prefix: '/quotes' });
      await v1.register(billingRoutes, { prefix: '/billing' });
      await v1.register(analyticsRoutes, { prefix: '/analytics' });
      await v1.register(complianceRoutes, { prefix: '/compliance' });
      await v1.register(webhookRoutes, { prefix: '/webhooks' });
      await v1.register(fileRoutes, { prefix: '/files' });
      if (env.NODE_ENV !== 'production') {
        await v1.register(devRoutes, { prefix: '/dev' });
      }
    },
    { prefix: '/api/v1' },
  );

  return app;
}
