import { type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, useRef, useState } from 'react';
import { cn } from '../utils';

export interface SliderChangeEvent {
  readonly target: {
    readonly value: string;
    readonly valueAsNumber: number;
  };
}

export interface SliderProps {
  id?: string;
  min?: number;
  max?: number;
  step?: number;
  value?: number;
  defaultValue?: number;
  disabled?: boolean;
  style?: CSSProperties;
  className?: string;
  'aria-label'?: string;
  onValueChange?: (value: number) => void;
  onValueCommit?: (value: number) => void;
  onChange?: (event: SliderChangeEvent) => void;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function countStepDecimals(step: number): number {
  const s = step.toString();
  const dot = s.indexOf('.');
  if (dot >= 0) return s.length - dot - 1;
  const exp = /e-(\d+)$/i.exec(s);
  return exp ? Number(exp[1]) : 0;
}

function quantize(raw: number, min: number, max: number, step: number): number {
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
  const snapped = Math.round((clamp(raw, min, max) - min) / safeStep) * safeStep + min;
  const decimals = countStepDecimals(safeStep);
  const rounded = decimals > 0 ? Number(snapped.toFixed(decimals)) : Math.round(snapped);
  return clamp(rounded, min, max);
}

export function Slider({
  id,
  min = 0,
  max = 100,
  step = 1,
  value,
  defaultValue,
  disabled = false,
  style,
  className,
  'aria-label': ariaLabel,
  onValueChange,
  onValueCommit,
  onChange,
}: SliderProps) {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin + 100;
  const [uncontrolledValue, setUncontrolledValue] = useState<number>(() =>
    quantize(defaultValue ?? safeMin, safeMin, safeMax, step),
  );
  const [dragging, setDragging] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);

  const rawCurrent = value !== undefined ? value : uncontrolledValue;
  const current = quantize(Number.isFinite(rawCurrent) ? rawCurrent : safeMin, safeMin, safeMax, step);
  const latestValueRef = useRef(current);
  latestValueRef.current = current;
  const percent = clamp(((current - safeMin) / (safeMax - safeMin)) * 100, 0, 100);
  const hasCustomTrackBg = Boolean(style?.background || style?.backgroundColor || style?.backgroundImage);

  const commit = (next: number) => {
    const quantized = quantize(next, safeMin, safeMax, step);
    latestValueRef.current = quantized;
    if (value === undefined) {
      setUncontrolledValue(quantized);
    }
    onValueChange?.(quantized);
    onChange?.({
      target: {
        value: String(quantized),
        valueAsNumber: quantized,
      },
    });
    return quantized;
  };

  const pickFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    commit(safeMin + ratio * (safeMax - safeMin));
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    pickFromClientX(e.clientX);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging || disabled) return;
    pickFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    if (dragging) {
      setDragging(false);
      onValueCommit?.(latestValueRef.current);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const fineStep = Number.isFinite(step) && step > 0 ? step : 1;
    const pageStep = Math.max(fineStep, (safeMax - safeMin) / 10);
    let next: number | null = null;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        next = current + fineStep;
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        next = current - fineStep;
        break;
      case 'PageUp':
        next = current + pageStep;
        break;
      case 'PageDown':
        next = current - pageStep;
        break;
      case 'Home':
        next = safeMin;
        break;
      case 'End':
        next = safeMax;
        break;
    }
    if (next === null) return;
    e.preventDefault();
    const committed = commit(next);
    onValueCommit?.(committed);
  };

  return (
    <div
      id={id}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={safeMin}
      aria-valuemax={safeMax}
      aria-valuenow={current}
      aria-disabled={disabled || undefined}
      data-dalamud-interactive=""
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={cn(
        'group relative flex h-5 w-full min-w-0 flex-1 touch-none select-none items-center px-2 focus-visible:outline-none',
        disabled ? 'pointer-events-none cursor-default opacity-45' : 'cursor-pointer',
        className,
      )}
    >
      <div
        ref={trackRef}
        style={style}
        className="relative h-1.5 w-full rounded-full border border-[color:var(--ui-border)] bg-secondary"
      >
        {!hasCustomTrackBg && (
          <div
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-[color:var(--ui-accent)]"
            style={{ width: `${percent}%` }}
          />
        )}
        <span
          className={cn(
            'pointer-events-none absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/85 [background:var(--ui-glass-thumb-bg)] [box-shadow:var(--ui-glass-thumb-shadow)] backdrop-blur-md ring-2 ring-[color:var(--ui-accent)]/45 transition-transform group-hover:scale-105 group-focus-visible:ring-[color:var(--ui-accent)]',
            dragging && 'scale-x-115 scale-y-95 ring-[color:var(--ui-accent)]',
          )}
          style={{ left: `${percent}%` }}
        />
      </div>
    </div>
  );
}
