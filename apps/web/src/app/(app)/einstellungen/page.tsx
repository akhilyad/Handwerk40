'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarCheck, CalendarPlus, ExternalLink, Link2Off } from 'lucide-react';
import {
  DIALECTS,
  NOTIFICATION_CHANNELS,
  VOICE_PERSONAS,
  buildCompliantGreeting,
  planHasFeature,
} from '@handwerk40/shared';
import type { Dialect, NotificationChannelPref, VoicePersona } from '@handwerk40/shared';
import { useAuth } from '@/lib/auth';
import { api, errorMessage } from '@/lib/api';
import type { CalendarStatus, PublicTenant } from '@/lib/types';
import {
  DIALECT_LABELS,
  NOTIFICATION_CHANNEL_LABELS,
  VOICE_PERSONA_LABELS,
} from '@/lib/labels';
import { useToast } from '@/lib/toast';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { SettingsTabs } from '@/components/settings-tabs';

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Einstellungen" description="Verwalten Sie Ihren KI-Empfang, Abrechnung und Datenschutz." />
      <SettingsTabs />
      <Suspense fallback={<Spinner className="mx-auto my-12" />}>
        <GeneralSettings />
      </Suspense>
    </div>
  );
}

interface FormState {
  business_name: string;
  voice_persona: VoicePersona;
  dialect: Dialect;
  greeting_override: string;
  notification_channel: NotificationChannelPref;
  avg_job_value_eur: string;
  warm_transfer_enabled: boolean;
}

function fromTenant(t: PublicTenant): FormState {
  return {
    business_name: t.businessName,
    voice_persona: t.voicePersona,
    dialect: t.dialect,
    greeting_override: t.greetingOverride ?? '',
    notification_channel: t.notificationChannel,
    avg_job_value_eur: String(Math.round(t.avgJobValueCents / 100)),
    warm_transfer_enabled: t.warmTransferEnabled,
  };
}

