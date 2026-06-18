/**
 * Pricing & billing (PRD §4.8) — plan table, feature gating, overage math.
 */
import { describe, it, expect } from 'vitest';
import {
  PLANS,
  TIERS,
  TRIAL_DAYS,
  planHasFeature,
  computeOverageCents,
  formatEuroCents,
} from '@handwerk40/shared';

describe('PLANS table', () => {
  it('defines every tier with a self-consistent key', () => {
    for (const tier of TIERS) {
      expect(PLANS[tier].tier).toBe(tier);
    }
  });

  it('prices the annual plan below the monthly plan for every tier', () => {
    for (const tier of TIERS) {
      expect(PLANS[tier].annualMonthlyEquivCents).toBeLessThan(PLANS[tier].monthlyCents);
    }
  });

  it('increases included minutes as tiers go up', () => {
    expect(PLANS.STARTER.includedMinutes).toBeLessThan(PLANS.GROWTH.includedMinutes);
    expect(PLANS.GROWTH.includedMinutes).toBeLessThan(PLANS.PRO.includedMinutes);
    expect(PLANS.PRO.includedMinutes).toBeLessThan(PLANS.AGENCY.includedMinutes);
  });

  it('gives the top tiers unlimited concurrency', () => {
    expect(PLANS.STARTER.concurrentCalls).toBe(3);
    expect(PLANS.PRO.concurrentCalls).toBeNull();
    expect(PLANS.AGENCY.concurrentCalls).toBeNull();
  });
});

describe('planHasFeature', () => {
  it('gates features by tier', () => {
    expect(planHasFeature('STARTER', 'CALL_ANSWERING')).toBe(true);
    expect(planHasFeature('STARTER', 'QUOTE_MODULE')).toBe(false);
    expect(planHasFeature('GROWTH', 'CALENDAR_BOOKING')).toBe(true);
    expect(planHasFeature('PRO', 'QUOTE_MODULE')).toBe(true);
  });
});

describe('computeOverageCents', () => {
  it('charges nothing within the included allowance', () => {
    expect(computeOverageCents('STARTER', 150)).toBe(0);
    expect(computeOverageCents('STARTER', 200)).toBe(0);
  });
  it('charges the per-minute rate for whole over-minutes', () => {
    expect(computeOverageCents('STARTER', 250)).toBe(50 * 8); // 400
  });
  it('rounds partial minutes up before charging', () => {
    expect(computeOverageCents('STARTER', 250.3)).toBe(51 * 8); // ceil(250.3)=251 → 51 over
  });
});

describe('formatEuroCents', () => {
  it('formats euro-cents as a German currency string', () => {
    const s = formatEuroCents(8900);
    expect(s).toContain('89');
    expect(s).toContain('00');
    expect(s).toContain('€');
  });
});

describe('TRIAL_DAYS', () => {
  it('is a 14-day trial', () => {
    expect(TRIAL_DAYS).toBe(14);
  });
});
