'use client';

import { useState } from 'react';
import {
  CalendarCheck,
  Clock,
  FileText,
  Moon,
  PhoneCall,
  PhoneIncoming,
  TrendingUp,
  TriangleAlert,
} from 'lucide-react';
import { planHasFeature } from '@handwerk40/shared';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { useResource } from '@/lib/use-api';
import type { AnalyticsSummary } from '@/lib/types';
import { DISPOSITION_LABELS, DISPOSITION_TONE, type Tone } from '@/lib/labels';
import { euro, formatNumber, formatPercent } from '@/lib/format';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatCard } from '@/components/ui/stat-card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert } from '@/components/ui/alert';
import { FeatureLocked } from '@/components/feature-lock';
import { cn } from '@/lib/utils';

const RANGES = [
  { days: 7, label: '7 Tage' },
  { days: 30, label: '30 Tage' },
  { days: 90, label: '90 Tage' },
] as const;

const TONE_BAR: Record<Tone, string> = {
  neutral: 'bg-muted-foreground/40',
  info: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
};

export default function StatisticsPage() {
  const { tenant } = useAuth();
  const [days, setDays] = useState(30);

  const allowed = tenant ? planHasFeature(tenant.tier, 'ANALYTICS') : false;

  const { data, loading, error } = useResource<AnalyticsSummary>(
    () => api.get<AnalyticsSummary>('/analytics/', { days }),
    [days, allowed],
  );

  if (!allowed) {
    return (
      <div className="space-y-6">
        <PageHeader title="Statistiken" description="Auswertungen und zurückgewonnener Umsatz." />
        <FeatureLocked
          title="Statistiken sind ab dem Tarif „Wachstum“ verfügbar"
          description="Sehen Sie Ihre Abschlussquote, gebuchte Termine, Anrufe außerhalb der Geschäftszeiten und den zurückgewonnenen Umsatz auf einen Blick."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Statistiken"
        description="Wie Ihr KI-Empfang aus Anrufen Aufträge macht."
        actions={
          <div className="inline-flex rounded-lg border border-input bg-card p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setDays(r.days)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  days === r.days ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        }
      />

      {error ? (
        <Alert tone="destructive" title="Statistiken konnten nicht geladen werden">
          {error}
        </Alert>
      ) : null}

      {/* Revenue hero */}
      {loading || !data ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : (
        <Card className="overflow-hidden border-0 bg-primary text-primary-foreground">
          <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-primary-foreground/80">
                Zurückgewonnener Umsatz · letzte {data.rangeDays} Tage
              </p>
              <p className="mt-1 text-4xl font-bold tracking-tight">{euro(data.revenueRecoveredCents)}</p>
              <p className="mt-1 text-sm text-primary-foreground/80">
                {formatNumber(data.capturedLeads)} erfasste Anfragen × Ø {euro(data.avgJobValueCents)} Auftragswert
              </p>
            </div>
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <TrendingUp className="h-8 w-8" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {loading || !data ? (
          Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-[116px] rounded-xl" />)
        ) : (
          <>
            <StatCard label="Anrufe gesamt" value={formatNumber(data.totalCalls)} icon={PhoneCall} accent="primary" />
            <StatCard
              label="Abschlussquote"
              value={formatPercent(data.conversionRate)}
              hint={`${formatNumber(data.qualifiedCalls)} qualifiziert`}
              icon={PhoneIncoming}
              accent="success"
            />
            <StatCard
              label="Termine gebucht"
              value={formatNumber(data.bookedAppointments)}
              hint={`${formatPercent(data.bookingRate)} der Anrufe`}
              icon={CalendarCheck}
              accent="primary"
            />
            <StatCard
              label="Außerhalb der Zeiten"
              value={formatNumber(data.afterHoursCalls)}
              hint={`${formatPercent(data.afterHoursRate)} aller Anrufe`}
              icon={Moon}
              accent="muted"
            />
            <StatCard
              label="Notfälle"
              value={formatNumber(data.emergencyCalls)}
              icon={TriangleAlert}
              accent={data.emergencyCalls > 0 ? 'destructive' : 'muted'}
            />
            <StatCard label="Angebote erstellt" value={formatNumber(data.quotesCreated)} icon={FileText} accent="muted" />
            <StatCard label="Erfasste Leads" value={formatNumber(data.capturedLeads)} icon={PhoneIncoming} accent="success" />
            <StatCard
              label="Gesprächsminuten"
              value={formatNumber(data.totalMinutes)}
              icon={Clock}
              accent="muted"
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Trend */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Anrufe im Zeitverlauf</CardTitle>
          </CardHeader>
          <CardContent>
            {loading || !data ? (
              <Skeleton className="h-48 rounded-lg" />
            ) : (
              <TrendChart data={data.byDay} />
            )}
          </CardContent>
        </Card>

        {/* Disposition breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Ergebnis der Anrufe</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading || !data ? (
              <Skeleton className="h-48 rounded-lg" />
            ) : (
              <DispositionBreakdown byDisposition={data.byDisposition} total={data.totalCalls} />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function TrendChart({ data }: { data: AnalyticsSummary['byDay'] }) {
  if (data.length === 0) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Noch keine Daten im gewählten Zeitraum.</p>;
  }
  const max = Math.max(1, ...data.map((d) => d.calls));
  // Keep the axis readable: show at most ~14 labels.
  const labelEvery = Math.ceil(data.length / 14);

  return (
    <div>
      <div className="flex items-center gap-4 pb-3 text-xs text-muted-foreground">
        <LegendDot className="bg-primary/30" label="Anrufe" />
        <LegendDot className="bg-primary" label="Qualifiziert" />
        <LegendDot className="bg-success" label="Gebucht" />
      </div>
      <div className="flex h-40 items-end gap-px">
        {data.map((d, i) => (
          <div key={d.date} className="group relative flex flex-1 flex-col items-center justify-end gap-0.5">
            <div className="flex w-full flex-col items-center justify-end" style={{ height: '100%' }}>
              <div
                className="w-full max-w-[18px] rounded-t bg-primary/25"
                style={{ height: `${(d.calls / max) * 100}%` }}
                title={`${d.date}: ${d.calls} Anrufe, ${d.qualified} qualifiziert, ${d.booked} gebucht`}
              >
                <div
                  className="w-full bg-primary"
                  style={{ height: d.calls > 0 ? `${(d.qualified / Math.max(1, d.calls)) * 100}%` : '0%' }}
                />
              </div>
            </div>
            {i % labelEvery === 0 ? (
              <span className="absolute -bottom-5 text-[10px] tabular text-muted-foreground">
                {new Date(d.date).getDate()}.
              </span>
            ) : null}
          </div>
        ))}
      </div>
      <div className="h-5" />
    </div>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('h-2.5 w-2.5 rounded-sm', className)} />
      {label}
    </span>
  );
}

function DispositionBreakdown({
  byDisposition,
  total,
}: {
  byDisposition: AnalyticsSummary['byDisposition'];
  total: number;
}) {
  const entries = (Object.keys(DISPOSITION_LABELS) as Array<keyof typeof DISPOSITION_LABELS>).map((key) => ({
    key,
    label: DISPOSITION_LABELS[key],
    tone: DISPOSITION_TONE[key],
    count: byDisposition[key] ?? 0,
  }));
  if (total === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">Noch keine Anrufe im Zeitraum.</p>;
  }
  return (
    <>
      {entries.map((e) => {
        const ratio = total > 0 ? e.count / total : 0;
        return (
          <div key={e.key}>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="text-foreground">{e.label}</span>
              <span className="tabular font-medium text-muted-foreground">
                {formatNumber(e.count)} · {formatPercent(ratio)}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div className={cn('h-full rounded-full', TONE_BAR[e.tone])} style={{ width: `${Math.max(2, ratio * 100)}%` }} />
            </div>
          </div>
        );
      })}
    </>
  );
}
