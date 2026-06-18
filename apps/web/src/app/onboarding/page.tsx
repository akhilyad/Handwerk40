'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  PhoneForwarded,
  Mic,
  PartyPopper,
  ShieldCheck,
} from 'lucide-react';
import {
  AVV_VERSION,
  buildCompliantGreeting,
  DIALECTS,
  NOTIFICATION_CHANNELS,
  onboardingSchema,
  RETENTION_OPTIONS_DAYS,
  SUB_PROCESSORS,
  VOICE_PERSONAS,
  type Dialect,
  type NotificationChannelPref,
  type OnboardingInput,
  type VoicePersona,
} from '@handwerk40/shared';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { api, errorMessage } from '@/lib/api';
import type { PublicTenant } from '@/lib/types';
import {
  DIALECT_LABELS,
  NOTIFICATION_CHANNEL_LABELS,
  VOICE_PERSONA_LABELS,
} from '@/lib/labels';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/ui/field';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { LoadingState } from '@/components/ui/spinner';

interface OnboardingResult {
  tenant: PublicTenant;
  virtualNumber: string;
  agentId: string;
  testCallId: string;
}

type FormState = {
  voice_persona: VoicePersona;
  dialect: Dialect;
  greeting_override: string;
  notification_channel: NotificationChannelPref;
  avg_job_value_eur: number;
  forwarding_rings: number;
  warm_transfer_enabled: boolean;
  retention_days: (typeof RETENTION_OPTIONS_DAYS)[number];
};

const STEPS = [
  { title: 'Stimme', icon: Mic },
  { title: 'Weiterleitung', icon: PhoneForwarded },
  { title: 'Benachrichtigung', icon: BellRing },
  { title: 'Datenschutz', icon: ShieldCheck },
] as const;

const RETENTION_COPY: Record<number, string> = {
  7: 'Maximale Datensparsamkeit',
  14: 'Kurzfristige Nachverfolgung',
  30: 'Empfohlen — guter Mittelweg',
  90: 'Längere Historie für Angebote',
};

export default function OnboardingPage() {
  const { status, tenant, setTenant } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<OnboardingResult | null>(null);
  const seeded = useRef(false);

  const [form, setForm] = useState<FormState>({
    voice_persona: 'DE_MALE_FRIENDLY',
    dialect: 'STANDARD',
    greeting_override: '',
    notification_channel: 'BOTH',
    avg_job_value_eur: 800,
    forwarding_rings: 4,
    warm_transfer_enabled: false,
    retention_days: 30,
  });
  const [avvAccepted, setAvvAccepted] = useState(false);

  // Seed the form from the tenant's existing defaults exactly once.
  useEffect(() => {
    if (seeded.current || !tenant) return;
    seeded.current = true;
    const retention = (RETENTION_OPTIONS_DAYS as readonly number[]).includes(tenant.retentionDays)
      ? (tenant.retentionDays as FormState['retention_days'])
      : 30;
    setForm((f) => ({
      ...f,
      voice_persona: tenant.voicePersona,
      dialect: tenant.dialect,
      greeting_override: tenant.greetingOverride ?? '',
      notification_channel: tenant.notificationChannel,
      avg_job_value_eur: Math.round((tenant.avgJobValueCents ?? 80000) / 100),
      forwarding_rings: tenant.forwardingRings ?? 4,
      warm_transfer_enabled: tenant.warmTransferEnabled,
      retention_days: retention,
    }));
  }, [tenant]);

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/anmelden');
    else if (status === 'authenticated' && tenant?.onboardingCompleted && !result) router.replace('/dashboard');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, tenant?.onboardingCompleted, result]);

  if (status === 'loading' || !tenant) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState />
      </div>
    );
  }

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function submit() {
    if (submitting) return;
    const payload: OnboardingInput = {
      voice_persona: form.voice_persona,
      dialect: form.dialect,
      greeting_override: form.greeting_override.trim() || undefined,
      notification_channel: form.notification_channel,
      avg_job_value_eur: form.avg_job_value_eur,
      forwarding_rings: form.forwarding_rings,
      warm_transfer_enabled: form.warm_transfer_enabled,
      retention_days: form.retention_days,
      avv_accepted: true,
    };
    const parsed = onboardingSchema.safeParse(payload);
    if (!parsed.success) {
      toast.error(parsed.error.errors[0]?.message ?? 'Bitte prüfen Sie Ihre Eingaben.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post<OnboardingResult>('/tenant/onboarding', parsed.data);
      setResult(res);
    } catch (err) {
      toast.error(errorMessage(err));
      setSubmitting(false);
    }
  }

  function finish() {
    if (result) setTenant(result.tenant);
    router.push('/dashboard');
  }

  if (result) {
    return <DoneScreen result={result} onFinish={finish} />;
  }

  const isLast = step === STEPS.length - 1;
  const canAdvance = isLast ? avvAccepted : true;

  return (
    <div className="min-h-screen bg-secondary/30">
      <div className="mx-auto flex min-h-screen max-w-2xl flex-col px-4 py-8">
        <div className="mb-8 flex items-center justify-between">
          <Logo />
          <p className="text-sm text-muted-foreground">
            Schritt {step + 1} von {STEPS.length}
          </p>
        </div>

        {/* Stepper */}
        <ol className="mb-8 flex items-center gap-2">
          {STEPS.map((s, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <li key={s.title} className="flex flex-1 items-center gap-2">
                <div
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors',
                    done
                      ? 'bg-primary text-primary-foreground'
                      : active
                        ? 'bg-primary/15 text-primary ring-2 ring-primary'
                        : 'bg-secondary text-muted-foreground',
                  )}
                >
                  {done ? <Check className="h-4 w-4" /> : i + 1}
                </div>
                {i < STEPS.length - 1 ? (
                  <div className={cn('h-0.5 flex-1 rounded', done ? 'bg-primary' : 'bg-border')} />
                ) : null}
              </li>
            );
          })}
        </ol>

        <div className="flex-1">
          {step === 0 ? (
            <StepVoice form={form} set={set} businessName={tenant.businessName} />
          ) : step === 1 ? (
            <StepForwarding form={form} set={set} ownerPhone={tenant.ownerPhone} />
          ) : step === 2 ? (
            <StepNotification form={form} set={set} />
          ) : (
            <StepPrivacy form={form} set={set} avvAccepted={avvAccepted} setAvvAccepted={setAvvAccepted} />
          )}
        </div>

        <div className="mt-8 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0 || submitting}
          >
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Button>
          {isLast ? (
            <Button type="button" onClick={submit} loading={submitting} disabled={!canAdvance} size="lg">
              Empfang aktivieren
            </Button>
          ) : (
            <Button type="button" onClick={() => setStep((s) => s + 1)} size="lg">
              Weiter
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- Steps -----------------------------------------------------------------

function StepHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function SelectCard({
  active,
  onClick,
  title,
  hint,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-start gap-0.5 rounded-lg border p-4 text-left transition-colors',
        active ? 'border-primary bg-accent ring-1 ring-primary' : 'border-border bg-card hover:bg-secondary/50',
      )}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="font-semibold text-foreground">{title}</span>
        {active ? <Check className="h-4 w-4 text-primary" /> : null}
      </span>
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </button>
  );
}

