/**
 * Cryptographic primitives (PRD §4.6 CR-6/10/11) — secret encryption, password
 * hashing, and the HMAC/timing-safe helpers behind webhook verification.
 */
import { describe, it, expect } from 'vitest';
import {
  encryptSecret,
  decryptSecret,
  encryptJson,
  decryptJson,
  hashPassword,
  verifyPassword,
  hmacSha256Hex,
  safeEqual,
  sha256Hex,
  randomToken,
} from '../src/lib/crypto.js';

describe('AES-256-GCM secret encryption', () => {
  it('round-trips a plaintext string', () => {
    const secret = 'sk_live_super-secret-oauth-token';
    const enc = encryptSecret(secret);
    expect(enc.startsWith('v1.')).toBe(true);
    expect(enc).not.toContain(secret);
    expect(decryptSecret(enc)).toBe(secret);
  });

  it('uses a fresh IV so the same plaintext encrypts differently each time', () => {
    expect(encryptSecret('same')).not.toBe(encryptSecret('same'));
  });

  it('rejects a tampered payload', () => {
    const enc = encryptSecret('tamper-me');
    const broken = enc.slice(0, -2) + (enc.endsWith('A') ? 'BB' : 'AA');
    expect(() => decryptSecret(broken)).toThrow();
  });

  it('round-trips arbitrary JSON', () => {
    const obj = { provider: 'google', refresh: 'r', scopes: ['calendar'] };
    expect(decryptJson(encryptJson(obj))).toEqual(obj);
  });
});

describe('scrypt password hashing', () => {
  it('verifies the correct password and rejects a wrong one', () => {
    const stored = hashPassword('Handwerk40-Demo!');
    expect(stored.startsWith('s2$')).toBe(true);
    expect(verifyPassword('Handwerk40-Demo!', stored)).toBe(true);
    expect(verifyPassword('wrong-password', stored)).toBe(false);
  });

  it('salts so the same password yields different hashes', () => {
    expect(hashPassword('pw-repeat-123')).not.toBe(hashPassword('pw-repeat-123'));
  });

  it('returns false for a malformed stored hash', () => {
    expect(verifyPassword('whatever', 'not-a-valid-hash')).toBe(false);
  });
});

describe('HMAC & comparison helpers', () => {
  it('produces a deterministic hex HMAC', () => {
    const a = hmacSha256Hex('secret', 'payload');
    const b = hmacSha256Hex('secret', 'payload');
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(hmacSha256Hex('other', 'payload')).not.toBe(a);
  });

  it('compares strings in constant time, length-safe', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });

  it('sha256Hex is a 64-char hex digest', () => {
    expect(sha256Hex('x')).toMatch(/^[0-9a-f]{64}$/);
  });

  it('randomToken is unique and length-controllable', () => {
    expect(randomToken()).not.toBe(randomToken());
    expect(randomToken(8).length).toBeLessThan(randomToken(32).length);
  });
});
