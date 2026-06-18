/**
 * Google Calendar adapter (PRD §4.5 / Feature 4). Live uses OAuth2 + the
 * Calendar REST API. Mock simulates the full flow — its auth URL points back at
 * our own callback with a fake code — so calendar connect + booking can be
 * demoed offline.
 */

import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import type { CalendarPort, CalendarSlot, CalendarTokens } from './types.js';

const SCOPE = 'https://www.googleapis.com/auth/calendar.events';

class GoogleCalendarLive implements CalendarPort {
  readonly mode = 'live' as const;

  getAuthUrl(state: string): string {
    const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    u.searchParams.set('client_id', env.GOOGLE_CLIENT_ID!);
    u.searchParams.set('redirect_uri', env.GOOGLE_OAUTH_REDIRECT_URL);
    u.searchParams.set('response_type', 'code');
    u.searchParams.set('scope', SCOPE);
    u.searchParams.set('access_type', 'offline');
    u.searchParams.set('prompt', 'consent');
    u.searchParams.set('state', state);
    return u.toString();
  }

  async exchangeCode(code: string): Promise<{ tokens: CalendarTokens; email: string | null }> {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID!,
        client_secret: env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: env.GOOGLE_OAUTH_REDIRECT_URL,
        grant_type: 'authorization_code',
      }),
    });
    if (!res.ok) throw new Error(`Google token exchange ${res.status}: ${await res.text()}`);
    const json = (await res.json()) as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      scope: string;
    };
    return {
      tokens: {
        access_token: json.access_token,
        refresh_token: json.refresh_token,
        expiry: Date.now() + json.expires_in * 1000,
        scope: json.scope,
      },
      email: null,
    };
  }

  async refresh(tokens: CalendarTokens): Promise<CalendarTokens> {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        refresh_token: tokens.refresh_token,
        client_id: env.GOOGLE_CLIENT_ID!,
        client_secret: env.GOOGLE_CLIENT_SECRET!,
        grant_type: 'refresh_token',
      }),
    });
    if (!res.ok) throw new Error(`Google token refresh ${res.status}`);
    const json = (await res.json()) as { access_token: string; expires_in: number };
    return { ...tokens, access_token: json.access_token, expiry: Date.now() + json.expires_in * 1000 };
  }

  async freeBusy(tokens: CalendarTokens, fromISO: string, toISO: string): Promise<CalendarSlot[]> {
    const res = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeMin: fromISO, timeMax: toISO, items: [{ id: 'primary' }] }),
    });
    if (!res.ok) throw new Error(`Google freeBusy ${res.status}`);
    const json = (await res.json()) as { calendars: { primary: { busy: CalendarSlot[] } } };
    return json.calendars.primary.busy;
  }

  async createEvent(
    tokens: CalendarTokens,
    event: { summary: string; description: string; startISO: string; endISO: string; colorId?: string },
  ): Promise<{ eventId: string; htmlLink: string }> {
    const res = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: event.summary,
          description: event.description,
          start: { dateTime: event.startISO, timeZone: 'Europe/Berlin' },
          end: { dateTime: event.endISO, timeZone: 'Europe/Berlin' },
          colorId: event.colorId,
        }),
      },
    );
    if (!res.ok) throw new Error(`Google createEvent ${res.status}: ${await res.text()}`);
    const json = (await res.json()) as { id: string; htmlLink: string };
    return { eventId: json.id, htmlLink: json.htmlLink };
  }
}

class GoogleCalendarMock implements CalendarPort {
  readonly mode = 'mock' as const;

  getAuthUrl(state: string): string {
    // Loop straight back to our callback with a fake code so the flow completes.
    const u = new URL(env.GOOGLE_OAUTH_REDIRECT_URL);
    u.searchParams.set('code', 'mock-auth-code');
    u.searchParams.set('state', state);
    return u.toString();
  }

  async exchangeCode(): Promise<{ tokens: CalendarTokens; email: string | null }> {
    return {
      tokens: {
        access_token: 'mock-access',
        refresh_token: 'mock-refresh',
        expiry: Date.now() + 3600_000,
        scope: SCOPE,
      },
      email: 'kalender@example.de',
    };
  }

  async refresh(tokens: CalendarTokens): Promise<CalendarTokens> {
    return { ...tokens, access_token: 'mock-access-refreshed', expiry: Date.now() + 3600_000 };
  }

  async freeBusy(): Promise<CalendarSlot[]> {
    return []; // everything free in mock
  }

  async createEvent(
    _tokens: CalendarTokens,
    event: { summary: string; startISO: string },
  ): Promise<{ eventId: string; htmlLink: string }> {
    const eventId = `evt_mock_${Date.now()}`;
    logger.info({ summary: event.summary, eventId }, '[mock calendar] created event');
    return { eventId, htmlLink: `https://calendar.google.com/mock/${eventId}` };
  }
}

export function buildCalendar(): CalendarPort {
  return env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? new GoogleCalendarLive()
    : new GoogleCalendarMock();
}
