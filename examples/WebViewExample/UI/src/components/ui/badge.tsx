import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold leading-tight',
  {
    variants: {
      variant: {
        default: 'border-white/18 bg-white/12 text-white',
        secondary: 'border-sky-300/30 bg-sky-400/18 text-sky-200',
        accent: 'border-rose-300/35 bg-accent/80 text-white',
        outline: 'border-white/25 bg-transparent text-muted-foreground',
        destructive: 'border-red-400/40 bg-red-500/25 text-red-100',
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
