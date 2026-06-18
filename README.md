<p align="center">
  <img src="https://img.shields.io/badge/Handwerk40-4F46E5?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj48dGV4dCB4PSI1MCIgeT0iNzAiIGZvbnQtc2l6ZT0iNzAiIHRleHQtYW5jaG9yPSJtaWRkbGUiPvCfjrU8L3RleHQ+PC9zdmc+" alt="Handwerk40" />
</p>

<h1 align="center">Handwerk40</h1>

<p align="center">
  <em>The 24/7 AI receptionist for the skilled trades.<br />
  Every missed call is a lost job &mdash; Handwerk40 brings that revenue back</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-100%25-4F46E5?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Next.js-14-1E293B?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/Fastify-5-7C3AED?style=for-the-badge&logo=fastify&logoColor=white" alt="Fastify" />
  <img src="https://img.shields.io/badge/Drizzle-ORM-14B8A6?style=for-the-badge&logo=drizzle&logoColor=white" alt="Drizzle" />
  <img src="https://img.shields.io/badge/pnpm-workspaces-0EA5E9?style=for-the-badge&logo=pnpm&logoColor=white" alt="pnpm" />
  <img src="https://img.shields.io/badge/Tests-65_passing-10B981?style=for-the-badge&logo=vitest&logoColor=white" alt="Tests" />
  <img src="https://img.shields.io/badge/Compliance-GDPR_%C2%A766j-1E293B?style=for-the-badge&logo=shieldcheck&logoColor=white" alt="Compliance" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Production--ready-10B981?style=flat-square" />
  <img src="https://img.shields.io/badge/Architecture-Ports_%26_Adapters-7C3AED?style=flat-square" />
  <img src="https://img.shields.io/badge/DB-PGlite_%7C_Postgres-14B8A6?style=flat-square" />
  <img src="https://img.shields.io/badge/License-Proprietary-F59E0B?style=flat-square" />
</p>

---

> **The pitch in one line.** Handwerk40 answers every call, qualifies it in
> German, books it straight into Google Calendar, and produces DIN-compliant
> quotes &mdash; so no call and no job slips through the cracks.
>
> The average trade job is worth hundreds of euros. Handwerk40 recovers that
> revenue without anyone having to pick up the phone.

---

## Contents

