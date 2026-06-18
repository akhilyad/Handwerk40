/**
 * Drizzle schema (PRD §4.4). Enum-like columns use `text(...).$type<>()` with
 * CHECK constraints declared in the SQL migration — easier to evolve than PG
 * enums and identical across PGlite (dev) and Postgres (prod).
 *
 * All PII-bearing tables carry a `tenant_id` for row-scoping; the API layer
 * enforces tenant isolation on every query (defence-in-depth alongside RLS in
 * managed Postgres).
 */

import { sql } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  index,
  uuid,
} from 'drizzle-orm/pg-core';
import type {
  CallChannel,
  Disposition,
  Dialect,
  NotificationChannelPref,
  QuoteStatus,
  SubscriptionStatus,
  Tier,
  TradeType,
  Urgency,
  UserRole,
  VoicePersona,
} from '@handwerk40/shared';

const uuidPk = () =>
  uuid('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`);

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

export const tenants = pgTable('tenants', {
  id: uuidPk(),
  businessName: text('business_name').notNull(),
  tradeType: text('trade_type').$type<TradeType>().notNull().default('GENERAL'),
  ownerName: text('owner_name').notNull(),
  ownerPhone: text('owner_phone').notNull(),
  ownerEmail: text('owner_email').notNull(),
  city: text('city').notNull().default(''),
  plz: text('plz').notNull().default(''),
  virtualNumber: text('virtual_number'),
  forwardingActive: boolean('forwarding_active').notNull().default(false),
  forwardingRings: integer('forwarding_rings').notNull().default(4),
  tier: text('tier').$type<Tier>().notNull().default('STARTER'),
  voicePersona: text('voice_persona').$type<VoicePersona>().notNull().default('DE_FEMALE_FRIENDLY'),
  aiVoiceId: text('ai_voice_id'),
  dialect: text('dialect').$type<Dialect>().notNull().default('STANDARD'),
  greetingOverride: text('greeting_override'),
  warmTransferEnabled: boolean('warm_transfer_enabled').notNull().default(false),
  notificationChannel: text('notification_channel')
    .$type<NotificationChannelPref>()
    .notNull()
    .default('BOTH'),
  retentionDays: integer('retention_days').notNull().default(30),
  avgJobValueCents: integer('avg_job_value_cents').notNull().default(80000),
  retellAgentId: text('retell_agent_id'),
  stripeCustomerId: text('stripe_customer_id'),
  stripeSubscriptionId: text('stripe_subscription_id'),
  subscriptionStatus: text('subscription_status').$type<SubscriptionStatus>().notNull().default('TRIALING'),
  trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
  avvAcceptedAt: timestamp('avv_accepted_at', { withTimezone: true }),
  avvVersion: text('avv_version'),
  onboardingCompletedAt: timestamp('onboarding_completed_at', { withTimezone: true }),
  settings: jsonb('settings').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const users = pgTable(
  'users',
  {
    id: uuidPk(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').$type<UserRole>().notNull().default('OWNER'),
    notifyEnabled: boolean('notify_enabled').notNull().default(true),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => ({
    emailIdx: uniqueIndex('users_email_unique').on(t.email),
    tenantIdx: index('users_tenant_idx').on(t.tenantId),
  }),
);

/** Hashed refresh tokens with rotation family for reuse-detection (CR-13). */
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuidPk(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    familyId: uuid('family_id').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => ({
    hashIdx: uniqueIndex('refresh_token_hash_unique').on(t.tokenHash),
    userIdx: index('refresh_token_user_idx').on(t.userId),
  }),
);

export const calls = pgTable(
  'calls',
  {
    id: uuidPk(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    retellCallId: text('retell_call_id'),
    channel: text('channel').$type<CallChannel>().notNull().default('PHONE'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
    durationSeconds: integer('duration_seconds').notNull().default(0),
    callerNumber: text('caller_number'),
    callerName: text('caller_name'),
    jobType: text('job_type').$type<TradeType>(),
    problemDescription: text('problem_description'),
    address: jsonb('address').$type<{
      street: string | null;
      house_number: string | null;
      city: string | null;
      plz: string | null;
    } | null>(),
    urgency: text('urgency').$type<Urgency>(),
    preferredCallback: text('preferred_callback'),
    disposition: text('disposition').$type<Disposition>(),
    escalated: boolean('escalated').notNull().default(false),
    angerDetected: boolean('anger_detected').notNull().default(false),
    recordingKey: text('recording_key'),
    recordingExpiresAt: timestamp('recording_expires_at', { withTimezone: true }),
    transcript: text('transcript'),
    structuredData: jsonb('structured_data').$type<Record<string, unknown>>().notNull().default({}),
    calendarEventId: text('calendar_event_id'),
    quoteId: uuid('quote_id'),
    handled: boolean('handled').notNull().default(false),
    notifiedAt: timestamp('notified_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => ({
    tenantIdx: index('calls_tenant_idx').on(t.tenantId),
    retellIdx: uniqueIndex('calls_retell_unique').on(t.retellCallId),
    startedIdx: index('calls_started_idx').on(t.startedAt),
  }),
);

export const quotes = pgTable(
  'quotes',
  {
    id: uuidPk(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    callId: uuid('call_id').references(() => calls.id, { onDelete: 'set null' }),
    quoteNumber: text('quote_number').notNull(),
    customerName: text('customer_name').notNull(),
    customerAddress: jsonb('customer_address').$type<Record<string, unknown>>(),
    jobDescription: text('job_description').notNull().default(''),
    lineItems: jsonb('line_items')
      .$type<Array<{ description: string; qty: number; unit: string; unit_price_cents: number }>>()
      .notNull()
      .default([]),
    subtotalCents: integer('subtotal_cents').notNull().default(0),
    mwstCents: integer('mwst_cents').notNull().default(0),
    totalCents: integer('total_cents').notNull().default(0),
    status: text('status').$type<QuoteStatus>().notNull().default('DRAFT'),
    pdfKey: text('pdf_key'),
    version: integer('version').notNull().default(1),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    tenantIdx: index('quotes_tenant_idx').on(t.tenantId),
    numberIdx: uniqueIndex('quotes_number_unique').on(t.tenantId, t.quoteNumber),
  }),
);

/** Per-tenant per-billing-period minute usage for overage billing (§4.8). */
export const usageRecords = pgTable(
  'usage_records',
  {
    id: uuidPk(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
    periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
    secondsUsed: integer('seconds_used').notNull().default(0),
    callsCount: integer('calls_count').notNull().default(0),
    overageCents: integer('overage_cents').notNull().default(0),
    reportedToStripe: boolean('reported_to_stripe').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    periodIdx: uniqueIndex('usage_period_unique').on(t.tenantId, t.periodStart),
  }),
);

/** Encrypted third-party OAuth tokens (Google Calendar etc.) — CR-11. */
export const oauthTokens = pgTable(
  'oauth_tokens',
  {
    id: uuidPk(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    /** AES-256-GCM ciphertext (iv:tag:data base64). Never logged. */
    encryptedPayload: text('encrypted_payload').notNull(),
    accountEmail: text('account_email'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => ({
    providerIdx: uniqueIndex('oauth_tenant_provider_unique').on(t.tenantId, t.provider),
  }),
);

/** Append-only audit log (compliance + security forensics). */
export const auditLog = pgTable(
  'audit_log',
  {
    id: uuidPk(),
    tenantId: uuid('tenant_id'),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    target: text('target'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    ip: text('ip'),
    createdAt: createdAt(),
  },
  (t) => ({
    tenantIdx: index('audit_tenant_idx').on(t.tenantId),
    createdIdx: index('audit_created_idx').on(t.createdAt),
  }),
);

/** Right-to-erasure requests and their fulfilment (CR-4). */
export const callerErasures = pgTable('caller_erasures', {
  id: uuidPk(),
  tenantId: uuid('tenant_id')
    .notNull()
    .references(() => tenants.id, { onDelete: 'cascade' }),
  callerNumber: text('caller_number').notNull(),
  requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
  dueAt: timestamp('due_at', { withTimezone: true }).notNull(),
  fulfilledAt: timestamp('fulfilled_at', { withTimezone: true }),
  recordsDeleted: integer('records_deleted').notNull().default(0),
});

/** Idempotency ledger for inbound webhooks (Retell, Stripe, 360dialog). */
export const webhookEvents = pgTable(
  'webhook_events',
  {
    id: uuidPk(),
    provider: text('provider').notNull(),
    externalId: text('external_id').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    uniqueIdx: uniqueIndex('webhook_provider_external_unique').on(t.provider, t.externalId),
  }),
);

export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;
export type User = typeof users.$inferSelect;
export type Call = typeof calls.$inferSelect;
export type NewCall = typeof calls.$inferInsert;
export type Quote = typeof quotes.$inferSelect;
export type NewQuote = typeof quotes.$inferInsert;
export type UsageRecord = typeof usageRecords.$inferSelect;
