'use client';

import Link from 'next/link';
import { ChevronRight, FileText, Plus } from 'lucide-react';
import { planHasFeature } from '@handwerk40/shared';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { useResource } from '@/lib/use-api';
import type { PublicQuote } from '@/lib/types';
import { euro, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Alert } from '@/components/ui/alert';
import { QuoteStatusBadge } from '@/components/badges';
import { FeatureLocked } from '@/components/feature-lock';

export default function QuotesPage() {
  const { tenant } = useAuth();
  const allowed = tenant ? planHasFeature(tenant.tier, 'QUOTE_MODULE') : false;

  const { data, loading, error } = useResource<{ items: PublicQuote[] }>(
    () => api.get<{ items: PublicQuote[] }>('/quotes/'),
    [allowed],
  );

  if (!allowed) {
    return (
      <div className="space-y-6">
        <PageHeader title="Angebote" description="DIN-konforme Angebote in Minuten." />
        <FeatureLocked
          title="Das Angebots-Modul ist ab dem Tarif „Wachstum“ verfügbar"
          description="Erstellen Sie rechtssichere, DIN-konforme Angebote direkt aus einer Anfrage — inklusive MwSt-Ausweis und PDF zum Versenden."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Angebote"
        description="DIN-konforme Angebote, direkt aus Ihren Anfragen."
        actions={
          <Link href="/angebote/neu" className={cn(buttonVariants({ variant: 'primary' }))}>
            <Plus className="h-4 w-4" />
            Neues Angebot
          </Link>
        }
      />

      {error ? (
        <Alert tone="destructive" title="Angebote konnten nicht geladen werden">
          {error}
        </Alert>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-px p-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={FileText}
                title="Noch keine Angebote"
                description="Erstellen Sie Ihr erstes Angebot — am schnellsten direkt aus einer Anfrage."
                action={
                  <Link href="/angebote/neu" className={cn(buttonVariants({ variant: 'primary', size: 'sm' }))}>
                    <Plus className="h-4 w-4" />
                    Neues Angebot
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {data.items.map((q) => (
                <Link
                  key={q.id}
                  href={`/angebote/${q.id}`}
                  className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-secondary/50 sm:px-5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">{q.customerName}</p>
                      <span className="tabular hidden shrink-0 text-xs text-muted-foreground sm:inline">
                        · {q.quoteNumber}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{q.jobDescription}</p>
                  </div>
                  <div className="hidden shrink-0 sm:block">
                    <QuoteStatusBadge value={q.status} />
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular text-sm font-semibold text-foreground">{euro(q.totalCents)}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(q.createdAt)}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
