/**
 * German display labels and badge tones for the canonical enums. The label
 * source of truth for trades/urgency lives in @handwerk40/shared; everything
 * dashboard-specific (tone mapping, voice/dialect copy) is defined here.
 */

import {
  type Dialect,
  type Disposition,
  type NotificationChannelPref,
  type PlanFeature,
  type SubscriptionStatus,
  type Urgency,
  type VoicePersona,
  TRADE_LABELS_DE,
  URGENCY_BADGE,
} from '@handwerk40/shared';

export { TRADE_LABELS_DE, URGENCY_BADGE };

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'destructive';

export const DISPOSITION_LABELS: Record<Disposition, string> = {
  QUALIFIED: 'Qualifiziert',
  PARTIAL: 'Teilweise',
  FAILED: 'Unvollständig',
  ESCALATED: 'Eskaliert',
};

export const DISPOSITION_TONE: Record<Disposition, Tone> = {
  QUALIFIED: 'success',
  PARTIAL: 'warning',
  FAILED: 'neutral',
  ESCALATED: 'destructive',
};

export const DISPOSITION_DESCRIPTION: Record<Disposition, string> = {
  QUALIFIED: 'Alle Eckdaten erfasst — bereit zur Terminvergabe.',
  PARTIAL: 'Teilweise erfasst — ein Rückruf kann nötig sein.',
  FAILED: 'Keine verwertbaren Daten erfasst.',
  ESCALATED: 'Notfall erkannt — sofort bearbeiten.',
};

export const URGENCY_LABELS: Record<Urgency, string> = {
  URGENT: URGENCY_BADGE.URGENT.label,
  STANDARD: URGENCY_BADGE.STANDARD.label,
  FLEXIBLE: URGENCY_BADGE.FLEXIBLE.label,
};

export const URGENCY_TONE: Record<Urgency, Tone> = {
  URGENT: 'destructive',
  STANDARD: 'warning',
  FLEXIBLE: 'success',
};

export const VOICE_PERSONA_LABELS: Record<VoicePersona, string> = {
  DE_MALE_FRIENDLY: 'Männlich · freundlich',
  DE_FEMALE_FRIENDLY: 'Weiblich · freundlich',
  DE_BAVARIAN_MALE: 'Männlich · bayrisch',
  DE_FEMALE_NEUTRAL: 'Weiblich · neutral',
};

export const DIALECT_LABELS: Record<Dialect, string> = {
  STANDARD: 'Hochdeutsch',
  BAVARIAN: 'Bayrisch',
  SAXON: 'Sächsisch',
  SWISS: 'Schweizerdeutsch',
  AUSTRIAN: 'Österreichisch',
  RUHRPOTT: 'Ruhrpott',
};

export const NOTIFICATION_CHANNEL_LABELS: Record<NotificationChannelPref, string> = {
  EMAIL: 'Nur E-Mail',
  SMS: 'Nur SMS',
  BOTH: 'E-Mail + SMS',
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  TRIALING: 'Testphase',
  ACTIVE: 'Aktiv',
  PAST_DUE: 'Zahlung überfällig',
  CANCELED: 'Gekündigt',
  INCOMPLETE: 'Unvollständig',
};

export const SUBSCRIPTION_STATUS_TONE: Record<SubscriptionStatus, Tone> = {
  TRIALING: 'info',
  ACTIVE: 'success',
  PAST_DUE: 'destructive',
  CANCELED: 'neutral',
  INCOMPLETE: 'warning',
};

export const QUOTE_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Entwurf',
  SENT: 'Versendet',
  ACCEPTED: 'Angenommen',
  DECLINED: 'Abgelehnt',
};

export const QUOTE_STATUS_TONE: Record<string, Tone> = {
  DRAFT: 'neutral',
  SENT: 'info',
  ACCEPTED: 'success',
  DECLINED: 'destructive',
};

export const FEATURE_LABELS: Record<PlanFeature, string> = {
  CALL_ANSWERING: 'KI-Anrufannahme rund um die Uhr',
  EMAIL_TRANSCRIPT: 'E-Mail-Zusammenfassung & Transkript',
  CALENDAR_BOOKING: 'Kalender-Anbindung & Terminbuchung',
  SMS_ALERTS: 'SMS-Sofortbenachrichtigung',
  CRM_LOG: 'Anruf-Protokoll & Kundenhistorie',
  QUOTE_MODULE: 'Angebots-Modul (DIN-konform)',
  CRAFTBOXX: 'Craftboxx-Integration',
  WHATSAPP: 'WhatsApp-Anfragen',
  ANALYTICS: 'Statistiken & Auswertungen',
  MULTI_LOCATION: 'Mehrere Standorte',
  WHITE_LABEL: 'White-Label-Branding',
  PRIORITY_SUPPORT: 'Priorisierter Support',
};

export const CHANNEL_LABELS: Record<string, string> = {
  PHONE: 'Telefon',
  WHATSAPP: 'WhatsApp',
};

/** Weekday short labels, index 0 = Sunday (matches JS getDay / API weekday). */
export const WEEKDAYS_DE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'] as const;
export const WEEKDAYS_DE_LONG = [
  'Sonntag',
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
] as const;
