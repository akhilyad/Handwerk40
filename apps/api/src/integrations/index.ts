/**
 * Integration registry. Resolves every external dependency to a live or mock
 * adapter exactly once at boot and bundles them into the {@link Integrations}
 * object the feature layer consumes. The mode summary is logged so operators
 * can see at a glance which services are wired in this environment.
 */

import { logger } from '../lib/logger.js';
import { buildTelephony } from './retell.js';
import { buildVoice } from './elevenlabs.js';
import { buildCalendar } from './googleCalendar.js';
import { buildPayments } from './stripe.js';
import { buildEmail } from './email.js';
import { buildSms } from './sms.js';
import { buildWhatsApp } from './whatsapp.js';
import { buildStorage } from './storage.js';
import type { Integrations } from './types.js';

export * from './types.js';

let cached: Integrations | null = null;

export function buildIntegrations(): Integrations {
  if (cached) return cached;
  const integrations: Integrations = {
    telephony: buildTelephony(),
    voice: buildVoice(),
    calendar: buildCalendar(),
    payments: buildPayments(),
    email: buildEmail(),
    sms: buildSms(),
    whatsapp: buildWhatsApp(),
    storage: buildStorage(),
  };
  logger.info(
    {
      telephony: integrations.telephony.mode,
      voice: integrations.voice.mode,
      calendar: integrations.calendar.mode,
      payments: integrations.payments.mode,
      email: integrations.email.mode,
      sms: integrations.sms.mode,
      whatsapp: integrations.whatsapp.mode,
      storage: integrations.storage.mode,
    },
    'integration adapters resolved',
  );
  cached = integrations;
  return integrations;
}

/** Test helper — drop the cached registry so a fresh env is re-read. */
export function resetIntegrations(): void {
  cached = null;
}
