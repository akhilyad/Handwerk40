/**
 * Integration ports (hexagonal architecture). Feature code depends only on
 * these interfaces; concrete adapters (live HTTP or mock) are selected at boot
 * by {@link buildIntegrations} based on which credentials are present. This is
 * what lets the platform run end-to-end with zero third-party accounts.
 */

import type { Dialect, TradeType, VoicePersona } from '@handwerk40/shared';

// --- Telephony / voice agent (Retell AI) ------------------------------------

export interface AgentConfigInput {
  tenantId: string;
  businessName: string;
  tradeType: TradeType;
  ownerFirstName: string;
  dialect: Dialect;
  voiceId: string;
  warmTransferEnabled: boolean;
  warmTransferNumber: string | null;
  greetingOverride?: string;
  /** Full system prompt from buildAgentPrompt(). */
  prompt: string;
}

export interface TelephonyPort {
  readonly mode: 'live' | 'mock';
  configureAgent(input: AgentConfigInput): Promise<{ agentId: string }>;
  provisionNumber(input: { tenantId: string; areaCode?: string }): Promise<{ phoneNumber: string }>;
  /** Verify the inbound webhook signature (HMAC). */
  verifyWebhook(rawBody: Buffer, signature: string | undefined): boolean;
  /** Trigger a demo/test call to the owner during onboarding (FR onboarding 5). */
  placeTestCall(input: { agentId: string; toNumber: string }): Promise<{ callId: string }>;
}

// --- Voice synthesis (ElevenLabs) -------------------------------------------

export interface VoicePort {
  readonly mode: 'live' | 'mock';
  resolveVoiceId(persona: VoicePersona): string;
}

// --- Calendar (Google) ------------------------------------------------------

export interface CalendarTokens {
  access_token: string;
  refresh_token: string;
  expiry: number; // epoch ms
  scope?: string;
}

export interface CalendarSlot {
  start: string; // ISO
  end: string; // ISO
}

export interface CalendarPort {
  readonly mode: 'live' | 'mock';
  getAuthUrl(state: string): string;
  exchangeCode(code: string): Promise<{ tokens: CalendarTokens; email: string | null }>;
  refresh(tokens: CalendarTokens): Promise<CalendarTokens>;
  freeBusy(tokens: CalendarTokens, fromISO: string, toISO: string): Promise<CalendarSlot[]>;
  createEvent(
    tokens: CalendarTokens,
    event: {
      summary: string;
      description: string;
      startISO: string;
      endISO: string;
      colorId?: string;
    },
  ): Promise<{ eventId: string; htmlLink: string }>;
}

// --- Payments (Stripe) ------------------------------------------------------

export interface PaymentPort {
  readonly mode: 'live' | 'mock';
  ensureCustomer(input: { tenantId: string; email: string; name: string }): Promise<string>;
  createCheckoutSession(input: {
    customerId: string;
    priceId: string;
    successUrl: string;
    cancelUrl: string;
    trialDays: number;
  }): Promise<{ url: string; sessionId: string }>;
  createPortalSession(input: { customerId: string; returnUrl: string }): Promise<{ url: string }>;
  verifyWebhook(rawBody: Buffer, signature: string | undefined): { type: string; data: unknown } | null;
}

// --- Email (Resend) ---------------------------------------------------------

export interface EmailPort {
  readonly mode: 'live' | 'mock';
  send(input: { to: string; subject: string; html: string; text: string }): Promise<{ id: string }>;
}

// --- SMS (Twilio) -----------------------------------------------------------

export interface SmsPort {
  readonly mode: 'live' | 'mock';
  send(input: { to: string; body: string }): Promise<{ id: string }>;
}

// --- WhatsApp (360dialog) ---------------------------------------------------

export interface WhatsAppPort {
  readonly mode: 'live' | 'mock';
  sendText(input: { to: string; body: string }): Promise<{ id: string }>;
  verifyWebhook(rawBody: Buffer, headers: Record<string, string | undefined>): boolean;
}

// --- Object storage (Cloudflare R2 / local) ---------------------------------

export interface StoragePort {
  readonly mode: 'live' | 'mock';
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Presigned, time-limited URL (CR-1 EU residency, FR-2.5). */
  signedUrl(key: string, expiresInSeconds: number): Promise<string>;
  delete(key: string): Promise<void>;
}

export interface Integrations {
  telephony: TelephonyPort;
  voice: VoicePort;
  calendar: CalendarPort;
  payments: PaymentPort;
  email: EmailPort;
  sms: SmsPort;
  whatsapp: WhatsAppPort;
  storage: StoragePort;
}
