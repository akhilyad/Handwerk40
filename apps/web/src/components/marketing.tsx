import type { ReactNode } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/logo';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/**
 * Shared chrome for all public, unauthenticated pages (landing + legal).
 * Server component — no client hooks — so every page using it can be
 * statically rendered at build time.
 */
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" aria-label="Startseite">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
          <Link href="/#funktionen" className="hover:text-foreground">
            Funktionen
          </Link>
          <Link href="/#preise" className="hover:text-foreground">
            Preise
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/anmelden" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
            Anmelden
          </Link>
          <Link href="/registrieren" className={cn(buttonVariants({ variant: 'primary', size: 'sm' }))}>
            Kostenlos testen
          </Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
        <Link href="/" aria-label="Startseite">
          <Logo />
        </Link>
        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          <Link href="/impressum" className="hover:text-foreground">
            Impressum
          </Link>
          <Link href="/datenschutz" className="hover:text-foreground">
            Datenschutz
          </Link>
          <Link href="/agb" className="hover:text-foreground">
            AGB
          </Link>
        </nav>
        <p className="text-xs">© {new Date().getFullYear()} Handwerk40</p>
      </div>
    </footer>
  );
}
