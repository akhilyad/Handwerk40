/**
 * Minimal job runner. Default is in-process (zero infra) with bounded retries
 * and interval scheduling; when REDIS_URL is set this is where BullMQ would be
 * wired in. The rest of the app depends only on this interface.
 */

import { logger } from './logger.js';

type Handler<T> = (data: T) => Promise<void>;

export interface JobQueue {
  /** Fire-and-forget with retry/backoff; never throws to the caller. */
  dispatch<T>(name: string, data: T, handler: Handler<T>): void;
  /** Run a handler on a fixed interval (e.g. retention sweep). */
  scheduleRepeating(name: string, intervalMs: number, handler: () => Promise<void>): void;
  stop(): void;
}

class InProcessQueue implements JobQueue {
  private timers: NodeJS.Timeout[] = [];

  dispatch<T>(name: string, data: T, handler: Handler<T>): void {
    void this.runWithRetry(name, data, handler, 0);
  }

  private async runWithRetry<T>(
    name: string,
    data: T,
    handler: Handler<T>,
    attempt: number,
  ): Promise<void> {
    const MAX = 4;
    try {
      await handler(data);
    } catch (err) {
      if (attempt + 1 >= MAX) {
        logger.error({ job: name, attempt, err }, 'job failed permanently');
        return;
      }
      const backoff = Math.min(30_000, 500 * 2 ** attempt);
      logger.warn({ job: name, attempt, backoff }, 'job failed, retrying');
      const t = setTimeout(() => void this.runWithRetry(name, data, handler, attempt + 1), backoff);
      this.timers.push(t);
    }
  }

  scheduleRepeating(name: string, intervalMs: number, handler: () => Promise<void>): void {
    const t = setInterval(() => {
      handler().catch((err) => logger.error({ job: name, err }, 'scheduled job failed'));
    }, intervalMs);
    // Do not keep the event loop alive solely for timers.
    t.unref?.();
    this.timers.push(t);
  }

  stop(): void {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
  }
}

export function createQueue(): JobQueue {
  // Future: if (env.REDIS_URL) return new BullMqQueue(env.REDIS_URL)
  return new InProcessQueue();
}
