'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PhoneCall,
  Settings,
  X,
} from 'lucide-react';
import { type PlanFeature, planHasFeature } from '@handwerk40/shared';
import { useAuth } from '@/lib/auth';
import { cn, initials } from '@/lib/utils';
import { daysUntil } from '@/lib/format';
import { Logo } from '@/components/logo';
import { buttonVariants } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/spinner';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  feature?: PlanFeature;
}

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Übersicht', icon: LayoutDashboard },
  { href: '/anrufe', label: 'Anrufe', icon: PhoneCall },
  { href: '/statistiken', label: 'Statistiken', icon: BarChart3, feature: 'ANALYTICS' },
  { href: '/angebote', label: 'Angebote', icon: FileText, feature: 'QUOTE_MODULE' },
  { href: '/einstellungen', label: 'Einstellungen', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { status, user, tenant, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/anmelden');
    } else if (status === 'authenticated' && tenant && !tenant.onboardingCompleted) {
      router.replace('/onboarding');
    }
  }, [status, tenant, router]);

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState />
      </div>
    );
  }
  if (status !== 'authenticated' || !tenant || !tenant.onboardingCompleted) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState label="Weiterleitung …" />
      </div>
    );
  }

  async function handleLogout() {
    await logout();
    router.replace('/anmelden');
  }

  const trialDaysLeft =
    tenant.subscriptionStatus === 'TRIALING' && tenant.trialEndsAt ? daysUntil(tenant.trialEndsAt) : null;

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-card/80 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"
          aria-label="Menü öffnen"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {/* Sidebar (desktop persistent / mobile drawer) */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-40 bg-foreground/30 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      ) : null}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-border bg-card transition-transform lg:static lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center justify-between px-5 py-4">
          <Link href="/dashboard" aria-label="Zur Übersicht">
            <Logo />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary lg:hidden"
            aria-label="Menü schließen"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const locked = item.feature ? !planHasFeature(tenant.tier, item.feature) : false;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="flex-1">{item.label}</span>
                {locked ? <Lock className="h-3.5 w-3.5 opacity-60" aria-label="Im Tarif upgraden" /> : null}
              </Link>
            );
          })}
        </nav>

        {/* Number + account footer */}
        <div className="border-t border-border p-3">
          {tenant.virtualNumber ? (
            <div className="mb-3 rounded-lg bg-secondary/60 px-3 py-2">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Ihre Empfangsnummer
              </p>
              <p className="tabular text-sm font-semibold text-foreground">{tenant.virtualNumber}</p>
            </div>
          ) : null}
          <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
              {initials(tenant.businessName)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">{tenant.businessName}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              aria-label="Abmelden"
              title="Abmelden"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-col">
        {tenant.subscriptionStatus === 'PAST_DUE' ? (
          <Banner tone="destructive">
            <span>
              Ihre letzte Zahlung ist fehlgeschlagen. Bitte aktualisieren Sie Ihre Zahlungsdaten, um eine
              Unterbrechung zu vermeiden.
            </span>
            <Link href="/einstellungen/abrechnung" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              Zur Abrechnung
            </Link>
          </Banner>
        ) : trialDaysLeft !== null ? (
          <Banner tone="info">
            <span>
              Testphase aktiv — noch <strong>{trialDaysLeft}</strong>{' '}
              {trialDaysLeft === 1 ? 'Tag' : 'Tage'}. Wählen Sie jederzeit einen Tarif.
            </span>
            <Link href="/einstellungen/abrechnung" className={buttonVariants({ variant: 'primary', size: 'sm' })}>
              Tarif wählen
            </Link>
          </Banner>
        ) : null}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}

function Banner({ tone, children }: { tone: 'info' | 'destructive'; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-2 px-4 py-2.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6',
        tone === 'destructive'
          ? 'bg-destructive/10 text-destructive'
          : 'bg-accent text-accent-foreground',
      )}
    >
      {children}
    </div>
  );
}
