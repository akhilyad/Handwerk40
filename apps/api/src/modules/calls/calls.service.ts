/**
 * Call ingestion + finalization (PRD §4.3 Feature 2). Turns a telephony webhook
 * event into a persisted, qualified call record, then finalizes it off the
 * request path: stores the recording in EU storage (CR-1), meters usage for
 * billing (§4.8), and dispatches owner notifications (Feature 3).
 *
 * The structured qualification data emitted by the agent is trusted but
 * defensively re-derived: the deterministic qualification engine runs over the
 * transcript to fill gaps and to set the emergency/anger flags independently of
 * the LLM, so escalation never depends solely on the model.
 */

import { type Db, calls, eq, tenants } from '@handwerk40/db';
import {
  type Disposition,
  type StructuredData,
  type TradeType,
  type Urgency,
  RECORDING_LINK_EXPIRY_DAYS,
  classifyUrgency,
  detectAnger,
  detectEmergency,
  hasMinimumFields,
  inferJobType,
  structuredDataSchema,
} from '@handwerk40/shared';
import type { Integrations } from '../../integrations/index.js';
import type { JobQueue } from '../../lib/queue.js';
import { logger } from '../../lib/logger.js';
import { recordCallUsage } from '../../lib/usage.js';
import { claimWebhookEvent } from '../../lib/webhooks.js';
import { dispatchCallNotifications } from '../notifications/notifications.service.js';

const TERMINAL_EVENTS = new Set(['call_ended', 'call_analyzed']);

export interface NormalizedCallEvent {
  event: string;
  callId: string;
  fromNumber: string | null;
  toNumber: string | null;
  agentId: string | null;
  tenantIdHint: string | null;
  startedAt: Date;
  endedAt: Date | null;
  durationSeconds: number;
  transcript: string | null;
  recordingSourceUrl: string | null;
  structured: StructuredData;
}

/** Best-effort extraction of the agent's structured data from a raw Retell call. */
function pickStructured(call: Record<string, unknown>): unknown {
  const analysis = call.call_analysis as Record<string, unknown> | undefined;
  const meta = call.metadata as Record<string, unknown> | undefined;
  return (
    call.qualification ??
    analysis?.custom_analysis_data ??
    meta?.qualification ??
    call.collected_dynamic_variables ??
    call.retell_llm_dynamic_variables ??
    {}
  );
}

function asMs(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v < 1e12 ? v * 1000 : v;
  return null;
}

/** Normalize a raw Retell webhook payload (or dev simulate payload) into our shape. */
export function normalizeRetellEvent(body: unknown): NormalizedCallEvent | null {
  if (!body || typeof body !== 'object') return null;
  const root = body as Record<string, unknown>;
  const event = typeof root.event === 'string' ? root.event : 'call_ended';
  const call = (root.call ?? root) as Record<string, unknown>;
  const callId = (call.call_id ?? call.callId ?? root.call_id) as string | undefined;
  if (!callId) return null;

  const startMs = asMs(call.start_timestamp) ?? Date.now();
  const endMs = asMs(call.end_timestamp);
  const duration =
    typeof call.duration_ms === 'number'
      ? Math.round(call.duration_ms / 1000)
      : endMs
        ? Math.max(0, Math.round((endMs - startMs) / 1000))
        : 0;

  const meta = call.metadata as Record<string, unknown> | undefined;
  const parsed = structuredDataSchema.safeParse(pickStructured(call));
  const structured: StructuredData = parsed.success ? parsed.data : {};

  return {
    event,
    callId,
    fromNumber: (call.from_number ?? call.fromNumber ?? null) as string | null,
    toNumber: (call.to_number ?? call.toNumber ?? null) as string | null,
    agentId: (call.agent_id ?? call.agentId ?? null) as string | null,
    tenantIdHint: (meta?.tenant_id ?? meta?.tenantId ?? null) as string | null,
    startedAt: new Date(startMs),
    endedAt: endMs ? new Date(endMs) : null,
    durationSeconds: duration,
    transcript: (call.transcript ?? null) as string | null,
    recordingSourceUrl: (call.recording_url ?? call.recordingUrl ?? null) as string | null,
    structured,
  };
}

/** Resolve which tenant a call belongs to: metadata → agent id → virtual number. */
async function resolveTenantId(db: Db, evt: NormalizedCallEvent): Promise<string | null> {
  if (evt.tenantIdHint) {
    const [t] = await db.select({ id: tenants.id }).from(tenants).where(eq(tenants.id, evt.tenantIdHint)).limit(1);
    if (t) return t.id;
  }
  if (evt.agentId) {
    const [t] = await db
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.retellAgentId, evt.agentId))
      .limit(1);
    if (t) return t.id;
  }
  if (evt.toNumber) {
    const [t] = await db
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.virtualNumber, evt.toNumber))
      .limit(1);
    if (t) return t.id;
  }
  return null;
}

function anyFieldPresent(d: StructuredData): boolean {
  return Boolean(
    d.caller_name || d.callback_number || d.problem_description || d.address || d.urgency || d.job_type,
  );
}

interface DerivedQualification {
  jobType: TradeType | null;
  urgency: Urgency | null;
  emergency: boolean;
  anger: boolean;
  disposition: Disposition;
}

