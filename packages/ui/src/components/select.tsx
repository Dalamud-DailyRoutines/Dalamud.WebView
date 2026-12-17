import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '../utils';
import { Popover } from './popover';
import { ScrollArea } from './scroll-area';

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

  const groups = useMemo(() => {
    const list: string[] = [];
    for (const opt of options) {
      if (opt.group && !list.includes(opt.group)) {
        list.push(opt.group);
      }
    }
    return list;
  }, [options]);

  const isGrouped = groups.length > 1;
  const [activeGroup, setActiveGroup] = useState<string>(
    () => selected?.group ?? groups[0] ?? '',
  );
  const prevOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!isGrouped) return;
    if (justOpened) {
      setActiveGroup(selected?.group ?? groups[0] ?? '');
    } else if (open && !groups.includes(activeGroup)) {
      setActiveGroup(groups[0] ?? '');
    }
  }, [open, isGrouped, selected?.group, groups, activeGroup]);

  const visibleOptions = useMemo(() => {
    if (!isGrouped) return options;
    return options.filter((opt) => opt.group === activeGroup);
  }, [isGrouped, options, activeGroup]);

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
      minWidth={isGrouped ? 310 : undefined}
      maxHeight={isGrouped ? 320 : 260}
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
            size === 'xs' ? 'h-7 px-2.5 text-xs' : 'h-8 px-2.5 text-xs',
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
      {isGrouped && (
        <div className="mb-1.5 flex flex-wrap gap-1 border-b border-[color:var(--ui-border-subtle)] pb-2">
          {groups.map((grp) => {
            const active = grp === activeGroup;
            return (
              <button
                key={grp}
                type="button"
                data-dalamud-interactive=""
                onClick={() => setActiveGroup(grp)}
                className={cn(
                  'cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-1 focus-visible:ring-ring',
                  active
                    ? 'border-white/35 bg-gradient-to-b from-[color:color-mix(in_srgb,var(--ui-accent)_86%,white_20%)] to-[color:var(--ui-accent)] text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_2px_8px_var(--ui-accent-glow)]'
                    : 'border-transparent text-[color:var(--ui-text-muted)] hover:bg-[color:var(--ui-surface-card-hover)] hover:text-foreground',
                )}
              >
                {grp}
              </button>
            );
          })}
        </div>
      )}
      <ScrollArea
        className={cn('flex flex-col gap-0.5', isGrouped && 'max-h-52 pr-0.5')}
        role="listbox"
      >
        {visibleOptions.map((opt) => {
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
          );
        })}
      </ScrollArea>
    </Popover>
  );
}
