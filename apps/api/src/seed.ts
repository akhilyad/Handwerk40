/**
 * Idempotent demo seed. On an empty database it provisions one fully-onboarded
 * demo tenant on the PRO plan (so analytics + the quote module are unlocked)
 * plus a handful of representative calls — two qualified-and-booked, one
 * after-hours emergency escalation, one partial capture, and one failed
 * capture — so the dashboard, call log, and analytics have realistic data on
 * first boot.
 *
 * Safe to run repeatedly: if ANY tenant already exists, seeding is a no-op.
 * Calls are pushed through the *real* ingestion pipeline (normalize → qualify →
 * persist → finalize) rather than inserted directly, so the seeded data is
 * indistinguishable from production traffic and exercises the same code paths.
 */

import { pathToFileURL } from 'node:url';
import { type Db, calls, eq, tenants } from '@handwerk40/db';
import { AVV_VERSION, type StructuredData } from '@handwerk40/shared';
import { buildIntegrations, type Integrations } from './integrations/index.js';
import { createQueue, type JobQueue } from './lib/queue.js';
import { closeDatabase, initDatabase } from './db/index.js';
import { logger } from './lib/logger.js';
import { signup } from './modules/auth/auth.service.js';
import { ingestCallEvent, normalizeRetellEvent } from './modules/calls/calls.service.js';

const DAY_MS = 86_400_000;
const MIN_MS = 60_000;

/** Demo credentials — surfaced in the README and the login screen hint. */
export const DEMO_OWNER_EMAIL = 'demo@handwerk40.de';
export const DEMO_OWNER_PASSWORD = 'Handwerk40-Demo!';

interface SeedCall {
  /** How many days before "now" the call started. */
  daysAgo: number;
  /** Extra minutes subtracted from the day anchor, to scatter the time-of-day. */
  minutesOffset: number;
  durationSeconds: number;
  fromNumber: string;
  structured: StructuredData;
  /** When true, attach a (fake) calendar event id so it counts as booked. */
  booked?: boolean;
}

/**
 * Representative call mix. Dispositions are derived by the qualification engine
 * from this structured data + transcript, not hard-coded:
 *  - A, B, D → QUALIFIED (name + number present, no emergency keyword)
 *  - C       → ESCALATED (Wasserrohrbruch keyword + emergency flag)
 *  - E       → PARTIAL   (problem + address, but caller hung up before contact)
 *  - F       → FAILED    (nothing captured)
 */
const DEMO_CALLS: SeedCall[] = [
  {
    daysAgo: 2,
    minutesOffset: 9 * 60 + 15,
    durationSeconds: 142,
    fromNumber: '+49 170 2345678',
    booked: true,
    structured: {
      caller_name: 'Familie Weber',
      callback_number: '+49 170 2345678',
      problem_description: 'Jährliche Wartung der Gastherme gewünscht, alles funktioniert soweit normal.',
      job_type: 'HVAC',
      urgency: 'STANDARD',
      address: { street: 'Lindenstraße', house_number: '14', city: 'Berlin', plz: '10969' },
      preferred_callback: 'Vormittags',
      emergency: false,
    },
  },
  {
    daysAgo: 4,
    minutesOffset: 14 * 60 + 40,
    durationSeconds: 178,
    fromNumber: '+49 151 9876543',
    booked: true,
    structured: {
      caller_name: 'Herr Krüger',
      callback_number: '+49 151 9876543',
      problem_description: 'Ein Wasserhahn in der Küche tropft und sollte repariert werden.',
      job_type: 'PLUMBING',
      urgency: 'STANDARD',
      address: { street: 'Gartenweg', house_number: '3a', city: 'Potsdam', plz: '14467' },
      preferred_callback: 'Nachmittags',
      emergency: false,
    },
  },
  {
    daysAgo: 1,
    minutesOffset: 21 * 60 + 30, // late evening — after hours
    durationSeconds: 96,
    fromNumber: '+49 160 5551234',
    structured: {
      caller_name: 'Frau Schneider',
      callback_number: '+49 160 5551234',
      problem_description:
        'Wasserrohrbruch im Keller, es steht bereits Wasser. Bitte schnellstmöglich jemanden schicken.',
      job_type: 'PLUMBING',
      urgency: 'URGENT',
      address: { street: 'Bergstraße', house_number: '27', city: 'Berlin', plz: '13189' },
      preferred_callback: 'Sofort',
      emergency: true,
    },
  },
  {
    daysAgo: 6,
    minutesOffset: 7 * 60 + 5, // early morning — after hours
    durationSeconds: 121,
    fromNumber: '+49 30 1122334',
    structured: {
      caller_name: 'Bäckerei Hoffmann',
      callback_number: '+49 30 1122334',
      problem_description: 'Wir möchten im Arbeitszimmer drei neue Steckdosen setzen lassen.',
      job_type: 'ELECTRICAL',
      urgency: 'FLEXIBLE',
      address: { street: 'Marktplatz', house_number: '8', city: 'Berlin', plz: '12043' },
      preferred_callback: 'Ganztägig',
      emergency: false,
    },
  },
  {
    daysAgo: 3,
    minutesOffset: 16 * 60 + 5,
    durationSeconds: 34,
    fromNumber: '+49 176 4443322',
    structured: {
      problem_description: 'Frage zu einem Kostenvoranschlag für eine Badmodernisierung.',
      job_type: 'PLUMBING',
      urgency: 'FLEXIBLE',
      address: { street: 'Seestraße', house_number: '52', city: 'Berlin', plz: '13353' },
      emergency: false,
    },
  },
  {
    daysAgo: 8,
    minutesOffset: 11 * 60,
    durationSeconds: 13,
    fromNumber: '+49 152 0000111',
    structured: {},
  },
];

