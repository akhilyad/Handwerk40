/**
 * Post-call notification dispatch (PRD §4.3 Feature 3). Builds the German call
 * summary and fans it out to the owner over the channels their plan allows.
 * Designed to run inside the job queue: it re-reads the tenant and call so each
 * retry is self-contained, and it is idempotent on `calls.notifiedAt`.
 *
 * Channel rules:
 *  - Email is always available; SMS requires the SMS_ALERTS plan feature.
 *  - The owner always receives at least one channel (email fallback).
 *  - Emergencies additionally fire a terse SMS when SMS is available.
 */

import {
  type Db,
  and,
  calls,
  eq,
  isNull,
  tenants,
  users,
} from '@handwerk40/db';
import {
  type CallSummary,
  RECORDING_LINK_EXPIRY_DAYS,
  planHasFeature,
  renderCallEmail,
  renderCallSms,
  renderEmergencySms,
} from '@handwerk40/shared';
import type { Integrations } from '../../integrations/index.js';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';

function callUrls(callId: string): Pick<CallSummary, 'dashboardUrl' | 'bookingUrl' | 'quoteUrl'> {
  const base = env.PUBLIC_WEB_URL.replace(/\/$/u, '');
  return {
    dashboardUrl: `${base}/calls/${callId}`,
    bookingUrl: `${base}/calls/${callId}?action=book`,
    quoteUrl: `${base}/calls/${callId}?action=quote`,
  };
}

/**
 * Dispatch all owner notifications for a completed call. Safe to call from the
 * queue; returns silently if the call was already notified or no longer exists.
 */
export async function dispatchCallNotifications(
  db: Db,
  integrations: Integrations,
  tenantId: string,
  callId: string,
): Promise<void> {
  const [call] = await db.select().from(calls).where(eq(calls.id, callId)).limit(1);
  if (!call) return;
  if (call.notifiedAt) return; // idempotent
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
  if (!tenant) return;

  // Sign a time-limited recording link (14 days) when a recording exists.
  let recordingUrl: string | null = null;
  if (call.recordingKey) {
    try {
      recordingUrl = await integrations.storage.signedUrl(
        call.recordingKey,
        RECORDING_LINK_EXPIRY_DAYS * 86_400,
      );
    } catch (err) {
      logger.warn({ err, callId }, 'failed to sign recording url (continuing without)');
    }
  }

  const summary: CallSummary = {
    callerName: call.callerName,
    callerNumber: call.callerNumber,
    jobType: call.jobType,
    problemDescription: call.problemDescription,
    address: call.address ?? null,
    urgency: call.urgency,
    preferredCallback: call.preferredCallback,
    startedAt: call.startedAt,
    recordingUrl,
    transcript: call.transcript,
    ...callUrls(call.id),
  };

  const isEmergency = call.escalated || call.urgency === 'URGENT';
  const canSms = planHasFeature(tenant.tier, 'SMS_ALERTS');
  const wantsEmail = tenant.notificationChannel === 'EMAIL' || tenant.notificationChannel === 'BOTH';
  const wantsSms = tenant.notificationChannel === 'SMS' || tenant.notificationChannel === 'BOTH';
  const sendSms = (wantsSms || isEmergency) && canSms;
  // Guarantee the owner is reached on at least one channel.
  const sendEmail = wantsEmail || !sendSms;

  // Recipient emails: owner + any notify-enabled team members (deduplicated).
  const teamRows = await db
    .select({ email: users.email })
    .from(users)
    .where(and(eq(users.tenantId, tenant.id), eq(users.notifyEnabled, true)));
  const emailRecipients = Array.from(
    new Set([tenant.ownerEmail, ...teamRows.map((r) => r.email)].filter(Boolean)),
  );

  const tasks: Array<Promise<unknown>> = [];

  if (sendEmail) {
    const { subject, html, text } = renderCallEmail(summary);
    for (const to of emailRecipients) {
      tasks.push(
        integrations.email
          .send({ to, subject, html, text })
          .catch((err) => logger.error({ err, to, callId }, 'call email failed')),
      );
    }
  }

  if (sendSms) {
    const body = isEmergency ? renderEmergencySms(summary) : renderCallSms(summary);
    tasks.push(
      integrations.sms
        .send({ to: tenant.ownerPhone, body })
        .catch((err) => logger.error({ err, callId }, 'call sms failed')),
    );
  }

  await Promise.all(tasks);

  // Mark notified only if still unnotified (guards against concurrent retries).
  await db
    .update(calls)
    .set({ notifiedAt: new Date() })
    .where(and(eq(calls.id, call.id), isNull(calls.notifiedAt)));

  logger.info(
    { callId, tenantId, email: sendEmail, sms: sendSms, emergency: isEmergency },
    'call notifications dispatched',
  );
}
