'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  CalendarPlus,
  Check,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Phone,
  PhoneIncoming,
  User,
} from 'lucide-react';
import { planHasFeature } from '@handwerk40/shared';
import { useAuth } from '@/lib/auth';
import { api, errorMessage } from '@/lib/api';
import { useResource } from '@/lib/use-api';
import type { AvailabilityResponse, CallDetailResponse } from '@/lib/types';
import { useToast } from '@/lib/toast';
import { TRADE_LABELS_DE } from '@/lib/labels';
import { formatAddress, formatDateTime, formatDuration, formatTime, formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { DispositionBadge, UrgencyBadge } from '@/components/badges';

export default function CallDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const toast = useToast();
  const { data, loading, error, setData, reload } = useResource<CallDetailResponse>(
    () => api.get<CallDetailResponse>(`/calls/${id}`),
    [id],
  );
  const [savingHandled, setSavingHandled] = useState(false);

  const call = data?.call;

  async function toggleHandled() {
    if (!call || savingHandled) return;
    setSavingHandled(true);
    try {
      const res = await api.post<{ call: CallDetailResponse['call'] }>(`/calls/${call.id}/handled`, {
        handled: !call.handled,
      });
      setData(data ? { ...data, call: res.call } : data);
      toast.success(res.call.handled ? 'Als erledigt markiert.' : 'Als offen markiert.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingHandled(false);
    }
  }

  return (
    <div className="space-y-6">
      <Link
        href="/anrufe"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Zurück zu allen Anrufen
      </Link>

      {error ? (
        <Alert tone="destructive" title="Anruf konnte nicht geladen werden">
          {error}
        </Alert>
      ) : null}

      {loading || !call ? (
        <CallDetailSkeleton />
      ) : (
        <>
          <PageHeader
            title={call.callerName?.trim() || call.callerNumber || 'Unbekannter Anrufer'}
            description={`Eingegangen am ${formatDateTime(call.startedAt)}`}
            actions={
              <Button
                variant={call.handled ? 'outline' : 'success'}
                onClick={toggleHandled}
                loading={savingHandled}
              >
                <Check className="h-4 w-4" />
                {call.handled ? 'Als offen markieren' : 'Als erledigt markieren'}
              </Button>
            }
          />

          <div className="flex flex-wrap items-center gap-2">
            <UrgencyBadge value={call.urgency} />
            <DispositionBadge value={call.disposition} />
            {call.handled ? (
              <Badge tone="success" dot>
                Erledigt
              </Badge>
            ) : (
              <Badge tone="info" dot>
                Offen
              </Badge>
            )}
            {call.angerDetected ? <Badge tone="warning">Verärgerung erkannt</Badge> : null}
          </div>

          {call.escalated ? (
            <Alert tone="destructive" title="Als Notfall eingestuft">
              Dieser Anruf wurde als dringender Notfall erkannt. Bitte zeitnah bearbeiten.
            </Alert>
          ) : null}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Main */}
            <div className="space-y-6 lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Anliegen</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                    {call.problemDescription?.trim() || 'Keine Beschreibung erfasst.'}
                  </p>
                </CardContent>
              </Card>

              {data.recordingUrl ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Aufzeichnung</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                    <audio controls preload="none" src={data.recordingUrl} className="w-full">
                      Ihr Browser unterstützt keine Audio-Wiedergabe.
                    </audio>
                    {call.recordingExpiresAt ? (
                      <p className="text-xs text-muted-foreground">
                        Aufzeichnung verfügbar bis {formatDate(call.recordingExpiresAt)} (DSGVO-Speicherfrist).
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}

              {call.transcript?.trim() ? (
                <Card>
                  <CardHeader>
                    <CardTitle>Gesprächsverlauf</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-secondary/50 p-4 font-sans text-sm leading-relaxed text-foreground">
                      {call.transcript}
                    </pre>
                  </CardContent>
                </Card>
              ) : null}
            </div>

            {/* Side */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <DetailRow icon={User} label="Anrufer" value={call.callerName?.trim() || '—'} />
                  <DetailRow
                    icon={Phone}
                    label="Telefon"
                    value={
                      call.callerNumber ? (
                        <a href={`tel:${call.callerNumber}`} className="font-medium text-primary hover:underline">
                          {call.callerNumber}
                        </a>
                      ) : (
                        '—'
                      )
                    }
                  />
                  <DetailRow
                    icon={FileText}
                    label="Gewerk"
                    value={call.jobType ? TRADE_LABELS_DE[call.jobType] : '—'}
                  />
                  <DetailRow icon={MapPin} label="Adresse" value={formatAddress(call.address)} />
                  <DetailRow
                    icon={Clock}
                    label="Dauer"
                    value={`${formatDuration(call.durationSeconds)} Min.`}
                  />
                  <DetailRow
                    icon={PhoneIncoming}
                    label="Rückruf gewünscht"
                    value={call.preferredCallback?.trim() || '—'}
                  />
                </CardContent>
              </Card>

              <BookingCard
                callId={call.id}
                booked={Boolean(call.calendarEventId)}
                onBooked={reload}
              />

              <Card>
                <CardContent className="p-5">
                  <p className="text-sm font-semibold text-foreground">Angebot erstellen</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Erstellen Sie aus diesem Anruf ein DIN-konformes Angebot.
                  </p>
                  <Link
                    href={`/angebote/neu?call_id=${call.id}`}
                    className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3 w-full')}
                  >
                    <FileText className="h-4 w-4" />
                    Angebot aus Anruf
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof User;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm text-foreground">{value}</p>
      </div>
    </div>
  );
}

// ---- Booking ---------------------------------------------------------------

function BookingCard({ callId, booked, onBooked }: { callId: string; booked: boolean; onBooked: () => void }) {
  const { tenant } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [slots, setSlots] = useState<AvailabilityResponse['slots'] | null>(null);
  const [loading, setLoading] = useState(false);
  const [bookingStart, setBookingStart] = useState<string | null>(null);

  const featureOk = tenant ? planHasFeature(tenant.tier, 'CALENDAR_BOOKING') : false;

  if (booked) {
    return (
      <Card>
        <CardContent className="flex items-start gap-3 p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-success/10 text-success">
            <CalendarCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">Termin gebucht</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Für diesen Anruf wurde bereits ein Termin im Kalender angelegt.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!featureOk) {
    return (
      <Card>
        <CardContent className="p-5">
          <p className="text-sm font-semibold text-foreground">Termin buchen</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Die Kalender-Anbindung ist ab dem Tarif „Terminbuch“ verfügbar.
          </p>
          <Link
            href="/einstellungen/abrechnung"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3 w-full')}
          >
            Tarif upgraden
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (tenant && !tenant.hasCalendar) {
    return (
      <Card>
        <CardContent className="p-5">
          <p className="text-sm font-semibold text-foreground">Termin buchen</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Verbinden Sie zuerst Google Calendar, um Termine direkt zu buchen.
          </p>
          <Link
            href="/einstellungen"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3 w-full')}
          >
            <CalendarPlus className="h-4 w-4" />
            Kalender verbinden
          </Link>
        </CardContent>
      </Card>
    );
  }

  async function loadSlots() {
    setOpen(true);
    if (slots) return;
    setLoading(true);
    try {
      const from = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      const to = new Date(Date.now() + 7 * 86_400_000).toISOString();
      const res = await api.get<AvailabilityResponse>('/calendar/availability', { from, to });
      setSlots(res.slots);
    } catch (err) {
      toast.error(errorMessage(err));
      setOpen(false);
    } finally {
      setLoading(false);
    }
  }

  async function book(start: string, end: string) {
    if (bookingStart) return;
    setBookingStart(start);
    try {
      await api.post('/calendar/book', { call_id: callId, start, end });
      toast.success('Termin gebucht und Anruf als erledigt markiert.');
      onBooked();
    } catch (err) {
      toast.error(errorMessage(err));
      setBookingStart(null);
    }
  }

  const grouped = groupByDay(slots ?? []);

  return (
    <Card>
      <CardContent className="p-5">
        <p className="text-sm font-semibold text-foreground">Termin buchen</p>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Freie Zeitfenster der nächsten 7 Tage (Mo–Fr, 8–17 Uhr).
        </p>

        {!open ? (
          <Button variant="primary" size="sm" className="mt-3 w-full" onClick={loadSlots}>
            <CalendarPlus className="h-4 w-4" />
            Freie Termine anzeigen
          </Button>
        ) : loading ? (
          <div className="mt-3 space-y-2">
            <Skeleton className="h-4 w-24 rounded" />
            <Skeleton className="h-9 rounded" />
            <Skeleton className="h-9 rounded" />
          </div>
        ) : grouped.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Keine freien Zeitfenster gefunden. Bitte prüfen Sie Ihren Kalender direkt.
          </p>
        ) : (
          <div className="mt-3 max-h-80 space-y-3 overflow-auto pr-1">
            {grouped.map((day) => (
              <div key={day.label}>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">{day.label}</p>
                <div className="flex flex-wrap gap-1.5">
                  {day.slots.map((s) => (
                    <button
                      key={s.start}
                      type="button"
                      onClick={() => book(s.start, s.end)}
                      disabled={Boolean(bookingStart)}
                      className={cn(
                        'tabular rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-50',
                        bookingStart === s.start
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-card hover:border-primary hover:bg-accent',
                      )}
                    >
                      {formatTime(s.start)}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function groupByDay(slots: AvailabilityResponse['slots']): { label: string; slots: AvailabilityResponse['slots'] }[] {
  const map = new Map<string, AvailabilityResponse['slots']>();
  for (const s of slots) {
    const label = formatDate(s.start);
    const list = map.get(label) ?? [];
    list.push(s);
    map.set(label, list);
  }
  return Array.from(map, ([label, daySlots]) => ({ label, slots: daySlots }));
}

function CallDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-9 w-64 rounded" />
      <div className="flex gap-2">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}
