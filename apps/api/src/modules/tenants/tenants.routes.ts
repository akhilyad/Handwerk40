/**
 * Tenant routes — the authenticated owner managing their own Betrieb: complete
 * onboarding, read/update settings, and toggle call forwarding. Every handler is
 * scoped to the caller's tenant (resolved from the access token), so there is no
 * tenant id in the path.
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { onboardingSchema, updateSettingsSchema } from '@handwerk40/shared';
import { loadTenant } from '../../http/guards.js';
import { publicTenant } from '../../http/presenters.js';
import { writeAudit } from '../../lib/audit.js';
import {
  completeOnboarding,
  hasCalendarConnected,
  setForwardingActive,
  updateTenantSettings,
} from './tenants.service.js';

const forwardingSchema = z.object({ active: z.boolean() });

export async function tenantRoutes(app: FastifyInstance): Promise<void> {
  const { db, integrations } = app.ctx;

  // Read the caller's tenant (with live calendar-connection flag).
  app.get('/', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const hasCalendar = await hasCalendarConnected(db, tenant.id);
    return { tenant: publicTenant(tenant, { hasCalendar }) };
  });

  // Complete the onboarding wizard: provision agent + number, accept AVV.
  app.post('/onboarding', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const input = onboardingSchema.parse(request.body);
    const result = await completeOnboarding(db, integrations, tenant, input);
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: request.auth!.sub,
      action: 'tenant.onboarding_completed',
      metadata: { agentId: result.agentId, virtualNumber: result.virtualNumber },
      ip: request.ip,
    });
    return {
      tenant: publicTenant(result.tenant),
      virtualNumber: result.virtualNumber,
      agentId: result.agentId,
      testCallId: result.testCallId,
    };
  });

  // Update settings (voice, dialect, greeting, retention, notifications, …).
  app.patch('/settings', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const input = updateSettingsSchema.parse(request.body);
    const saved = await updateTenantSettings(db, integrations, tenant, input);
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: request.auth!.sub,
      action: 'tenant.settings_updated',
      metadata: { fields: Object.keys(input) },
      ip: request.ip,
    });
    const hasCalendar = await hasCalendarConnected(db, saved.id);
    return { tenant: publicTenant(saved, { hasCalendar }) };
  });

  // Owner confirms (or disables) carrier call-forwarding to the virtual number.
  app.post('/forwarding', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const { active } = forwardingSchema.parse(request.body);
    const saved = await setForwardingActive(db, tenant.id, active);
    return { tenant: publicTenant(saved) };
  });
}
