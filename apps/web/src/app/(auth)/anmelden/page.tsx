'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { errorMessage } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';

export default function LoginPage() {
  const { status, tenant, login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const next = params.get('next');

  function destinationFor(onboarded: boolean | undefined): string {
    if (onboarded === false) return '/onboarding';
    if (next && next.startsWith('/')) return next;
    return '/dashboard';
  }

  // Already signed in → bounce straight through.
  useEffect(() => {
    if (status === 'authenticated') {
      router.replace(destinationFor(tenant?.onboardingCompleted));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = await login(email.trim(), password);
      toast.success(`Willkommen zurück, ${payload.user.name.split(' ')[0]}!`);
      router.replace(destinationFor(payload.tenant?.onboardingCompleted));
    } catch (err) {
      toast.error(errorMessage(err));
      setSubmitting(false);
    }
  }

  function fillDemo() {
    setEmail('demo@handwerk40.de');
    setPassword('Handwerk40-Demo!');
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Anmelden</h1>
        <p className="mt-1 text-sm text-muted-foreground">Willkommen zurück bei Handwerk40.</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <Field label="E-Mail-Adresse" htmlFor="email" required>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="name@betrieb.de"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </Field>

        <Field label="Passwort" htmlFor="password" required>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </Field>

        <Button type="submit" className="w-full" size="lg" loading={submitting}>
          Anmelden
        </Button>
      </form>

      <div className="mt-6 space-y-3 text-center text-sm">
        <p className="text-muted-foreground">
          Noch kein Konto?{' '}
          <Link href="/registrieren" className="font-semibold text-primary hover:underline">
            14 Tage kostenlos testen
          </Link>
        </p>
        <button
          type="button"
          onClick={fillDemo}
          className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          Demo-Zugang ausfüllen
        </button>
      </div>
    </div>
  );
}
