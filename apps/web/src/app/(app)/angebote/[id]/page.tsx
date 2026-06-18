'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Check, Download, PhoneCall, Send, X } from 'lucide-react';
import { lineTotalCents, planHasFeature } from '@handwerk40/shared';
import type { QuoteStatus } from '@handwerk40/shared';
import { useAuth } from '@/lib/auth';
import { api, apiPath, errorMessage } from '@/lib/api';
import { useResource } from '@/lib/use-api';
import type { PublicQuote } from '@/lib/types';
import { euro, formatAddress, formatDate } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert } from '@/components/ui/alert';
import { QuoteStatusBadge } from '@/components/badges';
import { FeatureLocked } from '@/components/feature-lock';

interface QuoteDetail {
  quote: PublicQuote;
  pdfUrl: string | null;
}

export default function QuoteDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { tenant } = useAuth();
  const toast = useToast();
  const allowed = tenant ? planHasFeature(tenant.tier, 'QUOTE_MODULE') : false;

  const { data, loading, error, setData } = useResource<QuoteDetail>(
    () => api.get<QuoteDetail>(`/quotes/${id}`),
    [id, allowed],
  );
  const [saving, setSaving] = useState<QuoteStatus | null>(null);

  const quote = data?.quote;

  async function setStatus(status: QuoteStatus) {
    if (saving) return;
    setSaving(status);
    try {
      const res = await api.patch<{ quote: PublicQuote }>(`/quotes/${id}/status`, { status });
      setData(data ? { ...data, quote: res.quote } : data);
      toast.success('Status aktualisiert.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(null);
    }
  }

  if (!allowed) {
    return (
      <div className="space-y-6">
        <PageHeader title="Angebot" />
        <FeatureLocked
          title="Das Angebots-Modul ist ab dem Tarif „Wachstum“ verfügbar"
          description="Erstellen und verwalten Sie DIN-konforme Angebote direkt aus Ihren Anfragen."
        />
      </div>
    );
  }

  // Prefer the freshly signed link; fall back to the authenticated redirect route.
  const pdfHref = data?.pdfUrl ?? (quote ? apiPath(`/quotes/${quote.id}/pdf`) : '#');

  return (
    <div className="space-y-6">
      <Link
        href="/angebote"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Zurück zu den Angeboten
      </Link>

      {error ? (
        <Alert tone="destructive" title="Angebot konnte nicht geladen werden">
          {error}
        </Alert>
      ) : null}

      {loading || !quote ? (
        <div className="space-y-6">
          <Skeleton className="h-9 w-72 rounded" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : (
        <>
          <PageHeader
            title={quote.quoteNumber}
            description={`Erstellt am ${formatDate(quote.createdAt)}`}
            actions={
              <a
                href={pdfHref}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ variant: 'outline' }))}
              >
                <Download className="h-4 w-4" />
                PDF öffnen
              </a>
            }
          />

          <div className="flex flex-wrap items-center gap-2">
            <QuoteStatusBadge value={quote.status} />
            {quote.sentAt ? <span className="text-sm text-muted-foreground">Versendet am {formatDate(quote.sentAt)}</span> : null}
          </div>

          {/* Status actions */}
          <StatusActions status={quote.status} saving={saving} onChange={setStatus} />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Positionen</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                          <th className="px-5 py-2 font-medium">Bezeichnung</th>
                          <th className="px-3 py-2 text-right font-medium">Menge</th>
                          <th className="px-3 py-2 text-right font-medium">Einzelpreis</th>
                          <th className="px-5 py-2 text-right font-medium">Summe</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {quote.lineItems.map((li, i) => (
                          <tr key={i}>
                            <td className="px-5 py-2.5 text-foreground">{li.description}</td>
                            <td className="tabular px-3 py-2.5 text-right text-muted-foreground">
                              {li.qty} {li.unit}
                            </td>
                            <td className="tabular px-3 py-2.5 text-right text-muted-foreground">{euro(li.unit_price_cents)}</td>
                            <td className="tabular px-5 py-2.5 text-right font-medium text-foreground">
                              {euro(lineTotalCents(li))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="space-y-2 border-t border-border px-5 py-4">
                    <SummaryRow label="Zwischensumme (netto)" value={euro(quote.subtotalCents)} />
                    <SummaryRow label="zzgl. 19 % MwSt." value={euro(quote.mwstCents)} />
                    <SummaryRow label="Gesamtbetrag" value={euro(quote.totalCents)} strong />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Leistungsbeschreibung</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{quote.jobDescription}</p>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Kunde</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <p className="text-sm font-medium text-foreground">{quote.customerName}</p>
                  <p className="text-sm text-muted-foreground">{formatAddress(quote.customerAddress)}</p>
                </CardContent>
              </Card>

              {quote.callId ? (
                <Card>
                  <CardContent className="p-5">
                    <p className="text-sm font-semibold text-foreground">Ursprung</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">Dieses Angebot stammt aus einem Anruf.</p>
                    <Link
                      href={`/anrufe/${quote.callId}`}
                      className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3 w-full')}
                    >
                      <PhoneCall className="h-4 w-4" />
                      Zum Anruf
                    </Link>
                  </CardContent>
                </Card>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatusActions({
  status,
  saving,
  onChange,
}: {
  status: QuoteStatus;
  saving: QuoteStatus | null;
  onChange: (s: QuoteStatus) => void;
}) {
  if (status === 'DRAFT') {
    return (
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => onChange('SENT')} loading={saving === 'SENT'}>
          <Send className="h-4 w-4" />
          Als versendet markieren
        </Button>
      </div>
    );
  }
  if (status === 'SENT') {
    return (
      <div className="flex flex-wrap gap-2">
        <Button variant="success" onClick={() => onChange('ACCEPTED')} loading={saving === 'ACCEPTED'}>
          <Check className="h-4 w-4" />
          Angenommen
        </Button>
        <Button variant="outline" onClick={() => onChange('DECLINED')} loading={saving === 'DECLINED'}>
          <X className="h-4 w-4" />
          Abgelehnt
        </Button>
      </div>
    );
  }
  return null;
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={cn('text-sm', strong ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{label}</span>
      <span className={cn('tabular', strong ? 'text-lg font-bold text-foreground' : 'text-sm font-medium text-foreground')}>
        {value}
      </span>
    </div>
  );
}
