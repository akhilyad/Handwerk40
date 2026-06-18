# Handwerk40 – Architektur

Dieses Dokument beschreibt den inneren Aufbau von Handwerk40: wie das Monorepo
strukturiert ist, wie ein Anruf durch das System läuft, welche
Sicherheits- und Compliance-Mechanismen greifen und wie das Ganze getestet wird.
Für Funktionsumfang und Schnellstart siehe die [README](../README.md).

---

## 1. Überblick & Prinzipien

Handwerk40 ist ein **pnpm-Monorepo** aus zwei deploybaren Apps und zwei geteilten
Paketen:

| Paket | Rolle | Stack |
| --- | --- | --- |
| `apps/api` | Backend, gesamte Geschäftslogik | Fastify 5, TypeScript (ESM, NodeNext) |
| `apps/web` | Owner-Dashboard, Marketing, Onboarding | Next.js 14 App Router, React 18, Tailwind |
| `packages/shared` | Domänenlogik & Verträge (framework­frei) | Reines TypeScript + Zod |
| `packages/db` | Schema, Migrationen, DB-Client | Drizzle ORM |

Leitende Prinzipien:

1. **Mock-First / Ports & Adapters.** Jede externe Abhängigkeit sitzt hinter
   einem Port-Interface mit einem Mock-Adapter. Ohne Schlüssel → Mock. Das
   System ist damit jederzeit vollständig lokal lauffähig und testbar.
2. **Domänenlogik ist rein.** Qualifizierung, Preis-, MwSt- und Compliance-Regeln
   sind seiteneffektfreie Funktionen in `packages/shared` – schnell und
   erschöpfend testbar, von API **und** Web nutzbar.
3. **Geld in Cent.** Alle Beträge sind ganzzahlige Euro-Cent; Formatierung
   ausschließlich an der Darstellungsgrenze (`de-DE`, `Europe/Berlin`).
4. **Typsicherheit über die Grenze.** `packages/shared` exportiert Zod-Schemas
   und Typen, die sowohl API-Eingaben validieren als auch das Web typisieren.
5. **Sicher per Default.** Verschlüsselte Secrets, gehashte Passwörter,
   HMAC-verifizierte Webhooks, rotierende Refresh-Tokens – alles eingebaut, nicht
   optional.

### Quellcode-Konsum von `packages/shared`

`@handwerk40/shared` wird **als TypeScript-Quelle** konsumiert (kein
Dist-Build): die `exports` zeigen direkt auf `./src/index.ts`. Beide Bundler
müssen daher `.js`-Importspezifizierer auf `.ts` auflösen:

- **Web (webpack/Next):** `transpilePackages: ['@handwerk40/shared']` +
  `resolve.extensionAlias` (`.js` → `.ts`).
- **Vitest:** identisches `resolve.extensionAlias` in
  [`apps/api/vitest.config.ts`](../apps/api/vitest.config.ts).

---

## 2. Monorepo-Layout

```
handwerk40/
├── apps/
│   ├── api/src/
│   │   ├── config/env.ts          # Zod-validierte, voll vorbelegte Env
│   │   ├── db/index.ts            # initDatabase: Migration + (Auto-)Seed
│   │   ├── integrations/          # Adapter + buildIntegrations()
│   │   ├── lib/                   # crypto, logger, queue
│   │   ├── modules/<feature>/     # je Feature: routes + service (+ schema)
│   │   ├── app.ts                 # buildApp(): Plugins + Routen unter /api/v1
│   │   ├── server.ts              # main(): Bootstrap + Graceful Shutdown
│   │   └── seed.ts                # Demo-Seed (Library-Funktion + CLI)
│   └── web/src/app/               # App-Router-Segmente (siehe README)
└── packages/
    ├── shared/src/                # qualification, pricing, quote, compliance,
    │                              #   enums, schemas, format, index
    └── db/src/                    # schema, client, migrate, index
```

