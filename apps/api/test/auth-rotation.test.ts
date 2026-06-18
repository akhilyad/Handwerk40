/**
 * Refresh-token rotation with reuse detection (CR-13) — DB-backed against an
 * in-memory PGlite Postgres. Verifies the rotation lineage and that replaying a
 * spent token nukes the whole family.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createDb, runMigrations, type Db, type DbHandle } from '@handwerk40/db';
import type { SignupInput } from '@handwerk40/shared';
import { signup, login, rotate, revoke } from '../src/modules/auth/auth.service.js';

let handle: DbHandle;
let db: Db;
let seq = 0;

function signupInput(overrides: Partial<SignupInput> = {}): SignupInput {
  return {
    business_name: 'Mustermann Sanitär',
    owner_name: 'Max Mustermann',
    owner_email: `owner${seq++}@handwerk40-test.de`,
    owner_phone: '+4915112345678',
    password: 'Handwerk40-Demo!',
    trade_type: 'PLUMBING',
    city: 'Berlin',
    plz: '10115',
    ...overrides,
  };
}

beforeAll(async () => {
  handle = await createDb({ driver: 'pglite' });
  await runMigrations(handle);
  db = handle.db;
});

afterAll(async () => {
  await handle.close();
});

describe('signup', () => {
  it('creates a trialing tenant, an OWNER user, and a token pair', async () => {
    const input = signupInput();
    const { tenant, user, tokens } = await signup(db, input);
    expect(tenant.businessName).toBe(input.business_name);
    expect(tenant.subscriptionStatus).toBe('TRIALING');
    expect(user.role).toBe('OWNER');
    expect(user.email).toBe(input.owner_email);
    expect(tokens.accessToken).toBeTruthy();
    expect(tokens.refreshToken).toContain('.'); // <familyId>.<secret>
  });

  it('rejects a duplicate email', async () => {
    const input = signupInput();
    await signup(db, input);
    await expect(signup(db, signupInput({ owner_email: input.owner_email }))).rejects.toThrow();
  });
});

describe('login', () => {
  it('authenticates with the right password and rejects the wrong one', async () => {
    const input = signupInput();
    await signup(db, input);
    const res = await login(db, input.owner_email, input.password);
    expect(res.tokens.accessToken).toBeTruthy();
    await expect(login(db, input.owner_email, 'definitely-wrong')).rejects.toThrow();
  });
});

describe('rotate', () => {
  it('issues a fresh token on each rotation', async () => {
    const { tokens } = await signup(db, signupInput());
    let current = tokens.refreshToken;
    for (let i = 0; i < 3; i++) {
      const r = await rotate(db, current);
      expect(r.tokens.refreshToken).not.toBe(current);
      current = r.tokens.refreshToken;
    }
  });

  it('detects reuse of a spent token and revokes the whole family', async () => {
    const { tokens } = await signup(db, signupInput());
    const r1 = await rotate(db, tokens.refreshToken); // original now spent
    // Replaying the original is reuse → throws and nukes the family.
    await expect(rotate(db, tokens.refreshToken)).rejects.toThrow();
    // The successor minted in r1 is collateral damage — the family is dead.
    await expect(rotate(db, r1.tokens.refreshToken)).rejects.toThrow();
  });

  it('rejects a structurally invalid token', async () => {
    await expect(rotate(db, 'no-dot-here')).rejects.toThrow();
  });
});

describe('revoke', () => {
  it('makes a refresh token unusable', async () => {
    const { tokens } = await signup(db, signupInput());
    await revoke(db, tokens.refreshToken);
    await expect(rotate(db, tokens.refreshToken)).rejects.toThrow();
  });
});
