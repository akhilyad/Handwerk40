/**
 * Environment validation. Fails fast on misconfiguration in production; in
 * development, missing integration keys are allowed (their adapters fall back
 * to mocks). Secrets are never logged.
 */

import { z } from 'zod';

const boolish = (def: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined ? def : v === 'true' || v === '1'));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().default(4000),
  PUBLIC_API_URL: z.string().url().default('http://localhost:4000'),
  PUBLIC_WEB_URL: z.string().url().default('http://localhost:3000'),

  DB_DRIVER: z.enum(['pglite', 'postgres']).default('pglite'),
  DATABASE_URL: z.string().optional(),
  PGLITE_DATA_DIR: z.string().default('.data/pglite'),

  JWT_SECRET: z.string().min(16).default('dev-only-change-me-please-0000000000000000000000='),
  ENCRYPTION_KEY: z.string().min(16).default('dev-only-change-me-please-1111111111111111111='),
  COOKIE_DOMAIN: z.string().default('localhost'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL: z.string().default('30d'),

  REDIS_URL: z.string().optional(),

  STORAGE_DRIVER: z.enum(['local', 'r2', 's3']).default('local'),
  STORAGE_LOCAL_DIR: z.string().default('.data/recordings'),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_BASE_URL: z.string().optional(),

  RETELL_API_KEY: z.string().optional(),
  RETELL_WEBHOOK_SECRET: z.string().optional(),

  ELEVENLABS_API_KEY: z.string().optional(),
  ELEVENLABS_VOICE_MALE_DE: z.string().optional(),
  ELEVENLABS_VOICE_FEMALE_DE: z.string().optional(),
  ELEVENLABS_VOICE_BAVARIAN: z.string().optional(),
  ELEVENLABS_VOICE_FEMALE_NEUTRAL: z.string().optional(),

  LLM_PROVIDER: z.enum(['anthropic', 'openai']).default('anthropic'),
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_OAUTH_REDIRECT_URL: z
    .string()
    .default('http://localhost:4000/api/v1/calendar/google/callback'),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_STARTER: z.string().optional(),
  STRIPE_PRICE_GROWTH: z.string().optional(),
  STRIPE_PRICE_PRO: z.string().optional(),
  STRIPE_PRICE_AGENCY: z.string().optional(),

  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default('Handwerk40 <empfang@handwerk40.de>'),

  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_FROM_NUMBER: z.string().optional(),

  DIALOG360_API_KEY: z.string().optional(),
  DIALOG360_WEBHOOK_SECRET: z.string().optional(),

  AUTO_MIGRATE: boolish(true),
  AUTO_SEED: boolish(true),
});

export type Env = z.infer<typeof envSchema>;

function load(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('✗ Invalid environment configuration:');
    console.error(parsed.error.flatten().fieldErrors);
    process.exit(1);
  }
  const env = parsed.data;

  if (env.NODE_ENV === 'production') {
    const problems: string[] = [];
    if (env.DB_DRIVER === 'postgres' && !env.DATABASE_URL)
      problems.push('DATABASE_URL is required in production');
    if (env.JWT_SECRET.startsWith('dev-only')) problems.push('JWT_SECRET must be set in production');
    if (env.ENCRYPTION_KEY.startsWith('dev-only'))
      problems.push('ENCRYPTION_KEY must be set in production');
    if (problems.length) {
      console.error('✗ Production configuration errors:\n - ' + problems.join('\n - '));
      process.exit(1);
    }
  }
  return env;
}

export const env = load();

/** Convenience flags telling feature code whether an integration is live. */
export const live = {
  retell: Boolean(env.RETELL_API_KEY),
  elevenlabs: Boolean(env.ELEVENLABS_API_KEY),
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  stripe: Boolean(env.STRIPE_SECRET_KEY),
  email: Boolean(env.RESEND_API_KEY),
  sms: Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN),
  whatsapp: Boolean(env.DIALOG360_API_KEY),
  storageR2: env.STORAGE_DRIVER === 'r2' && Boolean(env.R2_ACCESS_KEY_ID),
  redis: Boolean(env.REDIS_URL),
} as const;
