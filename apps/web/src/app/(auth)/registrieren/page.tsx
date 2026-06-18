'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signupSchema, TRADE_TYPES, TRADE_LABELS_DE, type SignupInput } from '@handwerk40/shared';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { errorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Field } from '@/components/ui/field';

type FormState = {
  business_name: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
  password: string;
  trade_type: SignupInput['trade_type'];
  city: string;
  plz: string;
};

const INITIAL: FormState = {
  business_name: '',
  owner_name: '',
  owner_email: '',
  owner_phone: '+49',
  password: '',
  trade_type: 'GENERAL',
  city: '',
  plz: '',
};

export default function SignupPage() {
  const { status, signup } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [form, setForm] = useState<FormState>(INITIAL);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === 'authenticated') router.replace('/dashboard');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    const parsed = signupSchema.safeParse({
      ...form,
      business_name: form.business_name.trim(),
      owner_name: form.owner_name.trim(),
      owner_email: form.owner_email.trim(),
      owner_phone: form.owner_phone.replace(/\s/gu, ''),
      city: form.city.trim(),
      plz: form.plz.trim(),
    });

    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      const mapped: Partial<Record<keyof FormState, string>> = {};
      for (const [key, msgs] of Object.entries(fieldErrors)) {
        if (msgs && msgs.length) mapped[key as keyof FormState] = msgs[0];
      }
      setErrors(mapped);
      return;
    }

    setSubmitting(true);
    try {
      await signup(parsed.data);
      toast.success('Konto erstellt — willkommen bei Handwerk40!');
      router.replace('/onboarding');
    } catch (err) {
      toast.error(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Kostenlos testen</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          14 Tage unverbindlich — keine Kreditkarte erforderlich.
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="Betriebsname" htmlFor="business_name" required error={errors.business_name}>
          <Input
            id="business_name"
            value={form.business_name}
            onChange={(e) => set('business_name', e.target.value)}
            placeholder="Mustermann Sanitär GmbH"
            autoFocus
            required
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Ihr Name" htmlFor="owner_name" required error={errors.owner_name}>
            <Input
              id="owner_name"
              value={form.owner_name}
              onChange={(e) => set('owner_name', e.target.value)}
              placeholder="Max Mustermann"
              autoComplete="name"
              required
            />
          </Field>
          <Field label="Gewerk" htmlFor="trade_type" required error={errors.trade_type}>
            <Select
              id="trade_type"
              value={form.trade_type}
              onChange={(e) => set('trade_type', e.target.value as FormState['trade_type'])}
            >
              {TRADE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TRADE_LABELS_DE[t]}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="E-Mail-Adresse" htmlFor="owner_email" required error={errors.owner_email}>
          <Input
            id="owner_email"
            type="email"
            inputMode="email"
            value={form.owner_email}
            onChange={(e) => set('owner_email', e.target.value)}
            placeholder="name@betrieb.de"
            autoComplete="email"
            required
          />
        </Field>

        <Field
          label="Telefonnummer"
          htmlFor="owner_phone"
          required
          error={errors.owner_phone}
          hint="Im Format +49… — hierhin leiten wir Notfälle weiter."
        >
          <Input
            id="owner_phone"
            type="tel"
            inputMode="tel"
            value={form.owner_phone}
            onChange={(e) => set('owner_phone', e.target.value)}
            placeholder="+49 170 1234567"
            autoComplete="tel"
            required
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_2fr]">
          <Field label="PLZ" htmlFor="plz" required error={errors.plz}>
            <Input
              id="plz"
              inputMode="numeric"
              value={form.plz}
              onChange={(e) => set('plz', e.target.value)}
              placeholder="80331"
              maxLength={5}
              required
            />
          </Field>
          <Field label="Ort" htmlFor="city" required error={errors.city}>
            <Input
              id="city"
              value={form.city}
              onChange={(e) => set('city', e.target.value)}
              placeholder="München"
              autoComplete="address-level2"
              required
            />
          </Field>
        </div>

        <Field
          label="Passwort"
          htmlFor="password"
          required
          error={errors.password}
          hint="Mindestens 10 Zeichen."
        >
          <Input
            id="password"
            type="password"
            value={form.password}
            onChange={(e) => set('password', e.target.value)}
            placeholder="••••••••••"
            autoComplete="new-password"
            required
          />
        </Field>

        <Button type="submit" className="w-full" size="lg" loading={submitting}>
          Konto erstellen
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Mit der Registrierung stimmen Sie unseren{' '}
          <Link href="/agb" className="underline underline-offset-2 hover:text-foreground">
            AGB
          </Link>{' '}
          und der{' '}
          <Link href="/datenschutz" className="underline underline-offset-2 hover:text-foreground">
            Datenschutzerklärung
          </Link>{' '}
          zu.
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Bereits registriert?{' '}
        <Link href="/anmelden" className="font-semibold text-primary hover:underline">
          Anmelden
        </Link>
      </p>
    </div>
  );
}
