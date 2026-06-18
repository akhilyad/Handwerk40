/**
 * Application context — the dependency bundle (database, integration adapters,
 * job queue) that every feature module receives. Built once at boot and
 * decorated onto the Fastify instance, so handlers reach their dependencies via
 * `app.ctx` / `request.server.ctx` rather than importing singletons. This keeps
 * modules testable (swap the context) and the wiring explicit.
 */

import type { Db } from '@handwerk40/db';
import type { Tenant } from '@handwerk40/db';
import type { Integrations } from './integrations/index.js';
import type { JobQueue } from './lib/queue.js';
import type { AccessClaims } from './lib/jwt.js';

export interface AppContext {
  db: Db;
  integrations: Integrations;
  queue: JobQueue;
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Shared dependencies (db, integrations, queue). */
    ctx: AppContext;
    /** preHandler: verifies the access token and populates `request.auth`. */
    authenticate: (request: import('fastify').FastifyRequest, reply: import('fastify').FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    /** Verified access-token claims (set by the `authenticate` preHandler). */
    auth?: AccessClaims;
    /** Lazily-loaded tenant for the current request (set by handlers that need it). */
    tenant?: Tenant;
    /** Exact request bytes, preserved for webhook signature verification. */
    rawBody?: Buffer;
  }
}
