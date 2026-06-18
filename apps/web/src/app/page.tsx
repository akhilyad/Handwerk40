import Link from 'next/link';
import type { Metadata } from 'next';
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  Check,
  FileText,
  MessageSquare,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  Clock,
} from 'lucide-react';
import { PLANS, TIERS, TRIAL_DAYS, formatEuroCents } from '@handwerk40/shared';
import { FEATURE_LABELS } from '@/lib/labels';
import { MarketingShell } from '@/components/marketing';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Handwerk40 — Der KI-Telefonempfang für Handwerksbetriebe',
  description:
    'Handwerk40 nimmt rund um die Uhr jeden Anruf an, qualifiziert die Anfrage, bucht Termine und benachrichtigt Sie sofort. DSGVO- & TKG-konform, Hosting in Deutschland.',
};

const FEATURES = [
  {
    icon: PhoneCall,
    title: 'Nimmt jeden Anruf an',
    body: 'Ihr KI-Empfang geht rund um die Uhr ans Telefon — freundlich, auf Deutsch, in Ihrem Dialekt. Kein Anruf geht mehr verloren.',
  },
  {
    icon: Sparkles,
    title: 'Qualifiziert die Anfrage',
    body: 'Gewerk, Problem, Adresse und Dringlichkeit werden im Gespräch sauber erfasst — Notfälle werden sofort erkannt.',
  },
  {
    icon: CalendarCheck,
    title: 'Bucht Termine automatisch',
    body: 'Qualifizierte Anfragen landen direkt als Termin in Ihrem Google Calendar — ohne Rückruf, ohne Zettelwirtschaft.',
  },
  {
    icon: MessageSquare,
    title: 'Benachrichtigt Sie sofort',
    body: 'Nach jedem Anruf erhalten Sie Zusammenfassung und Transkript per E-Mail oder SMS — sofort einsatzbereit.',
  },
  {
    icon: FileText,
    title: 'Erstellt DIN-Angebote',
    body: 'Aus einer Anfrage wird in Minuten ein rechtssicheres, DIN-konformes Angebot mit MwSt-Ausweis und PDF.',
  },
  {
    icon: BarChart3,
    title: 'Zeigt den Mehrwert',
    body: 'Abschlussquote, gebuchte Termine und zurückgewonnener Umsatz — schwarz auf weiß in Ihren Statistiken.',
  },
];

const STEPS = [
  {
    n: '1',
    title: 'Anrufe weiterleiten',
    body: 'Sie leiten nicht angenommene Anrufe per Tastenkombination auf Ihre Handwerk40-Nummer um. Einmal eingerichtet, fertig.',
  },
  {
    n: '2',
    title: 'KI nimmt ab & qualifiziert',
    body: 'Der digitale Empfang meldet sich, klärt das Anliegen und erfasst alle Eckdaten — DSGVO- und TKG-konform.',
  },
  {
    n: '3',
    title: 'Sie bekommen den Auftrag',
    body: 'Termin im Kalender, Benachrichtigung aufs Handy, Angebot auf Knopfdruck. Sie kümmern sich nur noch ums Handwerk.',
  },
];

