/**
 * Billing service (PRD §4.8). Maps plan tiers to Stripe prices, drives Checkout
 * (SEPA + card) and the customer portal, and reconciles subscription lifecycle
 * webhooks back onto the tenant (status + tier). Usage/overage for the current
 * period is summarised for the dashboard. All money is euro-cents.
 */

import {
  type Db,
  type Tenant,
  and,
  eq,
  gte,
  tenants,
  usageRecords,
} from '@handwerk40/db';
import {
  type SubscriptionStatus,
  type Tier,
  PLANS,
  TRIAL_DAYS,
  computeOverageCents,
} from '@handwerk40/shared';
import type { PaymentPort } from '../../integrations/index.js';
import { env } from '../../config/env.js';
import { currentPeriod } from '../../lib/period.js';
import { badRequest } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';

/** Tier → configured Stripe price id (monthly). */
function priceMap(): Record<Tier, string | undefined> {
  return {
    STARTER: env.STRIPE_PRICE_STARTER,
    GROWTH: env.STRIPE_PRICE_GROWTH,
    PRO: env.STRIPE_PRICE_PRO,
    AGENCY: env.STRIPE_PRICE_AGENCY,
  };
}

export function priceIdForTier(tier: Tier): string | undefined {
  return priceMap()[tier];
}

export function tierForPriceId(priceId: string): Tier | null {
  const entries = Object.entries(priceMap()) as Array<[Tier, string | undefined]>;
  for (const [tier, id] of entries) if (id && id === priceId) return tier;
  return null;
}

export function mapStripeStatus(status: string | undefined): SubscriptionStatus {
  switch (status) {
    case 'trialing':
      return 'TRIALING';
    case 'active':
      return 'ACTIVE';
    case 'past_due':
    case 'unpaid':
      return 'PAST_DUE';
    case 'canceled':
      return 'CANCELED';
    default:
      return 'INCOMPLETE';
  }
}

function remainingTrialDays(tenant: Tenant): number {
  if (!tenant.trialEndsAt) return 0;
  const ms = tenant.trialEndsAt.getTime() - Date.now();
  return ms <= 0 ? 0 : Math.min(TRIAL_DAYS, Math.ceil(ms / 86_400_000));
}

export async function startCheckout(
  db: Db,
  payments: PaymentPort,
  tenant: Tenant,
  email: string,
  name: string,
  tier: Tier,
): Promise<{ url: string; sessionId: string }> {
  const priceId = priceIdForTier(tier);
  if (!priceId) throw badRequest(`Für den Tarif ${tier} ist kein Stripe-Preis konfiguriert.`);

  let customerId = tenant.stripeCustomerId;
  if (!customerId) {
    customerId = await payments.ensureCustomer({ tenantId: tenant.id, email, name });
    await db
      .update(tenants)
      .set({ stripeCustomerId: customerId, updatedAt: new Date() })
      .where(eq(tenants.id, tenant.id));
  }

  const base = env.PUBLIC_WEB_URL.replace(/\/$/u, '');
  return payments.createCheckoutSession({
    customerId,
    priceId,
    successUrl: `${base}/einstellungen/abrechnung?checkout=success`,
    cancelUrl: `${base}/einstellungen/abrechnung?checkout=cancel`,
    trialDays: remainingTrialDays(tenant),
  });
}

export async function openPortal(
  db: Db,
  payments: PaymentPort,
  tenant: Tenant,
  email: string,
  name: string,
): Promise<{ url: string }> {
  let customerId = tenant.stripeCustomerId;
  if (!customerId) {
    customerId = await payments.ensureCustomer({ tenantId: tenant.id, email, name });
    await db
      .update(tenants)
      .set({ stripeCustomerId: customerId, updatedAt: new Date() })
      .where(eq(tenants.id, tenant.id));
  }
  const base = env.PUBLIC_WEB_URL.replace(/\/$/u, '');
  return payments.createPortalSession({ customerId, returnUrl: `${base}/einstellungen/abrechnung` });
}

