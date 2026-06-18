/**
 * Pricing & billing definitions (PRD §4.8). Single source of truth for plan
 * limits, overage rates, and feature gating. Amounts are in euro-cents to avoid
 * floating-point money bugs.
 */

import type { Tier } from './enums.js';

export interface PlanDefinition {
  tier: Tier;
  /** German product name (PRD Improvement 1). */
  name: string;
  monthlyCents: number;
  annualMonthlyEquivCents: number;
  includedMinutes: number;
  /** Overage price per minute, in cents. */
  overageCentsPerMinute: number;
  /** Max simultaneous calls (FR-2.9 / NFR table). `null` = unlimited. */
  concurrentCalls: number | null;
  features: PlanFeature[];
}

export type PlanFeature =
  | 'CALL_ANSWERING'
  | 'EMAIL_TRANSCRIPT'
  | 'CALENDAR_BOOKING'
  | 'SMS_ALERTS'
  | 'CRM_LOG'
  | 'QUOTE_MODULE'
  | 'CRAFTBOXX'
  | 'WHATSAPP'
  | 'ANALYTICS'
  | 'MULTI_LOCATION'
  | 'WHITE_LABEL'
  | 'PRIORITY_SUPPORT';

export const PLANS: Record<Tier, PlanDefinition> = {
  STARTER: {
    tier: 'STARTER',
    name: 'Empfang',
    monthlyCents: 8900,
    annualMonthlyEquivCents: 7400,
    includedMinutes: 200,
    overageCentsPerMinute: 8,
    concurrentCalls: 3,
    features: ['CALL_ANSWERING', 'EMAIL_TRANSCRIPT'],
  },
  GROWTH: {
    tier: 'GROWTH',
    name: 'Terminbuch',
    monthlyCents: 17900,
    annualMonthlyEquivCents: 14900,
    includedMinutes: 500,
    overageCentsPerMinute: 8,
    concurrentCalls: 3,
    features: [
      'CALL_ANSWERING',
      'EMAIL_TRANSCRIPT',
      'CALENDAR_BOOKING',
      'SMS_ALERTS',
      'CRM_LOG',
      'WHATSAPP',
      'ANALYTICS',
    ],
  },
  PRO: {
    tier: 'PRO',
    name: 'Angebot',
    monthlyCents: 29900,
    annualMonthlyEquivCents: 24900,
    includedMinutes: 1000,
    overageCentsPerMinute: 6,
    concurrentCalls: null,
    features: [
      'CALL_ANSWERING',
      'EMAIL_TRANSCRIPT',
      'CALENDAR_BOOKING',
      'SMS_ALERTS',
      'CRM_LOG',
      'QUOTE_MODULE',
      'CRAFTBOXX',
      'WHATSAPP',
      'ANALYTICS',
    ],
  },
  AGENCY: {
    tier: 'AGENCY',
    name: 'Meisterbund',
    monthlyCents: 59900,
    annualMonthlyEquivCents: 49900,
    includedMinutes: 3000,
    overageCentsPerMinute: 5,
    concurrentCalls: null,
    features: [
      'CALL_ANSWERING',
      'EMAIL_TRANSCRIPT',
      'CALENDAR_BOOKING',
      'SMS_ALERTS',
      'CRM_LOG',
      'QUOTE_MODULE',
      'CRAFTBOXX',
      'WHATSAPP',
      'ANALYTICS',
      'MULTI_LOCATION',
      'WHITE_LABEL',
      'PRIORITY_SUPPORT',
    ],
  },
};

export const TRIAL_DAYS = 14;

export function planHasFeature(tier: Tier, feature: PlanFeature): boolean {
  return PLANS[tier].features.includes(feature);
}

/** Compute overage cents for a billing period given minutes used. */
export function computeOverageCents(tier: Tier, minutesUsed: number): number {
  const plan = PLANS[tier];
  const overMinutes = Math.max(0, Math.ceil(minutesUsed) - plan.includedMinutes);
  return overMinutes * plan.overageCentsPerMinute;
}

export function formatEuroCents(cents: number): string {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100);
}