interface StepProps {
  form: FormState;
  set: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
}

function StepVoice({ form, set, businessName }: StepProps & { businessName: string }) {
  const greeting = form.greeting_override.trim() || buildCompliantGreeting(businessName);
  return (
    <div>
      <StepHeading title="Die Stimme Ihres Empfangs" description="So klingt Ihre KI, wenn Kunden anrufen." />
      <Field label="Stimme" className="mb-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {VOICE_PERSONAS.map((v) => (
            <SelectCard
              key={v}
              active={form.voice_persona === v}
              onClick={() => set('voice_persona', v)}
              title={VOICE_PERSONA_LABELS[v]}
            />
          ))}
        </div>
      </Field>

      <Field label="Dialekt" htmlFor="dialect" className="mb-5">
        <Select id="dialect" value={form.dialect} onChange={(e) => set('dialect', e.target.value as Dialect)}>
          {DIALECTS.map((d) => (
            <option key={d} value={d}>
              {DIALECT_LABELS[d]}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="Begrüßung (optional)"
        htmlFor="greeting"
        hint="Leer lassen für die geprüfte Standard-Begrüßung. Eine eigene Begrüßung muss den Hinweis auf den KI-Assistenten enthalten (TKG §)."
      >
        <Textarea
          id="greeting"
          rows={3}
          value={form.greeting_override}
          onChange={(e) => set('greeting_override', e.target.value)}
          placeholder={buildCompliantGreeting(businessName)}
          maxLength={400}
        />
      </Field>

      <div className="mt-4 rounded-lg border border-border bg-card p-4">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Vorschau</p>
        <p className="mt-1 text-sm italic text-foreground">„{greeting}“</p>
      </div>
    </div>
  );
}

function StepForwarding({ form, set, ownerPhone }: StepProps & { ownerPhone: string }) {
  return (
    <div>
      <StepHeading
        title="Anrufweiterleitung"
        description="Wann soll die KI übernehmen — und was passiert bei Notfällen?"
      />
      <Field
        label="Nach wie vielen Klingeltönen übernimmt die KI?"
        htmlFor="rings"
        hint="Bei Nichtannahme leiten Sie Ihre Rufnummer per Anrufweiterleitung an Ihre Empfangsnummer um."
        className="mb-5"
      >
        <Select
          id="rings"
          value={String(form.forwarding_rings)}
          onChange={(e) => set('forwarding_rings', Number(e.target.value))}
          className="max-w-[12rem]"
        >
          {[2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} Klingeltöne
            </option>
          ))}
        </Select>
      </Field>

      <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-card p-4">
        <div>
          <p className="font-semibold text-foreground">Warm-Transfer bei Notfällen</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Erkennt die KI einen Notfall, ruft sie Sie unter {ownerPhone} an und stellt den Kunden direkt durch.
          </p>
        </div>
        <Switch
          checked={form.warm_transfer_enabled}
          onCheckedChange={(v) => set('warm_transfer_enabled', v)}
          aria-label="Warm-Transfer aktivieren"
        />
      </div>
    </div>
  );
}

