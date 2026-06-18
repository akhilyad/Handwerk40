/**
 * Analytics service (PRD §4.3 Feature 5, GROWTH+). Aggregates the tenant's calls
 * over a rolling window into the KPIs the dashboard shows: capture rate,
 * qualification/booking conversion, minutes used, after-hours share, and
 * estimated revenue recovered (captured leads × average job value).
 *
 * Aggregation is done in JS over a bounded window so it behaves identically on
 * PGlite (dev) and Postgres (prod) without dialect-specific date functions.
 */

import { type Db, type Tenant, and, calls, eq, gte } from '@handwerk40/db';
import type { Disposition } from '@handwerk40/shared';
import { windowStart } from '../../lib/period.js';

const BERLIN = 'Europe/Berlin';
const DAY_MS = 86_400_000;

interface BerlinParts {
  date: string; // YYYY-MM-DD in Europe/Berlin
  hour: number; // 0–23
  weekday: number; // 0 = Sun … 6 = Sat
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function berlinParts(d: Date): BerlinParts {
  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: BERLIN,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  const hour =
    Number(
      new Intl.DateTimeFormat('en-GB', { timeZone: BERLIN, hour: '2-digit', hour12: false }).format(d),
    ) % 24;
  const wd = new Intl.DateTimeFormat('en-US', { timeZone: BERLIN, weekday: 'short' }).format(d);
  return { date, hour, weekday: WEEKDAY_INDEX[wd] ?? 1 };
}

function isAfterHours(p: BerlinParts): boolean {
  // Outside Mon–Fri 08:00–18:00 Europe/Berlin — the window a human office covers.
  return p.weekday === 0 || p.weekday === 6 || p.hour < 8 || p.hour >= 18;
}

export interface AnalyticsSummary {
  rangeDays: number;
  totalCalls: number;
  qualifiedCalls: number;
  partialCalls: number;
  failedCalls: number;
  escalatedCalls: number;
  emergencyCalls: number;
  bookedAppointments: number;
  quotesCreated: number;
  handledCalls: number;
  capturedLeads: number;
  conversionRate: number; // capturedLeads / totalCalls
  bookingRate: number; // bookedAppointments / capturedLeads
  afterHoursCalls: number;
  afterHoursRate: number;
  totalMinutes: number;
  avgJobValueCents: number;
  revenueRecoveredCents: number;
  byDisposition: Record<Disposition, number>;
  byDay: Array<{ date: string; calls: number; qualified: number; booked: number }>;
}

export async function getAnalytics(
  db: Db,
  tenant: Tenant,
  rangeDays: number,
): Promise<AnalyticsSummary> {
  const since = windowStart(rangeDays);
  const rows = await db
    .select({
      startedAt: calls.startedAt,
      durationSeconds: calls.durationSeconds,
      disposition: calls.disposition,
      escalated: calls.escalated,
      urgency: calls.urgency,
      calendarEventId: calls.calendarEventId,
      quoteId: calls.quoteId,
      handled: calls.handled,
    })
    .from(calls)
    .where(and(eq(calls.tenantId, tenant.id), gte(calls.startedAt, since)));

  const byDisposition: Record<Disposition, number> = {
    QUALIFIED: 0,
    PARTIAL: 0,
    FAILED: 0,
    ESCALATED: 0,
  };
  const byDayMap = new Map<string, { calls: number; qualified: number; booked: number }>();

  let totalSeconds = 0;
  let emergencyCalls = 0;
  let bookedAppointments = 0;
  let quotesCreated = 0;
  let handledCalls = 0;
  let afterHoursCalls = 0;

  for (const r of rows) {
    totalSeconds += r.durationSeconds ?? 0;
    const disp = r.disposition as Disposition | null;
    if (disp) byDisposition[disp] += 1;
    const isLead = disp === 'QUALIFIED' || disp === 'ESCALATED';
    if (r.escalated || r.urgency === 'URGENT') emergencyCalls += 1;
    if (r.calendarEventId) bookedAppointments += 1;
    if (r.quoteId) quotesCreated += 1;
    if (r.handled) handledCalls += 1;

    const p = berlinParts(r.startedAt);
    if (isAfterHours(p)) afterHoursCalls += 1;

    const bucket = byDayMap.get(p.date) ?? { calls: 0, qualified: 0, booked: 0 };
    bucket.calls += 1;
    if (isLead) bucket.qualified += 1;
    if (r.calendarEventId) bucket.booked += 1;
    byDayMap.set(p.date, bucket);
  }

  const totalCalls = rows.length;
  const qualifiedCalls = byDisposition.QUALIFIED;
  const escalatedCalls = byDisposition.ESCALATED;
  const capturedLeads = qualifiedCalls + escalatedCalls;

  // Continuous daily series (zero-filled) for the trend chart.
  const byDay: AnalyticsSummary['byDay'] = [];
  const now = Date.now();
  for (let i = rangeDays - 1; i >= 0; i--) {
    const date = berlinParts(new Date(now - i * DAY_MS)).date;
    if (byDay.length && byDay[byDay.length - 1]!.date === date) continue; // guard DST dupes
    const b = byDayMap.get(date) ?? { calls: 0, qualified: 0, booked: 0 };
    byDay.push({ date, ...b });
  }

  return {
    rangeDays,
    totalCalls,
    qualifiedCalls,
    partialCalls: byDisposition.PARTIAL,
    failedCalls: byDisposition.FAILED,
    escalatedCalls,
    emergencyCalls,
    bookedAppointments,
    quotesCreated,
    handledCalls,
    capturedLeads,
    conversionRate: totalCalls ? capturedLeads / totalCalls : 0,
    bookingRate: capturedLeads ? bookedAppointments / capturedLeads : 0,
    afterHoursCalls,
    afterHoursRate: totalCalls ? afterHoursCalls / totalCalls : 0,
    totalMinutes: Math.ceil(totalSeconds / 60),
    avgJobValueCents: tenant.avgJobValueCents,
    revenueRecoveredCents: capturedLeads * tenant.avgJobValueCents,
    byDisposition,
    byDay,
  };
}
