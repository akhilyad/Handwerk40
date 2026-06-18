import type { Disposition, QuoteStatus, SubscriptionStatus, Urgency } from '@handwerk40/shared';
import { Badge } from '@/components/ui/badge';
import {
  DISPOSITION_LABELS,
  DISPOSITION_TONE,
  QUOTE_STATUS_LABELS,
  QUOTE_STATUS_TONE,
  SUBSCRIPTION_STATUS_LABELS,
  SUBSCRIPTION_STATUS_TONE,
  URGENCY_BADGE,
  URGENCY_TONE,
} from '@/lib/labels';

export function DispositionBadge({ value }: { value: Disposition | null }) {
  if (!value) return <Badge tone="neutral">—</Badge>;
  return (
    <Badge tone={DISPOSITION_TONE[value]} dot>
      {DISPOSITION_LABELS[value]}
    </Badge>
  );
}

export function UrgencyBadge({ value }: { value: Urgency | null }) {
  if (!value) return <Badge tone="neutral">—</Badge>;
  const meta = URGENCY_BADGE[value];
  return (
    <Badge tone={URGENCY_TONE[value]}>
      <span aria-hidden>{meta.emoji}</span>
      {meta.label}
    </Badge>
  );
}

export function QuoteStatusBadge({ value }: { value: QuoteStatus }) {
  return <Badge tone={QUOTE_STATUS_TONE[value] ?? 'neutral'}>{QUOTE_STATUS_LABELS[value] ?? value}</Badge>;
}

export function SubscriptionStatusBadge({ value }: { value: SubscriptionStatus }) {
  return (
    <Badge tone={SUBSCRIPTION_STATUS_TONE[value] ?? 'neutral'} dot>
      {SUBSCRIPTION_STATUS_LABELS[value] ?? value}
    </Badge>
  );
}
