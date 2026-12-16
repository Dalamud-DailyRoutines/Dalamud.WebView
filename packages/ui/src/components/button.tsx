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
          'rounded-lg bg-secondary text-secondary-foreground border border-white/14 hover:bg-white/20',
        outline:
          'rounded-lg border border-white/20 bg-white/6 text-foreground hover:bg-white/14',
        ghost: 'rounded-lg bg-transparent text-foreground/85 hover:bg-white/12 hover:text-white',
        destructive:
          'rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90',
        pill: 'rounded-full bg-white/14 text-[#e9ecf6] hover:bg-white/22',
        pillActive: 'rounded-full bg-accent text-white shadow-[0_0_12px_rgba(216,92,121,0.45)]',
        pillBlue: 'rounded-full bg-[color:var(--ui-accent)] text-white shadow-[0_0_12px_var(--ui-accent-glow)] hover:bg-[color:var(--ui-accent-hover)]',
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
