/**
 * Qualification engine (PRD §4.3 Feature 2) — pure-function unit tests.
 * No DB or network: exercises emergency/anger detection, urgency classification,
 * job-type inference, the minimum-fields gate, and the agent prompt builder.
 */
import { describe, it, expect } from 'vitest';
import {
  detectEmergency,
  detectAnger,
  classifyUrgency,
  inferJobType,
  hasMinimumFields,
  emptyQualificationData,
  buildAgentPrompt,
  EMERGENCY_KEYWORDS,
  QUALIFICATION_STEPS,
  AI_DISCLOSURE_MARKERS,
} from '@handwerk40/shared';

describe('detectEmergency', () => {
  it('flags a known emergency keyword and reports which one matched', () => {
    const r = detectEmergency('Bei mir ist ein Wasserrohrbruch im Keller!');
    expect(r.isEmergency).toBe(true);
    expect(r.matchedKeyword).toBe('wasserrohrbruch');
  });

  it('is case-insensitive and tolerant of extra whitespace', () => {
    expect(detectEmergency('ES   RIECHT    NACH   GAS').isEmergency).toBe(true);
    expect(detectEmergency('Gasgeruch').matchedKeyword).toBe('gasgeruch');
  });

  it('returns no match for an ordinary request', () => {
    const r = detectEmergency('Ich hätte gerne einen Termin für nächste Woche.');
    expect(r.isEmergency).toBe(false);
    expect(r.matchedKeyword).toBeNull();
  });

  it('ships a non-trivial keyword table', () => {
    expect(EMERGENCY_KEYWORDS.length).toBeGreaterThan(10);
  });
});

describe('detectAnger', () => {
  it('detects escalation markers', () => {
    expect(detectAnger('Das ist eine absolute Frechheit!')).toBe(true);
    expect(detectAnger('Ich will mit einem echten Menschen reden.')).toBe(true);
  });
  it('stays calm on neutral speech', () => {
    expect(detectAnger('Guten Tag, ich brauche bitte einen Termin.')).toBe(false);
  });
});

describe('classifyUrgency', () => {
  it('always escalates when an emergency was detected', () => {
    expect(classifyUrgency('hat eigentlich keine Eile', true)).toBe('URGENT');
  });
  it('reads urgent intent from the answer', () => {
    expect(classifyUrgency('Das muss sofort gemacht werden', false)).toBe('URGENT');
  });
  it('reads flexible intent from the answer', () => {
    expect(classifyUrgency('Ich habe keine Eile, irgendwann passt', false)).toBe('FLEXIBLE');
  });
  it('defaults to STANDARD when ambiguous', () => {
    expect(classifyUrgency('Diese Woche wäre gut', false)).toBe('STANDARD');
  });
});

describe('inferJobType', () => {
  it('maps the problem to a trade, overriding the tenant default', () => {
    expect(inferJobType('Das Wasserrohr ist gebrochen', 'ELECTRICAL')).toBe('PLUMBING');
    expect(inferJobType('Die Heizung ist ausgefallen', 'GENERAL')).toBe('HVAC');
    expect(inferJobType('Die Steckdose gibt keinen Strom', 'GENERAL')).toBe('ELECTRICAL');
    expect(inferJobType('Das Dach ist undicht', 'GENERAL')).toBe('ROOFING');
  });
  it('falls back to the tenant trade when nothing matches', () => {
    expect(inferJobType('Ich möchte einen Kostenvoranschlag', 'ROOFING')).toBe('ROOFING');
    expect(inferJobType('Allgemeine Anfrage', 'GENERAL')).toBe('GENERAL');
  });
});

describe('hasMinimumFields', () => {
  it('requires both caller name and callback number', () => {
    expect(hasMinimumFields({ caller_name: 'Anna', callback_number: '+49301234567' })).toBe(true);
    expect(hasMinimumFields({ caller_name: 'Anna' })).toBe(false);
    expect(hasMinimumFields({ callback_number: '+49301234567' })).toBe(false);
    expect(hasMinimumFields(emptyQualificationData())).toBe(false);
  });
});

describe('buildAgentPrompt', () => {
  const base = {
    businessName: 'Mustermann Sanitär',
    tradeType: 'PLUMBING' as const,
    ownerFirstName: 'Max',
    dialect: 'STANDARD' as const,
    warmTransferEnabled: false,
  };

  it('embeds the business name, trade and the full 7-step guide', () => {
    const prompt = buildAgentPrompt(base);
    expect(prompt).toContain('Mustermann Sanitär');
    expect(prompt).toContain('PLUMBING');
    expect(prompt).toContain('# Gesprächsleitfaden');
    expect(prompt).toContain('# Notfall-Pfad');
    expect(prompt).toContain('save_qualification');
    expect(QUALIFICATION_STEPS.length).toBe(7);
  });

  it('always opens with a TKG-compliant, AI-disclosing greeting', () => {
    const prompt = buildAgentPrompt(base).toLowerCase();
    expect(AI_DISCLOSURE_MARKERS.some((m) => prompt.includes(m))).toBe(true);
  });

  it('honours a greeting override verbatim', () => {
    const override = 'Hallo, hier spricht der digitale Empfang von Test.';
    const prompt = buildAgentPrompt({ ...base, greetingOverride: override });
    expect(prompt).toContain(override);
    expect(prompt).not.toContain('Herzlich willkommen bei Mustermann Sanitär');
  });

  it('switches the escalation instruction based on warm-transfer config', () => {
    expect(buildAgentPrompt({ ...base, warmTransferEnabled: true })).toContain('transfer_call');
    expect(buildAgentPrompt({ ...base, warmTransferEnabled: false })).toContain('umgehend informiert');
  });
});
