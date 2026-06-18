/**
 * Tenant service: onboarding (agent + number provisioning), settings updates,
 * and AVV acceptance. The compliance gate (TKG §66j greeting) runs before any
 * agent is provisioned or updated (CR-8); the agent system prompt is rebuilt
 * from the tenant's current settings on every relevant change so the Retell
 * agent never drifts from the database.
 */

import {
  type Db,
  type Tenant,
  and,
  eq,
  oauthTokens,
  tenants,
} from '@handwerk40/db';
import {
  AVV_VERSION,
  assertGreetingCompliant,
  buildAgentPrompt,
  buildCompliantGreeting,
  type OnboardingInput,
  type UpdateSettingsInput,
} from '@handwerk40/shared';
import type { Integrations } from '../../integrations/index.js';
import { logger } from '../../lib/logger.js';

/** First token of a full name, used for the agent's "ask for {owner}" lines. */
export function firstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/u)[0];
  return first && first.length > 0 ? first : fullName.trim();
}

/**
 * Resolve the effective greeting for a tenant and assert it is TKG-compliant.
 * A blank/absent override falls back to the canonical compliant greeting.
 * Throws GreetingComplianceError if a non-compliant override is supplied.
 */
export function effectiveGreeting(businessName: string, override?: string | null): string {
  const candidate = override?.trim();
  if (candidate) {
    assertGreetingCompliant(candidate);
    return candidate;
  }
  return buildCompliantGreeting(businessName);
}

/**
 * (Re)configure the Retell agent from a tenant's current settings. Pure w.r.t.
 * the database — it only talks to the telephony + voice ports and returns the
 * resolved ids for the caller to persist.
 */
export async function syncAgent(
  integrations: Integrations,
  t: Tenant,
): Promise<{ agentId: string; voiceId: string }> {
  // Compliance gate first — never provision an agent with a bad greeting.
  effectiveGreeting(t.businessName, t.greetingOverride);

  const voiceId = integrations.voice.resolveVoiceId(t.voicePersona);
  const greetingOverride = t.greetingOverride?.trim() || undefined;
  const prompt = buildAgentPrompt({
    businessName: t.businessName,
    tradeType: t.tradeType,
    ownerFirstName: firstName(t.ownerName),
    dialect: t.dialect,
    warmTransferEnabled: t.warmTransferEnabled,
    greetingOverride,
  });

  const { agentId } = await integrations.telephony.configureAgent({
    tenantId: t.id,
    businessName: t.businessName,
    tradeType: t.tradeType,
    ownerFirstName: firstName(t.ownerName),
    dialect: t.dialect,
    voiceId,
    warmTransferEnabled: t.warmTransferEnabled,
    warmTransferNumber: t.warmTransferEnabled ? t.ownerPhone : null,
    greetingOverride,
    prompt,
  });

  return { agentId, voiceId };
}

export interface OnboardingResult {
  tenant: Tenant;
  virtualNumber: string;
  agentId: string;
  testCallId: string | null;
}

/**
 * Complete the onboarding wizard (PRD onboarding §): persist the chosen voice,
 * dialect, notification and retention preferences, record AVV acceptance,
 * provision the AI agent and a virtual phone number, and place an optional
 * test call to the owner. Idempotent: re-running reconfigures the existing
 * agent and keeps the already-provisioned number.
 */
