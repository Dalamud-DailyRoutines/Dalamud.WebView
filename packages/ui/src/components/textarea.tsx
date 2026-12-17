import type * as React from 'react';
import { cn } from '../utils';

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export function Textarea({ className, ...props }: TextareaProps) {
  return (
    <textarea
      data-dalamud-interactive=""
      className={cn(
        'min-h-16 w-full rounded-lg border border-[color:var(--ui-border)] bg-[color:var(--ui-surface-input)]',
        'px-2.5 py-2 text-xs text-foreground shadow-[inset_0_1px_2px_rgba(0,0,0,0.22)]',
        'placeholder:text-muted-foreground/75 outline-none transition-colors',
        'focus:border-[color:var(--ui-accent)] focus-visible:ring-1 focus-visible:ring-ring',
        'disabled:pointer-events-none disabled:opacity-45',
        className,
      )}
      {...props}
    />
  );
}
