import type * as React from 'react';
import { cn } from '../utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export function Input({ className, ...props }: InputProps) {
  return (
    <input
      data-dalamud-interactive=""
      className={cn(
        'h-8 w-full rounded-lg border border-[color:var(--ui-border)] bg-[color:var(--ui-surface-control)] px-2.5 text-xs text-foreground placeholder:text-muted-foreground/75 outline-none transition-colors focus:border-[color:var(--ui-accent)] focus-visible:ring-1 focus-visible:ring-ring',
        className,
      )}
      {...props}
    />
  );
}