Jedes API-Modul folgt der Konvention `*.routes.ts` (HTTP-Schicht, Validierung,
Auth-Guards) + `*.service.ts` (Geschäftslogik, DB-Zugriff). Module:
`auth`, `tenants`, `calls`, `calendar`, `quotes`, `billing`, `analytics`,
`compliance`, `notifications`, `webhooks`, `files`, `dev`.

---

## 3. Ports & Adapters (Integrationsschicht)

`apps/api/src/integrations/` definiert für jede externe Fähigkeit ein
**Port-Interface** in `types.ts` und liefert pro Port mindestens einen
Live-Adapter und einen Mock. `buildIntegrations()` setzt das `Integrations`-
Objekt zusammen; jeder `build*()`-Helper entscheidet anhand der Env, ob er den
Live- oder Mock-Adapter zurückgibt, und meldet seinen `mode` (`'live'` |
`'mock'`).

| Port | Live-Anbieter | Mock-Verhalten |
| --- | --- | --- |
| `TelephonyPort` | Retell | Webhook-HMAC wird trotzdem geprüft, wenn ein Secret gesetzt ist |
| `VoicePort` | ElevenLabs | Liefert deterministische Stimm-/Audio-Stubs |
| `CalendarPort` | Google Calendar | Vergibt Fake-Event-IDs, simuliert Slots |
| `PaymentPort` | Stripe | Signierte Webhooks per HMAC, simulierte Checkout-Sessions |
| `EmailPort` | Resend | Loggt statt zu versenden |
| `SmsPort` | Twilio | Loggt statt zu versenden |
| `WhatsAppPort` | 360dialog | Loggt statt zu versenden |
| `StoragePort` | S3 / Cloudflare R2 | Lokales Dateisystem |

`GET /health` gibt die `mode`-Werte aller Ports zurück – so ist auf einen Blick
sichtbar, was scharf geschaltet ist.

**Warum das wichtig ist:** Der Mock-Modus ist kein Spielzeug. Die Mock-Adapter
implementieren dieselben Verträge inklusive Sicherheitsprüfungen (z. B.
Webhook-Signatur), sodass die getesteten Codepfade exakt den Produktionspfaden
entsprechen.

---

## 4. Datenfluss: Vom Anruf zum gebuchten Termin

Der Kern des Produkts ist die **Anruf-Ingestion-Pipeline**. Sowohl echte
Retell-Webhooks als auch der Demo-Seed nutzen exakt denselben Weg:

```
  Retell-Webhook (call_analyzed)
        │   POST /api/v1/webhooks/retell   ── HMAC-Signatur geprüft (CR-10)
        ▼
  normalizeRetellEvent(payload)            ── Roh-Payload → internes Event
        │                                     (verwirft Unbrauchbares → null)
        ▼
  ingestCallEvent(db, integrations, queue, evt)
        │
        ├─ 1. qualify()      detectEmergency · detectAnger · classifyUrgency
        │                    · inferJobType · hasMinimumFields
        │                    → Disposition: QUALIFIED | PARTIAL | FAILED | ESCALATED
        │
        ├─ 2. persist        Anruf + strukturierte Daten in `calls` schreiben
        │
        └─ 3. finalize        Queue-Jobs: Benachrichtigung (E-Mail/SMS/WhatsApp),
                              bei Bedarf Kalenderbuchung; Aufnahme-Link mit Ablauf
```

Disposition-Regeln (aus der reinen Engine in `packages/shared/qualification.ts`):

- **Notfall** (z. B. „Wasserrohrbruch", „steht Wasser") → Dringlichkeit auf
  `URGENT` hochgestuft, Disposition `ESCALATED`, sofortige Benachrichtigung /
  optionaler Warm-Transfer.
- **Name + Rückrufnummer vorhanden** und kein Notfall → `QUALIFIED`.
- **Teilangaben** (Problem/Adresse, aber kein Kontakt) → `PARTIAL`.
- **Nichts erfasst** → `FAILED`.

