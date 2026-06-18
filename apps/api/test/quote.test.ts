/**
 * Quote arithmetic (PRD §4.3 Feature 6) — currency-safe euro-cent math.
 */
import { describe, it, expect } from 'vitest';
import { lineTotalCents, computeQuoteTotals, formatQuoteNumber, MWST_RATE } from '@handwerk40/shared';

describe('MWST_RATE', () => {
  it('is the German standard rate of 19%', () => {
    expect(MWST_RATE).toBe(0.19);
  });
});

describe('lineTotalCents', () => {
  it('multiplies quantity by unit price', () => {
    expect(lineTotalCents({ qty: 2, unit_price_cents: 1500 })).toBe(3000);
  });
  it('rounds fractional quantities to the nearest cent', () => {
    expect(lineTotalCents({ qty: 2.5, unit_price_cents: 999 })).toBe(2498); // 2497.5 → 2498
    expect(lineTotalCents({ qty: 1.333, unit_price_cents: 10000 })).toBe(13330);
  });
});

describe('computeQuoteTotals', () => {
  it('sums net, applies 19% VAT to the rounded subtotal, and grosses up', () => {
    const t = computeQuoteTotals([
      { qty: 2, unit_price_cents: 5000 },
      { qty: 1, unit_price_cents: 3000 },
    ]);
    expect(t.subtotalCents).toBe(13000);
    expect(t.mwstCents).toBe(2470); // round(13000 * 0.19)
    expect(t.totalCents).toBe(15470);
  });

  it('rounds VAT to the nearest cent', () => {
    const t = computeQuoteTotals([{ qty: 1, unit_price_cents: 999 }]);
    expect(t.subtotalCents).toBe(999);
    expect(t.mwstCents).toBe(190); // round(189.81)
    expect(t.totalCents).toBe(1189);
  });

  it('returns zeroes for an empty quote', () => {
    expect(computeQuoteTotals([])).toEqual({ subtotalCents: 0, mwstCents: 0, totalCents: 0 });
  });
});

describe('formatQuoteNumber', () => {
  it('pads the sequence to four digits', () => {
    expect(formatQuoteNumber(2026, 7)).toBe('AN-2026-0007');
    expect(formatQuoteNumber(2026, 1234)).toBe('AN-2026-1234');
  });
  it('does not truncate sequences beyond four digits', () => {
    expect(formatQuoteNumber(2026, 12345)).toBe('AN-2026-12345');
  });
});
