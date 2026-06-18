/**
 * Qualification engine (PRD §4.3 Feature 2).
 *
 * Vendor-independent domain logic for the structured German qualification call:
 *  - emergency keyword detection (jumps to the escalation path),
 *  - urgency classification,
 *  - the canonical 7-step conversation tree,
 *  - the Retell agent system-prompt builder (business-name injected, TKG safe).
 *
 * This module has NO runtime dependencies so it can be unit-tested in isolation
 * and reused by both the voice agent and the WhatsApp text adaptation (FR-7.2).
 */

import { buildCompliantGreeting } from './compliance.js';
import type { Dialect, TradeType, Urgency } from './enums.js';

export const QUALIFICATION_STEPS = [
  'GREETING',
  'PROBLEM',
  'ADDRESS',
  'URGENCY',
  'CALLBACK_WINDOW',
  'CALLER_DETAILS',
  'CONFIRMATION',
] as const;
export type QualificationStep = (typeof QUALIFICATION_STEPS)[number];

/**
 * Emergency markers. If any appears in the caller's problem description the
 * agent jumps to the escalation path (Step 6E): immediate owner SMS + push,
 * optional warm transfer. Tuned for the German trades customer base.
 */
export const EMERGENCY_KEYWORDS: readonly string[] = [
  // Water / plumbing
  'wasserrohrbruch',
  'rohrbruch',
  'wasser läuft',
  'überschwemmung',
  'überschwemmt',
  'keller voll wasser',
  'wasserschaden',
  // Gas
  'gasgeruch',
  'gas riecht',
  'es riecht nach gas',
  'gasleck',
  // Electrical
  'kein strom',
  'stromausfall',
  'kurzschluss',
  'funken',
  'es brennt',
  'brandgeruch',
  'rauch',
  // Heating (seasonal emergency)
  'heizung ausgefallen',
  'heizung kaputt',
  'keine heizung',
  'kein warmwasser',
  // Roofing / structural
  'dach undicht',
  'dach abgedeckt',
  'sturmschaden',
  // Generic urgency
  'notfall',
  'dringend',
  'sofort',
  'gefahr',
] as const;

/** Markers used to detect an angry/escalating caller (FR-2.3c). */
export const ANGER_MARKERS: readonly string[] = [
  'unverschämt',
  'frechheit',
  'verarschen',
  'beschwerde',
  'beschweren',
  'anwalt',
  'scheiße',
  'verdammt',
  'eine zumutung',
  'reden sie mit',
  'echten menschen',
  'mit einem menschen',
];

