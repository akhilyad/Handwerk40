/**
 * Analytics routes (PRD §4.3 Feature 5). Gated on the ANALYTICS plan feature
 * (GROWTH+). Returns KPI + trend data for a rolling window (default 30 days).
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { assertFeature, loadTenant } from '../../http/guards.js';
import { getAnalytics } from './analytics.service.js';

const querySchema = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });

export async function analyticsRoutes(app: FastifyInstance): Promise<void> {
  const { db } = app.ctx;

  app.get('/', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    assertFeature(tenant, 'ANALYTICS', 'Statistiken');
    const { days } = querySchema.parse(request.query);
    return getAnalytics(db, tenant, days);
  });
}