function StepNotification({ form, set }: StepProps) {
  return (
    <div>
      <StepHeading
        title="Benachrichtigungen"
        description="Wie möchten Sie über neue Anfragen informiert werden?"
      />
      <Field label="Benachrichtigungskanal" className="mb-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {NOTIFICATION_CHANNELS.map((c) => (
            <SelectCard
              key={c}
              active={form.notification_channel === c}
              onClick={() => set('notification_channel', c)}
              title={NOTIFICATION_CHANNEL_LABELS[c]}
            />
          ))}
        </div>
      </Field>

      <Field
        label="Durchschnittlicher Auftragswert"
        htmlFor="ajv"
        hint="Hilft uns, den durch verpasste Anrufe zurückgewonnenen Umsatz zu schätzen."
      >
        <div className="relative max-w-[12rem]">
          <Input
            id="ajv"
            type="number"
            min={0}
            step={50}
            value={form.avg_job_value_eur}
            onChange={(e) => set('avg_job_value_eur', Math.max(0, Number(e.target.value) || 0))}
            className="pr-8"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
            €
          </span>
        </div>
      </Field>
    </div>
  );
}

function StepPrivacy({
  form,
  set,
  avvAccepted,
  setAvvAccepted,
}: StepProps & { avvAccepted: boolean; setAvvAccepted: (v: boolean) => void }) {
  return (
    <div>
      <StepHeading
        title="Datenschutz & AV-Vertrag"
        description="DSGVO-konform: Sie bestimmen, wie lange wir Daten speichern."
      />

      <Field label="Speicherdauer für Anrufdaten" className="mb-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {RETENTION_OPTIONS_DAYS.map((d) => (
            <SelectCard
              key={d}
              active={form.retention_days === d}
              onClick={() => set('retention_days', d)}
              title={`${d} Tage`}
              hint={RETENTION_COPY[d]}
            />
          ))}
        </div>
      </Field>

      <div className="mb-6 rounded-lg border border-border bg-card p-4">
        <p className="text-sm font-semibold text-foreground">Eingesetzte Auftragsverarbeiter</p>
        <ul className="mt-2 space-y-1.5">
          {SUB_PROCESSORS.map((p) => (
            <li key={p.name} className="flex items-start gap-2 text-sm text-muted-foreground">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
              <span>
                <span className="font-medium text-foreground">{p.name}</span> — {p.purpose}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card p-4">
        <Checkbox checked={avvAccepted} onChange={(e) => setAvvAccepted(e.target.checked)} className="mt-0.5" />
        <span className="text-sm text-foreground">
          Ich schließe den <span className="font-semibold">Auftragsverarbeitungsvertrag (AVV)</span> in der Version{' '}
          {AVV_VERSION} ab. Erst danach verarbeitet Handwerk40 Anrufe in meinem Namen.
        </span>
      </label>
    </div>
  );
}

// ---- Done ------------------------------------------------------------------

function DoneScreen({ result, onFinish }: { result: OnboardingResult; onFinish: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary/30 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-elevated">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
          <PartyPopper className="h-7 w-7" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-foreground">Ihr Empfang ist aktiv!</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ab sofort nimmt Handwerk40 Anrufe für Sie entgegen, qualifiziert sie und benachrichtigt Sie.
        </p>

        <div className="mt-6 rounded-xl border border-border bg-secondary/40 p-5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Ihre Empfangsnummer
          </p>
          <p className="tabular mt-1 text-2xl font-bold text-foreground">{result.virtualNumber}</p>
          <p className="mt-3 text-left text-xs leading-relaxed text-muted-foreground">
            Richten Sie auf Ihrem Geschäftstelefon eine <strong>Anrufweiterleitung bei Nichtannahme</strong> auf
            diese Nummer ein. So springt Ihr KI-Empfang nur ein, wenn Sie selbst nicht abnehmen.
          </p>
        </div>

        <Button onClick={onFinish} size="lg" className="mt-6 w-full">
          Zum Dashboard
        </Button>
      </div>
    </div>
  );
}