/** Combine the agent's structured data with the deterministic engine. */
function deriveQualification(
  d: StructuredData,
  transcript: string,
  tenantTrade: TradeType,
): DerivedQualification {
  const basis = d.problem_description || transcript;
  const emergencyDet = detectEmergency(`${basis} ${transcript}`);
  const emergency = Boolean(d.emergency) || emergencyDet.isEmergency;
  const anger = detectAnger(transcript);
  const jobType = d.job_type ?? (basis ? inferJobType(basis, tenantTrade) : null);
  const urgency: Urgency | null = d.urgency ?? (basis ? classifyUrgency(basis, emergency) : null);

  let disposition: Disposition;
  if (emergency) disposition = 'ESCALATED';
  else if (hasMinimumFields(d)) disposition = 'QUALIFIED';
  else if (anyFieldPresent(d)) disposition = 'PARTIAL';
  else disposition = 'FAILED';

  return { jobType, urgency, emergency, anger, disposition };
}

export interface IngestResult {
  ok: boolean;
  callId: string | null;
  tenantId: string | null;
  disposition: Disposition | null;
  finalized: boolean;
}

/**
 * Ingest one telephony event: upsert the call, and — on the first terminal
 * event for this call id — enqueue finalization (recording + usage + notify).
 */
export async function ingestCallEvent(
  db: Db,
  integrations: Integrations,
  queue: JobQueue,
  evt: NormalizedCallEvent,
): Promise<IngestResult> {
  const tenantId = await resolveTenantId(db, evt);
  if (!tenantId) {
    logger.warn({ callId: evt.callId, toNumber: evt.toNumber, agentId: evt.agentId }, 'call event for unknown tenant');
    return { ok: false, callId: evt.callId, tenantId: null, disposition: null, finalized: false };
  }
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  if (!tenant) return { ok: false, callId: evt.callId, tenantId, disposition: null, finalized: false };

  const d = evt.structured;
  const q = deriveQualification(d, evt.transcript ?? '', tenant.tradeType);

  const callerNumber = d.callback_number ?? evt.fromNumber;
  const values = {
    tenantId,
    retellCallId: evt.callId,
    channel: 'PHONE' as const,
    startedAt: evt.startedAt,
    endedAt: evt.endedAt,
    durationSeconds: evt.durationSeconds,
    callerNumber,
    callerName: d.caller_name ?? null,
    jobType: q.jobType,
    problemDescription: d.problem_description ?? null,
    address: d.address ?? null,
    urgency: q.urgency,
    preferredCallback: d.preferred_callback ?? null,
    disposition: q.disposition,
    escalated: q.emergency,
    angerDetected: q.anger,
    transcript: evt.transcript,
    structuredData: d as Record<string, unknown>,
  };

  const [row] = await db
    .insert(calls)
    .values(values)
    .onConflictDoUpdate({
      target: calls.retellCallId,
      set: {
        endedAt: values.endedAt,
        durationSeconds: values.durationSeconds,
        callerNumber: values.callerNumber,
        callerName: values.callerName,
        jobType: values.jobType,
        problemDescription: values.problemDescription,
        address: values.address,
        urgency: values.urgency,
        preferredCallback: values.preferredCallback,
        disposition: values.disposition,
        escalated: values.escalated,
        angerDetected: values.angerDetected,
        transcript: values.transcript,
        structuredData: values.structuredData,
      },
    })
    .returning();

  // Finalize exactly once, on the first terminal event for this call.
  let finalized = false;
  if (TERMINAL_EVENTS.has(evt.event) && (await claimWebhookEvent(db, 'retell', evt.callId))) {
    finalized = true;
    const recordingSourceUrl = evt.recordingSourceUrl;
    queue.dispatch('finalizeCall', { tenantId, callId: row!.id, recordingSourceUrl }, (data) =>
      finalizeCall(db, integrations, data),
    );
  }

  return { ok: true, callId: row!.id, tenantId, disposition: q.disposition, finalized };
}

export interface FinalizeInput {
  tenantId: string;
  callId: string;
  recordingSourceUrl: string | null;
}

/**
 * Off-request-path finalization: pull the recording into EU storage, meter the
 * call minutes, and dispatch notifications. Each step is best-effort and logged;
 * a failure in one does not abort the others.
 */
export async function finalizeCall(
  db: Db,
  integrations: Integrations,
  input: FinalizeInput,
): Promise<void> {
  const { tenantId, callId, recordingSourceUrl } = input;
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  if (!tenant) return;
  const [call] = await db.select().from(calls).where(eq(calls.id, callId)).limit(1);
  if (!call) return;

  // 1. Persist the recording into our own (EU) storage and set its retention.
  if (recordingSourceUrl && !call.recordingKey) {
    try {
      const res = await fetch(recordingSourceUrl);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        const key = `recordings/${tenantId}/${callId}.wav`;
        const contentType = res.headers.get('content-type') ?? 'audio/wav';
        await integrations.storage.put(key, buf, contentType);
        const expiresAt = new Date(Date.now() + tenant.retentionDays * 86_400_000);
        await db.update(calls).set({ recordingKey: key, recordingExpiresAt: expiresAt }).where(eq(calls.id, callId));
      } else {
        logger.warn({ callId, status: res.status }, 'recording fetch returned non-OK');
      }
    } catch (err) {
      logger.warn({ err, callId }, 'recording store failed (non-fatal)');
    }
  }

  // 2. Meter usage for billing.
  try {
    await recordCallUsage(db, tenantId, tenant.tier, call.durationSeconds);
  } catch (err) {
    logger.error({ err, callId }, 'usage metering failed');
  }

  // 3. Notify the owner.
  await dispatchCallNotifications(db, integrations, tenantId, callId);
}

/** Signed, time-limited URL for a call's recording (CR-1, 14-day link). */
export async function signRecordingUrl(
  integrations: Integrations,
  recordingKey: string,
): Promise<string | null> {
  try {
    return await integrations.storage.signedUrl(recordingKey, RECORDING_LINK_EXPIRY_DAYS * 86_400);
  } catch {
    return null;
  }
}
