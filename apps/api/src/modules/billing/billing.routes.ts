/**
 * Billing routes (PRD §4.8). Authenticated overview + plan catalogue, and the
 * two Stripe redirect flows (Checkout, Customer Portal). The Stripe webhook is
 * handled separately in the signature-verified webhooks router.
 */

import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { PLANS, TIERS, TRIAL_DAYS, formatEuroCents } from '@handwerk40/shared';
import { loadTenant } from '../../http/guards.js';
import { writeAudit } from '../../lib/audit.js';
import { billingOverview, openPortal, startCheckout } from './billing.service.js';

const checkoutSchema = z.object({ tier: z.enum(TIERS) });

export async function billingRoutes(app: FastifyInstance): Promise<void> {
  const { db, integrations } = app.ctx;

  app.get('/overview', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    return billingOverview(db, tenant);
  });

  // Public plan catalogue (used by onboarding + the upgrade screen).
  app.get('/plans', async () => ({
    trialDays: TRIAL_DAYS,
    plans: TIERS.map((t) => {
      const p = PLANS[t];
      return {
        tier: p.tier,
        name: p.name,
        monthlyCents: p.monthlyCents,
        monthlyLabel: formatEuroCents(p.monthlyCents),
        annualMonthlyEquivCents: p.annualMonthlyEquivCents,
        annualMonthlyEquivLabel: formatEuroCents(p.annualMonthlyEquivCents),
        includedMinutes: p.includedMinutes,
        overageCentsPerMinute: p.overageCentsPerMinute,
        concurrentCalls: p.concurrentCalls,
        features: p.features,
      };
    }),
  }));

  app.post('/checkout', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    const { tier } = checkoutSchema.parse(request.body);
    const session = await startCheckout(
      db,
      integrations.payments,
      tenant,
      tenant.ownerEmail,
      tenant.ownerName,
      tier,
    );
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: request.auth!.sub,
      action: 'billing.checkout_started',
      target: tier,
      ip: request.ip,
    });
    return session;
  });

  app.post('/portal', { preHandler: app.authenticate }, async (request) => {
    const tenant = await loadTenant(db, request);
    return openPortal(db, integrations.payments, tenant, tenant.ownerEmail, tenant.ownerName);
  });
}
