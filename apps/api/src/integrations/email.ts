/** Email adapter — Resend (EU) live, console mock otherwise. */

import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import type { EmailPort } from './types.js';

class ResendEmail implements EmailPort {
  readonly mode = 'live' as const;
  async send(input: { to: string; subject: string; html: string; text: string }) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });
    if (!res.ok) throw new Error(`Resend error ${res.status}: ${await res.text()}`);
    const json = (await res.json()) as { id: string };
    return { id: json.id };
  }
}

class MockEmail implements EmailPort {
  readonly mode = 'mock' as const;
  async send(input: { to: string; subject: string; html: string; text: string }) {
    const id = `mock_email_${Date.now()}`;
    logger.info({ to: input.to, subject: input.subject, id }, '[mock email] would send');
    return { id };
  }
}

export function buildEmail(): EmailPort {
  return env.RESEND_API_KEY ? new ResendEmail() : new MockEmail();
}
