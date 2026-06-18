'use client';

/**
 * Redirect shim. The Google Calendar OAuth callback redirects to
 * `/settings?calendar=connected|error` (a stable, language-neutral path baked
 * into the API). The German UI lives at `/einstellungen`, so we forward here.
 */

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { LoadingState } from '@/components/ui/spinner';

function Redirector() {
  const router = useRouter();
  const params = useSearchParams();

  useEffect(() => {
    const calendar = params.get('calendar');
    const target = calendar ? `/einstellungen?calendar=${encodeURIComponent(calendar)}` : '/einstellungen';
    router.replace(target);
  }, [params, router]);

  return <LoadingState label="Weiterleitung …" />;
}

export default function SettingsRedirectPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Suspense fallback={<LoadingState label="Weiterleitung …" />}>
        <Redirector />
      </Suspense>
    </div>
  );
}
