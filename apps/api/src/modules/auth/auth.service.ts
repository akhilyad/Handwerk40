/**
 * Authentication service: account creation, password login, and refresh-token
 * rotation with reuse detection (CR-13). Access tokens are short-lived JWTs;
 * refresh tokens are opaque random strings stored only as SHA-256 hashes, keyed
 * into rotation "families" so a replayed (already-rotated) token invalidates the
 * whole family.
 */

import {
  type Db,
  and,
  eq,
  isNull,
  refreshTokens,
  tenants,
  users,
  type Tenant,
  type User,
} from '@handwerk40/db';
import { TRIAL_DAYS, type SignupInput } from '@handwerk40/shared';
import { randomUUID } from 'node:crypto';
import { hashPassword, randomToken, sha256Hex, verifyPassword } from '../../lib/crypto.js';
import { signAccessToken } from '../../lib/jwt.js';
import { env } from '../../config/env.js';
import { durationToSeconds } from '../../http/cookies.js';
import { conflict, unauthorized } from '../../lib/errors.js';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
}

async function issueTokens(db: Db, user: User, familyId?: string): Promise<IssuedTokens> {
  const accessToken = await signAccessToken({ sub: user.id, tid: user.tenantId, role: user.role });
  const raw = randomToken(48);
  const expiresAt = new Date(Date.now() + durationToSeconds(env.REFRESH_TOKEN_TTL) * 1000);
  const [row] = await db
    .insert(refreshTokens)
    .values({
      userId: user.id,
      tokenHash: sha256Hex(raw),
      familyId: familyId ?? randomUUID(),
      expiresAt,
    })
    .returning({ familyId: refreshTokens.familyId });
  // Encode the family id into the opaque token so rotation can find its lineage
  // without a second lookup. Format: <familyId>.<secret>.
  return { accessToken, refreshToken: `${row!.familyId}.${raw}` };
}

export async function signup(
  db: Db,
  input: SignupInput,
): Promise<{ tenant: Tenant; user: User; tokens: IssuedTokens }> {
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, input.owner_email)).limit(1);
  if (existing.length) throw conflict('Diese E-Mail-Adresse ist bereits registriert.');

  const [tenant] = await db
    .insert(tenants)
    .values({
      businessName: input.business_name,
      tradeType: input.trade_type,
      ownerName: input.owner_name,
      ownerEmail: input.owner_email,
      ownerPhone: input.owner_phone,
      city: input.city,
      plz: input.plz,
      subscriptionStatus: 'TRIALING',
      trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86_400_000),
    })
    .returning();

  const [user] = await db
    .insert(users)
    .values({
      tenantId: tenant!.id,
      email: input.owner_email,
      name: input.owner_name,
      passwordHash: hashPassword(input.password),
      role: 'OWNER',
    })
    .returning();

  const tokens = await issueTokens(db, user!);
  return { tenant: tenant!, user: user!, tokens };
}

export async function login(
  db: Db,
  email: string,
  password: string,
): Promise<{ user: User; tokens: IssuedTokens }> {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    throw unauthorized('E-Mail oder Passwort ist falsch.');
  }
  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  const tokens = await issueTokens(db, user);
  return { user, tokens };
}

/** Rotate a refresh token. Detects reuse of an already-rotated token. */
export async function rotate(db: Db, presented: string): Promise<{ user: User; tokens: IssuedTokens }> {
  const dot = presented.indexOf('.');
  if (dot < 0) throw unauthorized('Ungültige Sitzung.');
  const familyId = presented.slice(0, dot);
  const secret = presented.slice(dot + 1);
  const tokenHash = sha256Hex(secret);

  const [row] = await db
    .select()
    .from(refreshTokens)
    .where(and(eq(refreshTokens.familyId, familyId), eq(refreshTokens.tokenHash, tokenHash)))
    .limit(1);

  if (!row) {
    // Unknown token for this family → treat as reuse: nuke the family.
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
    throw unauthorized('Sitzung ungültig — bitte erneut anmelden.');
  }

  if (row.revokedAt || row.expiresAt.getTime() < Date.now()) {
    await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
    throw unauthorized('Sitzung abgelaufen — bitte erneut anmelden.');
  }

  const [user] = await db.select().from(users).where(eq(users.id, row.userId)).limit(1);
  if (!user) throw unauthorized();

  // Revoke the presented token, then mint a successor in the same family.
  await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.id, row.id));
  const tokens = await issueTokens(db, user, familyId);
  return { user, tokens };
}

export async function revoke(db: Db, presented: string): Promise<void> {
  const dot = presented.indexOf('.');
  if (dot < 0) return;
  const familyId = presented.slice(0, dot);
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.familyId, familyId), isNull(refreshTokens.revokedAt)));
}