| | | |
|---|---|---|
| <span style="color:#4F46E5">**1.**</span> [Features](#-features) | <span style="color:#7C3AED">**2.**</span> [Architecture](#-architecture-at-a-glance) | <span style="color:#14B8A6">**3.**</span> [Quick Start](#-quick-start) |
| <span style="color:#0EA5E9">**4.**</span> [Demo Access](#-demo-access) | <span style="color:#F59E0B">**5.**</span> [Project Layout](#-project-layout) | <span style="color:#10B981">**6.**</span> [Scripts](#-available-scripts) |
| <span style="color:#4F46E5">**7.**</span> [Configuration](#-configuration) | <span style="color:#7C3AED">**8.**</span> [Ports](#-ports--local-infrastructure) | <span style="color:#14B8A6">**9.**</span> [Tests](#-tests) |
| <span style="color:#0EA5E9">**10.**</span> [Pricing](#-pricing) | <span style="color:#F59E0B">**11.**</span> [Compliance](#-compliance-gdpr--tkg) | <span style="color:#10B981">**12.**</span> [Production](#-production) |

---

## ✨ Features

<table>
<tr><th width="22%">Area</th><th>What it does</th</tr>
<tr><td><img src="https://img.shields.io/badge/Call_handling-4F46E5?style=flat-square"</td><td><strong>24/7 AI call answering</strong> via a virtual number, German-language qualification with dialect handling, emergency detection (e.g. a burst pipe), and optional warm transfer to the owner</td</tr>
<tr><td><img src="https://img.shields.io/badge/Qualification-7C3AED?style=flat-square"</td><td><strong>Qualification engine</strong> that detects emergency, urgency, and trade from transcript + structured fields, and assigns dispositions (<code>QUALIFIED</code> · <code>PARTIAL</code> · <code>FAILED</code> · <code>ESCALATED</code>). Pure functions, fully tested</td</tr>
<tr><td><img src="https://img.shields.io/badge/Notifications-14B8A6?style=flat-square"</td><td><strong>Instant alerts</strong> via email, SMS, or WhatsApp after every call &mdash; with summary, callback number, and recording link</td</tr>
<tr><td><img src="https://img.shields.io/badge/Booking-0EA5E9?style=flat-square"</td><td><strong>Calendar booking</strong> directly into Google Calendar, including suggested slots from the owner's availability</td</tr>
<tr><td><img src="https://img.shields.io/badge/Quotes-F59E0B?style=flat-square"</td><td><strong>DIN-compliant quotes</strong> with line items, 19% VAT, sequential quote numbers (<code>AN-2026-0007</code></td</tr>
<tr><td><img src="https://img.shields.io/badge/Dashboard-10B981?style=flat-square"</td><td><strong>Owner dashboard</strong> with call log, conversion & booking rates, after-hours share, recovered revenue, and full settings panel</td</tr>
<tr><td><img src="https://img.shields.io/badge/Billing-1E293B?style=flat-square"</td><td><strong>Stripe subscriptions</strong> across four tiers, a 14-day trial, and usage-based overage minutes</td</tr>
<tr><td><img src="https://img.shields.io/badge/Compliance-EF4444?style=flat-square"</td><td><strong>TKG-compliant AI disclosure</strong> in the greeting, GDPR retention windows, a Data Processing Agreement (AVV), and a 72-hour data-subject erasure workflow</td</tr>
</table>

---

## 🧬 Architecture at a glance

```
                            ┌──────────────────────────┐
   Caller ─────▶ Retell ───▶│   POST /webhooks/retell   │   (HMAC-verified)
                            └─────────────┬─────────────┘
                                          ▼
             normalize  ─▶  qualify  ─▶  persist  ─▶  finalize
                                                  (notify / book)
                                          ▼
   ┌────────────────┐        ┌──────────────────┐        ┌──────────────────────┐
   │   Next.js Web  │ ◀─/api─▶│   Fastify API     │ ◀─────▶│  Postgres  /  PGlite │
   │   (Dashboard)  │  proxy  │  (ports & adapters)│ Drizzle│  (dual-driver)       │
   └────────────────┘        └──────────────────┘        └──────────────────────┘
```

Every external integration (telephony, voice, calendar, payments, email, SMS,
WhatsApp, storage, LLM) follows the **Ports & Adapters** pattern: if an API
key is missing, the adapter automatically falls back to a fully functional
**mock mode**. The entire stack runs locally &mdash; with zero external accounts
&mdash; out of the box.

<p align="right"><a href="#contents"><img src="https://img.shields.io/badge/↑_Contents-1E293B?style=flat-square"</a</p>

---

## 🚀 Quick Start

**Requirements:** Node.js &ge; 20 (tested on 24.x) and pnpm 11.x.
`corepack enable` activates the version pinned in the repo automatically.

```bash
# 1. Install dependencies
pnpm install

# 2. (optional) Create your env file &mdash; the stack runs in mock mode without one
cp .env.example .env

# 3. Start API + Web in parallel, with watch mode
pnpm dev
```

On first boot, the defaults do the following for you:

- the embedded **PGlite** database is created and migrated
  (`AUTO_MIGRATE=true`),
- a **demo tenant with realistic calls** is seeded (`AUTO_SEED=true`).

Then visit:

| Service | URL |
| --- | --- |
| <img src="https://img.shields.io/badge/Web-1E293B?style=flat-square" /> Dashboard | http://localhost:3000 |
| <img src="https://img.shields.io/badge/API-4F46E5?style=flat-square" /> Health check | http://localhost:4000/health |

Run API and web separately if you prefer:

```bash
pnpm dev:api   # Fastify only                  (port 4000)
pnpm dev:web   # Next.js dashboard only        (port 3000)
```

> **Port conflict?** If port 3000 is taken, start the dashboard on a different
> port. The API link still works because the Next.js rewrite for `/api/v1/*`
> always forwards to `http://localhost:4000` regardless of the web port:
> `pnpm --filter web exec next dev -p 3001`.

<p align="right"><a href="#contents"><img src="https://img.shields.io/badge/↑_Contents-1E293B?style=flat-square"</a</p>

---

## 🔐 Demo Access

The seed creates a fully wired demo business on the **PRO** plan so every
feature is visible &mdash; including stats and the quotes module:

```text
email:    demo@handwerk40.de
password: Handwerk40-Demo!
```

The seed loads six representative calls for the demo business &mdash; two
qualified & booked, one after-hours emergency (escalated), one partial
capture, one failed attempt &mdash; flowing through the **real** processing
pipeline, so the data is identical to what production traffic would produce.

Re-run the seed (idempotent &mdash; only runs on an empty database):

```bash
pnpm db:seed
```

---

## 📁 Project Layout

```
handwerk40/
├── apps/
│   ├── api/                  Fastify-5 backend (TypeScript, ESM)
│   │   ├── src/
│   │   │   ├── config/       Zod-validated env
│   │   │   ├── db/           DB bootstrap (migration + seed on start)
│   │   │   ├── integrations/ Ports & adapters (Retell, Stripe, Google, …)
│   │   │   ├── lib/          Crypto, logger, job queue
│   │   │   ├── modules/      Domain modules (see below)
│   │   │   ├── app.ts        Route registration
│   │   │   ├── server.ts     Bootstrap + graceful shutdown
│   │   │   └── seed.ts       Demo seed (library + CLI)
│   │   └── test/             Vitest suites
│   └── web/                  Next.js 14 App Router (PWA dashboard)
│       └── src/app/
│           ├── (app)/        Protected: dashboard, calls, quotes,
│           │                 stats, settings, billing, privacy
│           ├── (auth)/       Login, register
│           ├── onboarding/   First-run setup
│           └── impressum / datenschutz / agb    Legal pages
├── packages/
│   ├── shared/               Domain logic: qualification, pricing,
│   │                         quote, compliance, enums, Zod schemas
│   └── db/                   Drizzle schema, dual-driver client, migrations
├── docker-compose.yml        Optional Postgres-16 + Redis-7 stack
├── .env.example              Documented env template
└── pnpm-workspace.yaml
```

**API modules** — `auth`, `tenants`, `calls`, `calendar`, `quotes`, `billing`,
`analytics`, `compliance`, `notifications`, `webhooks`, `files`, `dev`
(development only).

<p align="right"><a href="#contents"><img src="https://img.shields.io/badge/↑_Contents-1E293B?style=flat-square"</a</p>

---

## 🛠 Available Scripts

All scripts run from the repo root.

| Script | Purpose |
| --- | --- |
| <img src="https://img.shields.io/badge/pnpm_dev-4F46E5?style=flat-square" /> `pnpm dev` | API **and** web in parallel, watch mode |
| <img src="https://img.shields.io/badge/pnpm_dev:api-7C3AED?style=flat-square" /> `pnpm dev:api` | API only (Fastify, port 4000) |
| <img src="https://img.shields.io/badge/pnpm_dev:web-14B8A6?style=flat-square" /> `pnpm dev:web` | Dashboard only (Next.js, port 3000) |
| <img src="https://img.shields.io/badge/pnpm_build-0EA5E9?style=flat-square" /> `pnpm build` | Build every workspace package (`pnpm -r build`) |
| <img src="https://img.shields.io/badge/pnpm_typecheck-F59E0B?style=flat-square" /> `pnpm typecheck` | TypeScript check across all packages |
| <img src="https://img.shields.io/badge/pnpm_lint-10B981?style=flat-square" /> `pnpm lint` | ESLint across the whole monorepo |
| <img src="https://img.shields.io/badge/pnpm_format-1E293B?style=flat-square" /> `pnpm format` | Prettier formatting |
| <img src="https://img.shields.io/badge/pnpm_test-4F46E5?style=flat-square" /> `pnpm test` | Vitest suite for the API (65 tests) |
| <img src="https://img.shields.io/badge/pnpm_db:migrate-7C3AED?style=flat-square" /> `pnpm db:migrate` | Run Drizzle migrations |
| <img src="https://img.shields.io/badge/pnpm_db:seed-14B8A6?style=flat-square" /> `pnpm db:seed` | Demo data seed (idempotent) |

---

## ⚙️ Configuration

The complete template lives in [`.env.example`](.env.example).
**Core principle: missing keys never crash the stack.** Every integration
checks for its credentials and falls back to mock mode if absent, so the system
runs end-to-end out of the box and you Go-Live per service by filling in keys.

Key groups:

| Group | Variables |
| --- | --- |
| <img src="https://img.shields.io/badge/Core-1E293B?style=flat-square" /> **Core** | `NODE_ENV`, `API_PORT` *(default 4000)*, `WEB_ORIGIN` |
| <img src="https://img.shields.io/badge/Database-14B8A6?style=flat-square" /> **Database** | `DB_DRIVER` (`pglite` local, `postgres` production), `DATABASE_URL`, `PGLITE_DATA_DIR`, `AUTO_MIGRATE`, `AUTO_SEED` |
| <img src="https://img.shields.io/badge/Security-EF4444?style=flat-square" /> **Security** | `JWT_SECRET`, `ENCRYPTION_KEY` *(required in production; safe defaults locally)* |
| <img src="https://img.shields.io/badge/Telephony-4F46E5?style=flat-square" /> **Telephony / Voice / LLM** | `RETELL_API_KEY`, `RETELL_WEBHOOK_SECRET`, `ELEVENLABS_API_KEY`, `LLM_*` |
| <img src="https://img.shields.io/badge/Calendar-0EA5E9?style=flat-square" /> **Calendar** | `GOOGLE_*` (OAuth) |
| <img src="https://img.shields.io/badge/Payments-7C3AED?style=flat-square" /> **Payments** | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` |
| <img src="https://img.shields.io/badge/Notify-F59E0B?style=flat-square" /> **Notifications** | `RESEND_*` (email), `TWILIO_*` (SMS), `WHATSAPP_*` / 360dialog |
| <img src="https://img.shields.io/badge/Storage-10B981?style=flat-square" /> **Storage** | local or S3 / R2 (`STORAGE_*`) |

> In production, the Zod env validator enforces that `JWT_SECRET`,
> `ENCRYPTION_KEY`, and `DATABASE_URL` are set &mdash; startup aborts cleanly
> otherwise.

<p align="right"><a href="#contents"><img src="https://img.shields.io/badge/↑_Contents-1E293B?style=flat-square"</a</p>

---

## 🌐 Ports & Local Infrastructure

| Service | Port | Source |
| --- | --- | --- |
| <img src="https://img.shields.io/badge/Web-1E293B?style=flat-square" /> Web dashboard | `3000` | Next.js (`pnpm dev:web`) |
| <img src="https://img.shields.io/badge/API-4F46E5?style=flat-square" /> API | `4000` | Fastify (`API_PORT`) |
| <img src="https://img.shields.io/badge/Postgres-0EA5E9?style=flat-square" /> Postgres *(optional)* | `5432` | `docker-compose.yml` |
| <img src="https://img.shields.io/badge/Redis-EF4444?style=flat-square" /> Redis *(optional)* | `6379` | `docker-compose.yml` |

For a production-like local stack with real Postgres + Redis:

```bash
docker compose up -d
# .env: DB_DRIVER=postgres, DATABASE_URL=postgres://…@localhost:5432/handwerk40
pnpm db:migrate && pnpm db:seed
pnpm dev
```

Without Docker, the embedded **PGlite** database (WASM Postgres) is used and
persisted to `PGLITE_DATA_DIR` (default `.data/pglite`) &mdash; no external
infrastructure required.

---

## 🧪 Tests

```bash
pnpm test
```

**65 tests across 7 Vitest suites**:

| Suite | Tests | Focus |
| --- | --- | --- |
| <img src="https://img.shields.io/badge/qualification-7C3AED?style=flat-square" /> `qualification.test.ts` | **17** | Emergency / urgency / trade detection + agent prompt |
| <img src="https://img.shields.io/badge/crypto-14B8A6?style=flat-square" /> `crypto.test.ts` | **11** | AES-256-GCM, scrypt, HMAC, timing-safe compare |
| <img src="https://img.shields.io/badge/pricing-0EA5E9?style=flat-square" /> `pricing.test.ts` | **10** | Plan table, feature gating, overage math |
| <img src="https://img.shields.io/badge/quote-F59E0B?style=flat-square" /> `quote.test.ts` | **8** | VAT, line totals, quote number sequence |
| <img src="https://img.shields.io/badge/auth--rotation-10B981?style=flat-square" /> `auth-rotation.test.ts` | **7** | Refresh-token rotation + reuse detection *(DB-backed)* |
| <img src="https://img.shields.io/badge/compliance-1E293B?style=flat-square" /> `compliance.test.ts` | **6** | Greeting disclosure, retention, sub-processors |
| <img src="https://img.shields.io/badge/webhooks-EF4444?style=flat-square" /> `webhooks.test.ts` | **6** | Retell / Stripe signature verification |

The DB-backed suites run against an **in-memory PGlite** instance &mdash; no
external database needed.

<p align="right"><a href="#contents"><img src="https://img.shields.io/badge/↑_Contents-1E293B?style=flat-square"</a</p>

---

## 💎 Pricing

| Plan | Code name | Monthly | Min. included | Overage / min | Concurrent calls |
| --- | ---: | ---: | ---: | ---: | ---: |
| <img src="https://img.shields.io/badge/STARTER-64748B?style=flat-square" /> | Reception | €&thinsp;89 | 200 | 8 ¢ | 3 |
| <img src="https://img.shields.io/badge/GROWTH-0EA5E9?style=flat-square" /> | Booking | €&thinsp;179 | 500 | 8 ¢ | 3 |
| <img src="https://img.shields.io/badge/PRO-7C3AED?style=flat-square" /> | Quote | €&thinsp;299 | 1,000 | 6 ¢ | unlimited |
| <img src="https://img.shields.io/badge/AGENCY-F59E0B?style=flat-square" /> | Meisterbund | €&thinsp;599 | 3,000 | 5 ¢ | unlimited |

**14-day free trial.** Annual plans are cheaper than monthly billing.
Feature gating: quotes module from **PRO** up, calendar booking from **GROWTH** up,
call answering included on every tier.

---

## 🛡 Compliance: GDPR & TKG

| | |
|---|---|
| <img src="https://img.shields.io/badge/TKG_%C2%A766j-4F46E5?style=flat-square" /> | **AI disclosure (TKG §66j).** Every greeting explicitly states an<br/>AI assistant is speaking. A runtime guard<br/>(<code>assertGreetingCompliant</code>) blocks non-compliant greetings. |
| <img src="https://img.shields.io/badge/GDPR-10B981?style=flat-square" /> | **Retention (GDPR).** Choose 7 / 14 / 30 / 90 days *(default 30)*; recording<br/>links expire after 14 days. A retention job cleans up automatically. |
| <img src="https://img.shields.io/badge/DSR-72h-0EA5E9?style=flat-square" /> | **Data-subject rights.** A 72-hour SLA erasure workflow<br/>tracked in the <code>caller_erasures</code> table. |
| <img src="https://img.shields.io/badge/DPA-2026--06--01-F59E0B?style=flat-square" /> | **Data processing.** DPA acceptance per tenant, versioned<br/>(<code>avvVersion</code>, currently <code>2026-06-01</code>); every sub-processor is recorded with DPA status. |

Details and the accompanying data-flow view live in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

<p align="right"><a href="#contents"><img src="https://img.shields.io/badge/↑_Contents-1E293B?style=flat-square"</a</p>

---

## 🏁 Production

1. <img src="https://img.shields.io/badge/1-4F46E5?style=flat-square" /> Set `DB_DRIVER=postgres` and provision a managed Postgres instance
   (`DATABASE_URL`).
2. <img src="https://img.shields.io/badge/2-7C3AED?style=flat-square" /> Set strong `JWT_SECRET` and `ENCRYPTION_KEY` values *(required)*.
3. <img src="https://img.shields.io/badge/3-14B8A6?style=flat-square" /> Wire the real keys for the integrations you want to enable &mdash;
   everything else stays in mock mode.
4. <img src="https://img.shields.io/badge/4-0EA5E9?style=flat-square" /> Run `pnpm build` and serve the compiled apps behind a reverse proxy
   (`/` &rarr; Web, `/api` &rarr; API), keeping the webhook endpoints
   (`/api/v1/webhooks/*`) publicly reachable.
5. <img src="https://img.shields.io/badge/5-F59E0B?style=flat-square" /> Provision Redis for the job queue *(notifications, retention)*.

---

<p align="center">
  <sub>Built as a production-grade MVP per the Handwerk40 PRD &mdash; architectural detail in <a href="docs/ARCHITECTURE.md"><code>docs/ARCHITECTURE.md</code</a</sub>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Handwerk40_by_akhilyad-4F46E5?style=flat-square" />
  <img src="https://img.shields.io/badge/Made_with_♥_in_Germany-1E293B?style=flat-square" />
</p>
