# Handwerk40

**Der 24/7 KI-Empfang für das deutsche Handwerk.** Handwerk40 nimmt jeden Anruf
an, qualifiziert ihn auf Deutsch, benachrichtigt den Betrieb sofort, bucht
Termine direkt in den Google-Kalender und erstellt DIN-konforme Angebote – damit
kein Anruf und kein Auftrag mehr verloren geht.

> Jeder verpasste Anruf ist ein verlorener Auftrag. Ein durchschnittlicher
> Handwerksauftrag ist mehrere hundert Euro wert; Handwerk40 holt diesen Umsatz
> zurück, ohne dass jemand ans Telefon muss.

Dieses Repository enthält die vollständige, produktionsnahe MVP-Implementierung:
eine Fastify-API, ein Next.js-Dashboard, ein geteiltes Domänen-Paket und eine
typsichere Datenbankschicht – als pnpm-Monorepo.

---

## Inhalt

- [Funktionsumfang](#funktionsumfang)
- [Architektur auf einen Blick](#architektur-auf-einen-blick)
- [Schnellstart](#schnellstart)
- [Demo-Zugang](#demo-zugang)
- [Projektstruktur](#projektstruktur)
- [Verfügbare Skripte](#verfügbare-skripte)
- [Konfiguration (Umgebungsvariablen)](#konfiguration-umgebungsvariablen)
- [Ports & lokale Infrastruktur](#ports--lokale-infrastruktur)
- [Tests](#tests)
- [Preismodell](#preismodell)
- [Compliance: DSGVO & TKG](#compliance-dsgvo--tkg)
- [Produktivbetrieb](#produktivbetrieb)

---

## Funktionsumfang

| Bereich | Beschreibung |
| --- | --- |
| **KI-Anrufannahme** | 24/7 Annahme über eine virtuelle Rufnummer, deutschsprachige Qualifizierung mit Dialekt-Unterstützung, Notfall-Erkennung (z. B. „Wasserrohrbruch") und optionaler Warm-Transfer. |
| **Qualifizierungs-Engine** | Erkennt Notfälle, Dringlichkeit und Gewerk aus Transkript + strukturierten Daten; vergibt Dispositionen (QUALIFIED / PARTIAL / FAILED / ESCALATED). Reine Funktionen, vollständig getestet. |
| **Sofort-Benachrichtigung** | Nach jedem Anruf E-Mail/SMS/WhatsApp an den Betrieb mit Zusammenfassung, Rückrufnummer und Aufnahme-Link. |
| **Terminbuchung** | Direkte Buchung in Google Calendar inkl. Slot-Vorschlägen. |
| **Angebotsmodul** | DIN-orientierte Angebote mit Positionen, 19 % MwSt, fortlaufender Angebotsnummer (`AN-2026-0007`). |
| **Owner-Dashboard** | Anrufprotokoll, Statistiken (Conversion-Rate, Buchungsrate, After-Hours-Anteil, zurückgeholter Umsatz), Einstellungen. |
| **Abrechnung** | Stripe-Abos mit vier Tarifen, 14-tägiger Testphase, nutzungsbasierten Overage-Minuten. |
| **Compliance** | TKG-konforme KI-Offenlegung in der Begrüßung, DSGVO-Aufbewahrungsfristen, Auftragsverarbeitungsvertrag (AVV), Lösch-Workflow (Betroffenenrechte). |

---

## Architektur auf einen Blick

```
                         ┌─────────────────────────┐
   Anrufer ──▶ Retell ──▶│  POST /webhooks/retell   │  (HMAC-verifiziert)
                         └────────────┬─────────────┘
                                      ▼
        normalize ─▶ qualify ─▶ persist ─▶ finalize (Benachrichtigung/Buchung)
                                      ▼
   ┌──────────────┐         ┌──────────────────┐        ┌────────────────────┐
   │  Next.js Web │ ◀─/api──▶│   Fastify API    │ ◀─────▶│  Postgres / PGlite │
   │  (Dashboard) │  Proxy  │  (Ports&Adapters) │ Drizzle│  (Dual-Driver)     │
   └──────────────┘         └──────────────────┘        └────────────────────┘
```

Jede externe Integration (Telefonie, Stimme, Kalender, Zahlungen, E-Mail, SMS,
WhatsApp, Storage, LLM) folgt dem **Ports-&-Adapters-Muster**: Fehlt ein
API-Schlüssel, schaltet der Adapter automatisch in einen funktionsfähigen
**Mock-Modus**. Dadurch läuft das gesamte System lokal ohne einen einzigen
externen Account. Details: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Schnellstart

**Voraussetzungen:** Node.js ≥ 20 (getestet mit 24.x) und pnpm 11.x
(`corepack enable` aktiviert die im Repo gepinnte Version automatisch).

```bash
# 1. Abhängigkeiten installieren
pnpm install

# 2. (optional) Umgebungsvariablen anlegen – ohne .env läuft alles im Mock-Modus
cp .env.example .env

# 3. Alles starten (API + Web parallel)
pnpm dev
```

Beim ersten Start passiert automatisch (per Default-Konfiguration):

- die eingebettete **PGlite**-Datenbank wird angelegt und migriert
  (`AUTO_MIGRATE=true`),
- ein **Demo-Mandant mit realistischen Anrufdaten** wird eingespielt
  (`AUTO_SEED=true`).

Danach erreichbar:

- **Web-Dashboard:** http://localhost:3000
- **API + Health-Check:** http://localhost:4000/health

Wer API und Web getrennt starten möchte:

```bash
pnpm dev:api   # nur die Fastify-API (Port 4000)
pnpm dev:web   # nur das Next.js-Dashboard (Port 3000)
```

> **Hinweis zum Port:** Falls Port 3000 bereits belegt ist, kann das Dashboard
> auf einem anderen Port gestartet werden – die API-Anbindung funktioniert
> trotzdem, weil das Next.js-Rewrite `/api/v1/*` unabhängig vom Web-Port immer
> an `http://localhost:4000` weiterleitet:
> `pnpm --filter web exec next dev -p 3001`.

---

## Demo-Zugang

Der Seed legt einen voll eingerichteten Demo-Betrieb auf dem PRO-Tarif an, damit
alle Funktionen (inkl. Statistiken und Angebotsmodul) sichtbar sind:

```
E-Mail:    demo@handwerk40.de
Passwort:  Handwerk40-Demo!
```

Der Betrieb („Mustermann Sanitär & Heizung GmbH") enthält sechs repräsentative
Anrufe – zwei qualifiziert & gebucht, ein After-Hours-Notfall (eskaliert), eine
Teil-Erfassung und ein Fehlversuch –, die über die **echte** Verarbeitungs-
pipeline eingespielt werden, also identisch zu Produktionsverkehr sind.

Seed manuell (er-)anstoßen – idempotent, läuft nur bei leerer Datenbank:

```bash
pnpm db:seed
```

---

## Projektstruktur

```
handwerk40/
├── apps/
│   ├── api/                 # Fastify-5-Backend (TypeScript, ESM)
│   │   ├── src/
│   │   │   ├── config/      # Zod-validierte Env
│   │   │   ├── db/          # DB-Bootstrap (Migration + Seed beim Start)
│   │   │   ├── integrations/# Ports & Adapters (Retell, Stripe, Google, …)
│   │   │   ├── lib/         # Crypto, Logger, Job-Queue
│   │   │   ├── modules/     # Fachmodule (siehe unten)
│   │   │   ├── app.ts       # Routen-Registrierung
│   │   │   ├── server.ts    # Bootstrap & Graceful Shutdown
│   │   │   └── seed.ts      # Demo-Seed (Library + CLI)
│   │   └── test/            # Vitest-Suiten
│   └── web/                 # Next.js 14 App Router (deutsches PWA-Dashboard)
│       └── src/app/
│           ├── (app)/       # Geschützter Bereich: dashboard, anrufe,
│           │                #   angebote, statistiken, einstellungen
│           ├── (auth)/      # anmelden, registrieren
│           ├── onboarding/  # Ersteinrichtung
│           └── impressum / datenschutz / agb   # Rechtstexte
├── packages/
│   ├── shared/              # Domänenlogik: Qualifizierung, Pricing, Quote,
│   │                        #   Compliance, Enums, Zod-Schemas (TS-Quelle)
│   └── db/                  # Drizzle-Schema, Dual-Driver-Client, Migrationen
├── docker-compose.yml       # Optionaler Postgres-16- + Redis-7-Stack
├── .env.example             # Dokumentierte Env-Vorlage
└── pnpm-workspace.yaml
```

**API-Module** (`apps/api/src/modules/`): `auth`, `tenants`, `calls`,
`calendar`, `quotes`, `billing`, `analytics`, `compliance`, `notifications`,
`webhooks`, `files`, `dev` (nur außerhalb der Produktion).

---

## Verfügbare Skripte

Alle Skripte werden im Repo-Root ausgeführt.

| Skript | Wirkung |
| --- | --- |
| `pnpm dev` | API **und** Web parallel im Watch-Modus. |
| `pnpm dev:api` | Nur die API (Fastify, Port 4000). |
| `pnpm dev:web` | Nur das Dashboard (Next.js, Port 3000). |
| `pnpm build` | Baut alle Workspace-Pakete (`pnpm -r build`). |
| `pnpm typecheck` | TypeScript-Prüfung über alle Pakete. |
| `pnpm lint` | ESLint über das gesamte Monorepo. |
| `pnpm format` | Prettier-Formatierung. |
| `pnpm test` | Vitest-Suite der API (65 Tests). |
| `pnpm db:migrate` | Drizzle-Migrationen ausführen. |
| `pnpm db:seed` | Demo-Daten einspielen (idempotent). |

---

## Konfiguration (Umgebungsvariablen)

Die vollständige Vorlage liegt in [`.env.example`](.env.example). **Kernprinzip:
Ohne Schlüssel kein Fehler.** Jede Integration prüft, ob ihre Zugangsdaten
gesetzt sind; fehlen sie, läuft der jeweilige Adapter im Mock-Modus. Damit ist
das System sofort lauffähig und man schaltet Dienste einzeln „scharf", indem man
die passenden Variablen ergänzt.

Wichtigste Gruppen:

- **Core** – `NODE_ENV`, `API_PORT` (Default 4000), `WEB_ORIGIN`.
- **Database** – `DB_DRIVER` (`pglite` für lokal, `postgres` für Produktion),
  `DATABASE_URL`, `PGLITE_DATA_DIR`, `AUTO_MIGRATE`, `AUTO_SEED`.
- **Security** – `JWT_SECRET`, `ENCRYPTION_KEY` (in Produktion **Pflicht**;
  lokal mit Defaults vorbelegt).
- **Telefonie / Stimme / LLM** – `RETELL_API_KEY`, `RETELL_WEBHOOK_SECRET`,
  `ELEVENLABS_API_KEY`, `LLM_*`.
- **Kalender** – `GOOGLE_*` (OAuth).
- **Zahlungen** – `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.
- **Benachrichtigung** – `RESEND_*` (E-Mail), `TWILIO_*` (SMS),
  `WHATSAPP_*` / 360dialog.
- **Storage** – lokal oder S3/R2 (`STORAGE_*`).

> In der Produktion erzwingt die Zod-Env-Validierung gesetzte Werte für
> `JWT_SECRET`, `ENCRYPTION_KEY` und `DATABASE_URL`; der Start bricht sonst
> kontrolliert ab.

---

## Ports & lokale Infrastruktur

| Dienst | Port | Quelle |
| --- | --- | --- |
| Web-Dashboard | 3000 | Next.js (`pnpm dev:web`) |
| API | 4000 | Fastify (`API_PORT`) |
| Postgres (optional) | 5432 | `docker-compose.yml` |
| Redis (optional) | 6379 | `docker-compose.yml` |

Für einen produktionsnahen lokalen Stack mit echtem Postgres und Redis:

```bash
docker compose up -d            # startet postgres:16 + redis:7
# .env: DB_DRIVER=postgres, DATABASE_URL=postgres://…@localhost:5432/handwerk40
pnpm db:migrate && pnpm db:seed
pnpm dev
```

Ohne Docker wird die eingebettete **PGlite**-Datenbank (WASM-Postgres) genutzt
und nach `PGLITE_DATA_DIR` (Default `.data/pglite`) auf die Platte persistiert –
es ist keinerlei externe Infrastruktur nötig.

---

## Tests

```bash
pnpm test
```

65 Tests in 7 Suiten (Vitest):

| Suite | Tests | Fokus |
| --- | --- | --- |
| `qualification.test.ts` | 17 | Notfall-/Dringlichkeits-/Gewerk-Erkennung, Agenten-Prompt |
| `crypto.test.ts` | 11 | AES-256-GCM, scrypt, HMAC, Timing-Safe-Vergleich |
| `pricing.test.ts` | 10 | Tarif-Tabelle, Feature-Gating, Overage-Berechnung |
| `quote.test.ts` | 8 | MwSt, Positionssummen, Angebotsnummern |
| `auth-rotation.test.ts` | 7 | Refresh-Token-Rotation + Reuse-Detection (DB-gestützt) |
| `compliance.test.ts` | 6 | Begrüßungs-Offenlegung, Aufbewahrung, Sub-Prozessoren |
| `webhooks.test.ts` | 6 | Retell-/Stripe-Signaturprüfung |

Die DB-gestützten Tests laufen gegen eine **In-Memory-PGlite**-Instanz – keine
externe Datenbank nötig.

---

## Preismodell

| Tarif | Produktname | Monatlich | Inkl. Minuten | Overage/Min | Parallele Anrufe |
| --- | --- | --- | --- | --- | --- |
| STARTER | Empfang | 89 € | 200 | 8 ct | 3 |
| GROWTH | Terminbuch | 179 € | 500 | 8 ct | 3 |
| PRO | Angebot | 299 € | 1.000 | 6 ct | unbegrenzt |
| AGENCY | Meisterbund | 599 € | 3.000 | 5 ct | unbegrenzt |

14 Tage kostenlos testen. Jahresabo günstiger als die monatliche Zahlweise.
Feature-Gating: Angebotsmodul ab PRO, Terminbuchung ab GROWTH, Anrufannahme in
allen Tarifen.

---

## Compliance: DSGVO & TKG

- **KI-Offenlegung (TKG §66j):** Jede Begrüßung weist nachweislich darauf hin,
  dass ein KI-Assistent spricht. Eine Laufzeitprüfung
  (`assertGreetingCompliant`) verhindert nicht-konforme Begrüßungen.
- **Aufbewahrung (DSGVO):** Wählbare Fristen 7 / 14 / 30 / 90 Tage (Default 30);
  Aufnahme-Links laufen nach 14 Tagen ab; ein Retention-Job räumt automatisch
  ab.
- **Betroffenenrechte:** Lösch-Workflow mit 72-Stunden-SLA, dokumentiert über
  die `caller_erasures`-Tabelle.
- **Auftragsverarbeitung:** AVV-Annahme pro Mandant versioniert
  (`avvVersion`, aktuell `2026-06-01`); alle Sub-Prozessoren sind mit
  DPA-Status hinterlegt.

Details und die zugehörige Datenflusssicht: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Produktivbetrieb

1. `DB_DRIVER=postgres` + verwaltete Postgres-Instanz (`DATABASE_URL`).
2. Starke `JWT_SECRET`- und `ENCRYPTION_KEY`-Werte setzen (Pflicht).
3. Reale Schlüssel für die scharf zu schaltenden Integrationen hinterlegen –
   alle übrigen bleiben im Mock-Modus.
4. `pnpm build` und die kompilierten Apps hinter einem Reverse-Proxy betreiben
   (`/` → Web, `/api` → API), Webhook-Endpunkte (`/api/v1/webhooks/*`) öffentlich
   erreichbar machen.
5. Redis für die Job-Queue bereitstellen (Benachrichtigungen, Retention).

---

_Erstellt als produktionsnahes MVP gemäß dem Handwerk40-PRD. Architekturdetails
in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)._
