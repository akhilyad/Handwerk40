/** SMS adapter — Twilio (DE numbers) live, console mock otherwise. */

import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import type { SmsPort } from './types.js';

class TwilioSms implements SmsPort {
  readonly mode = 'live' as const;
  async send(input: { to: string; body: string }) {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
    const auth = Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString('base64');
    const form = new URLSearchParams({
      To: input.to,
      From: env.TWILIO_FROM_NUMBER ?? '',
      Body: input.body,
    });
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
    });
    if (!res.ok) throw new Error(`Twilio error ${res.status}: ${await res.text()}`);
    const json = (await res.json()) as { sid: string };
    return { id: json.sid };
  }
}

class MockSms implements SmsPort {
  readonly mode = 'mock' as const;
  async send(input: { to: string; body: string }) {
    const id = `mock_sms_${Date.now()}`;
    logger.info({ to: input.to, body: input.body, id }, '[mock sms] would send');
    return { id };
  }
}

export function buildSms(): SmsPort {
  return env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN ? new TwilioSms() : new MockSms();
}
