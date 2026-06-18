import type { ReactNode } from 'react';
import { MarketingShell } from '@/components/marketing';

/**
 * Consistent layout + typography for the public legal pages
 * (Impressum, Datenschutz, AGB). Hand-styled so we don't depend on the
 * Tailwind typography plugin.
 */
export function LegalShell({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro?: ReactNode;
  children: ReactNode;
}) {
  return (
    <MarketingShell>
      <article className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Stand: {updated}</p>
        {intro ? <div className="mt-6 text-sm leading-relaxed text-muted-foreground">{intro}</div> : null}
        <div className="mt-10 space-y-9">{children}</div>
      </article>
    </MarketingShell>
  );
}

export function LegalSection({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-foreground">{heading}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

/** Highlights an MVP placeholder that must be completed before go-live. */
export function LegalNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm leading-relaxed text-foreground">
      {children}
    </div>
  );
}
