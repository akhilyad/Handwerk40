/**
 * Billing-period helpers. The MVP bills on calendar months (UTC); a real
 * deployment would anchor to the Stripe subscription's current_period_start.
 * Centralised here so usage aggregation and analytics agree on boundaries.
 */

export interface Period {
  start: Date;
  end: Date;
}

/** The calendar-month period containing `at` (default: now). */
export function currentPeriod(at: Date = new Date()): Period {
  const start = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  return { start, end };
}

/** Start date for a rolling window of `days` ending now. */
export function windowStart(days: number, at: Date = new Date()): Date {
  return new Date(at.getTime() - days * 86_400_000);
}
