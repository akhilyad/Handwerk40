import Link from 'next/link';
import { Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

/**
 * Shown when the active plan does not include a feature. Pages gate client-side
 * via `planHasFeature(tenant.tier, …)`; the API enforces the same rule (402
 * FEATURE_LOCKED) as defence in depth.
 */
export function FeatureLocked({ title, description }: { title: string; description: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-primary">
          <Lock className="h-7 w-7" />
        </div>
        <div className="max-w-md space-y-1.5">
          <h2 className="text-lg font-semibold text-foreground">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <Link href="/einstellungen/abrechnung" className={cn(buttonVariants({ variant: 'primary' }))}>
          Tarife vergleichen
        </Link>
      </CardContent>
    </Card>
  );
}
