/**
 * Webhook signature verification (PRD §4.6 CR-10). The mock adapters enforce
 * signatures whenever a secret is configured — vitest.config.ts sets both
 * RETELL_WEBHOOK_SECRET and STRIPE_WEBHOOK_SECRET so we exercise the real
 * HMAC path with no live vendor keys.
 */
import { describe, it, expect } from 'vitest';
import { buildTelephony } from '../src/integrations/retell.js';
import { buildPayments } from '../src/integrations/stripe.js';
import { env } from '../src/config/env.js';
import { hmacSha256Hex } from '../src/lib/crypto.js';

describe('Retell webhook verification', () => {
  const tele = buildTelephony();
  const raw = Buffer.from(JSON.stringify({ event: 'call_ended', call: { call_id: 'c_1' } }));

  it('runs in mock mode without a live API key', () => {
    expect(tele.mode).toBe('mock');
  });

  it('accepts a correctly signed body', () => {
    const sig = hmacSha256Hex(env.RETELL_WEBHOOK_SECRET!, raw);
    expect(tele.verifyWebhook(raw, sig)).toBe(true);
  });

  it('rejects a bad signature, a missing signature, and a tampered body', () => {
    const sig = hmacSha256Hex(env.RETELL_WEBHOOK_SECRET!, raw);
    expect(tele.verifyWebhook(raw, 'deadbeef')).toBe(false);
    expect(tele.verifyWebhook(raw, undefined)).toBe(false);
    expect(tele.verifyWebhook(Buffer.from(raw.toString('utf8') + ' '), sig)).toBe(false);
  });
});

describe('Stripe webhook verification', () => {
  const pay = buildPayments();
  const event = { type: 'checkout.session.completed', data: { object: { id: 'cs_test_1' } } };
  const raw = Buffer.from(JSON.stringify(event));
  const t = '1700000000';
  const signedHeader = (ts: string, body: Buffer) =>
    `t=${ts},v1=${hmacSha256Hex(env.STRIPE_WEBHOOK_SECRET!, `${ts}.${body.toString('utf8')}`)}`;

  it('runs in mock mode without a live secret key', () => {
    expect(pay.mode).toBe('mock');
  });

  it('parses a correctly signed event', () => {
    const res = pay.verifyWebhook(raw, signedHeader(t, raw));
    expect(res).not.toBeNull();
    expect(res!.type).toBe('checkout.session.completed');
    expect(res!.data).toEqual({ object: { id: 'cs_test_1' } });
  });

  it('rejects a bad signature, a missing header, and a malformed header', () => {
    expect(pay.verifyWebhook(raw, `t=${t},v1=deadbeef`)).toBeNull();
    expect(pay.verifyWebhook(raw, undefined)).toBeNull();
    expect(pay.verifyWebhook(raw, 'garbage-without-v1')).toBeNull();
  });
});