export interface BillingOverview {
  tier: Tier;
  planName: string;
  status: SubscriptionStatus;
  trialEndsAt: Date | null;
  monthlyCents: number;
  includedMinutes: number;
  minutesUsed: number;
  callsCount: number;
  overageCents: number;
}

export async function billingOverview(db: Db, tenant: Tenant): Promise<BillingOverview> {
  const { start } = currentPeriod();
  const [usage] = await db
    .select()
    .from(usageRecords)
    .where(and(eq(usageRecords.tenantId, tenant.id), gte(usageRecords.periodStart, start)))
    .limit(1);
  const secondsUsed = usage?.secondsUsed ?? 0;
  const minutesUsed = Math.ceil(secondsUsed / 60);
  const plan = PLANS[tenant.tier];
  return {
    tier: tenant.tier,
    planName: plan.name,
    status: tenant.subscriptionStatus,
    trialEndsAt: tenant.trialEndsAt,
    monthlyCents: plan.monthlyCents,
    includedMinutes: plan.includedMinutes,
    minutesUsed,
    callsCount: usage?.callsCount ?? 0,
    overageCents: computeOverageCents(tenant.tier, minutesUsed),
  };
}

/** Resolve which tenant a Stripe event belongs to. */
async function resolveTenant(
  db: Db,
  hints: { tenantId?: string; customerId?: string; subscriptionId?: string },
): Promise<Tenant | null> {
  if (hints.tenantId) {
    const [t] = await db.select().from(tenants).where(eq(tenants.id, hints.tenantId)).limit(1);
    if (t) return t;
  }
  if (hints.customerId) {
    const [t] = await db.select().from(tenants).where(eq(tenants.stripeCustomerId, hints.customerId)).limit(1);
    if (t) return t;
  }
  if (hints.subscriptionId) {
    const [t] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.stripeSubscriptionId, hints.subscriptionId))
      .limit(1);
    if (t) return t;
  }
  return null;
}

/**
 * Apply a verified Stripe webhook event to the tenant. Handles checkout
 * completion, subscription create/update/delete, and failed invoices. Unknown
 * event types are ignored.
 */
export async function applyBillingEvent(db: Db, event: { type: string; data: unknown }): Promise<void> {
  const obj = (event.data ?? {}) as Record<string, unknown>;
  const type = event.type;
  const metadata = (obj.metadata ?? {}) as Record<string, unknown>;
  const customerId = (obj.customer as string | undefined) ?? undefined;
  const subscriptionId =
    type.startsWith('customer.subscription')
      ? (obj.id as string | undefined)
      : (obj.subscription as string | undefined);

  const tenant = await resolveTenant(db, {
    tenantId: metadata.tenant_id as string | undefined,
    customerId,
    subscriptionId,
  });
  if (!tenant) {
    logger.warn({ type, customerId, subscriptionId }, 'stripe event for unknown tenant');
    return;
  }

  if (type === 'checkout.session.completed') {
    await db
      .update(tenants)
      .set({
        stripeCustomerId: customerId ?? tenant.stripeCustomerId,
        stripeSubscriptionId: (obj.subscription as string | undefined) ?? tenant.stripeSubscriptionId,
        subscriptionStatus: 'ACTIVE',
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, tenant.id));
    return;
  }

  if (type.startsWith('customer.subscription')) {
    const status: SubscriptionStatus = type.endsWith('deleted')
      ? 'CANCELED'
      : mapStripeStatus(obj.status as string | undefined);
    const items = (obj.items as { data?: Array<{ price?: { id?: string } }> } | undefined)?.data;
    const priceId = items?.[0]?.price?.id;
    const tier = priceId ? tierForPriceId(priceId) : null;
    await db
      .update(tenants)
      .set({
        stripeSubscriptionId: (obj.id as string | undefined) ?? tenant.stripeSubscriptionId,
        subscriptionStatus: status,
        ...(tier ? { tier } : {}),
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, tenant.id));
    return;
  }

  if (type === 'invoice.payment_failed') {
    await db
      .update(tenants)
      .set({ subscriptionStatus: 'PAST_DUE', updatedAt: new Date() })
      .where(eq(tenants.id, tenant.id));
  }
}
