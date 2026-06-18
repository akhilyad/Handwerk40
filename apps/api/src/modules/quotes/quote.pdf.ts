/**
 * Quote PDF renderer (PRD §4.3 Feature 6). Produces a clean, DIN-5008-flavoured
 * German "Angebot" as a Buffer using pdfkit (pure JS, no native deps). Money is
 * formatted from euro-cents via the shared formatter so the document reconciles
 * with the stored totals exactly.
 */

import PDFDocument from 'pdfkit';
import type { Quote, Tenant } from '@handwerk40/db';
import { MWST_RATE, TRADE_LABELS_DE, formatEuroCents, lineTotalCents } from '@handwerk40/shared';

const PAGE_MARGIN = 50;
const COLOR_DARK = '#0f172a';
const COLOR_MUTED = '#64748b';
const COLOR_LINE = '#e2e8f0';

function fmtDateDe(d: Date): string {
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeZone: 'Europe/Berlin' }).format(d);
}

function addressLines(addr: unknown): string[] {
  if (!addr || typeof addr !== 'object') return [];
  const a = addr as Record<string, unknown>;
  const street = [a.street, a.house_number].filter(Boolean).join(' ');
  const city = [a.plz, a.city].filter(Boolean).join(' ');
  return [street, city].filter((s) => s.length > 0);
}

