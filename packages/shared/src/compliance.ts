/**
 * Compliance core — German regulatory requirements (PRD §4.6).
 *
 * TKG §66j: the caller MUST be told they are speaking with an automated system
 * in the first sentence. DSGVO/GDPR: the caller must also be informed of
 * recording. These greeting rules are *hardcoded* — a tenant may only inject
 * their business name. Everything in this file is the single source of truth;
 * the API enforces it and refuses to provision an agent whose greeting fails
 * `assertGreetingCompliant()`.
 */

/** Retention options offered to tenants (CR-2), in days. */
export const RETENTION_OPTIONS_DAYS = [7, 14, 30, 90] as const;
export type RetentionDays = (typeof RETENTION_OPTIONS_DAYS)[number];
export const DEFAULT_RETENTION_DAYS: RetentionDays = 30;

/** Recording-link expiry in the post-call email (PRD §4.3 Feature 3). */
export const RECORDING_LINK_EXPIRY_DAYS = 14;

/** SLA window, in hours, to honour a "Recht auf Löschung" request (CR-4). */
export const ERASURE_SLA_HOURS = 72;

/**
 * Phrases that satisfy the TKG §66j automated-system disclosure. The greeting
 * must contain at least one. Kept lowercase for case-insensitive matching.
 */
export const AI_DISCLOSURE_MARKERS = [
  'ki-assistent',
  'ki assistent',
  'digitalen empfang',
  'digitaler empfang',
  'automatischer assistent',
  'automatisierten assistenten',
  'sprachassistent',
] as const;

/**
 * Build the mandatory, TKG-compliant opening greeting for a business.
 * This is the canonical script from PRD §4.3 (FR-1.5 / Feature 2 Step 1).
 */
export function buildCompliantGreeting(businessName: string): string {
  const name = businessName.trim() || 'unserem Betrieb';
  return (
    `Herzlich willkommen bei ${name}. ` +
    `Sie sprechen mit dem digitalen Empfang — einem KI-Assistenten. ` +
    `Dieses Gespräch kann zur Qualitätssicherung aufgezeichnet werden. ` +
    `Wie kann ich Ihnen helfen?`
  );
}

export class GreetingComplianceError extends Error {
  override readonly name = 'GreetingComplianceError';
  constructor(message: string) {
    super(message);
  }
}

/**
 * Throws GreetingComplianceError unless the greeting discloses the AI nature.
 * Called before any agent is provisioned or updated (CR-8).
 */
export function assertGreetingCompliant(greeting: string): void {
  const normalized = greeting.toLowerCase();
  const discloses = AI_DISCLOSURE_MARKERS.some((m) => normalized.includes(m));
  if (!discloses) {
    throw new GreetingComplianceError(
      'Greeting violates TKG §66j: it must disclose that the caller is speaking ' +
        'with an automated/KI system in the opening. Allowed markers: ' +
        AI_DISCLOSURE_MARKERS.join(', '),
    );
  }
}

/**
 * The AVV / DPA (Auftragsverarbeitungsvertrag) summary that must be accepted at
 * onboarding before the first call is handled (CR-5). The list of sub-processors
 * (CR-7) is surfaced to the tenant.
 */
export const SUB_PROCESSORS = [
  { name: 'Retell AI', purpose: 'Telefonie & Sprach-Orchestrierung', dpa: true },
  { name: 'ElevenLabs', purpose: 'Sprachsynthese (TTS)', dpa: true },
  { name: 'Supabase (EU-West)', purpose: 'Datenbank-Hosting', dpa: true },
  { name: 'Cloudflare R2 (EU)', purpose: 'Speicherung von Aufzeichnungen', dpa: true },
  { name: 'Resend (EU)', purpose: 'Transaktions-E-Mail', dpa: true },
  { name: 'Twilio', purpose: 'SMS-Versand', dpa: true },
  { name: 'Stripe', purpose: 'Zahlungsabwicklung', dpa: true },
] as const;

export const AVV_VERSION = '2026-06-01';
