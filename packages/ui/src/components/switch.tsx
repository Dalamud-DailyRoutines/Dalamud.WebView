import { motion } from 'motion/react';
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
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      data-dalamud-interactive=""
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45',
        checked
          ? 'border-[color:var(--ui-accent)] bg-[color:var(--ui-accent-soft)]'
          : 'border-[color:var(--ui-border)] bg-secondary hover:bg-[color:var(--ui-surface-card-hover)]',
        className,
      )}
    >
      <motion.span
        layout
        transition={SPRING_SNAPPY}
        onAnimationComplete={() => syncDalamudRegions()}
        className={cn(
          'pointer-events-none block size-4.5 rounded-full border shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_2px_6px_rgba(0,0,0,0.45)] backdrop-blur-md',
          checked
            ? 'ml-auto border-white/80 bg-gradient-to-b from-white to-white/80'
            : 'border-[color:var(--ui-border)] bg-gradient-to-b from-white/90 to-slate-200/80',
        )}
      />
    </button>
  );
}
