import { Suspense } from 'react';
import Link from 'next/link';
import { CalendarCheck, PhoneCall, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/logo';

const POINTS = [
  { icon: PhoneCall, title: 'Kein Anruf geht verloren', body: 'Ihr KI-Empfang nimmt rund um die Uhr ab — auch auf der Baustelle.' },
  { icon: CalendarCheck, title: 'Termine automatisch im Kalender', body: 'Qualifizierte Anfragen landen direkt als Termin in Google Calendar.' },
  { icon: ShieldCheck, title: 'DSGVO- & TKG-konform', body: 'Hosting in Deutschland, AVV inklusive, transparente Speicherfristen.' },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
        <div
          aria-hidden
          className="absolute inset-0 opacity-30"
          style={{
            background:
              'radial-gradient(60rem 60rem at 110% -10%, rgba(255,255,255,0.25), transparent 60%), radial-gradient(40rem 40rem at -10% 110%, rgba(255,255,255,0.18), transparent 55%)',
          }}
        />
        <div className="relative">
          <Link href="/" aria-label="Startseite">
            <Logo className="text-primary-foreground" tone="invert" />
          </Link>
        </div>
        <div className="relative space-y-8">
          <h2 className="max-w-md text-3xl font-bold leading-tight">
            Der digitale Empfang für Ihren Handwerksbetrieb.
          </h2>
          <ul className="space-y-5">
            {POINTS.map((p) => {
              const Icon = p.icon;
              return (
                <li key={p.title} className="flex gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{p.title}</p>
                    <p className="text-sm text-primary-foreground/80">{p.body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="relative text-sm text-primary-foreground/70">
          „Seit Handwerk40 verpassen wir keinen Notdienst-Anruf mehr.“ — Meisterbetrieb Sanitär, München
        </p>
      </div>

      {/* Form panel */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="mb-8 lg:hidden">
          <Link href="/" aria-label="Startseite">
            <Logo />
          </Link>
        </div>
        <div className="w-full max-w-sm">
          <Suspense fallback={<div className="h-64" />}>{children}</Suspense>
        </div>
      </div>
    </div>
  );
}