export function renderQuotePdf(tenant: Tenant, quote: Quote): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: PAGE_MARGIN, info: { Title: quote.quoteNumber } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const left = PAGE_MARGIN;
    const right = pageWidth - PAGE_MARGIN;
    const contentWidth = right - left;

    // --- Header: business identity (left) + contact (right) ------------------
    doc.fillColor(COLOR_DARK).font('Helvetica-Bold').fontSize(20).text(tenant.businessName, left, left);
    doc.font('Helvetica').fontSize(10).fillColor(COLOR_MUTED);
    doc.text(TRADE_LABELS_DE[tenant.tradeType], left, doc.y + 2);
    const senderCity = [tenant.plz, tenant.city].filter(Boolean).join(' ');
    if (senderCity) doc.text(senderCity, left, doc.y + 1);

    const contactTop = left;
    doc.fontSize(10).fillColor(COLOR_MUTED);
    doc.text(`Inhaber: ${tenant.ownerName}`, right - 220, contactTop, { width: 220, align: 'right' });
    doc.text(`Tel: ${tenant.ownerPhone}`, right - 220, doc.y + 1, { width: 220, align: 'right' });
    doc.text(tenant.ownerEmail, right - 220, doc.y + 1, { width: 220, align: 'right' });

    // Divider
    let y = Math.max(doc.y, contactTop + 60) + 14;
    doc.moveTo(left, y).lineTo(right, y).lineWidth(1).strokeColor(COLOR_LINE).stroke();
    y += 24;

    // --- Customer block (left) + meta (right) --------------------------------
    doc.fillColor(COLOR_MUTED).font('Helvetica').fontSize(8).text('ANGEBOT FÜR', left, y);
    doc.fillColor(COLOR_DARK).font('Helvetica-Bold').fontSize(12).text(quote.customerName, left, y + 12);
    doc.font('Helvetica').fontSize(10).fillColor('#334155');
    let cy = doc.y + 2;
    for (const line of addressLines(quote.customerAddress)) {
      doc.text(line, left, cy);
      cy = doc.y + 1;
    }

    const metaX = right - 220;
    doc.fillColor(COLOR_DARK).font('Helvetica-Bold').fontSize(22).text('ANGEBOT', metaX, y, { width: 220, align: 'right' });
    doc.font('Helvetica').fontSize(10).fillColor(COLOR_MUTED);
    doc.text(`Nr. ${quote.quoteNumber}`, metaX, doc.y + 4, { width: 220, align: 'right' });
    doc.text(`Datum: ${fmtDateDe(quote.createdAt)}`, metaX, doc.y + 1, { width: 220, align: 'right' });
    doc.text('Gültig: 30 Tage', metaX, doc.y + 1, { width: 220, align: 'right' });

    y = Math.max(cy, doc.y) + 26;

    // --- Job description -----------------------------------------------------
    if (quote.jobDescription) {
      doc.fillColor(COLOR_MUTED).font('Helvetica').fontSize(8).text('LEISTUNGSBESCHREIBUNG', left, y);
      doc.fillColor('#334155').fontSize(10).text(quote.jobDescription, left, doc.y + 4, { width: contentWidth });
      y = doc.y + 18;
    }

    // --- Line-item table -----------------------------------------------------
    const colPos = left;
    const colDescX = left + 34;
    const colQtyX = right - 230;
    const colUnitX = right - 150;
    const colTotalX = right - 80;

    doc.fillColor(COLOR_DARK).font('Helvetica-Bold').fontSize(9);
    doc.text('Pos.', colPos, y);
    doc.text('Beschreibung', colDescX, y);
    doc.text('Menge', colQtyX, y, { width: 70, align: 'right' });
    doc.text('Einzel', colUnitX, y, { width: 60, align: 'right' });
    doc.text('Gesamt', colTotalX, y, { width: 80, align: 'right' });
    y += 14;
    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.5).strokeColor(COLOR_LINE).stroke();
    y += 8;

    doc.font('Helvetica').fontSize(10).fillColor('#1e293b');
    quote.lineItems.forEach((item, i) => {
      if (y > doc.page.height - 160) {
        doc.addPage();
        y = PAGE_MARGIN;
      }
      const lineTotal = lineTotalCents(item);
      const descHeight = doc.heightOfString(item.description, { width: colQtyX - colDescX - 10 });
      doc.fillColor('#94a3b8').text(String(i + 1), colPos, y);
      doc.fillColor('#1e293b').text(item.description, colDescX, y, { width: colQtyX - colDescX - 10 });
      doc.text(`${item.qty} ${item.unit}`, colQtyX, y, { width: 70, align: 'right' });
      doc.text(formatEuroCents(item.unit_price_cents), colUnitX, y, { width: 60, align: 'right' });
      doc.font('Helvetica-Bold').text(formatEuroCents(lineTotal), colTotalX, y, { width: 80, align: 'right' });
      doc.font('Helvetica');
      y += Math.max(descHeight, 12) + 8;
    });

    doc.moveTo(left, y).lineTo(right, y).lineWidth(0.5).strokeColor(COLOR_LINE).stroke();
    y += 12;

    // --- Totals (right aligned) ----------------------------------------------
    const labelX = right - 230;
    const valX = right - 80;
    const totalsRow = (label: string, value: string, bold = false) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 12 : 10).fillColor(bold ? COLOR_DARK : COLOR_MUTED);
      doc.text(label, labelX, y, { width: 150, align: 'right' });
      doc.fillColor(bold ? COLOR_DARK : '#1e293b').text(value, valX, y, { width: 80, align: 'right' });
      y += bold ? 20 : 16;
    };
    totalsRow('Zwischensumme (netto)', formatEuroCents(quote.subtotalCents));
    totalsRow(`zzgl. ${Math.round(MWST_RATE * 100)}% MwSt.`, formatEuroCents(quote.mwstCents));
    doc.moveTo(labelX, y).lineTo(right, y).lineWidth(0.5).strokeColor(COLOR_LINE).stroke();
    y += 8;
    totalsRow('Gesamtbetrag', formatEuroCents(quote.totalCents), true);

    // --- Footer notes --------------------------------------------------------
    const footerY = doc.page.height - 110;
    doc.font('Helvetica').fontSize(8).fillColor(COLOR_MUTED);
    doc.text(
      'Dieses Angebot ist freibleibend und 30 Tage gültig. Alle Preise in Euro. ' +
        'Es gelten unsere Allgemeinen Geschäftsbedingungen. Bei Annahme bitten wir um kurze Rückmeldung.',
      left,
      footerY,
      { width: contentWidth },
    );
    doc.fillColor('#94a3b8').fontSize(8).text(
      `${tenant.businessName} · erstellt mit Handwerk40`,
      left,
      doc.page.height - 70,
      { width: contentWidth, align: 'center' },
    );

    doc.end();
  });
}
