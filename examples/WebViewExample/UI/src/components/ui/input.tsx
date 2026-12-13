import type * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export function Input({ className, ...props }: InputProps) {
  return (
    <input
      data-dalamud-interactive=""
      className={cn(
        'h-8 w-full rounded-lg border border-white/20 bg-black/35 px-2.5 text-xs text-foreground placeholder:text-muted-foreground/75 outline-none transition-colors focus:border-sky-400',
        className,
      )}
      {...props}
    />
  );
}
