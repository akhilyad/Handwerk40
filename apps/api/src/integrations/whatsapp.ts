/**
 * WhatsApp adapter — 360dialog (EU-hosted WhatsApp Business API, PRD §4.5 /
 * Feature 8 "WhatsApp-Zusammenfassung"). 360dialog forwards Meta's webhooks, so
 * inbound verification follows Meta's `X-Hub-Signature-256: sha256=<hmac>`
 * scheme (HMAC-SHA256 of the raw body keyed by the app secret).
 */

import { env } from '../config/env.js';
import { hmacSha256Hex, safeEqual } from '../lib/crypto.js';
import { logger } from '../lib/logger.js';
import type { WhatsAppPort } from './types.js';

const BASE = 'https://waba-v2.360dialog.io';

class Dialog360WhatsApp implements WhatsAppPort {
  readonly mode = 'live' as const;

  async sendText(input: { to: string; body: string }): Promise<{ id: string }> {
    const res = await fetch(`${BASE}/messages`, {
      method: 'POST',
      headers: { 'D360-API-KEY': env.DIALOG360_API_KEY!, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: input.to.replace(/^\+/, ''),
        type: 'text',
        text: { body: input.body },
      }),
    });
    if (!res.ok) throw new Error(`360dialog error ${res.status}: ${await res.text()}`);
    const json = (await res.json()) as { messages?: { id: string }[] };
    return { id: json.messages?.[0]?.id ?? 'unknown' };
  }

  verifyWebhook(rawBody: Buffer, headers: Record<string, string | undefined>): boolean {
    if (!env.DIALOG360_WEBHOOK_SECRET) return true;
    const header = headers['x-hub-signature-256'];
    if (!header) return false;
    const provided = header.replace(/^sha256=/, '');
    const expected = hmacSha256Hex(env.DIALOG360_WEBHOOK_SECRET, rawBody);
    return safeEqual(provided, expected);
  }
}

class MockWhatsApp implements WhatsAppPort {
  readonly mode = 'mock' as const;

  async sendText(input: { to: string; body: string }): Promise<{ id: string }> {
    const id = `mock_wa_${Date.now()}`;
    logger.info({ to: input.to, id }, '[mock whatsapp] would send');
    return { id };
  }

  verifyWebhook(rawBody: Buffer, headers: Record<string, string | undefined>): boolean {
    if (env.DIALOG360_WEBHOOK_SECRET) {
      const header = headers['x-hub-signature-256'];
      if (!header) return false;
      return safeEqual(header.replace(/^sha256=/, ''), hmacSha256Hex(env.DIALOG360_WEBHOOK_SECRET, rawBody));
    }
    return true;
  }
}

export function buildWhatsApp(): WhatsAppPort {
  return env.DIALOG360_API_KEY ? new Dialog360WhatsApp() : new MockWhatsApp();
}
