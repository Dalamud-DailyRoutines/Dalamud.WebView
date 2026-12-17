import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../utils';
import { Popover } from './popover';

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly group?: string;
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

  const moveSelection = (delta: number) => {
    const enabled = options.filter((o) => !o.disabled);
    if (enabled.length === 0) return;
    const idx = enabled.findIndex((o) => o.value === value);
    const nextIdx = idx < 0 ? 0 : (idx + delta + enabled.length) % enabled.length;
    onValueChange(enabled[nextIdx].value);
  };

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
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (!open) setOpen(true);
              else moveSelection(1);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              if (!open) setOpen(true);
              else moveSelection(-1);
            }
          }}
          className={cn(
            'inline-flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[color:var(--ui-border)] bg-[color:var(--ui-surface-control)] text-left text-[color:var(--ui-text)] transition-colors hover:border-[color:var(--ui-accent)]/60 hover:bg-[color:var(--ui-surface-card-hover)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45',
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
              open && 'rotate-180 text-foreground',
            )}
          />
        </button>
      }
    >
      <div className="flex flex-col gap-0.5" role="listbox">
        {options.map((opt, idx) => {
          const isSelected = opt.value === value;
          const prevGroup = idx > 0 ? options[idx - 1]?.group : undefined;
          const showGroupHeader = Boolean(opt.group && opt.group !== prevGroup);
          return (
            <div key={opt.value} className="flex flex-col">
              {showGroupHeader && (
                <div
                  className={cn(
                    'px-2.5 pt-2 pb-1 text-[10px] font-semibold tracking-wider text-[color:var(--ui-text-muted)] uppercase select-none',
                    idx > 0 && 'mt-1 border-t border-[color:var(--ui-border-subtle)]',
                  )}
                >
                  {opt.group}
                </div>
              )}
              <button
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
                  'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                  isSelected
                    ? 'bg-[color:var(--ui-accent-soft)] font-semibold text-foreground'
                    : 'text-foreground/85 hover:bg-[color:var(--ui-surface-card-hover)] hover:text-foreground',
                  opt.disabled && 'pointer-events-none opacity-45',
                )}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="size-3.5 shrink-0 text-[color:var(--ui-accent)]" />}
              </button>
            </div>
          );
        })}
      </div>
    </Popover>
  );
}
