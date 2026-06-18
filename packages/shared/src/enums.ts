/**
 * Canonical enumerations shared across the API, database, and web dashboard.
 * Defined once here as `as const` tuples so they can be reused for Zod schemas,
 * Drizzle pgEnum definitions, and exhaustive TypeScript switches.
 */

export const TRADE_TYPES = ['HVAC', 'PLUMBING', 'ELECTRICAL', 'ROOFING', 'GENERAL'] as const;
export type TradeType = (typeof TRADE_TYPES)[number];

/** German-facing labels for trade types (dashboard + quote documents). */
export const TRADE_LABELS_DE: Record<TradeType, string> = {
  HVAC: 'Heizung / Klima / Sanitär',
  PLUMBING: 'Sanitär / Klempnerei',
  ELECTRICAL: 'Elektro',
  ROOFING: 'Dachdecker',
  GENERAL: 'Allgemeines Handwerk',
};

export const TIERS = ['STARTER', 'GROWTH', 'PRO', 'AGENCY'] as const;
export type Tier = (typeof TIERS)[number];

export const CALL_CHANNELS = ['PHONE', 'WHATSAPP'] as const;
export type CallChannel = (typeof CALL_CHANNELS)[number];

export const URGENCY_LEVELS = ['URGENT', 'STANDARD', 'FLEXIBLE'] as const;
export type Urgency = (typeof URGENCY_LEVELS)[number];

/** Disposition of a completed call (FR-2.4, data model 4.4). */
export const DISPOSITIONS = ['QUALIFIED', 'PARTIAL', 'FAILED', 'ESCALATED'] as const;
export type Disposition = (typeof DISPOSITIONS)[number];

export const QUOTE_STATUSES = ['DRAFT', 'SENT', 'ACCEPTED', 'DECLINED'] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const SUBSCRIPTION_STATUSES = [
  'TRIALING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELED',
  'INCOMPLETE',
] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const USER_ROLES = ['OWNER', 'STAFF'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Voice persona presets pre-created in ElevenLabs (integration spec 4.5). */
export const VOICE_PERSONAS = [
  'DE_MALE_FRIENDLY',
  'DE_FEMALE_FRIENDLY',
  'DE_BAVARIAN_MALE',
  'DE_FEMALE_NEUTRAL',
] as const;
export type VoicePersona = (typeof VOICE_PERSONAS)[number];

export const NOTIFICATION_CHANNELS = ['EMAIL', 'SMS', 'BOTH'] as const;
export type NotificationChannelPref = (typeof NOTIFICATION_CHANNELS)[number];

/** German dialects the agent must support (FR-2.6). */
export const DIALECTS = [
  'STANDARD',
  'BAVARIAN',
  'SAXON',
  'SWISS',
  'AUSTRIAN',
  'RUHRPOTT',
] as const;
export type Dialect = (typeof DIALECTS)[number];
