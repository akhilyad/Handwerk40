import { pino } from 'pino';
import { env } from '../config/env.js';

/**
 * Structured logger. Pretty in dev, JSON in prod. Redacts secret-bearing paths
 * so tokens/keys never reach logs (CR-11).
 */
export const logger = pino({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-retell-signature"]',
      'req.headers["stripe-signature"]',
      '*.password',
      '*.passwordHash',
      '*.encryptedPayload',
      '*.access_token',
      '*.refresh_token',
    ],
    censor: '[redacted]',
  },
  transport:
    env.NODE_ENV === 'production'
      ? undefined
      : { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } },
});
