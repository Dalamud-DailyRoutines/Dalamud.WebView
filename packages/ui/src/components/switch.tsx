import { motion } from 'motion/react';
import { useState } from 'react';
import { SPRING_SNAPPY, syncDalamudRegions } from '../motion';
import { cn } from '../utils';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  disabled = false,
  className,
  'aria-label': ariaLabel,
}: SwitchProps) {
  const [pressed, setPressed] = useState(false);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      data-dalamud-interactive=""
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full',
        'border p-0.5 backdrop-blur-md transition-all focus-visible:outline-none',
        'focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45',
        checked
          ? [
              'border-[color:color-mix(in_srgb,var(--ui-accent)_85%,white_20%)]',
              'bg-[color:color-mix(in_srgb,var(--ui-accent)_72%,transparent)]',
              'shadow-[inset_0_1px_2px_rgba(255,255,255,0.28),0_0_10px_var(--ui-accent-glow)]',
            ]
          : [
              'border-[color:var(--ui-border)] bg-[color:var(--ui-surface-control)]',
              'shadow-[inset_0_1px_2px_rgba(0,0,0,0.2)] hover:bg-[color:var(--ui-surface-card-hover)]',
            ],
        className,
      )}
    >
      <motion.span
        layout
        animate={{
          scaleX: pressed && !disabled ? 1.2 : 1,
          scaleY: pressed && !disabled ? 0.94 : 1,
        }}
        transition={SPRING_SNAPPY}
        onAnimationComplete={() => syncDalamudRegions()}
        className={cn(
          'pointer-events-none block size-4.5 rounded-full border border-white/80',
          '[background:var(--ui-glass-thumb-bg)] [box-shadow:var(--ui-glass-thumb-shadow)] backdrop-blur-md',
          checked && 'ml-auto',
        )}
      />
    </button>
  );
}
