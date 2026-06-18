/**
 * Response presenters. Map internal rows to the JSON the dashboard consumes,
 * deliberately omitting secrets (password hashes, provider customer ids,
 * encrypted payloads) so they never cross the wire.
 */

import type { Call, Quote, Tenant, User } from '@handwerk40/db';

export function publicUser(u: User) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    notifyEnabled: u.notifyEnabled,
    lastLoginAt: u.lastLoginAt,
  };
}

export function publicTenant(t: Tenant, extra?: { hasCalendar?: boolean }) {
  return {
    id: t.id,
    businessName: t.businessName,
    tradeType: t.tradeType,
    ownerName: t.ownerName,
    ownerPhone: t.ownerPhone,
    ownerEmail: t.ownerEmail,
    city: t.city,
    plz: t.plz,
    virtualNumber: t.virtualNumber,
    forwardingActive: t.forwardingActive,
    forwardingRings: t.forwardingRings,
    tier: t.tier,
    voicePersona: t.voicePersona,
    dialect: t.dialect,
    greetingOverride: t.greetingOverride,
    warmTransferEnabled: t.warmTransferEnabled,
    notificationChannel: t.notificationChannel,
    retentionDays: t.retentionDays,
    avgJobValueCents: t.avgJobValueCents,
    subscriptionStatus: t.subscriptionStatus,
    trialEndsAt: t.trialEndsAt,
    avvAcceptedAt: t.avvAcceptedAt,
    avvVersion: t.avvVersion,
    onboardingCompleted: Boolean(t.onboardingCompletedAt),
    hasCalendar: extra?.hasCalendar ?? false,
    createdAt: t.createdAt,
  };
}

export function publicCall(c: Call) {
  return {
    id: c.id,
    channel: c.channel,
    startedAt: c.startedAt,
    endedAt: c.endedAt,
    durationSeconds: c.durationSeconds,
    callerName: c.callerName,
    callerNumber: c.callerNumber,
    jobType: c.jobType,
    problemDescription: c.problemDescription,
    address: c.address,
    urgency: c.urgency,
    preferredCallback: c.preferredCallback,
    disposition: c.disposition,
    escalated: c.escalated,
    angerDetected: c.angerDetected,
    transcript: c.transcript,
    hasRecording: Boolean(c.recordingKey),
    recordingExpiresAt: c.recordingExpiresAt,
    calendarEventId: c.calendarEventId,
    quoteId: c.quoteId,
    handled: c.handled,
    createdAt: c.createdAt,
  };
}

export function publicQuote(q: Quote) {
  return {
    id: q.id,
    callId: q.callId,
    quoteNumber: q.quoteNumber,
    customerName: q.customerName,
    customerAddress: q.customerAddress,
    jobDescription: q.jobDescription,
    lineItems: q.lineItems,
    subtotalCents: q.subtotalCents,
    mwstCents: q.mwstCents,
    totalCents: q.totalCents,
    status: q.status,
    hasPdf: Boolean(q.pdfKey),
    version: q.version,
    sentAt: q.sentAt,
    createdAt: q.createdAt,
  };
}