/** Build a short, realistic German transcript from the structured data. */
function buildTranscript(businessName: string, s: StructuredData): string {
  const lines = [
    `Agent: Guten Tag, hier ist der digitale Empfang von ${businessName}. ` +
      `Dieses Gespräch wird zur Qualitätssicherung aufgezeichnet. Wie kann ich Ihnen helfen?`,
  ];
  if (s.problem_description) lines.push(`Kunde: ${s.problem_description}`);
  if (s.address) {
    lines.push('Agent: Für welche Adresse benötigen Sie den Service?');
    lines.push(`Kunde: ${s.address.street ?? ''} ${s.address.house_number ?? ''}, ${s.address.plz ?? ''} ${s.address.city ?? ''}.`);
  }
  if (s.caller_name || s.callback_number) {
    lines.push('Agent: Auf welchen Namen und welche Nummer darf ich den Termin eintragen?');
    lines.push(`Kunde: ${s.caller_name ?? ''}${s.callback_number ? ', ' + s.callback_number : ''}.`);
  } else {
    lines.push('Agent: Darf ich Ihren Namen notieren? … Hallo? … Der Anrufer hat aufgelegt.');
  }
  lines.push(`Agent: Vielen Dank. ${businessName} meldet sich in Kürze bei Ihnen. Auf Wiederhören!`);
  return lines.join('\n');
}

/** Provision the demo tenant + calls. Assumes the database is empty. */
export async function seedDatabase(
  db: Db,
  integrations: Integrations,
  queue: JobQueue,
): Promise<{ tenantId: string }> {
  const { tenant } = await signup(db, {
    business_name: 'Mustermann Sanitär & Heizung GmbH',
    owner_name: 'Thomas Mustermann',
    owner_email: DEMO_OWNER_EMAIL,
    owner_phone: '+49 170 1112233',
    password: DEMO_OWNER_PASSWORD,
    trade_type: 'HVAC',
    city: 'Berlin',
    plz: '10115',
  });

  const now = new Date();
  // Complete onboarding + put the tenant on PRO so every feature is visible.
  await db
    .update(tenants)
    .set({
      tier: 'PRO',
      subscriptionStatus: 'ACTIVE',
      virtualNumber: '+49 30 9019000',
      retellAgentId: 'agent_demo_handwerk40',
      onboardingCompletedAt: now,
      avvAcceptedAt: now,
      avvVersion: AVV_VERSION,
      avgJobValueCents: 95_000,
      retentionDays: 90,
    })
    .where(eq(tenants.id, tenant.id));

  const nowMs = Date.now();
  let index = 0;
  for (const c of DEMO_CALLS) {
    const startMs = nowMs - c.daysAgo * DAY_MS - c.minutesOffset * MIN_MS;
    const endMs = startMs + c.durationSeconds * 1000;
    const transcript = buildTranscript(tenant.businessName, c.structured);

    const payload = {
      event: 'call_analyzed',
      call: {
        call_id: `seed-${index}-${startMs}`,
        from_number: c.fromNumber,
        to_number: tenant.virtualNumber,
        start_timestamp: startMs,
        end_timestamp: endMs,
        transcript,
        call_analysis: { custom_analysis_data: c.structured },
        metadata: { tenant_id: tenant.id },
      },
    };

    const evt = normalizeRetellEvent(payload);
    if (!evt) continue;
    const res = await ingestCallEvent(db, integrations, queue, evt);

    if (c.booked && res.callId) {
      await db
        .update(calls)
        .set({ calendarEventId: `demo-evt-${index}`, handled: true, notifiedAt: now })
        .where(eq(calls.id, res.callId));
    }
    index += 1;
  }

  logger.info({ tenantId: tenant.id, calls: DEMO_CALLS.length }, 'demo data seeded');
  return { tenantId: tenant.id };
}

/** Seed only when the database has no tenants yet. */
export async function seedIfEmpty(
  db: Db,
  integrations: Integrations,
  queue: JobQueue,
): Promise<void> {
  const [existing] = await db.select({ id: tenants.id }).from(tenants).limit(1);
  if (existing) {
    logger.info('seed skipped — database already contains data');
    return;
  }
  await seedDatabase(db, integrations, queue);
}

/**
 * Standalone CLI (`pnpm --filter @handwerk40/api seed`). Opens the same
 * persistent database the server uses (running migrations), seeds it if empty,
 * and shuts down cleanly. Idempotent: re-running is a no-op once data exists.
 */
async function runSeedCli(): Promise<void> {
  const db = await initDatabase();
  const integrations = buildIntegrations();
  const queue = createQueue();
  await seedIfEmpty(db, integrations, queue);
  logger.info('seed complete');
  // Best-effort teardown. PGlite persists to disk as it writes, so the data is
  // already durable here; a crash inside its WASM close() must not mask a
  // successful seed (the server shutdown path treats closeDatabase() the same).
  try {
    queue.stop();
  } catch {
    /* ignore */
  }
  try {
    await closeDatabase();
  } catch (err) {
    logger.warn({ err }, 'database close after seed failed (ignored — data already persisted)');
  }
}

// Only run when executed directly (not when imported by the server).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runSeedCli()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error({ err }, 'seed failed');
      process.exit(1);
    });
}
