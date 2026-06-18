-- Handwerk40 initial schema (PRD §4.4). Idempotent; runs on Postgres and PGlite.
-- Enum-like columns are text + CHECK so they evolve without ALTER TYPE.

CREATE TABLE IF NOT EXISTS tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name text NOT NULL,
  trade_type text NOT NULL DEFAULT 'GENERAL' CHECK (trade_type IN ('HVAC','PLUMBING','ELECTRICAL','ROOFING','GENERAL')),
  owner_name text NOT NULL,
  owner_phone text NOT NULL,
  owner_email text NOT NULL,
  city text NOT NULL DEFAULT '',
  plz text NOT NULL DEFAULT '',
  virtual_number text,
  forwarding_active boolean NOT NULL DEFAULT false,
  forwarding_rings integer NOT NULL DEFAULT 4,
  tier text NOT NULL DEFAULT 'STARTER' CHECK (tier IN ('STARTER','GROWTH','PRO','AGENCY')),
  voice_persona text NOT NULL DEFAULT 'DE_FEMALE_FRIENDLY' CHECK (voice_persona IN ('DE_MALE_FRIENDLY','DE_FEMALE_FRIENDLY','DE_BAVARIAN_MALE','DE_FEMALE_NEUTRAL')),
  ai_voice_id text,
  dialect text NOT NULL DEFAULT 'STANDARD' CHECK (dialect IN ('STANDARD','BAVARIAN','SAXON','SWISS','AUSTRIAN','RUHRPOTT')),
  greeting_override text,
  warm_transfer_enabled boolean NOT NULL DEFAULT false,
  notification_channel text NOT NULL DEFAULT 'BOTH' CHECK (notification_channel IN ('EMAIL','SMS','BOTH')),
  retention_days integer NOT NULL DEFAULT 30 CHECK (retention_days IN (7,14,30,90)),
  avg_job_value_cents integer NOT NULL DEFAULT 80000,
  retell_agent_id text,
  stripe_customer_id text,
  stripe_subscription_id text,
  subscription_status text NOT NULL DEFAULT 'TRIALING' CHECK (subscription_status IN ('TRIALING','ACTIVE','PAST_DUE','CANCELED','INCOMPLETE')),
  trial_ends_at timestamptz,
  avv_accepted_at timestamptz,
  avv_version text,
  onboarding_completed_at timestamptz,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'OWNER' CHECK (role IN ('OWNER','STAFF')),
  notify_enabled boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (email);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS users_tenant_idx ON users (tenant_id);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  family_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS refresh_token_hash_unique ON refresh_tokens (token_hash);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS refresh_token_user_idx ON refresh_tokens (user_id);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  retell_call_id text,
  channel text NOT NULL DEFAULT 'PHONE' CHECK (channel IN ('PHONE','WHATSAPP')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  duration_seconds integer NOT NULL DEFAULT 0,
  caller_number text,
  caller_name text,
  job_type text CHECK (job_type IS NULL OR job_type IN ('HVAC','PLUMBING','ELECTRICAL','ROOFING','GENERAL')),
  problem_description text,
  address jsonb,
  urgency text CHECK (urgency IS NULL OR urgency IN ('URGENT','STANDARD','FLEXIBLE')),
  preferred_callback text,
  disposition text CHECK (disposition IS NULL OR disposition IN ('QUALIFIED','PARTIAL','FAILED','ESCALATED')),
  escalated boolean NOT NULL DEFAULT false,
  anger_detected boolean NOT NULL DEFAULT false,
  recording_key text,
  recording_expires_at timestamptz,
  transcript text,
  structured_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  calendar_event_id text,
  quote_id uuid,
  handled boolean NOT NULL DEFAULT false,
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS calls_tenant_idx ON calls (tenant_id);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS calls_retell_unique ON calls (retell_call_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS calls_started_idx ON calls (started_at);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  call_id uuid REFERENCES calls(id) ON DELETE SET NULL,
  quote_number text NOT NULL,
  customer_name text NOT NULL,
  customer_address jsonb,
  job_description text NOT NULL DEFAULT '',
  line_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal_cents integer NOT NULL DEFAULT 0,
  mwst_cents integer NOT NULL DEFAULT 0,
  total_cents integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','SENT','ACCEPTED','DECLINED')),
  pdf_key text,
  version integer NOT NULL DEFAULT 1,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS quotes_tenant_idx ON quotes (tenant_id);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS quotes_number_unique ON quotes (tenant_id, quote_number);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS usage_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  seconds_used integer NOT NULL DEFAULT 0,
  calls_count integer NOT NULL DEFAULT 0,
  overage_cents integer NOT NULL DEFAULT 0,
  reported_to_stripe boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS usage_period_unique ON usage_records (tenant_id, period_start);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS oauth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  provider text NOT NULL,
  encrypted_payload text NOT NULL,
  account_email text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS oauth_tenant_provider_unique ON oauth_tokens (tenant_id, provider);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  actor text NOT NULL,
  action text NOT NULL,
  target text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS audit_tenant_idx ON audit_log (tenant_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS audit_created_idx ON audit_log (created_at);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS caller_erasures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  caller_number text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz NOT NULL,
  fulfilled_at timestamptz,
  records_deleted integer NOT NULL DEFAULT 0
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  external_id text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS webhook_provider_external_unique ON webhook_events (provider, external_id);
