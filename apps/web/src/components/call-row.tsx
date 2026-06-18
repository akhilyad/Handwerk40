import Link from 'next/link';
import { AlertTriangle, ChevronRight, Phone } from 'lucide-react';
import type { PublicCall } from '@/lib/types';
import { TRADE_LABELS_DE } from '@/lib/labels';
import { formatRelative, formatDuration } from '@/lib/format';
import { cn } from '@/lib/utils';
import { DispositionBadge, UrgencyBadge } from '@/components/badges';

/** A single call rendered as a clickable row — shared by the dashboard and the call log. */
export function CallRow({ call }: { call: PublicCall }) {
  const caller = call.callerName?.trim() || call.callerNumber || 'Unbekannter Anrufer';
  const trade = call.jobType ? TRADE_LABELS_DE[call.jobType] : null;

  return (
    <Link
      href={`/anrufe/${call.id}`}
      className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary/50 sm:gap-4 sm:px-5"
    >
      <div
        className={cn(
          'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
          call.escalated ? 'bg-destructive/10 text-destructive' : 'bg-accent text-primary',
        )}
      >
        {call.escalated ? <AlertTriangle className="h-5 w-5" /> : <Phone className="h-5 w-5" />}
        {!call.handled ? (
          <span
            className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-card"
            aria-label="Nicht erledigt"
          />
        ) : null}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className={cn('truncate text-sm', call.handled ? 'font-medium text-foreground' : 'font-semibold text-foreground')}>
            {caller}
          </p>
          {trade ? <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">· {trade}</span> : null}
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {call.problemDescription?.trim() || 'Keine Beschreibung erfasst'}
        </p>
      </div>

      <div className="hidden shrink-0 sm:block">
        <UrgencyBadge value={call.urgency} />
      </div>
      <div className="hidden shrink-0 lg:block">
        <DispositionBadge value={call.disposition} />
      </div>

      <div className="shrink-0 text-right">
        <p className="text-xs font-medium text-foreground">{formatRelative(call.startedAt)}</p>
        <p className="tabular text-xs text-muted-foreground">{formatDuration(call.durationSeconds)}</p>
      </div>

      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}
