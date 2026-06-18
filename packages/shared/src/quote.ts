/**
 * Quote arithmetic (PRD §4.3 Feature 6 "Angebot"). Pure, currency-safe
 * (euro-cents) helpers shared by the API quote service, the PDF renderer, and
 * the web builder so the figures always agree. German standard VAT is 19%.
 */

import type { QuoteLineItem } from './schemas.js';

/** German standard VAT rate (Regelsteuersatz, UStG §12). */
export const MWST_RATE = 0.19;

export interface QuoteTotals {
  subtotalCents: number;
  mwstCents: number;
  totalCents: number;
}

/** Line total in cents, rounded to the nearest cent (qty may be fractional). */
export function lineTotalCents(item: Pick<QuoteLineItem, 'qty' | 'unit_price_cents'>): number {
  return Math.round(item.qty * item.unit_price_cents);
}

/**
 * Compute net subtotal, VAT, and gross total from the line items. VAT is applied
 * to the rounded net subtotal (the legally relevant base) — not per line — so
 * the printed figures reconcile exactly.
 */
export function computeQuoteTotals(
  lineItems: ReadonlyArray<Pick<QuoteLineItem, 'qty' | 'unit_price_cents'>>,
): QuoteTotals {
  const subtotalCents = lineItems.reduce((sum, li) => sum + lineTotalCents(li), 0);
  const mwstCents = Math.round(subtotalCents * MWST_RATE);
  return { subtotalCents, mwstCents, totalCents: subtotalCents + mwstCents };
}

/** Canonical Angebotsnummer, e.g. `AN-2026-0007`. */
export function formatQuoteNumber(year: number, seq: number): string {
  return `AN-${year}-${String(seq).padStart(4, '0')}`;
}
