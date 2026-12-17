import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '../utils';

export const badgeVariants = cva(
  [
    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5',
    'text-[10.5px] font-semibold leading-tight',
  ],
  {
    variants: {
      variant: {
        default: 'border-[color:var(--ui-border)] bg-secondary text-foreground',
        secondary: 'border-[color:var(--ui-accent)]/40 bg-[color:var(--ui-accent-soft)] text-foreground',
        accent: 'border-rose-300/35 bg-[color:var(--ui-danger-accent-bg)] text-white',
        outline: 'border-[color:var(--ui-border)] bg-transparent text-muted-foreground',
        destructive: 'border-red-400/50 bg-[color:var(--ui-destructive-bg)] text-[color:var(--ui-destructive-text)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
