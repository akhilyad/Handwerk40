import { Info, ShieldAlert, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Tone } from '@/lib/labels';

const STYLES: Record<Tone, string> = {
  neutral: 'border-border bg-secondary/50 text-foreground',
  info: 'border-primary/20 bg-accent text-accent-foreground',
  success: 'border-success/20 bg-success/5 text-foreground',
  warning: 'border-warning/30 bg-warning/10 text-foreground',
  destructive: 'border-destructive/25 bg-destructive/5 text-foreground',
};

const ICON: Record<Tone, typeof Info> = {
  neutral: Info,
  info: Info,
  success: Info,
  warning: TriangleAlert,
  destructive: ShieldAlert,
};

export interface AlertProps {
  tone?: Tone;
  title?: string;
  icon?: boolean;
  className?: string;
  children?: React.ReactNode;
}

export function Alert({ tone = 'info', title, icon = true, className, children }: AlertProps) {
  const Icon = ICON[tone];
  return (
    <div className={cn('flex gap-3 rounded-lg border p-4 text-sm', STYLES[tone], className)} role="alert">
      {icon ? <Icon className="mt-0.5 h-4 w-4 shrink-0 opacity-80" /> : null}
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && 'mt-1', 'text-muted-foreground')}>{children}</div> : null}
      </div>
    </div>
  );
}
