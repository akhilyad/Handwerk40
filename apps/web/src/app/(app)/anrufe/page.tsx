'use client';

import { useMemo, useState } from 'react';
import { PhoneCall, SlidersHorizontal } from 'lucide-react';
import { TRADE_TYPES, URGENCY_LEVELS } from '@handwerk40/shared';
import { api } from '@/lib/api';
import { useResource } from '@/lib/use-api';
import type { CallListResponse } from '@/lib/types';
import { TRADE_LABELS_DE, URGENCY_LABELS } from '@/lib/labels';
import { formatNumber } from '@/lib/format';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { Alert } from '@/components/ui/alert';
import { CallRow } from '@/components/call-row';

const PAGE_SIZE = 20;
type HandledFilter = 'all' | 'open' | 'done';

export default function CallsPage() {
  const [page, setPage] = useState(1);
  const [jobType, setJobType] = useState('');
  const [urgency, setUrgency] = useState('');
  const [handled, setHandled] = useState<HandledFilter>('all');

  const { data, loading, error } = useResource<CallListResponse>(
    () =>
      api.get<CallListResponse>('/calls/', {
        page,
        page_size: PAGE_SIZE,
        job_type: jobType || undefined,
        urgency: urgency || undefined,
        handled: handled === 'all' ? undefined : handled === 'done',
      }),
    [page, jobType, urgency, handled],
  );

  const totalPages = useMemo(
    () => (data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1),
    [data],
  );

  function resetTo(setter: (v: string) => void) {
    return (value: string) => {
      setter(value);
      setPage(1);
    };
  }

  const hasFilters = jobType !== '' || urgency !== '' || handled !== 'all';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Anrufe"
        description={data ? `${formatNumber(data.total)} Anrufe insgesamt` : 'Alle angenommenen Anrufe Ihres KI-Empfangs.'}
      />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground sm:hidden">
            <SlidersHorizontal className="h-4 w-4" />
            Filter
          </div>
          <FilterSelect
            label="Status"
            value={handled}
            onChange={(v) => {
              setHandled(v as HandledFilter);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'Alle' },
              { value: 'open', label: 'Offen' },
              { value: 'done', label: 'Erledigt' },
            ]}
          />
          <FilterSelect
            label="Gewerk"
            value={jobType}
            onChange={resetTo(setJobType)}
            options={[{ value: '', label: 'Alle Gewerke' }, ...TRADE_TYPES.map((t) => ({ value: t, label: TRADE_LABELS_DE[t] }))]}
          />
          <FilterSelect
            label="Dringlichkeit"
            value={urgency}
            onChange={resetTo(setUrgency)}
            options={[{ value: '', label: 'Alle' }, ...URGENCY_LEVELS.map((u) => ({ value: u, label: URGENCY_LABELS[u] }))]}
          />
          {hasFilters ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setJobType('');
                setUrgency('');
                setHandled('all');
                setPage(1);
              }}
              className="sm:mb-0.5"
            >
              Zurücksetzen
            </Button>
          ) : null}
        </CardContent>
      </Card>

      {error ? (
        <Alert tone="destructive" title="Anrufe konnten nicht geladen werden">
          {error}
        </Alert>
      ) : null}

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="space-y-px p-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={PhoneCall}
                title={hasFilters ? 'Keine Anrufe für diese Filter' : 'Noch keine Anrufe'}
                description={
                  hasFilters
                    ? 'Passen Sie die Filter an, um andere Anrufe zu sehen.'
                    : 'Sobald Ihr KI-Empfang Anrufe annimmt, erscheinen sie hier.'
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {data.items.map((call) => (
                <CallRow key={call.id} call={call} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {data && totalPages > 1 ? (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Seite {data.page} von {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
            >
              Zurück
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
            >
              Weiter
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex flex-1 flex-col gap-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
}
