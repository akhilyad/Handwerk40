/**
 * Auth routes: signup, login, refresh, logout, and the `me` profile. Tokens are
 * set as httpOnly cookies and the access token is also returned in the body for
 * Bearer clients.
 */

import type { FastifyInstance } from 'fastify';
import { eq, tenants, users } from '@handwerk40/db';
import { loginSchema, signupSchema } from '@handwerk40/shared';
import { REFRESH_COOKIE, clearAuthCookies, setAuthCookies } from '../../http/cookies.js';
import { publicTenant, publicUser } from '../../http/presenters.js';
import { writeAudit } from '../../lib/audit.js';
import { unauthorized } from '../../lib/errors.js';
import { login, revoke, rotate, signup } from './auth.service.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  const { db } = app.ctx;

  app.post('/signup', async (request, reply) => {
    const input = signupSchema.parse(request.body);
    const { tenant, user, tokens } = await signup(db, input);
    setAuthCookies(reply, tokens.accessToken, tokens.refreshToken);
    await writeAudit(db, {
      tenantId: tenant.id,
      actor: user.email,
      action: 'auth.signup',
      ip: request.ip,
    });
    return reply.code(201).send({
      accessToken: tokens.accessToken,
      user: publicUser(user),
      tenant: publicTenant(tenant),
    });
  });

  app.post('/login', async (request, reply) => {
    const input = loginSchema.parse(request.body);
    const { user, tokens } = await login(db, input.email, input.password);
    setAuthCookies(reply, tokens.accessToken, tokens.refreshToken);
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, user.tenantId)).limit(1);
    await writeAudit(db, { tenantId: user.tenantId, actor: user.email, action: 'auth.login', ip: request.ip });
    return reply.send({
      accessToken: tokens.accessToken,
      user: publicUser(user),
      tenant: tenant ? publicTenant(tenant) : null,
    });
  });

  app.post('/refresh', async (request, reply) => {
    const presented = request.cookies?.[REFRESH_COOKIE];
    if (!presented) throw unauthorized('Keine Sitzung gefunden.');
    const { tokens } = await rotate(db, presented);
    setAuthCookies(reply, tokens.accessToken, tokens.refreshToken);
    return reply.send({ accessToken: tokens.accessToken });
  });

  app.post('/logout', async (request, reply) => {
    const presented = request.cookies?.[REFRESH_COOKIE];
    if (presented) await revoke(db, presented);
    clearAuthCookies(reply);
    return reply.send({ ok: true });
  });

  app.get('/me', { preHandler: app.authenticate }, async (request) => {
    const [user] = await db.select().from(users).where(eq(users.id, request.auth!.sub)).limit(1);
    if (!user) throw unauthorized();
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, user.tenantId)).limit(1);
    return {
      user: publicUser(user),
      tenant: tenant ? publicTenant(tenant) : null,
    };
  });
}
