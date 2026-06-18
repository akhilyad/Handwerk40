/**
 * Access-token signing/verification with jose (HS256). Short-lived access
 * tokens (15m) are JWTs; long-lived refresh tokens are opaque random strings
 * stored hashed in the DB with rotation (see auth module). CR-13.
 */

import { SignJWT, jwtVerify } from 'jose';
import { createHash } from 'node:crypto';
import { env } from '../config/env.js';
import type { UserRole } from '@handwerk40/shared';

const key = createHash('sha256').update(env.JWT_SECRET, 'utf8').digest();
const ISSUER = 'handwerk40';

export interface AccessClaims {
  sub: string; // user id
  tid: string; // tenant id
  role: UserRole;
}

export async function signAccessToken(claims: AccessClaims): Promise<string> {
  return new SignJWT({ tid: claims.tid, role: claims.role })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(claims.sub)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(env.ACCESS_TOKEN_TTL)
    .sign(key);
}

export async function verifyAccessToken(token: string): Promise<AccessClaims> {
  const { payload } = await jwtVerify(token, key, { issuer: ISSUER });
  return {
    sub: String(payload.sub),
    tid: String(payload.tid),
    role: (payload.role as UserRole) ?? 'OWNER',
  };
}
