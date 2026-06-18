/**
 * Request-scoped guards: load the caller's tenant and enforce plan-based
 * feature gating (PRD §4.8). Centralised so every module gates consistently and
 * returns the same 402/404 envelopes.
 */

import { type Db, eq, tenants, type Tenant } from '@handwerk40/db';
import { type PlanFeature, planHasFeature } from '@handwerk40/shared';
import type { FastifyRequest } from 'fastify';
import { featureLocked, notFound, unauthorized } from '../lib/errors.js';

/** Resolve the tenant for the authenticated request (cached on the request). */
export async function loadTenant(db: Db, request: FastifyRequest): Promise<Tenant> {
  if (request.tenant) return request.tenant;
  if (!request.auth) throw unauthorized();
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, request.auth.tid)).limit(1);
  if (!tenant) throw notFound('Betrieb nicht gefunden.');
  request.tenant = tenant;
  return tenant;
}

/** Throw a 402 unless the tenant's plan includes the feature. */
export function assertFeature(tenant: Tenant, feature: PlanFeature, label: string): void {
  if (!planHasFeature(tenant.tier, feature)) throw featureLocked(label);
}