export async function completeOnboarding(
  db: Db,
  integrations: Integrations,
  current: Tenant,
  input: OnboardingInput,
): Promise<OnboardingResult> {
  // Apply the wizard selections onto an in-memory tenant for prompt building.
  const next: Tenant = {
    ...current,
    voicePersona: input.voice_persona,
    dialect: input.dialect,
    greetingOverride: input.greeting_override?.trim() || null,
    notificationChannel: input.notification_channel,
    avgJobValueCents: input.avg_job_value_eur * 100,
    forwardingRings: input.forwarding_rings,
    warmTransferEnabled: input.warm_transfer_enabled,
    retentionDays: input.retention_days,
  };

  // Compliance gate + agent (re)configuration.
  const { agentId, voiceId } = await syncAgent(integrations, next);

  // Provision a virtual number only once; keep it on re-onboarding.
  let virtualNumber = current.virtualNumber;
  if (!virtualNumber) {
    const provisioned = await integrations.telephony.provisionNumber({ tenantId: current.id });
    virtualNumber = provisioned.phoneNumber;
  }

  const now = new Date();
  const [saved] = await db
    .update(tenants)
    .set({
      voicePersona: next.voicePersona,
      dialect: next.dialect,
      greetingOverride: next.greetingOverride,
      notificationChannel: next.notificationChannel,
      avgJobValueCents: next.avgJobValueCents,
      forwardingRings: next.forwardingRings,
      warmTransferEnabled: next.warmTransferEnabled,
      retentionDays: next.retentionDays,
      aiVoiceId: voiceId,
      retellAgentId: agentId,
      virtualNumber,
      avvAcceptedAt: current.avvAcceptedAt ?? now,
      avvVersion: AVV_VERSION,
      onboardingCompletedAt: current.onboardingCompletedAt ?? now,
      updatedAt: now,
    })
    .where(eq(tenants.id, current.id))
    .returning();

  // Best-effort test call to let the owner hear the agent (onboarding step 5).
  let testCallId: string | null = null;
  try {
    const placed = await integrations.telephony.placeTestCall({
      agentId,
      toNumber: current.ownerPhone,
    });
    testCallId = placed.callId;
  } catch (err) {
    logger.warn({ err, tenantId: current.id }, 'onboarding test call failed (non-fatal)');
  }

  return { tenant: saved!, virtualNumber: virtualNumber!, agentId, testCallId };
}

/**
 * Apply a partial settings update. If any agent-affecting field changes and the
 * agent is already provisioned, the Retell agent is reconfigured so it stays in
 * sync. Returns the persisted tenant row.
 */
export async function updateTenantSettings(
  db: Db,
  integrations: Integrations,
  current: Tenant,
  input: UpdateSettingsInput,
): Promise<Tenant> {
  const next: Tenant = {
    ...current,
    businessName: input.business_name ?? current.businessName,
    greetingOverride:
      input.greeting_override === undefined
        ? current.greetingOverride
        : input.greeting_override.trim() || null,
    voicePersona: input.voice_persona ?? current.voicePersona,
    dialect: input.dialect ?? current.dialect,
    notificationChannel: input.notification_channel ?? current.notificationChannel,
    avgJobValueCents:
      input.avg_job_value_eur === undefined
        ? current.avgJobValueCents
        : input.avg_job_value_eur * 100,
    warmTransferEnabled: input.warm_transfer_enabled ?? current.warmTransferEnabled,
    retentionDays: input.retention_days ?? current.retentionDays,
  };

  const agentAffecting =
    input.business_name !== undefined ||
    input.greeting_override !== undefined ||
    input.voice_persona !== undefined ||
    input.dialect !== undefined ||
    input.warm_transfer_enabled !== undefined;

  let aiVoiceId = current.aiVoiceId;
  let retellAgentId = current.retellAgentId;

  if (agentAffecting && current.retellAgentId) {
    const synced = await syncAgent(integrations, next);
    aiVoiceId = synced.voiceId;
    retellAgentId = synced.agentId;
  } else if (agentAffecting) {
    // Not provisioned yet — still validate the greeting so bad input is rejected.
    effectiveGreeting(next.businessName, next.greetingOverride);
  }

  const mergedSettings = input.booking_windows
    ? { ...current.settings, booking_windows: input.booking_windows }
    : current.settings;

  const [saved] = await db
    .update(tenants)
    .set({
      businessName: next.businessName,
      greetingOverride: next.greetingOverride,
      voicePersona: next.voicePersona,
      dialect: next.dialect,
      notificationChannel: next.notificationChannel,
      avgJobValueCents: next.avgJobValueCents,
      warmTransferEnabled: next.warmTransferEnabled,
      retentionDays: next.retentionDays,
      aiVoiceId,
      retellAgentId,
      settings: mergedSettings,
      updatedAt: new Date(),
    })
    .where(eq(tenants.id, current.id))
    .returning();

  return saved!;
}

/** Toggle whether the tenant has activated call forwarding to the virtual number. */
export async function setForwardingActive(db: Db, tenantId: string, active: boolean): Promise<Tenant> {
  const [saved] = await db
    .update(tenants)
    .set({ forwardingActive: active, updatedAt: new Date() })
    .where(eq(tenants.id, tenantId))
    .returning();
  return saved!;
}

/** Whether the tenant has a connected Google Calendar (for the presenter flag). */
export async function hasCalendarConnected(db: Db, tenantId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: oauthTokens.id })
    .from(oauthTokens)
    .where(and(eq(oauthTokens.tenantId, tenantId), eq(oauthTokens.provider, 'google')))
    .limit(1);
  return Boolean(row);
}
