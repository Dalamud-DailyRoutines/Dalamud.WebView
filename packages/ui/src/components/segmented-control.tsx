import { motion } from 'motion/react';
import { useId } from 'react';
import { SPRING_SNAPPY, syncDalamudRegions } from '../motion';
import { cn } from '../utils';

export interface SegmentedOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly badge?: string | number;
  readonly disabled?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onValueChange: (value: T) => void;
  size?: 'xs' | 'sm';
  disabled?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onValueChange,
  size = 'sm',
  disabled = false,
  className,
}: SegmentedControlProps<T>) {
  const layoutGroupId = useId();

  return (
    <div
      role="tablist"
      data-dalamud-interactive=""
      className={cn(
        'inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-[color:var(--ui-border)]',
        'bg-[color:var(--ui-surface-control)] p-0.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.18)]',
        disabled && 'pointer-events-none opacity-45',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const optDisabled = disabled || opt.disabled;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={optDisabled}
            data-dalamud-interactive=""
            onClick={() => onValueChange(opt.value)}
            className={cn(
              'relative cursor-pointer select-none rounded-lg font-medium whitespace-nowrap transition-colors',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
              size === 'xs' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1 text-xs',
              active ? 'text-white' : 'text-[color:var(--ui-text-muted)] hover:text-foreground',
              optDisabled && 'pointer-events-none opacity-45',
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutGroupId}
                transition={SPRING_SNAPPY}
                onAnimationStart={() => syncDalamudRegions()}
                onAnimationComplete={() => syncDalamudRegions()}
                className={cn(
                  'pointer-events-none absolute inset-0 rounded-lg border border-white/40',
                  'bg-gradient-to-b from-[color:color-mix(in_srgb,var(--ui-accent)_86%,white_22%)]',
                  'to-[color:var(--ui-accent)] backdrop-blur-md',
                  'shadow-[inset_0_1px_1px_rgba(255,255,255,0.58),' +
                    'inset_0_-1px_1px_rgba(255,255,255,0.16),0_2px_10px_var(--ui-accent-glow)]',
                )}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5 leading-none">
              <span>{opt.label}</span>
              {opt.badge !== undefined && (
                <span className="font-mono text-[10px] tabular-nums opacity-80">{opt.badge}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