Das **Gewerk** (`job_type`) wird aus Stichworten erschlossen und überschreibt bei
eindeutigem Signal sogar das voreingestellte Gewerk des Betriebs (z. B. ein
Sanitär-Notruf bei einem Elektrobetrieb → `PLUMBING`).

Der **Agenten-Prompt** für die Telefonie wird zur Laufzeit aus dem Betriebsprofil
gebaut (`buildAgentPrompt`): Betriebsname, Gewerk, Dialekt, 7-stufiger
Gesprächsleitfaden, Notfall-Pfad, das `save_qualification`-Tool und – nicht
verhandelbar – der KI-Offenlegungshinweis.

---

## 5. Datenmodell

`packages/db/src/schema.ts` definiert das Schema mit Drizzle. Zehn Tabellen:

| Tabelle | Zweck |
| --- | --- |
| `tenants` | Betrieb: Profil, Tarif, Abo-Status, virtuelle Nummer, Retention, AVV |
| `users` | Logins je Betrieb (Rolle `OWNER` etc.), scrypt-Passwort-Hash |
| `refresh_tokens` | Rotierende Refresh-Token-Familien (Reuse-Detection) |
| `calls` | Anrufe inkl. strukturierter Daten, Disposition, Buchung, Benachrichtigung |
| `quotes` | Angebote: Positionen, Netto/MwSt/Brutto, fortlaufende Nummer |
| `usage_records` | Minuten-/Nutzungsverbrauch für die Abrechnung |
| `oauth_tokens` | Verschlüsselte Drittanbieter-Tokens (z. B. Google Calendar) |
| `audit_log` | Sicherheits-/Änderungsprotokoll |
| `caller_erasures` | DSGVO-Löschanträge mit 72-h-SLA |
| `webhook_events` | Idempotenz-/Deduplizierungs-Log eingehender Webhooks |

### Dual-Driver-Design

`packages/db/src/client.ts` exportiert `createDb({ driver, url?, pgliteDir? })`
und kapselt **zwei austauschbare Treiber** hinter einem `DbHandle`:

- **PGlite** (WASM-Postgres) für Entwicklung und Tests – kann **in-memory**
  (Tests) oder **auf Platte persistiert** (lokale Entwicklung) laufen. Kein
  externer Dienst nötig.
- **node-postgres** für die Produktion gegen eine verwaltete Postgres-Instanz.

Weil PGlite echtes Postgres im WASM ist, läuft dieselbe Drizzle-Schicht und
dieselben Migrationen über beide Treiber – Dev/Prod-Parität ohne Mock-DB.

> **Betriebshinweis (PGlite):** PGlite persistiert fortlaufend beim Schreiben.
> Ein `close()` kann nach intensiven Schreibvorgängen einen WASM-Fehler werfen –
> das Teardown wird daher überall als *best effort* behandelt (die Daten sind
> bereits durabel). Server-Shutdown und Seed-CLI fangen das identisch ab.

`apps/api/src/db/index.ts` (`initDatabase`) löst `PGLITE_DATA_DIR` gegen das
Repo-Root auf, fährt bei `AUTO_MIGRATE=true` die Migrationen hoch und ist die
einzige Stelle, an der die App ihren DB-Handle bezieht.

---

## 6. Sicherheit

Alle kryptografischen Primitive liegen gebündelt in
[`apps/api/src/lib/crypto.ts`](../apps/api/src/lib/crypto.ts) und sind in
`crypto.test.ts` abgedeckt.

