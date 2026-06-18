/**
 * Google Calendar integration (PRD §4.3 Feature 4 "Terminbuch"). Handles the
 * OAuth handshake, encrypted token storage (CR-11), transparent refresh, and
 * availability/booking. OAuth state is HMAC-signed so the (cookie-less) Google
 * callback can be bound back to the right tenant without trusting the caller.
 */

import { type Db, and, eq, oauthTokens } from '@handwerk40/db';
import type { CalendarTokens, Integrations } from '../../integrations/index.js';
import { env } from '../../config/env.js';
import { decryptJson, encryptJson, hmacSha256Hex, safeEqual } from '../../lib/crypto.js';
import { badRequest, notFound, unauthorized } from '../../lib/errors.js';

const PROVIDER = 'google';
const STATE_TTL_MS = 10 * 60 * 1000;

// --- OAuth state signing ----------------------------------------------------

export function signState(tenantId: string): string {
  const payload = Buffer.from(JSON.stringify({ t: tenantId, exp: Date.now() + STATE_TTL_MS })).toString(
    'base64url',
  );
  const sig = hmacSha256Hex(env.JWT_SECRET, payload);
  return `${payload}.${sig}`;
}

export function verifyState(state: string): string {
  const dot = state.lastIndexOf('.');
  if (dot < 0) throw badRequest('Ungültiger OAuth-State.');
  const payload = state.slice(0, dot);
  const sig = state.slice(dot + 1);
  if (!safeEqual(sig, hmacSha256Hex(env.JWT_SECRET, payload))) throw badRequest('OAuth-State-Signatur ungültig.');
  let decoded: { t?: string; exp?: number };
  try {
    decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    throw badRequest('OAuth-State beschädigt.');
  }
  if (!decoded.t || !decoded.exp || decoded.exp < Date.now()) throw badRequest('OAuth-State abgelaufen.');
  return decoded.t;
}

// --- Token persistence ------------------------------------------------------

export async function storeTokens(
  db: Db,
  tenantId: string,
  tokens: CalendarTokens,
  email: string | null,
): Promise<void> {
  const encryptedPayload = encryptJson(tokens);
  const expiresAt = tokens.expiry ? new Date(tokens.expiry) : null;
  await db
    .insert(oauthTokens)
    .values({ tenantId, provider: PROVIDER, encryptedPayload, accountEmail: email, expiresAt })
    .onConflictDoUpdate({
      target: [oauthTokens.tenantId, oauthTokens.provider],
      set: { encryptedPayload, accountEmail: email, expiresAt, updatedAt: new Date() },
    });
}

async function loadTokens(db: Db, tenantId: string): Promise<CalendarTokens | null> {
  const [row] = await db
    .select()
    .from(oauthTokens)
    .where(and(eq(oauthTokens.tenantId, tenantId), eq(oauthTokens.provider, PROVIDER)))
    .limit(1);
  if (!row) return null;
  return decryptJson<CalendarTokens>(row.encryptedPayload);
}

/** Load tokens, refreshing (and re-persisting) them if they are near expiry. */
async function freshTokens(db: Db, integrations: Integrations, tenantId: string): Promise<CalendarTokens> {
  const tokens = await loadTokens(db, tenantId);
  if (!tokens) throw notFound('Kein Kalender verbunden.');
  if (tokens.expiry && tokens.expiry < Date.now() + 60_000) {
    const refreshed = await integrations.calendar.refresh(tokens);
    await storeTokens(db, tenantId, refreshed, null);
    return refreshed;
  }
  return tokens;
}

export async function disconnectCalendar(db: Db, tenantId: string): Promise<void> {
  await db
    .delete(oauthTokens)
    .where(and(eq(oauthTokens.tenantId, tenantId), eq(oauthTokens.provider, PROVIDER)));
}

// --- OAuth handshake --------------------------------------------------------

export function authUrl(integrations: Integrations, tenantId: string): string {
  return integrations.calendar.getAuthUrl(signState(tenantId));
}

export async function handleCallback(
  db: Db,
  integrations: Integrations,
  code: string,
  state: string,
): Promise<string> {
  const tenantId = verifyState(state);
  if (!code) throw unauthorized('Kein Autorisierungscode erhalten.');
  const { tokens, email } = await integrations.calendar.exchangeCode(code);
  await storeTokens(db, tenantId, tokens, email);
  return tenantId;
}

// --- Availability & booking -------------------------------------------------

export interface AvailabilitySlot {
  start: string;
  end: string;
}

function berlinSlot(date: Date): { hour: number; weekend: boolean } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    weekday: 'short',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const wd = parts.find((p) => p.type === 'weekday')?.value ?? '';
  return { hour, weekend: wd === 'Sat' || wd === 'Sun' };
}

/**
 * Suggest bookable 60-minute slots in the window: weekday business hours
 * (08:00–17:00 Europe/Berlin) that do not overlap any busy interval. DST-correct
 * because each candidate hour is classified in the Europe/Berlin zone.
 */
export async function getAvailability(
  db: Db,
  integrations: Integrations,
  tenantId: string,
  fromISO: string,
  toISO: string,
  slotMinutes = 60,
  maxSlots = 24,
): Promise<{ busy: AvailabilitySlot[]; slots: AvailabilitySlot[] }> {
  const tokens = await freshTokens(db, integrations, tenantId);
  const from = new Date(fromISO);
  const to = new Date(toISO);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) {
    throw badRequest('Ungültiger Zeitraum.');
  }
  const busyRaw = await integrations.calendar.freeBusy(tokens, from.toISOString(), to.toISOString());
  const busy = busyRaw.map((b) => ({ start: b.start, end: b.end }));
  const busyMs = busy.map((b) => [new Date(b.start).getTime(), new Date(b.end).getTime()] as const);

  const slots: AvailabilitySlot[] = [];
  const slotMs = slotMinutes * 60_000;
  // Start at the next full hour at or after `from`.
  const cursor = new Date(from);
  cursor.setUTCMinutes(0, 0, 0);
  if (cursor < from) cursor.setUTCHours(cursor.getUTCHours() + 1);

  while (cursor.getTime() + slotMs <= to.getTime() && slots.length < maxSlots) {
    const start = cursor.getTime();
    const end = start + slotMs;
    const { hour, weekend } = berlinSlot(cursor);
    const inHours = !weekend && hour >= 8 && hour < 17;
    const overlaps = busyMs.some(([bs, be]) => start < be && end > bs);
    if (inHours && !overlaps) {
      slots.push({ start: new Date(start).toISOString(), end: new Date(end).toISOString() });
    }
    cursor.setUTCHours(cursor.getUTCHours() + 1);
  }

  return { busy, slots };
}

export interface BookInput {
  startISO: string;
  endISO: string;
  summary: string;
  description: string;
}

export async function bookEvent(
  db: Db,
  integrations: Integrations,
  tenantId: string,
  input: BookInput,
): Promise<{ eventId: string; htmlLink: string }> {
  const tokens = await freshTokens(db, integrations, tenantId);
  const start = new Date(input.startISO);
  const end = new Date(input.endISO);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw badRequest('Ungültiger Termin-Zeitraum.');
  }
  return integrations.calendar.createEvent(tokens, {
    summary: input.summary,
    description: input.description,
    startISO: start.toISOString(),
    endISO: end.toISOString(),
    colorId: '5',
  });
}
