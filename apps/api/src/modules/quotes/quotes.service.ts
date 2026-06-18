/**
 * Quote service (PRD §4.3 Feature 6 "Angebot"). Creates DIN-style German quotes
 * with per-tenant, per-year sequential numbers (AN-YYYY-NNNN), 19% MwSt totals,
 * a rendered PDF persisted to EU storage, and an optional link back to the
 * originating call. Numbering races are resolved by retrying against the unique
 * (tenant, quote_number) index.
 */

import {
  type Db,
  type Quote,
  type Tenant,
  and,
  calls,
  desc,
  eq,
  quotes,
  sql,
} from '@handwerk40/db';
import {
  type CreateQuoteInput,
  type QuoteStatus,
  computeQuoteTotals,
  formatQuoteNumber,
} from '@handwerk40/shared';
import type { Integrations } from '../../integrations/index.js';
import { conflict, notFound } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { renderQuotePdf } from './quote.pdf.js';

const QUOTE_PDF_LINK_TTL_SECONDS = 7 * 86_400;

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; message?: string };
  return e?.code === '23505' || (typeof e?.message === 'string' && /unique/i.test(e.message));
}

/** Next Angebotsnummer for the tenant in the current year. */
async function nextQuoteNumber(db: Db, tenantId: string): Promise<string> {
  const year = new Date().getUTCFullYear();
  const prefix = `AN-${year}-`;
  const rows = await db
    .select({ n: quotes.quoteNumber })
    .from(quotes)
    .where(and(eq(quotes.tenantId, tenantId), sql`${quotes.quoteNumber} like ${`${prefix}%`}`));
  let max = 0;
  for (const r of rows) {
    const m = /-(\d+)$/u.exec(r.n);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return formatQuoteNumber(year, max + 1);
}

export async function createQuote(
  db: Db,
  integrations: Integrations,
  tenant: Tenant,
  input: CreateQuoteInput,
): Promise<Quote> {
  const totals = computeQuoteTotals(input.line_items);

  let quote: Quote | undefined;
  for (let attempt = 0; attempt < 4 && !quote; attempt++) {
    const quoteNumber = await nextQuoteNumber(db, tenant.id);
    try {
      [quote] = await db
        .insert(quotes)
        .values({
          tenantId: tenant.id,
          callId: input.call_id ?? null,
          quoteNumber,
          customerName: input.customer_name,
          customerAddress: input.customer_address as Record<string, unknown>,
          jobDescription: input.job_description,
          lineItems: input.line_items,
          subtotalCents: totals.subtotalCents,
          mwstCents: totals.mwstCents,
          totalCents: totals.totalCents,
          status: 'DRAFT',
        })
        .returning();
    } catch (err) {
      if (isUniqueViolation(err) && attempt < 3) continue;
      throw err;
    }
  }
  if (!quote) throw conflict('Angebotsnummer konnte nicht vergeben werden.');

  // Link the originating call to this quote.
  if (input.call_id) {
    await db
      .update(calls)
      .set({ quoteId: quote.id })
      .where(and(eq(calls.id, input.call_id), eq(calls.tenantId, tenant.id)));
  }

  // Render + persist the PDF (best-effort; the quote exists regardless).
  try {
    const pdf = await renderQuotePdf(tenant, quote);
    const key = `quotes/${tenant.id}/${quote.id}.pdf`;
    await integrations.storage.put(key, pdf, 'application/pdf');
    const [withPdf] = await db
      .update(quotes)
      .set({ pdfKey: key, updatedAt: new Date() })
      .where(eq(quotes.id, quote.id))
      .returning();
    if (withPdf) quote = withPdf;
  } catch (err) {
    logger.error({ err, quoteId: quote.id }, 'quote pdf render/store failed');
  }

  return quote;
}

export async function listQuotes(db: Db, tenantId: string, limit = 100): Promise<Quote[]> {
  return db
    .select()
    .from(quotes)
    .where(eq(quotes.tenantId, tenantId))
    .orderBy(desc(quotes.createdAt))
    .limit(limit);
}

export async function getQuote(db: Db, tenantId: string, id: string): Promise<Quote> {
  const [q] = await db
    .select()
    .from(quotes)
    .where(and(eq(quotes.id, id), eq(quotes.tenantId, tenantId)))
    .limit(1);
  if (!q) throw notFound('Angebot nicht gefunden.');
  return q;
}

export async function setQuoteStatus(
  db: Db,
  tenantId: string,
  id: string,
  status: QuoteStatus,
): Promise<Quote> {
  const patch: Partial<typeof quotes.$inferInsert> = { status, updatedAt: new Date() };
  if (status === 'SENT') patch.sentAt = new Date();
  const [q] = await db
    .update(quotes)
    .set(patch)
    .where(and(eq(quotes.id, id), eq(quotes.tenantId, tenantId)))
    .returning();
  if (!q) throw notFound('Angebot nicht gefunden.');
  return q;
}

/** Ensure a quote has a stored PDF, rendering on demand if missing. */
export async function ensureQuotePdf(
  db: Db,
  integrations: Integrations,
  tenant: Tenant,
  quote: Quote,
): Promise<string | null> {
  let key = quote.pdfKey;
  if (!key) {
    try {
      const pdf = await renderQuotePdf(tenant, quote);
      key = `quotes/${tenant.id}/${quote.id}.pdf`;
      await integrations.storage.put(key, pdf, 'application/pdf');
      await db.update(quotes).set({ pdfKey: key, updatedAt: new Date() }).where(eq(quotes.id, quote.id));
    } catch (err) {
      logger.error({ err, quoteId: quote.id }, 'on-demand quote pdf failed');
      return null;
    }
  }
  try {
    return await integrations.storage.signedUrl(key, QUOTE_PDF_LINK_TTL_SECONDS);
  } catch {
    return null;
  }
}
