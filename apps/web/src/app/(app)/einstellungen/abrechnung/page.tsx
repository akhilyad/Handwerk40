'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Check, CreditCard, ExternalLink } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { api, errorMessage } from '@/lib/api';
import { useResource } from '@/lib/use-api';
import type { BillingOverview, PlanCatalog, PlanCatalogEntry } from '@/lib/types';
import { FEATURE_LABELS, SUBSCRIPTION_STATUS_LABELS } from '@/lib/labels';
import { euro, formatNumber } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert } from '@/components/ui/alert';
import { Spinner } from '@/components/ui/spinner';
import { SubscriptionStatusBadge } from '@/components/badges';
import { SettingsTabs } from '@/components/settings-tabs';

interface BillingData {
  overview: BillingOverview;
  catalog: PlanCatalog;
}

export default function BillingPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Einstellungen" description="Verwalten Sie Ihren KI-Empfang, Abrechnung und Datenschutz." />
      <SettingsTabs />
      <Suspense fallback={<Spinner className="mx-auto my-12" />}>
        <Billing />
      </Suspense>
    </div>
  );
}

function Billing() {
  const { tenant } = useAuth();
  const toast = useToast();
  const params = useSearchParams();
  const router = useRouter();

  const { data, loading, error } = useResource<BillingData>(async () => {
    const [overview, catalog] = await Promise.all([
      api.get<BillingOverview>('/billing/overview'),
      api.get<PlanCatalog>('/billing/plans'),
    ]);
    return { overview, catalog };
  });

  const [checkingOut, setCheckingOut] = useState<string | null>(null);
  const [portalBusy, setPortalBusy] = useState(false);

  // Handle Stripe Checkout return (?checkout=success|cancel) once.
  const checkoutParam = params.get('checkout');
  useEffect(() => {
    if (!checkoutParam) return;
    if (checkoutParam === 'success') toast.success('Vielen Dank! Ihr Tarif wird aktiviert.');
    else if (checkoutParam === 'cancel') toast.info('Vorgang abgebrochen.');
    router.replace('/einstellungen/abrechnung');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutParam]);

  async function checkout(tier: string) {
    if (checkingOut) return;
    setCheckingOut(tier);
    try {
      const { url } = await api.post<{ url: string; sessionId: string }>('/billing/checkout', { tier });
      window.location.href = url;
    } catch (err) {
      toast.error(errorMessage(err));
      setCheckingOut(null);
    }
  }

  async function openPortal() {
    if (portalBusy) return;
    setPortalBusy(true);
    try {
      const { url } = await api.post<{ url: string }>('/billing/portal', {});
      window.location.href = url;
    } catch (err) {
      toast.error(errorMessage(err));
      setPortalBusy(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 rounded-xl" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-96 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert tone="destructive" title="Abrechnungsdaten konnten nicht geladen werden">
        {error}
      </Alert>
    );
  }

  const { overview, catalog } = data;
  const currentTier = tenant?.tier ?? overview.tier;
  const overRatio = overview.includedMinutes > 0 ? overview.minutesUsed / overview.includedMinutes : 0;

  return (
    <div className="space-y-6">
      {overview.status === 'PAST_DUE' ? (
        <Alert tone="destructive" title="Zahlung überfällig">
          Ihre letzte Zahlung ist fehlgeschlagen. Bitte aktualisieren Sie Ihre Zahlungsdaten, um den Dienst weiter zu nutzen.
        </Alert>
      ) : null}

      {/* Current plan + usage */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Aktueller Tarif</CardTitle>
          <SubscriptionStatusBadge value={overview.status} />
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-2xl font-bold text-foreground">{overview.planName}</p>
              <p className="text-sm text-muted-foreground">
                {euro(overview.monthlyCents)} / Monat · Status: {SUBSCRIPTION_STATUS_LABELS[overview.status]}
              </p>
            </div>
            <Button variant="outline" onClick={openPortal} loading={portalBusy}>
              <CreditCard className="h-4 w-4" />
              Zahlung & Rechnungen
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Inklusivminuten diesen Monat</span>
              <span className="tabular font-medium text-foreground">
                {formatNumber(overview.minutesUsed)} / {overview.includedMinutes > 0 ? formatNumber(overview.includedMinutes) : '∞'}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className={cn('h-full rounded-full', overRatio > 1 ? 'bg-destructive' : 'bg-primary')}
                style={{ width: `${Math.min(100, Math.max(2, overRatio * 100))}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
              <span>{formatNumber(overview.callsCount)} Anrufe abgerechnet</span>
              {overview.overageCents > 0 ? (
                <span className="font-medium text-destructive">Mehrverbrauch: {euro(overview.overageCents)}</span>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Plan catalogue */}
      <div>
        <h2 className="mb-3 text-lg font-semibold text-foreground">Tarife</h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          {catalog.plans.map((plan) => (
            <PlanCard
              key={plan.tier}
              plan={plan}
              current={plan.tier === currentTier}
              loading={checkingOut === plan.tier}
              disabled={Boolean(checkingOut)}
              onSelect={() => checkout(plan.tier)}
            />
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Alle Preise zzgl. MwSt. {formatNumber(catalog.trialDays)} Tage kostenlos testen. Monatlich kündbar.
        </p>
      </div>
    </div>
  );
}

function PlanCard({
  plan,
  current,
  loading,
  disabled,
  onSelect,
}: {
  plan: PlanCatalogEntry;
  current: boolean;
  loading: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const highlight = plan.tier === 'GROWTH';
  return (
    <Card className={cn('relative flex flex-col', current ? 'border-primary ring-1 ring-primary' : highlight ? 'border-primary/40' : '')}>
      {highlight && !current ? (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
          Beliebt
        </span>
      ) : null}
      <CardHeader>
        <CardTitle className="text-base">{plan.name}</CardTitle>
        <div className="mt-1">
          <span className="text-2xl font-bold text-foreground">{plan.monthlyLabel}</span>
          <span className="text-sm text-muted-foreground"> / Monat</span>
        </div>
        <p className="text-xs text-muted-foreground">oder {plan.annualMonthlyEquivLabel}/Mon. jährlich</p>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <p className="text-sm text-muted-foreground">
          {plan.includedMinutes > 0 ? `${formatNumber(plan.includedMinutes)} Inklusivminuten` : 'Unbegrenzte Minuten'}
          {plan.concurrentCalls ? ` · ${plan.concurrentCalls} parallele Anrufe` : ''}
        </p>
        <ul className="mt-4 flex-1 space-y-2">
          {plan.features.map((f) => (
            <li key={f} className="flex items-start gap-2 text-sm text-foreground">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              <span>{FEATURE_LABELS[f]}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5">
          {current ? (
            <Button variant="outline" className="w-full" disabled>
              Aktueller Tarif
            </Button>
          ) : (
            <Button
              variant={highlight ? 'primary' : 'outline'}
              className="w-full"
              onClick={onSelect}
              loading={loading}
              disabled={disabled}
            >
              {plan.name} wählen
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
