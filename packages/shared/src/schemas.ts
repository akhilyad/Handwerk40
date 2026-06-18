/**
 * Zod schemas shared between the API (request validation) and the web app
 * (form validation). Co-locating them keeps client and server contracts in sync.
 */

import { z } from 'zod';
import {
  DIALECTS,
  NOTIFICATION_CHANNELS,
  TRADE_TYPES,
  URGENCY_LEVELS,
  VOICE_PERSONAS,
} from './enums.js';
import { RETENTION_OPTIONS_DAYS } from './compliance.js';

/** German postal code: exactly 5 digits. */
export const plzSchema = z.string().regex(/^\d{5}$/u, 'Ungültige PLZ (5 Ziffern erwartet)');

/** E.164 phone, biased toward German (+49) but accepts any valid E.164. */
export const phoneSchema = z
  .string()
  .regex(/^\+[1-9]\d{6,14}$/u, 'Telefonnummer im Format +49… erwartet');

export const emailSchema = z.string().email('Ungültige E-Mail-Adresse');

export const addressSchema = z.object({
  street: z.string().min(1).nullable(),
  house_number: z.string().min(1).nullable(),
  city: z.string().min(1).nullable(),
  plz: plzSchema.nullable(),
});

export const signupSchema = z.object({
  business_name: z.string().min(2).max(120),
  owner_name: z.string().min(2).max(120),
  owner_email: emailSchema,
  owner_phone: phoneSchema,
  password: z.string().min(10, 'Mindestens 10 Zeichen').max(200),
  trade_type: z.enum(TRADE_TYPES),
  city: z.string().min(1).max(120),
  plz: plzSchema,
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const onboardingSchema = z.object({
  voice_persona: z.enum(VOICE_PERSONAS),
  dialect: z.enum(DIALECTS),
  greeting_override: z.string().max(400).optional(),
  notification_channel: z.enum(NOTIFICATION_CHANNELS),
  avg_job_value_eur: z.number().int().min(0).max(1_000_000).default(800),
  forwarding_rings: z.number().int().min(2).max(5).default(4),
  warm_transfer_enabled: z.boolean().default(false),
  retention_days: z.union([
    z.literal(RETENTION_OPTIONS_DAYS[0]),
    z.literal(RETENTION_OPTIONS_DAYS[1]),
    z.literal(RETENTION_OPTIONS_DAYS[2]),
    z.literal(RETENTION_OPTIONS_DAYS[3]),
  ]),
  avv_accepted: z.literal(true, {
    errorMap: () => ({ message: 'Der AV-Vertrag muss akzeptiert werden, bevor Anrufe verarbeitet werden.' }),
  }),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const updateSettingsSchema = z.object({
  business_name: z.string().min(2).max(120).optional(),
  greeting_override: z.string().max(400).optional(),
  voice_persona: z.enum(VOICE_PERSONAS).optional(),
  dialect: z.enum(DIALECTS).optional(),
  notification_channel: z.enum(NOTIFICATION_CHANNELS).optional(),
  avg_job_value_eur: z.number().int().min(0).max(1_000_000).optional(),
  warm_transfer_enabled: z.boolean().optional(),
  retention_days: z
    .union([
      z.literal(RETENTION_OPTIONS_DAYS[0]),
      z.literal(RETENTION_OPTIONS_DAYS[1]),
      z.literal(RETENTION_OPTIONS_DAYS[2]),
      z.literal(RETENTION_OPTIONS_DAYS[3]),
    ])
    .optional(),
  booking_windows: z
    .array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        enabled: z.boolean(),
      }),
    )
    .optional(),
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

/** Structured data the agent emits via save_qualification (mirrors qualification.ts). */
export const structuredDataSchema = z.object({
  job_type: z.enum(TRADE_TYPES).nullable().optional(),
  problem_description: z.string().nullable().optional(),
  address: addressSchema.nullable().optional(),
  urgency: z.enum(URGENCY_LEVELS).nullable().optional(),
  preferred_callback: z.string().nullable().optional(),
  caller_name: z.string().nullable().optional(),
  callback_number: z.string().nullable().optional(),
  emergency: z.boolean().optional(),
});
export type StructuredData = z.infer<typeof structuredDataSchema>;

export const quoteLineItemSchema = z.object({
  description: z.string().min(1),
  qty: z.number().min(0),
  unit: z.string().min(1).default('Stk.'),
  unit_price_cents: z.number().int().min(0),
});
export type QuoteLineItem = z.infer<typeof quoteLineItemSchema>;

export const createQuoteSchema = z.object({
  call_id: z.string().uuid().optional(),
  customer_name: z.string().min(1),
  customer_address: addressSchema,
  job_description: z.string().min(1),
  line_items: z.array(quoteLineItemSchema).min(1),
});
export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;

export const erasureRequestSchema = z.object({
  caller_number: phoneSchema,
});

export const checkoutSchema = z.object({
  tier: z.enum(['STARTER', 'GROWTH', 'PRO', 'AGENCY']),
  interval: z.enum(['monthly', 'annual']).default('monthly'),
});

/**
 * Boolean query parameter. NOTE: `z.coerce.boolean()` is wrong for query
 * strings — `Boolean("false") === true` — so `handled=false` would silently
 * filter for handled calls. We parse the string forms explicitly instead.
 */
export const booleanQueryParam = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

export const callLogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(25),
  job_type: z.enum(TRADE_TYPES).optional(),
  urgency: z.enum(URGENCY_LEVELS).optional(),
  handled: booleanQueryParam.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});
export type CallLogQuery = z.infer<typeof callLogQuerySchema>;
