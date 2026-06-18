/**
 * Locale-aware formatting helpers. The dashboard is German-facing, so dates use
 * Europe/Berlin and money uses de-DE EUR. Money is always handled in euro-cents
 * end-to-end (mirroring the API) to avoid floating-point drift.
 */

import { formatEuroCents } from '@handwerk40/shared';

const LOCALE = 'de-DE';
const TZ = 'Europe/Berlin';

export { formatEuroCents };

/** Format euro-cents as "1.234,56 €". Null/undefined → "0,00 €". */
export function euro(cents: number | null | undefined): string {
  return formatEuroCents(cents ?? 0);
}

/**
 * Parse a German-formatted euro string ("1.234,56", "89,90 €", "120") into
 * integer cents. Tolerant of thousands separators, stray currency symbols, and
 * a dot-or-comma decimal. Returns 0 on anything unparseable.
 */
export function parseEuroToCents(input: string): number {
  const cleaned = input.replace(/[^\d.,-]/gu, '').trim();
  if (!cleaned) return 0;
  let normalized = cleaned;
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  // Whichever separator appears last is the decimal separator.
  if (lastComma > lastDot) {
    normalized = cleaned.replace(/\./gu, '').replace(',', '.');
  } else if (lastDot > lastComma) {
    normalized = cleaned.replace(/,/gu, '');
  } else {
    normalized = cleaned.replace(',', '.');
  }
  const value = Number.parseFloat(normalized);
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100);
}

/** Cents → plain editable string "89,90" (no symbol) for number inputs. */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace('.', ',');
}

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return '—';
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(d);
}

export function formatDate(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return '—';
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeZone: TZ }).format(d);
}

export function formatDateLong(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return '—';
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'full', timeZone: TZ }).format(d);
}

export function formatTime(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return '—';
  return new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(d);
}

/** Coarse German relative time ("gerade eben", "vor 3 Std.", "in 5 Tagen"). */
export function formatRelative(value: string | Date | null | undefined): string {
  const d = toDate(value);
  if (!d) return '—';
  const diffMs = d.getTime() - Date.now();
  const abs = Math.abs(diffMs);
  const min = 60_000;
  const hour = 3_600_000;
  const day = 86_400_000;
  const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
  if (abs < min) return 'gerade eben';
  if (abs < hour) return rtf.format(Math.round(diffMs / min), 'minute');
  if (abs < day) return rtf.format(Math.round(diffMs / hour), 'hour');
  if (abs < 30 * day) return rtf.format(Math.round(diffMs / day), 'day');
  return formatDate(d);
}

/** Seconds → compact duration ("0:45", "3:12", "—"). */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || seconds < 0) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Ratio (0..1) → "73 %". */
export function formatPercent(ratio: number, digits = 0): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(Number.isFinite(ratio) ? ratio : 0);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(LOCALE).format(value);
}

/** Days until a date, floored at 0 (for trial countdowns). */
export function daysUntil(value: string | Date | null | undefined): number {
  const d = toDate(value);
  if (!d) return 0;
  return Math.max(0, Math.ceil((d.getTime() - Date.now()) / 86_400_000));
}

export function formatAddress(
  a: { street: string | null; house_number: string | null; city: string | null; plz: string | null } | null,
): string {
  if (!a) return '—';
  const line1 = [a.street, a.house_number].filter(Boolean).join(' ');
  const line2 = [a.plz, a.city].filter(Boolean).join(' ');
  return [line1, line2].filter(Boolean).join(', ') || '—';
}
