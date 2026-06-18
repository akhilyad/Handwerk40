/**
 * Compliance core (PRD §4.6) — TKG §66j greeting disclosure and DSGVO retention
 * constants. These rules are the single source of truth the API enforces.
 */
import { describe, it, expect } from 'vitest';
import {
  buildCompliantGreeting,
  assertGreetingCompliant,
  GreetingComplianceError,
  AI_DISCLOSURE_MARKERS,
  RETENTION_OPTIONS_DAYS,
  DEFAULT_RETENTION_DAYS,
  RECORDING_LINK_EXPIRY_DAYS,
  ERASURE_SLA_HOURS,
  SUB_PROCESSORS,
} from '@handwerk40/shared';

describe('buildCompliantGreeting', () => {
  it('injects the business name and discloses the AI nature', () => {
    const g = buildCompliantGreeting('Müller GmbH');
    expect(g).toContain('Müller GmbH');
    expect(g.toLowerCase()).toContain('ki-assistent');
    expect(() => assertGreetingCompliant(g)).not.toThrow();
  });

  it('falls back to a generic name but stays compliant when name is blank', () => {
    const g = buildCompliantGreeting('   ');
    expect(g).toContain('unserem Betrieb');
    expect(() => assertGreetingCompliant(g)).not.toThrow();
  });
});

describe('assertGreetingCompliant', () => {
  it('throws GreetingComplianceError when no disclosure marker is present', () => {
    expect(() => assertGreetingCompliant('Guten Tag, wie kann ich helfen?')).toThrow(
      GreetingComplianceError,
    );
  });

  it('accepts every documented disclosure marker', () => {
    for (const marker of AI_DISCLOSURE_MARKERS) {
      expect(() => assertGreetingCompliant(`Hallo. ${marker} im Einsatz.`)).not.toThrow();
    }
  });
});

describe('retention & sub-processor constants', () => {
  it('offers the documented retention windows with a sane default', () => {
    expect(RETENTION_OPTIONS_DAYS).toEqual([7, 14, 30, 90]);
    expect(RETENTION_OPTIONS_DAYS).toContain(DEFAULT_RETENTION_DAYS);
    expect(DEFAULT_RETENTION_DAYS).toBe(30);
    expect(RECORDING_LINK_EXPIRY_DAYS).toBe(14);
    expect(ERASURE_SLA_HOURS).toBe(72);
  });

  it('lists sub-processors that all carry a DPA', () => {
    expect(SUB_PROCESSORS.length).toBeGreaterThanOrEqual(5);
    expect(SUB_PROCESSORS.every((p) => p.dpa === true)).toBe(true);
    expect(SUB_PROCESSORS.map((p) => p.name)).toContain('Stripe');
  });
});
