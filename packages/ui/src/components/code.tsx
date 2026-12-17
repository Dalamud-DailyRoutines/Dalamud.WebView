import type { HTMLAttributes } from 'react';
import { cn } from '../utils';

export type InlineCodeProps = HTMLAttributes<HTMLElement>;

export function InlineCode({ className, ...rest }: InlineCodeProps) {
  return (
    <code
      className={cn(
        'inline-flex items-center rounded-md border border-[color:var(--ui-border)]',
        'bg-[color:var(--ui-surface-input)] px-1.5 py-0.5 font-mono text-[11px] font-medium',
        'leading-tight text-[color:var(--ui-text)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
        className,
      )}
      {...rest}
    />
  );
}