| Mechanismus | Umsetzung |
| --- | --- |
| **Secret-Verschlüsselung** | AES-256-GCM, Format `v1.<iv>.<tag>.<ciphertext>` (base64url), frische IV je Aufruf, authentifiziert (Tampering schlägt fehl). Für OAuth-Tokens etc. |
| **Passwörter** | scrypt mit Salt, Format `s2$<salt>$<hash>`; Verifikation timing-sicher; gleiche Eingabe → unterschiedliche Hashes. |
| **JWT** | `jose`, HS256, kurze Access-Token-Lebensdauer. |
| **Refresh-Tokens** | Rotierend, Format `<familyId>.<secret>`. Jede Rotation gibt ein frisches Token aus; **Reuse-Detection**: Wird ein verbrauchtes Token erneut vorgelegt, wird die gesamte Familie sofort invalidiert (Schutz gegen Token-Diebstahl). |
| **Webhooks** | HMAC-SHA256 mit konstanter Zeitvergleichsfunktion (`safeEqual`). Retell: `hmac(secret, rawBody)`. Stripe: `t=…,v1=…` über `hmac(secret, \`${t}.${rawBody}\`)`. Ungültige/fehlende/manipulierte Signaturen werden verworfen. |
| **Env-Härtung** | In Produktion erzwingt die Zod-Validierung `JWT_SECRET`, `ENCRYPTION_KEY` und `DATABASE_URL`; ohne sie bricht der Start ab. |

Refresh-Rotation und Reuse-Detection sind end-to-end in `auth-rotation.test.ts`
gegen eine echte DB verifiziert.

---

## 7. Abrechnung (Stripe)

- Vier Tarife (`STARTER`/`GROWTH`/`PRO`/`AGENCY`) sind in
  `packages/shared/pricing.ts` als Single Source of Truth definiert: Preis,
  inkludierte Minuten, Overage-Rate, Parallelität, Feature-Set.
- **Feature-Gating** über `planHasFeature(tier, feature)` – serverseitig
  durchgesetzt und im Web zur Anzeige genutzt (z. B. Angebotsmodul erst ab PRO).
- **Overage** über `computeOverageCents(tier, usedMinutes)`: angefangene Minuten
  werden aufgerundet, nur Minuten über dem Inklusivkontingent berechnet.
- 14-tägige Testphase (`TRIAL_DAYS`); neue Betriebe starten als `TRIALING`.
- Stripe-Webhooks (`checkout.session.completed` etc.) laufen über den
  signaturgeprüften `PaymentPort` und aktualisieren den Abo-Status des Betriebs.

---

## 8. Compliance-Modul

`packages/shared/compliance.ts` + das API-Modul `compliance` setzen die
rechtlichen Anforderungen technisch durch:

- **KI-Offenlegung (TKG §66j):** `buildCompliantGreeting(name)` erzeugt eine
  Begrüßung, die den KI-Hinweis garantiert enthält; `assertGreetingCompliant`
  wirft `GreetingComplianceError`, falls eine (z. B. überschriebene) Begrüßung
  keinen der `AI_DISCLOSURE_MARKERS` enthält. Damit kann keine nicht-konforme
  Begrüßung live gehen.
- **Aufbewahrung:** `RETENTION_OPTIONS_DAYS = [7, 14, 30, 90]`, Default 30;
  Aufnahme-Links verfallen nach `RECORDING_LINK_EXPIRY_DAYS = 14`. Ein beim
  Serverstart geplanter Retention-Job (`scheduleRetention`) räumt abgelaufene
  Daten automatisch ab.
- **Betroffenenrechte:** Löschungen werden in `caller_erasures` erfasst und
  innerhalb `ERASURE_SLA_HOURS = 72` abgearbeitet.
- **Auftragsverarbeitung:** `SUB_PROCESSORS` listet alle Sub-Prozessoren mit
  DPA-Status; die AVV-Version (`AVV_VERSION = '2026-06-01'`) wird pro Betrieb mit
  Zeitstempel akzeptiert (`avvAcceptedAt`/`avvVersion`).

---

## 9. Web-Schicht

Next.js 14 App Router, deutschsprachig, als PWA ausgelegt. Segmentstruktur:

