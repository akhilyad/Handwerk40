'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { computeQuoteTotals, lineTotalCents, planHasFeature } from '@handwerk40/shared';
import { useAuth } from '@/lib/auth';
import { api, errorMessage } from '@/lib/api';
import type { CallDetailResponse, PublicQuote } from '@/lib/types';
import { euro, parseEuroToCents } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button, buttonVariants } from '@/components/ui/button';
import { FeatureLocked } from '@/components/feature-lock';
import { LoadingState } from '@/components/ui/spinner';

interface LineRow {
  description: string;
  qty: string;
  unit: string;
  price: string; // euros, as typed
}

const EMPTY_ROW: LineRow = { description: '', qty: '1', unit: 'Stk.', price: '' };

function rowCents(row: LineRow): number {
  const qty = Number.parseFloat(row.qty.replace(',', '.'));
  return lineTotalCents({ qty: Number.isFinite(qty) ? qty : 0, unit_price_cents: parseEuroToCents(row.price) });
}

export default function NewQuotePage() {
  return (
    <Suspense fallback={<LoadingState label="Wird geladen …" />}>
      <NewQuoteForm />
    </Suspense>
  );
}

function NewQuoteForm() {
  const { tenant } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const params = useSearchParams();
  const callId = params.get('call_id');

  const allowed = tenant ? planHasFeature(tenant.tier, 'QUOTE_MODULE') : false;

  const [customerName, setCustomerName] = useState('');
  const [street, setStreet] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [plz, setPlz] = useState('');
  const [city, setCity] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [rows, setRows] = useState<LineRow[]>([{ ...EMPTY_ROW }]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const prefilled = useRef(false);

  // Prefill from the originating call (customer, address, problem) — once.
  useEffect(() => {
    if (!callId || prefilled.current || !allowed) return;
    prefilled.current = true;
    void (async () => {
      try {
        const { call } = await api.get<CallDetailResponse>(`/calls/${callId}`);
        if (call.callerName) setCustomerName(call.callerName);
        if (call.address) {
          setStreet(call.address.street ?? '');
          setHouseNumber(call.address.house_number ?? '');
          setPlz(call.address.plz ?? '');
          setCity(call.address.city ?? '');
        }
        if (call.problemDescription) setJobDescription(call.problemDescription);
      } catch {
        /* prefill is best-effort */
      }
    })();
  }, [callId, allowed]);

  if (!allowed) {
    return (
      <div className="space-y-6">
        <PageHeader title="Neues Angebot" />
        <FeatureLocked
          title="Das Angebots-Modul ist ab dem Tarif „Wachstum“ verfügbar"
          description="Erstellen Sie rechtssichere, DIN-konforme Angebote direkt aus einer Anfrage."
        />
      </div>
    );
  }

  const totals = computeQuoteTotals(
    rows.map((r) => ({ qty: Number.parseFloat(r.qty.replace(',', '.')) || 0, unit_price_cents: parseEuroToCents(r.price) })),
  );

  function updateRow(index: number, patch: Partial<LineRow>) {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }
  function addRow() {
    setRows((prev) => [...prev, { ...EMPTY_ROW }]);
  }
  function removeRow(index: number) {
    setRows((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (customerName.trim().length < 1) next.customerName = 'Bitte Kundennamen angeben.';
    if (jobDescription.trim().length < 1) next.jobDescription = 'Bitte Leistung beschreiben.';
    if (plz && !/^\d{5}$/u.test(plz)) next.plz = 'PLZ muss 5 Ziffern haben.';
    const validRows = rows.filter((r) => r.description.trim().length > 0);
    if (validRows.length === 0) next.rows = 'Mindestens eine Position mit Bezeichnung ist erforderlich.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit() {
    if (submitting) return;
    if (!validate()) return;
    setSubmitting(true);
    try {
      const lineItems = rows
        .filter((r) => r.description.trim().length > 0)
        .map((r) => ({
          description: r.description.trim(),
          qty: Number.parseFloat(r.qty.replace(',', '.')) || 0,
          unit: r.unit.trim() || 'Stk.',
          unit_price_cents: parseEuroToCents(r.price),
        }));
      const body = {
        ...(callId ? { call_id: callId } : {}),
        customer_name: customerName.trim(),
        customer_address: {
          street: street.trim() || null,
          house_number: houseNumber.trim() || null,
          city: city.trim() || null,
          plz: plz.trim() || null,
        },
        job_description: jobDescription.trim(),
        line_items: lineItems,
      };
      const { quote } = await api.post<{ quote: PublicQuote; pdfUrl: string | null }>('/quotes/', body);
      toast.success('Angebot erstellt.', quote.quoteNumber);
      router.replace(`/angebote/${quote.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href="/angebote"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Zurück zu den Angeboten
      </Link>

      <PageHeader title="Neues Angebot" description="Alle Angaben erscheinen auf dem fertigen PDF." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Customer */}
          <Card>
            <CardHeader>
              <CardTitle>Kunde</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Field label="Name / Firma" required error={errors.customerName}>
                <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Max Mustermann" />
              </Field>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_120px]">
                <Field label="Straße">
                  <Input value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Musterstraße" />
                </Field>
                <Field label="Nr.">
                  <Input value={houseNumber} onChange={(e) => setHouseNumber(e.target.value)} placeholder="12a" />
                </Field>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[120px_1fr]">
                <Field label="PLZ" error={errors.plz}>
                  <Input value={plz} onChange={(e) => setPlz(e.target.value)} placeholder="80331" inputMode="numeric" maxLength={5} />
                </Field>
                <Field label="Ort">
                  <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="München" />
                </Field>
              </div>
            </CardContent>
          </Card>

          {/* Job + line items */}
          <Card>
            <CardHeader>
              <CardTitle>Leistung</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <Field label="Beschreibung der Arbeiten" required error={errors.jobDescription}>
                <Textarea
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="z. B. Austausch der defekten Mischbatterie im Bad, inkl. Material."
                />
              </Field>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">Positionen</span>
                </div>
                {errors.rows ? <p className="mb-2 text-sm text-destructive">{errors.rows}</p> : null}

                <div className="space-y-2">
                  {/* header (desktop) */}
                  <div className="hidden gap-2 px-1 text-xs font-medium text-muted-foreground sm:grid sm:grid-cols-[1fr_70px_70px_110px_90px_32px]">
                    <span>Bezeichnung</span>
                    <span>Menge</span>
                    <span>Einheit</span>
                    <span>Einzelpreis</span>
                    <span className="text-right">Summe</span>
                    <span />
                  </div>
                  {rows.map((row, i) => (
                    <div
                      key={i}
                      className="grid grid-cols-2 gap-2 rounded-lg border border-border p-2 sm:grid-cols-[1fr_70px_70px_110px_90px_32px] sm:items-center sm:border-0 sm:p-0"
                    >
                      <Input
                        className="col-span-2 sm:col-span-1"
                        value={row.description}
                        onChange={(e) => updateRow(i, { description: e.target.value })}
                        placeholder="Bezeichnung"
                      />
                      <Input
                        value={row.qty}
                        onChange={(e) => updateRow(i, { qty: e.target.value })}
                        inputMode="decimal"
                        aria-label="Menge"
                      />
                      <Input value={row.unit} onChange={(e) => updateRow(i, { unit: e.target.value })} aria-label="Einheit" />
                      <Input
                        value={row.price}
                        onChange={(e) => updateRow(i, { price: e.target.value })}
                        inputMode="decimal"
                        placeholder="0,00"
                        aria-label="Einzelpreis in Euro"
                      />
                      <span className="tabular self-center text-right text-sm font-medium text-foreground">
                        {euro(rowCents(row))}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeRow(i)}
                        disabled={rows.length === 1}
                        className="flex h-9 w-9 items-center justify-center justify-self-end rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive disabled:opacity-30"
                        aria-label="Position entfernen"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <Button variant="ghost" size="sm" onClick={addRow} className="mt-2">
                  <Plus className="h-4 w-4" />
                  Position hinzufügen
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Summary */}
        <div className="space-y-6">
          <Card className="lg:sticky lg:top-6">
            <CardHeader>
              <CardTitle>Zusammenfassung</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <SummaryRow label="Zwischensumme (netto)" value={euro(totals.subtotalCents)} />
              <SummaryRow label="zzgl. 19 % MwSt." value={euro(totals.mwstCents)} />
              <div className="border-t border-border pt-3">
                <SummaryRow label="Gesamtbetrag" value={euro(totals.totalCents)} strong />
              </div>
              <Button variant="primary" className="mt-2 w-full" onClick={submit} loading={submitting}>
                Angebot erstellen
              </Button>
              <Link
                href="/angebote"
                className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'w-full')}
              >
                Abbrechen
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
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