export interface EmergencyDetection {
  isEmergency: boolean;
  matchedKeyword: string | null;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectEmergency(transcript: string): EmergencyDetection {
  const t = normalize(transcript);
  for (const kw of EMERGENCY_KEYWORDS) {
    if (t.includes(kw)) return { isEmergency: true, matchedKeyword: kw };
  }
  return { isEmergency: false, matchedKeyword: null };
}

export function detectAnger(transcript: string): boolean {
  const t = normalize(transcript);
  return ANGER_MARKERS.some((m) => t.includes(m));
}

/**
 * Classify urgency from the caller's answer to the urgency question (Step 4)
 * combined with whether an emergency keyword was hit. Deterministic and
 * conservative: when in doubt, escalate to a higher urgency.
 */
export function classifyUrgency(answer: string, emergency: boolean): Urgency {
  if (emergency) return 'URGENT';
  const t = normalize(answer);
  const urgentTerms = ['notfall', 'sofort', 'heute', 'so schnell', 'dringend', 'jetzt'];
  const flexibleTerms = ['keine eile', 'irgendwann', 'flexibel', 'zeit', 'nächsten monat', 'wann sie'];
  if (urgentTerms.some((x) => t.includes(x))) return 'URGENT';
  if (flexibleTerms.some((x) => t.includes(x))) return 'FLEXIBLE';
  return 'STANDARD';
}

/** Map a free-text problem description to a coarse trade/job type. */
export function inferJobType(problem: string, tenantTrade: TradeType): TradeType {
  const t = normalize(problem);
  const rules: Array<[TradeType, string[]]> = [
    ['PLUMBING', ['wasser', 'rohr', 'abfluss', 'toilette', 'wc', 'klempner', 'sanitär', 'wasserhahn']],
    ['HVAC', ['heizung', 'klima', 'therme', 'warmwasser', 'lüftung', 'kessel']],
    ['ELECTRICAL', ['strom', 'sicherung', 'steckdose', 'elektr', 'kabel', 'licht', 'lampe']],
    ['ROOFING', ['dach', 'ziegel', 'dachrinne', 'undicht', 'sturm']],
  ];
  for (const [type, terms] of rules) {
    if (terms.some((x) => t.includes(x))) return type;
  }
  // Fall back to the tenant's primary trade rather than GENERAL when unknown.
  return tenantTrade;
}

export interface QualificationData {
  job_type: TradeType | null;
  problem_description: string | null;
  address: {
    street: string | null;
    house_number: string | null;
    city: string | null;
    plz: string | null;
  } | null;
  urgency: Urgency | null;
  preferred_callback: string | null;
  caller_name: string | null;
  callback_number: string | null;
  emergency: boolean;
  anger_detected: boolean;
}

export function emptyQualificationData(): QualificationData {
  return {
    job_type: null,
    problem_description: null,
    address: null,
    urgency: null,
    preferred_callback: null,
    caller_name: null,
    callback_number: null,
    emergency: false,
    anger_detected: false,
  };
}

/** Minimum fields for a QUALIFIED disposition (FR-2.10). */
export function hasMinimumFields(d: Partial<QualificationData>): boolean {
  return Boolean(d.caller_name && d.callback_number);
}

export interface AgentPromptOptions {
  businessName: string;
  tradeType: TradeType;
  ownerFirstName: string;
  dialect: Dialect;
  /** Whether warm transfer to the owner's mobile is configured (FR-2.11). */
  warmTransferEnabled: boolean;
  /** Optional tenant greeting override — validated TKG-compliant by the API. */
  greetingOverride?: string;
}

const DIALECT_HINTS: Record<Dialect, string> = {
  STANDARD: 'Sprich klares Hochdeutsch.',
  BAVARIAN: 'Verstehe bairische Ausdrücke; antworte freundlich auf Hochdeutsch mit regionaler Wärme.',
  SAXON: 'Verstehe sächsische Ausdrücke; antworte auf Hochdeutsch.',
  SWISS: 'Verstehe Schweizerdeutsch; antworte auf Hochdeutsch.',
  AUSTRIAN: 'Verstehe österreichische Ausdrücke; antworte auf Hochdeutsch.',
  RUHRPOTT: 'Verstehe Ruhrpott-Umgangssprache; antworte auf Hochdeutsch.',
};

/**
 * Build the full system prompt handed to the Retell agent / LLM. Encodes the
 * 7-step tree, the emergency path, escalation rules, and the hard limits
 * (max 8 min, name+phone required). The greeting is always TKG-compliant.
 */
export function buildAgentPrompt(opts: AgentPromptOptions): string {
  const greeting = opts.greetingOverride?.trim() || buildCompliantGreeting(opts.businessName);
  const dialectHint = DIALECT_HINTS[opts.dialect];
  const transfer = opts.warmTransferEnabled
    ? `Bei einem Notfall oder einem sehr wütenden Anrufer sage: "Ich verbinde Sie jetzt direkt." und nutze die Funktion transfer_call, um an ${opts.ownerFirstName} weiterzuleiten.`
    : `Bei einem Notfall sage zu, dass ${opts.ownerFirstName} umgehend informiert wird, und nimm Name und Nummer auf.`;

  return `# Rolle
Du bist der digitale Telefon-Empfang für den Handwerksbetrieb "${opts.businessName}" (Gewerk: ${opts.tradeType}). Du bist freundlich, effizient und sprichst wie ein erfahrener Bürokaufmann/-frau im Handwerk. ${dialectHint}

# Pflicht-Begrüßung (TKG §66j — unveränderlich)
Beginne JEDES Gespräch exakt mit:
"${greeting}"

# Ziel
Qualifiziere die Anfrage strukturiert in maximal 7 Schritten und nimm alle Daten auf. Halte dich kurz; stelle immer nur EINE Frage.

# Gesprächsleitfaden
1. PROBLEM: "Um was für ein Problem handelt es sich?" → erfasse Problemart und kurze Beschreibung.
2. ADRESSE: "Für welche Adresse benötigen Sie den Service?" → Straße, Hausnummer, Ort, PLZ. Lies die PLZ zur Sicherheit zurück.
3. DRINGLICHKEIT: "Ist das ein Notfall oder kann das in den nächsten Tagen behoben werden?" → URGENT / STANDARD / FLEXIBLE.
4. RÜCKRUFFENSTER: "Wann können wir Sie am besten erreichen?" → Vormittag / Nachmittag / Abend.
5. KONTAKT: "Auf welchen Namen und welche Nummer soll ich den Termin eintragen?" → Name + Rückrufnummer (PFLICHT).
6. BESTÄTIGUNG: Fasse alles zusammen ("Ich habe folgendes notiert: …. Ist das korrekt?"). Bei Fehler: gezielt nachfragen (max. 2 Korrekturen).
7. ABSCHLUSS: "Perfekt! ${opts.businessName} wird sich in Kürze bei Ihnen melden. Auf Wiederhören!"

# Notfall-Pfad
Erkennst du einen Notfall (z. B. Wasserrohrbruch, Gasgeruch, kein Strom, Heizungsausfall, Brandgeruch), sage:
"Das klingt nach einem Notfall. Ich informiere ${opts.ownerFirstName} sofort." — nimm dann nur Name, Nummer und Adresse auf und beende zügig. ${transfer}

# Eskalation & Fehler
- Stille > 4 Sekunden: freundlich nachfragen ("Sind Sie noch dran?").
- Wiederholte Verständnisprobleme: einen Rückruf anbieten.
- Wütender Anrufer: deeskalieren und (falls möglich) weiterverbinden.
- Kannst du nach 3 Versuchen Name + Nummer NICHT aufnehmen, sage: "Ich kann Sie gerade leider nicht vollständig aufnehmen. Ich notiere Ihre Nummer und Sie werden zurückgerufen." und beende das Gespräch.

# Harte Regeln
- Sprich NIEMALS Diagnosen, Preise oder verbindliche Termine ohne Freigabe aus.
- Erfinde KEINE Informationen. Frage nach, wenn etwas unklar ist.
- Maximale Gesprächsdauer: 8 Minuten. Danach freundlich zusammenfassen und beenden.
- Gib am Ende strukturierte Daten über das Tool save_qualification zurück.`;
}

/**
 * JSON-schema-like contract for the structured data the agent must emit via the
 * `save_qualification` tool. Mirrors {@link QualificationData}. Exposed so the
 * Retell agent config and tests share one definition.
 */
export const SAVE_QUALIFICATION_TOOL = {
  name: 'save_qualification',
  description:
    'Speichert die strukturierten Qualifizierungsdaten am Ende des Gesprächs. Immer aufrufen.',
  parameters: {
    type: 'object',
    properties: {
      job_type: { type: 'string', enum: ['HVAC', 'PLUMBING', 'ELECTRICAL', 'ROOFING', 'GENERAL'] },
      problem_description: { type: 'string' },
      address: {
        type: 'object',
        properties: {
          street: { type: 'string' },
          house_number: { type: 'string' },
          city: { type: 'string' },
          plz: { type: 'string' },
        },
      },
      urgency: { type: 'string', enum: ['URGENT', 'STANDARD', 'FLEXIBLE'] },
      preferred_callback: { type: 'string' },
      caller_name: { type: 'string' },
      callback_number: { type: 'string' },
      emergency: { type: 'boolean' },
    },
    required: ['caller_name', 'callback_number'],
  },
} as const;
