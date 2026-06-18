'use client';

import { useState } from 'react';
import { Database, FileDown, Lock, Server, ShieldCheck, Trash2 } from 'lucide-react';
import { RETENTION_OPTIONS_DAYS } from '@handwerk40/shared';
import { api, downloadAuthed, errorMessage } from '@/lib/api';
import { useResource } from '@/lib/use-api';
import type { ComplianceOverview, ErasureRecord } from '@/lib/types';
import { formatDate, formatDateTime, formatNumber } from '@/lib/format';
import { useToast } from '@/lib/toast';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { SettingsTabs } from '@/components/settings-tabs';

interface ComplianceData {
  overview: ComplianceOverview;
  erasures: ErasureRecord[];
}

const RETENTION_LABELS: Record<number, string> = {
  7: '7 Tage (Minimum)',
  14: '14 Tage',
  30: '30 Tage (empfohlen)',
  90: '90 Tage (Maximum für Aufzeichnungen)',
};

export default function PrivacyPage() {
  const toast = useToast();
  const { data, loading, error, setData } = useResource<ComplianceData>(async () => {
    const [overview, erasures] = await Promise.all([
      api.get<ComplianceOverview>('/compliance/overview'),
      api.get<{ items: ErasureRecord[] }>('/compliance/erasures'),
    ]);
    return { overview, erasures: erasures.items };
  });

  const [retention, setRetention] = useState<number | null>(null);
  const [savingRetention, setSavingRetention] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [callerNumber, setCallerNumber] = useState('');
  const [erasing, setErasing] = useState(false);

  const overview = data?.overview;
  const retentionValue = retention ?? overview?.retentionDays ?? 30;

  async function saveRetention() {
    if (!data || savingRetention) return;
    setSavingRetention(true);
    try {
      const { retentionDays } = await api.patch<{ retentionDays: number }>('/compliance/retention', {
        days: retentionValue,
      });
      setData({ ...data, overview: { ...data.overview, retentionDays } });
      setRetention(null);
      toast.success(`Speicherdauer auf ${retentionDays} Tage gesetzt.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingRetention(false);
    }
  }

  async function exportData() {
    setExporting(true);
    try {
      await downloadAuthed('/compliance/export', 'handwerk40-datenexport.json');
      toast.success('Export gestartet.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  async function requestErasure() {
    if (erasing) return;
    const number = callerNumber.trim();
    if (number.length < 3) {
      toast.error('Bitte eine gültige Rufnummer angeben.');
      return;
    }
    setErasing(true);
    try {
      const result = await api.post<ErasureRecord>('/compliance/erasure', { caller_number: number });
      toast.success(`${formatNumber(result.recordsDeleted)} Datensätze gelöscht.`, number);
      setCallerNumber('');
      if (data) {
        const refreshed = await api.get<{ items: ErasureRecord[] }>('/compliance/erasures');
        setData({ ...data, erasures: refreshed.items });
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setErasing(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Einstellungen" description="Verwalten Sie Ihren KI-Empfang, Abrechnung und Datenschutz." />
      <SettingsTabs />

      {error ? (
        <Alert tone="destructive" title="Datenschutz-Informationen konnten nicht geladen werden">
          {error}
        </Alert>
      ) : null}

      {loading || !overview ? (
        <div className="space-y-6">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : (
        <>
          {/* Posture */}
          <Card>
            <CardHeader>
              <CardTitle>Datenschutz-Überblick</CardTitle>
              <CardDescription>DSGVO- und TKG-konforme Verarbeitung — Stand jederzeit einsehbar.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <PostureItem icon={Server} label="Datenstandort" value={overview.dataResidency} ok />
              <PostureItem icon={Lock} label="Verschlüsselung (Speicher)" value={overview.encryptionAtRest} ok />
              <PostureItem icon={Lock} label="Verschlüsselung (Übertragung)" value={overview.encryptionInTransit} ok />
              <PostureItem
                icon={ShieldCheck}
                label="TKG-Hinweis am Anrufbeginn"
                value={overview.tkgDisclosure ? 'Aktiv — Anrufer werden über Aufzeichnung & KI informiert' : 'Nicht aktiv'}
                ok={overview.tkgDisclosure}
              />
            </CardContent>
          </Card>

          {/* AVV */}
          <Card>
            <CardHeader>
              <CardTitle>Auftragsverarbeitungsvertrag (AVV)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                {overview.avvAccepted ? (
                  <Badge tone="success" dot>
                    Akzeptiert
                  </Badge>
                ) : (
                  <Badge tone="destructive" dot>
                    Ausstehend
                  </Badge>
                )}
                <span className="text-sm text-muted-foreground">
                  Version {overview.avvVersionAccepted ?? '—'}
                  {overview.avvAcceptedAt ? ` · akzeptiert am ${formatDate(overview.avvAcceptedAt)}` : ''}
                </span>
              </div>
              {overview.avvOutdated ? (
                <Alert tone="warning" title="Neue AVV-Version verfügbar">
                  Es liegt eine aktualisierte Fassung (Version {overview.avvVersionCurrent}) vor. Bitte kontaktieren Sie den
                  Support, um die neue Fassung zu bestätigen.
                </Alert>
              ) : null}

              <div>
                <p className="mb-2 text-sm font-medium text-foreground">Eingesetzte Sub-Auftragsverarbeiter</p>
                <div className="divide-y divide-border rounded-lg border border-border">
                  {overview.subProcessors.map((sp) => (
                    <div key={sp.name} className="flex items-center justify-between gap-4 px-4 py-2.5">
                      <div>
                        <p className="text-sm font-medium text-foreground">{sp.name}</p>
                        <p className="text-xs text-muted-foreground">{sp.purpose}</p>
                      </div>
                      {sp.dpa ? (
                        <Badge tone="success">AVV vorhanden</Badge>
                      ) : (
                        <Badge tone="neutral">—</Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Retention */}
          <Card>
            <CardHeader>
              <CardTitle>Speicherdauer</CardTitle>
              <CardDescription>
                Anrufdaten und Aufzeichnungen werden nach Ablauf automatisch und unwiderruflich gelöscht.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <Field label="Aufbewahrung" className="flex-1">
                <Select value={String(retentionValue)} onChange={(e) => setRetention(Number(e.target.value))}>
                  {RETENTION_OPTIONS_DAYS.map((d) => (
                    <option key={d} value={d}>
                      {RETENTION_LABELS[d] ?? `${d} Tage`}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button
                variant="primary"
                onClick={saveRetention}
                loading={savingRetention}
                disabled={retentionValue === overview.retentionDays}
              >
                Speichern
              </Button>
            </CardContent>
          </Card>

          {/* Export */}
          <Card>
            <CardHeader>
              <CardTitle>Datenexport</CardTitle>
              <CardDescription>Vollständiger Export aller gespeicherten Daten (DSGVO Art. 20) als JSON.</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" onClick={exportData} loading={exporting}>
                <FileDown className="h-4 w-4" />
                Daten exportieren
              </Button>
            </CardContent>
          </Card>

          {/* Erasure */}
          <Card>
            <CardHeader>
              <CardTitle>Löschauftrag</CardTitle>
              <CardDescription>
                Recht auf Löschung (DSGVO Art. 17). Löscht alle Anrufe und Aufzeichnungen einer Rufnummer unwiderruflich.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field label="Rufnummer des Anrufers" className="flex-1">
                  <Input
                    value={callerNumber}
                    onChange={(e) => setCallerNumber(e.target.value)}
                    placeholder="+49 170 1234567"
                    inputMode="tel"
                  />
                </Field>
                <Button variant="destructive" onClick={requestErasure} loading={erasing}>
                  <Trash2 className="h-4 w-4" />
                  Daten löschen
                </Button>
              </div>

              {data && data.erasures.length > 0 ? (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <Database className="h-4 w-4 text-muted-foreground" />
                    Bisherige Löschaufträge
                  </p>
                  <div className="divide-y divide-border rounded-lg border border-border">
                    {data.erasures.map((er) => (
                      <div key={er.id} className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
                        <div>
                          <p className="font-medium text-foreground">{er.callerNumber}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(er.requestedAt)} · {formatNumber(er.recordsDeleted)} Datensätze
                          </p>
                        </div>
                        {er.fulfilledAt ? (
                          <Badge tone="success">Erledigt</Badge>
                        ) : (
                          <Badge tone="warning">In Bearbeitung</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function PostureItem({
  icon: Icon,
  label,
  value,
  ok,
}: {
  icon: typeof Server;
  label: string;
  value: string;
  ok?: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border p-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          {label}
          {ok ? <span className="h-1.5 w-1.5 rounded-full bg-success" /> : null}
        </p>
        <p className="text-sm text-muted-foreground">{value}</p>
      </div>
    </div>
  );
}
