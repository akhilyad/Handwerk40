import { cn } from '@/lib/utils';

/** Handwerk40 wordmark — a phone glyph in a rounded brand-blue tile + name. */
export function Logo({
  className,
  showText = true,
  tone = 'default',
}: {
  className?: string;
  showText?: boolean;
  tone?: 'default' | 'invert';
}) {
  const invert = tone === 'invert';
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-xl shadow-sm',
          invert ? 'bg-white text-primary' : 'bg-primary text-primary-foreground',
        )}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
          <path
            d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 5.7 2 2 0 0 1 6.5 3.5Z"
            fill="currentColor"
          />
        </svg>
      </span>
      {showText ? (
        <span className={cn('text-lg font-bold tracking-tight', invert ? 'text-current' : 'text-foreground')}>
          Handwerk<span className={invert ? 'text-current' : 'text-primary'}>40</span>
        </span>
      ) : null}
    </span>
  );
}
