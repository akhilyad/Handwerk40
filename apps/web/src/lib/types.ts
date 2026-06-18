/**
 * Wire types — the JSON shapes the API returns (presenters + service outputs).
 * Dates cross the wire as ISO strings. Enum unions are imported from the shared
 * domain package so client and server never drift.
 */

import type {
  Dialect,
  Disposition,
  NotificationChannelPref,
  PlanFeature,
  QuoteStatus,
  SubscriptionStatus,
  Tier,
  TradeType,
  Urgency,
  UserRole,
  VoicePersona,
} from '@handwerk40/shared';

export interface Address {
  street: string | null;
  house_number: string | null;
  city: string | null;
  plz: string | null;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  notifyEnabled: boolean;
  lastLoginAt: string | null;
}

export interface PublicTenant {
  id: string;
  businessName: string;
  tradeType: TradeType;
  ownerName: string;
  ownerPhone: string;
  ownerEmail: string;
  city: string;
  plz: string;
  virtualNumber: string | null;
  forwardingActive: boolean;
  forwardingRings: number;
  tier: Tier;
  voicePersona: VoicePersona;
  dialect: Dialect;
  greetingOverride: string | null;
  warmTransferEnabled: boolean;
  notificationChannel: NotificationChannelPref;
  retentionDays: number;
  avgJobValueCents: number;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt: string | null;
  avvAcceptedAt: string | null;
  avvVersion: string | null;
  onboardingCompleted: boolean;
  hasCalendar: boolean;
  createdAt: string;
}

export interface PublicCall {
  id: string;
  channel: 'PHONE' | 'WHATSAPP';
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number | null;
  callerName: string | null;
  callerNumber: string | null;
  jobType: TradeType | null;
  problemDescription: string | null;
  address: Address | null;
  urgency: Urgency | null;
  preferredCallback: string | null;
  disposition: Disposition | null;
  escalated: boolean;
  angerDetected: boolean;
  transcript: string | null;
  hasRecording: boolean;
  recordingExpiresAt: string | null;
  calendarEventId: string | null;
  quoteId: string | null;
  handled: boolean;
  createdAt: string;
}

export interface QuoteLineItem {
  description: string;
  qty: number;
  unit: string;
  unit_price_cents: number;
}

export interface PublicQuote {
  id: string;
  callId: string | null;
  quoteNumber: string;
  customerName: string;
  customerAddress: Address;
  jobDescription: string;
  lineItems: QuoteLineItem[];
  subtotalCents: number;
  mwstCents: number;
  totalCents: number;
  status: QuoteStatus;
  hasPdf: boolean;
  version: number;
  sentAt: string | null;
  createdAt: string;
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
  conversionRate: number;
  bookingRate: number;
  afterHoursCalls: number;
  afterHoursRate: number;
  totalMinutes: number;
  avgJobValueCents: number;
  revenueRecoveredCents: number;
  byDisposition: Record<Disposition, number>;
  byDay: Array<{ date: string; calls: number; qualified: number; booked: number }>;
}

export interface BillingOverview {
  tier: Tier;
  planName: string;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  monthlyCents: number;
  includedMinutes: number;
  minutesUsed: number;
  callsCount: number;
  overageCents: number;
}

export interface PlanCatalogEntry {
  tier: Tier;
  name: string;
  monthlyCents: number;
  monthlyLabel: string;
  annualMonthlyEquivCents: number;
  annualMonthlyEquivLabel: string;
  includedMinutes: number;
  overageCentsPerMinute: number;
  concurrentCalls: number | null;
  features: PlanFeature[];
}

export interface PlanCatalog {
  trialDays: number;
  plans: PlanCatalogEntry[];
}

export interface SubProcessor {
  name: string;
  purpose: string;
  dpa: boolean;
}

export interface ComplianceOverview {
  dataResidency: string;
  encryptionAtRest: string;
  encryptionInTransit: string;
  tkgDisclosure: boolean;
  retentionDays: number;
  avvAccepted: boolean;
  avvAcceptedAt: string | null;
  avvVersionAccepted: string | null;
  avvVersionCurrent: string;
  avvOutdated: boolean;
  subProcessors: SubProcessor[];
}

export interface ErasureRecord {
  id: string;
  callerNumber: string;
  recordsDeleted: number;
  requestedAt: string;
  fulfilledAt: string | null;
  dueAt: string;
}

/** Auth payloads. */
export interface AuthPayload {
  accessToken: string;
  user: PublicUser;
  tenant: PublicTenant | null;
}

export interface MeResponse {
  user: PublicUser;
  tenant: PublicTenant | null;
}

export interface CallListResponse {
  items: PublicCall[];
  page: number;
  page_size: number;
  total: number;
}

export interface CallDetailResponse {
  call: PublicCall;
  recordingUrl: string | null;
}

export interface AvailabilitySlot {
  start: string;
  end: string;
}

export interface CalendarStatus {
  connected: boolean;
  email: string | null;
}

export interface AvailabilityResponse {
  busy: AvailabilitySlot[];
  slots: AvailabilitySlot[];
}

export interface BookResult {
  eventId: string;
  htmlLink: string;
}
