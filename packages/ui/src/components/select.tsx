import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../utils';
import { Popover } from './popover';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface SelectProps {
  value: string;
  options: readonly SelectOption[];
  onValueChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  align?: 'start' | 'end';
  size?: 'xs' | 'sm';
  className?: string;
}

export function Select({
  value,
  options,
  onValueChange,
  placeholder = 'Select...',
  disabled = false,
  align = 'start',
  size = 'sm',
  className,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((opt) => opt.value === value);

  return (
    <Popover
      open={open && !disabled}
      onOpenChange={setOpen}
      align={align}
      maxHeight={260}
      trigger={
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          data-dalamud-interactive=""
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'inline-flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-white/18 bg-[color:var(--ui-surface-control)] text-left text-[color:var(--ui-text)] transition-colors hover:border-white/30 hover:bg-black/60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45',
            size === 'xs' ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-2.5 text-xs',
            className,
          )}
        >
          <span className={cn('truncate', !selected && 'text-[color:var(--ui-text-muted)]')}>
            {selected?.label ?? placeholder}
          </span>
          <ChevronDown
            className={cn(
              'size-3.5 shrink-0 text-[color:var(--ui-text-muted)] transition-transform duration-150',
              open && 'rotate-180 text-white',
            )}
          />
        </button>
      }
    >
      <div className="flex flex-col gap-0.5" role="listbox">
        {options.map((opt) => {
          const isSelected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={opt.disabled}
              data-dalamud-interactive=""
              onClick={() => {
                onValueChange(opt.value);
                setOpen(false);
              }}
              className={cn(
                'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors',
                isSelected
                  ? 'bg-[color:var(--ui-accent-soft)] font-semibold text-white'
                  : 'text-slate-200 hover:bg-white/12 hover:text-white',
                opt.disabled && 'pointer-events-none opacity-45',
              )}
            >
              <span className="truncate">{opt.label}</span>
              {isSelected && <Check className="size-3.5 shrink-0 text-[color:var(--ui-accent-hover)]" />}
            </button>
          );
        })}
      </div>
    </Popover>
  );
}