export default function LandingPage() {
  return (
    <MarketingShell>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{
            background:
              'radial-gradient(50rem 40rem at 80% -10%, hsl(221 83% 53% / 0.10), transparent 60%), radial-gradient(40rem 30rem at -10% 20%, hsl(221 83% 53% / 0.07), transparent 55%)',
          }}
        />
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-success" />
              Hosting in Deutschland · DSGVO- & TKG-konform
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground sm:text-6xl">
              Kein verpasster Anruf.
              <br />
              <span className="text-primary">Kein verlorener Auftrag.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
              Handwerk40 ist der KI-Telefonempfang für Handwerksbetriebe. Er nimmt jeden Anruf an, qualifiziert die
              Anfrage, bucht Termine und benachrichtigt Sie sofort — damit Sie sich aufs Handwerk konzentrieren.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/registrieren" className={cn(buttonVariants({ variant: 'primary', size: 'lg' }))}>
                {TRIAL_DAYS} Tage kostenlos testen
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="#preise" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }))}>
                Preise ansehen
              </Link>
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Keine Kreditkarte nötig · Monatlich kündbar</p>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y border-border bg-secondary/40">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 sm:grid-cols-4 sm:px-6">
          <Stat icon={Clock} value="24/7" label="Erreichbarkeit" />
          <Stat icon={PhoneCall} value="100 %" label="Anrufe angenommen" />
          <Stat icon={CalendarCheck} value="Auto" label="Terminbuchung" />
          <Stat icon={ShieldCheck} value="DE" label="Datenhaltung" />
        </div>
      </section>

      {/* Features */}
      <section id="funktionen" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Vom Anruf zum Auftrag — vollautomatisch
          </h2>
          <p className="mt-4 text-muted-foreground">
            Alles, was ein guter Empfang können muss. Nur dass er nie krank wird, nie Feierabend macht und keinen Anruf
            vergisst.
          </p>
        </div>
        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-xl border border-border bg-card p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-foreground">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">In 10 Minuten startklar</h2>
            <p className="mt-4 text-muted-foreground">Kein neues Telefon, keine Technik. Nur eine Rufumleitung.</p>
          </div>
          <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="relative">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                  {s.n}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-foreground">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="preise" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Tarife für jede Betriebsgröße
          </h2>
          <p className="mt-4 text-muted-foreground">
            {TRIAL_DAYS} Tage kostenlos testen. Alle Preise zzgl. MwSt. Monatlich kündbar.
          </p>
        </div>
        <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-4">
          {TIERS.map((tier) => {
            const plan = PLANS[tier];
            const highlight = tier === 'GROWTH';
            return (
              <div
                key={tier}
                className={cn(
                  'relative flex flex-col rounded-xl border bg-card p-6',
                  highlight ? 'border-primary shadow-lg ring-1 ring-primary' : 'border-border',
                )}
              >
                {highlight ? (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground">
                    Beliebteste Wahl
                  </span>
                ) : null}
                <h3 className="text-base font-semibold text-foreground">{plan.name}</h3>
                <div className="mt-3">
                  <span className="text-3xl font-bold text-foreground">{formatEuroCents(plan.monthlyCents)}</span>
                  <span className="text-sm text-muted-foreground"> /Monat</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  oder {formatEuroCents(plan.annualMonthlyEquivCents)}/Mon. bei jährlicher Zahlung
                </p>
                <p className="mt-4 text-sm text-muted-foreground">
                  {plan.includedMinutes.toLocaleString('de-DE')} Inklusivminuten
                  {plan.concurrentCalls ? ` · ${plan.concurrentCalls} parallele Anrufe` : ' · unbegrenzt parallel'}
                </p>
                <ul className="mt-5 flex-1 space-y-2.5">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-sm text-foreground">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                      <span>{FEATURE_LABELS[feat]}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/registrieren"
                  className={cn(buttonVariants({ variant: highlight ? 'primary' : 'outline' }), 'mt-6 w-full')}
                >
                  Kostenlos testen
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Compliance band */}
      <section className="border-t border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-16 text-center sm:px-6">
          <ShieldCheck className="h-10 w-10" />
          <h2 className="max-w-2xl text-2xl font-bold sm:text-3xl">Datenschutz ist bei uns keine Fußnote</h2>
          <p className="max-w-2xl text-primary-foreground/85">
            Daten ausschließlich in Deutschland, Verschlüsselung im Ruhezustand und bei der Übertragung, transparente
            Speicherfristen und ein Auftragsverarbeitungsvertrag inklusive. Anrufer werden zu Gesprächsbeginn über
            Aufzeichnung und KI informiert — wie es das TKG verlangt.
          </p>
          <Link
            href="/registrieren"
            className={cn(
              buttonVariants({ variant: 'secondary', size: 'lg' }),
              'bg-white text-primary hover:bg-white/90',
            )}
          >
            Jetzt {TRIAL_DAYS} Tage kostenlos testen
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </MarketingShell>
  );
}

function Stat({ icon: Icon, value, label }: { icon: typeof Clock; value: string; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-card text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-lg font-bold text-foreground">{value}</p>
        <p className="text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