- `(auth)/` – `anmelden`, `registrieren`.
- `(app)/` – geschützt: `dashboard`, `anrufe` (+ Detail), `angebote` (+ `neu`,
  Detail), `statistiken`, `einstellungen` (+ `abrechnung`, `datenschutz`).
- `onboarding/` – geführte Ersteinrichtung.
- Rechtstexte: `impressum`, `datenschutz`, `agb`.

Das Web spricht die API **nicht** direkt mit absoluter URL an, sondern über ein
Next.js-**Rewrite**: `/api/v1/*` → `http://localhost:4000`. Dadurch ist das
Frontend unabhängig vom API-Host und vom Web-Port (relevant, wenn das Dashboard
auf einem alternativen Port wie 3001 läuft). Auth erfolgt über httpOnly-Cookies
plus Access-Token.

---

## 10. Bootstrap & Betrieb

`apps/api/src/server.ts` (`main()`):

```
initDatabase()            # Verbindung + Migrationen
   ▼
buildIntegrations()       # Ports zusammensetzen (live/mock je nach Env)
   ▼
createQueue()             # Job-Queue (In-Memory bzw. Redis-gestützt)
   ▼
seedIfEmpty()             # nur bei AUTO_SEED und leerer DB
   ▼
buildApp()                # Fastify-Instanz, Routen unter /api/v1
   ▼
scheduleRetention()       # DSGVO-Aufräumjob planen
   ▼
listen(API_PORT)          # Graceful Shutdown schließt DB best-effort
```

`GET /health` meldet Status und die Integration-Modi. Routen liegen unter
`/api/v1/` (`/auth`, `/tenant`, `/calls`, `/calendar`, `/quotes`, `/billing`,
`/analytics`, `/compliance`, `/webhooks`, `/files`, sowie `/dev` nur außerhalb
der Produktion).

---

## 11. Teststrategie

- **Reine Domänenlogik** (Qualifizierung, Pricing, Quote, Compliance) wird mit
  schnellen, deterministischen Unit-Tests erschöpfend geprüft – keine I/O.
- **Sicherheitsprimitive** (Crypto, HMAC, Webhook-Verifikation) werden direkt
  gegen ihre echten Implementierungen getestet, inkl. Negativfälle (Tampering,
  fehlende/falsche Signatur).
- **Stateful-Flows** (Auth, Token-Rotation) laufen DB-gestützt gegen
  **In-Memory-PGlite** – echtes Postgres-Verhalten ohne externe Infrastruktur.
- **Vitest-Konfiguration** ([`apps/api/vitest.config.ts`](../apps/api/vitest.config.ts))
  setzt Test-Secrets über `test.env` und das `resolve.extensionAlias` für den
  TS-Quellkonsum von `@handwerk40/shared`.

Insgesamt 65 Tests in 7 Suiten (Aufschlüsselung in der [README](../README.md#tests)).

---

## 12. Designentscheidungen – kurz begründet

| Entscheidung | Begründung |
| --- | --- |
| Mock-Adapter statt Feature-Flags | Ein lauffähiges System ab `pnpm install`, identische Codepfade in Test & Prod, keine externen Accounts zum Entwickeln. |
| PGlite + node-postgres dual | Dev/Prod-Parität (echtes Postgres-Verhalten) ohne lokale DB-Installation. |
| Domänenlogik in `shared` als Quelle | Eine Wahrheit für API und Web; keine Drift zwischen Frontend-Anzeige und Backend-Durchsetzung. |
| Geld in Cent | Vermeidet Fließkomma-Fehler; Formatierung nur an der Anzeigegrenze. |
| Refresh-Token-Familien mit Reuse-Detection | Erkennt gestohlene Tokens und invalidiert kompromittierte Sitzungen sofort. |
| Compliance als Code (Assertions) | Rechtliche Pflichten (KI-Offenlegung) werden technisch erzwungen statt nur dokumentiert. |
