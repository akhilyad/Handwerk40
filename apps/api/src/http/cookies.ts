/**
 * Auth cookie helpers. The access token is also returned in the JSON body (for
 * Bearer clients), but mirroring it into an httpOnly cookie lets the Next.js
 * dashboard authenticate server-side requests without handling raw tokens. The
 * refresh cookie is path-scoped to the auth routes so it is never sent to the
 * rest of the API.
 */

import type { FastifyReply } from 'fastify';
import { env } from '../config/env.js';

export const ACCESS_COOKIE = 'h40_access';
export const REFRESH_COOKIE = 'h40_refresh';

/** Parse a short duration string ("15m", "30d", "12h", "45s") to seconds. */
export function durationToSeconds(d: string): number {
  const m = /^(\d+)\s*([smhd])$/.exec(d.trim());
  if (!m) return 0;
  const n = Number(m[1]);
  const unit = m[2];
  const mult = unit === 's' ? 1 : unit === 'm' ? 60 : unit === 'h' ? 3600 : 86400;
  return n * mult;
}

const secure = env.NODE_ENV === 'production';

export function setAuthCookies(reply: FastifyReply, accessToken: string, refreshToken: string): void {
  reply.setCookie(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    domain: env.COOKIE_DOMAIN,
    path: '/',
    maxAge: durationToSeconds(env.ACCESS_TOKEN_TTL),
  });
  reply.setCookie(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    domain: env.COOKIE_DOMAIN,
    path: '/api/v1/auth',
    maxAge: durationToSeconds(env.REFRESH_TOKEN_TTL),
  });
}

export function clearAuthCookies(reply: FastifyReply): void {
  reply.clearCookie(ACCESS_COOKIE, { domain: env.COOKIE_DOMAIN, path: '/' });
  reply.clearCookie(REFRESH_COOKIE, { domain: env.COOKIE_DOMAIN, path: '/api/v1/auth' });
}
