import { cva, type VariantProps } from 'class-variance-authority';
import { type HTMLMotionProps, motion } from 'motion/react';
import { SPRING_SNAPPY } from '../motion';
import { cn } from '../utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        default: 'rounded-lg bg-primary text-primary-foreground hover:bg-primary/90',
        secondary:
          'rounded-lg border border-[color:var(--ui-border)] bg-secondary text-secondary-foreground hover:bg-[color:var(--ui-surface-card-hover)]',
        outline:
          'rounded-lg border border-[color:var(--ui-border)] bg-[color:var(--ui-surface-card)] text-foreground hover:bg-[color:var(--ui-surface-card-hover)]',
        ghost: 'rounded-lg bg-transparent text-foreground/85 hover:bg-[color:var(--ui-surface-card-hover)] hover:text-foreground',
        destructive:
          'rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90',
        pill: 'rounded-full border border-[color:var(--ui-border)] bg-secondary text-secondary-foreground hover:bg-[color:var(--ui-surface-card-hover)]',
        pillActive: 'rounded-full bg-[#d85c79] text-white shadow-[0_0_12px_rgba(216,92,121,0.45)] hover:bg-[#e16b87]',
        pillBlue:
          'rounded-full bg-[color:var(--ui-accent)] text-white shadow-[0_0_12px_var(--ui-accent-glow)] hover:bg-[color:var(--ui-accent-hover)]',
      },
      size: {
        xs: 'h-6 px-2.5 text-[11px]',
        sm: 'h-7 px-3 text-xs',
        md: 'h-8 px-3.5 text-xs',
        icon: 'h-6 w-7 rounded-md text-xs font-bold',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'sm',
    },
  },
);

export interface ButtonProps
  extends HTMLMotionProps<'button'>,
    VariantProps<typeof buttonVariants> {
  interactive?: boolean;
}

export function Button({
  className,
  variant,
  size,
  interactive = true,
  type = 'button',
  whileTap,
  transition,
  ...rest
}: ButtonProps) {
  return (
    <motion.button
      type={type}
      data-dalamud-interactive={interactive ? '' : undefined}
      whileTap={whileTap ?? { scale: 0.96 }}
      transition={transition ?? SPRING_SNAPPY}
      className={cn(buttonVariants({ variant, size }), className)}
      {...rest}
    />
  );
}
