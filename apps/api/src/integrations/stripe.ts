/**
 * Stripe adapter — subscriptions, SEPA + card, billing portal (PRD §4.6 /
 * Feature 5). Implemented over the raw REST API via fetch (form-encoded) so we
 * don't carry the Stripe SDK. Webhook signatures are verified manually against
 * the `Stripe-Signature` header (`t=<ts>,v1=<hmac>`), HMAC-SHA256 of
 * `<ts>.<rawBody>` keyed by STRIPE_WEBHOOK_SECRET (CR-10).
 *
 * Mock mode returns deterministic ids and a hosted-checkout stand-in that loops
 * back to the dashboard, so the upgrade → active-subscription path is testable
 * with no Stripe account.
 */

import { env } from '../config/env.js';
import { hmacSha256Hex, safeEqual } from '../lib/crypto.js';
import { logger } from '../lib/logger.js';
import type { PaymentPort } from './types.js';

const BASE = 'https://api.stripe.com/v1';

class StripeLive implements PaymentPort {
  readonly mode = 'live' as const;

  private async post<T>(path: string, form: Record<string, string>): Promise<T> {
    const res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(form),
    });
    if (!res.ok) throw new Error(`Stripe ${path} ${res.status}: ${await res.text()}`);
    return (await res.json()) as T;
  }

  async ensureCustomer(input: { tenantId: string; email: string; name: string }): Promise<string> {
    const res = await this.post<{ id: string }>('/customers', {
      email: input.email,
      name: input.name,
      'metadata[tenant_id]': input.tenantId,
    });
    return res.id;
  }

  async createCheckoutSession(input: {
    customerId: string;
    priceId: string;
    successUrl: string;
    cancelUrl: string;
    trialDays: number;
  }): Promise<{ url: string; sessionId: string }> {
    const res = await this.post<{ id: string; url: string }>('/checkout/sessions', {
      mode: 'subscription',
      customer: input.customerId,
      'line_items[0][price]': input.priceId,
      'line_items[0][quantity]': '1',
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      'subscription_data[trial_period_days]': String(input.trialDays),
      // SEPA Direct Debit + card — the two payment methods German SMBs expect.
      'payment_method_types[0]': 'card',
      'payment_method_types[1]': 'sepa_debit',
      locale: 'de',
      allow_promotion_codes: 'true',
    });
    return { url: res.url, sessionId: res.id };
  }

  async createPortalSession(input: { customerId: string; returnUrl: string }): Promise<{ url: string }> {
    const res = await this.post<{ url: string }>('/billing_portal/sessions', {
      customer: input.customerId,
      return_url: input.returnUrl,
    });
    return { url: res.url };
  }

  verifyWebhook(rawBody: Buffer, signature: string | undefined): { type: string; data: unknown } | null {
    if (!env.STRIPE_WEBHOOK_SECRET || !signature) return null;
    // Header: "t=1690000000,v1=hexsig[,v1=hexsig2]"
    const parts = Object.fromEntries(
      signature.split(',').map((kv) => {
        const i = kv.indexOf('=');
        return [kv.slice(0, i), kv.slice(i + 1)];
      }),
    ) as { t?: string; v1?: string };
    if (!parts.t || !parts.v1) return null;
    const expected = hmacSha256Hex(env.STRIPE_WEBHOOK_SECRET, `${parts.t}.${rawBody.toString('utf8')}`);
    if (!safeEqual(parts.v1, expected)) return null;
    const event = JSON.parse(rawBody.toString('utf8')) as { type: string; data: unknown };
    return { type: event.type, data: event.data };
  }
}

class StripeMock implements PaymentPort {
  readonly mode = 'mock' as const;

  async ensureCustomer(input: { tenantId: string; email: string }): Promise<string> {
    const id = `cus_mock_${input.tenantId.slice(0, 8)}`;
    logger.info({ id, email: input.email }, '[mock stripe] ensured customer');
    return id;
  }

  async createCheckoutSession(input: {
    priceId: string;
    successUrl: string;
  }): Promise<{ url: string; sessionId: string }> {
    const sessionId = `cs_mock_${Date.now()}`;
    // Loop straight to the success URL so onboarding completes offline.
    const url = `${input.successUrl}${input.successUrl.includes('?') ? '&' : '?'}mock_session=${sessionId}`;
    logger.info({ sessionId, priceId: input.priceId }, '[mock stripe] created checkout session');
    return { url, sessionId };
  }

  async createPortalSession(input: { returnUrl: string }): Promise<{ url: string }> {
    return { url: input.returnUrl };
  }

  verifyWebhook(rawBody: Buffer, signature: string | undefined): { type: string; data: unknown } | null {
    // If a secret is configured, enforce it even in mock mode.
    if (env.STRIPE_WEBHOOK_SECRET) {
      if (!signature) return null;
      const parts = Object.fromEntries(
        signature.split(',').map((kv) => {
          const i = kv.indexOf('=');
          return [kv.slice(0, i), kv.slice(i + 1)];
        }),
      ) as { t?: string; v1?: string };
      if (!parts.t || !parts.v1) return null;
      const expected = hmacSha256Hex(env.STRIPE_WEBHOOK_SECRET, `${parts.t}.${rawBody.toString('utf8')}`);
      if (!safeEqual(parts.v1, expected)) return null;
    }
    try {
      const event = JSON.parse(rawBody.toString('utf8')) as { type: string; data: unknown };
      return { type: event.type, data: event.data };
    } catch {
      return null;
    }
  }
}

export function buildPayments(): PaymentPort {
  return env.STRIPE_SECRET_KEY ? new StripeLive() : new StripeMock();
}
