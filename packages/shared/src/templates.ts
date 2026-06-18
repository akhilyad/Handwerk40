/**
 * German notification templates (PRD §4.3 Feature 3). Pure functions: take the
 * call summary, return rendered subject/html/text. No I/O — the email/SMS
 * adapters render and send these.
 */

import { TRADE_LABELS_DE, type TradeType, type Urgency } from './enums.js';

export const URGENCY_BADGE: Record<Urgency, { emoji: string; label: string; color: string }> = {
  URGENT: { emoji: '🔴', label: 'Notfall', color: '#dc2626' },
  STANDARD: { emoji: '🟡', label: 'Standard', color: '#d97706' },
  FLEXIBLE: { emoji: '🟢', label: 'Flexibel', color: '#16a34a' },
};

export interface CallSummary {
  callerName: string | null;
  callerNumber: string | null;
  jobType: TradeType | null;
  problemDescription: string | null;
  address: { street: string | null; house_number: string | null; city: string | null; plz: string | null } | null;
  urgency: Urgency | null;
  preferredCallback: string | null;
  startedAt: Date;
  recordingUrl: string | null;
  transcript: string | null;
  dashboardUrl: string;
  bookingUrl: string;
  quoteUrl: string;
}

function fmtAddress(a: CallSummary['address']): string {
  if (!a) return '—';
  const line1 = [a.street, a.house_number].filter(Boolean).join(' ');
  const line2 = [a.plz, a.city].filter(Boolean).join(' ');
  return [line1, line2].filter(Boolean).join(', ') || '—';
}

function fmtDateDe(d: Date): string {
  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Berlin',
  }).format(d);
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

export function renderCallEmail(c: CallSummary): { subject: string; html: string; text: string } {
  const jobLabel = c.jobType ? TRADE_LABELS_DE[c.jobType] : 'Allgemeine Anfrage';
  const badge = c.urgency ? URGENCY_BADGE[c.urgency] : URGENCY_BADGE.STANDARD;
  const subject = `📞 Neuer Anruf: ${jobLabel} — ${c.callerName ?? 'Unbekannt'} — ${badge.label}`;

  const text = [
    `Neuer Anruf für Sie:`,
    ``,
    `Anrufer: ${c.callerName ?? '—'} (${c.callerNumber ?? '—'})`,
    `Problem: ${jobLabel}${c.problemDescription ? ` — ${c.problemDescription}` : ''}`,
    `Adresse: ${fmtAddress(c.address)}`,
    `Dringlichkeit: ${badge.emoji} ${badge.label}`,
    `Rückruffenster: ${c.preferredCallback ?? '—'}`,
    `Zeitpunkt: ${fmtDateDe(c.startedAt)}`,
    c.recordingUrl ? `Aufzeichnung (14 Tage gültig): ${c.recordingUrl}` : '',
    ``,
    `Im Dashboard öffnen: ${c.dashboardUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `<!doctype html><html lang="de"><body style="margin:0;background:#f4f4f5;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#18181b">
  <div style="max-width:560px;margin:0 auto;padding:24px">
    <div style="background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e4e4e7">
      <div style="background:#0f172a;color:#fff;padding:18px 22px;font-weight:700;font-size:16px">📞 Handwerk40 — Neuer Anruf</div>
      <div style="padding:22px">
        <div style="display:inline-block;background:${badge.color};color:#fff;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:600;margin-bottom:14px">${badge.emoji} ${badge.label}</div>
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr><td style="padding:6px 0;color:#71717a;width:140px">Anrufer</td><td style="padding:6px 0;font-weight:600">${esc(c.callerName ?? '—')} · ${esc(c.callerNumber ?? '—')}</td></tr>
          <tr><td style="padding:6px 0;color:#71717a">Problem</td><td style="padding:6px 0">${esc(jobLabel)}${c.problemDescription ? ` — ${esc(c.problemDescription)}` : ''}</td></tr>
          <tr><td style="padding:6px 0;color:#71717a">Adresse</td><td style="padding:6px 0">${esc(fmtAddress(c.address))}</td></tr>
          <tr><td style="padding:6px 0;color:#71717a">Rückruffenster</td><td style="padding:6px 0">${esc(c.preferredCallback ?? '—')}</td></tr>
          <tr><td style="padding:6px 0;color:#71717a">Zeitpunkt</td><td style="padding:6px 0">${esc(fmtDateDe(c.startedAt))}</td></tr>
          ${c.recordingUrl ? `<tr><td style="padding:6px 0;color:#71717a">Aufzeichnung</td><td style="padding:6px 0"><a href="${esc(c.recordingUrl)}" style="color:#2563eb">Anhören (14 Tage gültig)</a></td></tr>` : ''}
        </table>
        <div style="margin-top:20px">
          <a href="${esc(c.bookingUrl)}" style="display:inline-block;background:#16a34a;color:#fff;text-decoration:none;border-radius:10px;padding:11px 18px;font-weight:600;font-size:14px;margin-right:8px">Termin buchen</a>
          <a href="${esc(c.quoteUrl)}" style="display:inline-block;background:#fff;color:#0f172a;border:1px solid #d4d4d8;text-decoration:none;border-radius:10px;padding:11px 18px;font-weight:600;font-size:14px">Angebot erstellen</a>
        </div>
        ${c.transcript ? `<details style="margin-top:18px"><summary style="cursor:pointer;color:#71717a;font-size:13px">Volltranskript anzeigen</summary><pre style="white-space:pre-wrap;font-size:13px;background:#fafafa;border:1px solid #eee;border-radius:8px;padding:12px;margin-top:8px">${esc(c.transcript)}</pre></details>` : ''}
      </div>
    </div>
    <p style="text-align:center;color:#a1a1aa;font-size:12px;margin-top:16px">Handwerk40 · Ihr KI-Empfang · <a href="${esc(c.dashboardUrl)}" style="color:#a1a1aa">Dashboard</a></p>
  </div>
</body></html>`;

  return { subject, html, text };
}

export function renderCallSms(c: CallSummary): string {
  const jobLabel = c.jobType ? TRADE_LABELS_DE[c.jobType] : 'Anfrage';
  const badge = c.urgency ? URGENCY_BADGE[c.urgency] : URGENCY_BADGE.STANDARD;
  return (
    `Handwerk40: Neuer Anruf von ${c.callerName ?? 'Unbekannt'}. ` +
    `Problem: ${jobLabel}. Dringlichkeit: ${badge.label}. ` +
    `Rückruf: ${c.preferredCallback ?? '—'}. Details: ${c.dashboardUrl}`
  );
}

/** Emergency owner alert (FR-3.3) — terse, action-oriented. */
export function renderEmergencySms(c: CallSummary): string {
  return (
    `🔴 NOTFALL — ${c.callerName ?? 'Anrufer'} (${c.callerNumber ?? '—'}). ` +
    `${c.jobType ? TRADE_LABELS_DE[c.jobType] : 'Dringend'}. ` +
    `${fmtAddress(c.address)}. Bitte sofort zurückrufen.`
  );
}
