import { cva, type VariantProps } from 'class-variance-authority';
import { type HTMLMotionProps, motion } from 'motion/react';
import { SPRING_SNAPPY } from '../motion';
import { cn } from '../utils';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold',
    'transition-colors cursor-pointer select-none focus-visible:outline-none',
    'focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45',
  ],
  {
    variants: {
      variant: {
        default: [
          'rounded-lg border border-white/25 bg-gradient-to-b',
          'from-[color:color-mix(in_srgb,var(--ui-accent)_88%,white_18%)] to-[color:var(--ui-accent)]',
          'text-primary-foreground shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.45),0_2px_8px_var(--ui-accent-glow)]',
          'hover:brightness-110',
        ],
        secondary: [
          'rounded-lg border border-[color:var(--ui-glass-border)]',
          '[background-image:var(--ui-glass-bg)] text-secondary-foreground',
          '[box-shadow:var(--ui-glass-shadow)] backdrop-blur-md',
          'hover:[background-image:var(--ui-glass-bg-hover)]',
        ],
        outline: [
          'rounded-lg border border-[color:var(--ui-border)] bg-[color:var(--ui-surface-card)]',
          'text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] backdrop-blur-sm',
          'hover:bg-[color:var(--ui-surface-card-hover)]',
        ],
        ghost: [
          'rounded-lg bg-transparent text-foreground/85',
          'hover:bg-[color:var(--ui-surface-card-hover)] hover:text-foreground',
        ],
        destructive: [
          'rounded-lg border border-white/25',
          'bg-gradient-to-b from-[color:var(--ui-danger-from)] to-[color:var(--ui-danger-to)]',
          'text-destructive-foreground shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.4)] hover:brightness-110',
        ],
        pill: [
          'rounded-full border border-[color:var(--ui-glass-border)]',
          '[background-image:var(--ui-glass-bg)] text-secondary-foreground',
          '[box-shadow:var(--ui-glass-shadow)] backdrop-blur-md',
          'hover:[background-image:var(--ui-glass-bg-hover)]',
        ],
        pillActive: [
          'rounded-full border border-white/35',
          'bg-gradient-to-b from-[color:var(--ui-danger-pill-from)] to-[color:var(--ui-danger-pill-to)]',
          'text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_2px_12px_var(--ui-danger-pill-glow)]',
          'backdrop-blur-md hover:brightness-110',
        ],
        pillBlue: [
          'rounded-full border border-white/35 bg-gradient-to-b',
          'from-[color:color-mix(in_srgb,var(--ui-accent)_88%,white_22%)] to-[color:var(--ui-accent)]',
          'text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.55),0_2px_12px_var(--ui-accent-glow)]',
          'backdrop-blur-md hover:brightness-110',
        ],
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