function GeneralSettings() {
  const { tenant, setTenant } = useAuth();
  const toast = useToast();
  const params = useSearchParams();
  const router = useRouter();

  const [form, setForm] = useState<FormState | null>(tenant ? fromTenant(tenant) : null);
  const [saving, setSaving] = useState(false);
  const seeded = useRef(false);

  // Seed once when the tenant first arrives.
  useEffect(() => {
    if (tenant && !seeded.current) {
      seeded.current = true;
      setForm(fromTenant(tenant));
    }
  }, [tenant]);

  // Handle the Google OAuth callback (?calendar=connected|error) once.
  const calendarParam = params.get('calendar');
  useEffect(() => {
    if (!calendarParam) return;
    if (calendarParam === 'connected') toast.success('Google Calendar verbunden.');
    else if (calendarParam === 'error') toast.error('Kalender konnte nicht verbunden werden. Bitte erneut versuchen.');
    router.replace('/einstellungen');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarParam]);

  if (!tenant || !form) return <Spinner className="mx-auto my-12" />;

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function save() {
    if (!form || saving) return;
    setSaving(true);
    try {
      const avg = Number.parseInt(form.avg_job_value_eur, 10);
      const res = await api.patch<{ tenant: PublicTenant }>('/tenant/settings', {
        business_name: form.business_name.trim(),
        voice_persona: form.voice_persona,
        dialect: form.dialect,
        greeting_override: form.greeting_override.trim() || undefined,
        notification_channel: form.notification_channel,
        avg_job_value_eur: Number.isFinite(avg) ? Math.max(0, avg) : 0,
        warm_transfer_enabled: form.warm_transfer_enabled,
      });
      setTenant(res.tenant);
      toast.success('Einstellungen gespeichert.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const previewGreeting = form.greeting_override.trim() || buildCompliantGreeting(form.business_name);

  return (
    <div className="space-y-6">
      {/* Business */}
      <Card>
        <CardHeader>
          <CardTitle>Betrieb</CardTitle>
          <CardDescription>Dieser Name wird in der Begrüßung und auf Angeboten verwendet.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="Name des Betriebs">
            <Input value={form.business_name} onChange={(e) => set('business_name', e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Telefonnummer (Festnetz)" hint="Wird über den Support geändert.">
              <Input value={tenant.ownerPhone} disabled />
            </Field>
            <Field label="Ihre Handwerk40-Nummer" hint="Hierhin leiten Sie Ihre Anrufe weiter.">
              <Input value={tenant.virtualNumber ?? '—'} disabled />
            </Field>
          </div>
        </CardContent>
      </Card>

      {/* Voice */}
      <Card>
        <CardHeader>
          <CardTitle>KI-Stimme & Begrüßung</CardTitle>
          <CardDescription>So meldet sich Ihr digitaler Empfang bei Anrufern.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Stimme">
              <Select value={form.voice_persona} onChange={(e) => set('voice_persona', e.target.value as VoicePersona)}>
                {VOICE_PERSONAS.map((v) => (
                  <option key={v} value={v}>
                    {VOICE_PERSONA_LABELS[v]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Dialekt">
              <Select value={form.dialect} onChange={(e) => set('dialect', e.target.value as Dialect)}>
                {DIALECTS.map((d) => (
                  <option key={d} value={d}>
                    {DIALECT_LABELS[d]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field
            label="Eigene Begrüßung (optional)"
            hint="Muss den KI-Hinweis und die Aufzeichnungs-Info enthalten. Leer lassen für die geprüfte Standard-Begrüßung."
          >
            <Textarea
              rows={3}
              value={form.greeting_override}
              onChange={(e) => set('greeting_override', e.target.value)}
              placeholder={buildCompliantGreeting(form.business_name)}
            />
          </Field>
          <div className="rounded-lg bg-secondary/50 p-3">
            <p className="text-xs font-medium text-muted-foreground">Vorschau</p>
            <p className="mt-1 text-sm italic text-foreground">„{previewGreeting}“</p>
          </div>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader>
          <CardTitle>Benachrichtigungen</CardTitle>
          <CardDescription>Wie Sie nach jedem qualifizierten Anruf informiert werden.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="Benachrichtigungskanal">
            <Select
              value={form.notification_channel}
              onChange={(e) => set('notification_channel', e.target.value as NotificationChannelPref)}
            >
              {NOTIFICATION_CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {NOTIFICATION_CHANNEL_LABELS[c]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Durchschnittlicher Auftragswert (€)" hint="Grundlage für die Umsatz-Auswertung in den Statistiken.">
            <Input
              value={form.avg_job_value_eur}
              onChange={(e) => set('avg_job_value_eur', e.target.value.replace(/[^\d]/gu, ''))}
              inputMode="numeric"
            />
          </Field>
          <div className="flex items-start justify-between gap-4 rounded-lg border border-border p-4">
            <div>
              <p className="text-sm font-medium text-foreground">Warmes Durchstellen bei Notfällen</p>
              <p className="text-sm text-muted-foreground">
                Bei dringenden Notfällen versucht der Assistent, Sie direkt durchzustellen.
              </p>
            </div>
            <Switch
              checked={form.warm_transfer_enabled}
              onCheckedChange={(b) => set('warm_transfer_enabled', b)}
              aria-label="Warmes Durchstellen"
            />
          </div>
        </CardContent>
      </Card>

      {/* Calendar */}
      <CalendarCard />

      <div className="flex justify-end">
        <Button variant="primary" onClick={save} loading={saving}>
          Änderungen speichern
        </Button>
      </div>
    </div>
  );
}

function CalendarCard() {
  const { tenant, reload } = useAuth();
  const toast = useToast();
  const allowed = tenant ? planHasFeature(tenant.tier, 'CALENDAR_BOOKING') : false;

  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await api.get<CalendarStatus>('/calendar/status');
        if (active) setStatus(res);
      } catch {
        if (active) setStatus({ connected: false, email: null });
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const connected = status?.connected ?? false;

  async function connect() {
    setBusy(true);
    try {
      const { url } = await api.get<{ url: string }>('/calendar/connect');
      window.location.href = url;
    } catch (err) {
      toast.error(errorMessage(err));
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await api.del('/calendar/');
      setStatus({ connected: false, email: null });
      await reload();
      toast.success('Kalender getrennt.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Kalender</CardTitle>
        <CardDescription>Verbinden Sie Google Calendar, um Termine direkt aus Anfragen zu buchen.</CardDescription>
      </CardHeader>
      <CardContent>
        {!allowed ? (
          <Alert tone="info" title="Ab dem Tarif „Wachstum“ verfügbar">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span>Die Kalender-Anbindung & Terminbuchung ist in Ihrem aktuellen Tarif nicht enthalten.</span>
              <Link href="/einstellungen/abrechnung" className="shrink-0 text-sm font-semibold text-primary hover:underline">
                Tarife ansehen
              </Link>
            </div>
          </Alert>
        ) : loading ? (
          <Spinner className="my-2" />
        ) : connected ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-success/10 text-success">
                <CalendarCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">Google Calendar verbunden</p>
                  <Badge tone="success" dot>
                    Aktiv
                  </Badge>
                </div>
                {status?.email ? <p className="text-sm text-muted-foreground">{status.email}</p> : null}
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={disconnect} loading={busy}>
              <Link2Off className="h-4 w-4" />
              Trennen
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Noch kein Kalender verbunden.</p>
            <Button variant="primary" size="sm" onClick={connect} loading={busy}>
              <CalendarPlus className="h-4 w-4" />
              Mit Google verbinden
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
