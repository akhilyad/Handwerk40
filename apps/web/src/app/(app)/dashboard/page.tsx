'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  CreditCard,
  Inbox,
  PhoneCall,
  PhoneIncoming,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { useResource } from '@/lib/use-api';
import type { BillingOverview, CallListResponse } from '@/lib/types';
import { formatDateLong, formatNumber } from '@/lib/format';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatCard } from '@/components/ui/stat-card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Alert } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button';
import { SubscriptionStatusBadge } from '@/components/badges';
import { CallRow } from '@/components/call-row';
import { cn } from '@/lib/utils';

interface DashboardData {
  recent: CallListResponse;
  unhandled: number;
  emergencies: number;
  lastWeek: number;
  billing: BillingOverview;
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 11) return 'Guten Morgen';
  if (h < 18) return 'Guten Tag';
  return 'Guten Abend';
}

export default function DashboardPage() {
  const { user, tenant } = useAuth();

  const { data, loading, error } = useResource<DashboardData>(async () => {
    const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const [recent, unhandled, emergencies, lastWeek, billing] = await Promise.all([
      api.get<CallListResponse>('/calls/', { page: 1, page_size: 6 }),
      api.get<CallListResponse>('/calls/', { handled: false, page: 1, page_size: 1 }),
      api.get<CallListResponse>('/calls/', { urgency: 'URGENT', handled: false, page: 1, page_size: 1 }),
      api.get<CallListResponse>('/calls/', { from: sevenDaysAgo, page: 1, page_size: 1 }),
      api.get<BillingOverview>('/billing/overview'),
    ]);
    return {
      recent,
      unhandled: unhandled.total,
      emergencies: emergencies.total,
      lastWeek: lastWeek.total,
      billing,
    };
  });

  const firstName = user?.name?.split(' ')[0] ?? '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {greeting()}
          {firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="text-sm text-muted-foreground">{formatDateLong(new Date())}</p>
      </div>

      {/* Setup hints */}
      {tenant && !tenant.hasCalendar ? (
        <Alert tone="info" title="Kalender verbinden">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>Verbinden Sie Google Calendar, damit qualifizierte Anfragen direkt als Termin gebucht werden.</span>
            <Link
              href="/einstellungen"
              className={cn(buttonVariants({ variant: 'primary', size: 'sm' }), 'shrink-0')}
            >
              <CalendarPlus className="h-4 w-4" />
              Verbinden
            </Link>
          </div>
        </Alert>
      ) : null}

      {/* KPIs */}
      {error ? (
        <Alert tone="destructive" title="Daten konnten nicht geladen werden">
          {error}
        </Alert>
      ) : null}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading || !data ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[116px] rounded-xl" />)
        ) : (
          <>
            <StatCard
              label="Offene Anfragen"
              value={formatNumber(data.unhandled)}
              icon={Inbox}
              accent={data.unhandled > 0 ? 'primary' : 'muted'}
              hint="Noch nicht bearbeitet"
            />
            <StatCard
              label="Offene Notfälle"
              value={formatNumber(data.emergencies)}
              icon={AlertTriangle}
              accent={data.emergencies > 0 ? 'destructive' : 'muted'}
              hint="Dringend · unbearbeitet"
            />
            <StatCard
              label="Letzte 7 Tage"
              value={formatNumber(data.lastWeek)}
              icon={PhoneIncoming}
              accent="primary"
              hint="Angenommene Anrufe"
            />
            <StatCard
              label="Anrufe insgesamt"
              value={formatNumber(data.recent.total)}
              icon={PhoneCall}
              accent="muted"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent calls */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Letzte Anrufe</CardTitle>
            <Link href="/anrufe" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              Alle ansehen
              <ArrowRight className="h-4 w-4" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {loading || !data ? (
              <div className="space-y-px p-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-14 rounded-lg" />
                ))}
              </div>
            ) : data.recent.items.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={PhoneCall}
                  title="Noch keine Anrufe"
                  description="Sobald Ihr KI-Empfang den ersten Anruf annimmt, erscheint er hier."
                />
              </div>
            ) : (
              <div className="divide-y divide-border">
                {data.recent.items.map((call) => (
                  <CallRow key={call.id} call={call} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Side: plan + usage */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Ihr Tarif</CardTitle>
              {data ? <SubscriptionStatusBadge value={data.billing.status} /> : null}
            </CardHeader>
            <CardContent className="space-y-4">
              {loading || !data ? (
                <Skeleton className="h-24 rounded-lg" />
              ) : (
                <>
                  <div>
                    <p className="text-lg font-bold text-foreground">{data.billing.planName}</p>
                  </div>
                  <UsageBar used={data.billing.minutesUsed} included={data.billing.includedMinutes} />
                  <Link
                    href="/einstellungen/abrechnung"
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'w-full')}
                  >
                    <CreditCard className="h-4 w-4" />
                    Abrechnung verwalten
                  </Link>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start gap-3 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-success/10 text-success">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Mehr aus Ihren Anrufen</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Detaillierte Auswertungen und der zurückgewonnene Umsatz warten in den Statistiken.
                </p>
                <Link
                  href="/statistiken"
                  className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                  Statistiken öffnen
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function UsageBar({ used, included }: { used: number; included: number }) {
  const ratio = included > 0 ? Math.min(1, used / included) : 0;
  const over = included > 0 && used > included;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">Inklusivminuten</span>
        <span className="tabular font-medium text-foreground">
          {formatNumber(used)} / {included > 0 ? formatNumber(included) : '∞'}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={cn('h-full rounded-full', over ? 'bg-destructive' : 'bg-primary')}
          style={{ width: `${Math.max(2, ratio * 100)}%` }}
        />
      </div>
      {over ? <p className="mt-1.5 text-xs text-destructive">Inklusivminuten aufgebraucht — Mehrverbrauch wird berechnet.</p> : null}
    </div>
  );
}
