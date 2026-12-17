import { ChevronDown } from 'lucide-react';
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { clamp, cn } from '../utils';
import { Input } from './input';
import { Popover } from './popover';
import { Slider } from './slider';
import { Tooltip } from './tooltip';

export interface ColorPickerProps {
  value: string;
  onValueChange: (value: string) => void;
  showAlpha?: boolean;
  presets?: readonly string[];
  className?: string;
}

interface RgbaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

interface HsvaColor {
  h: number;
  s: number;
  v: number;
  a: number;
}

const DEFAULT_SWATCHES = [
  '#3b78e7',
  '#5e96f2',
  '#8b5cf6',
  '#d85c79',
  '#10b981',
  '#f59e0b',
  '#f4f6fb',
  'rgba(18, 20, 28, 0.56)',
];

function parseColor(raw: string): RgbaColor {
  const s = raw.trim();
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(s);
  if (hexMatch) {
    const h = hexMatch[1];
    if (h.length === 3) {
      return {
        r: parseInt(h[0] + h[0], 16),
        g: parseInt(h[1] + h[1], 16),
        b: parseInt(h[2] + h[2], 16),
        a: 1,
      };
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }

  const rgbaMatch =
    /^rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+))?\s*\)$/i.exec(s);
  if (rgbaMatch) {
    return {
      r: clamp(Math.round(Number(rgbaMatch[1])), 0, 255),
      g: clamp(Math.round(Number(rgbaMatch[2])), 0, 255),
      b: clamp(Math.round(Number(rgbaMatch[3])), 0, 255),
      a: rgbaMatch[4] !== undefined ? clamp(Number(rgbaMatch[4]), 0, 1) : 1,
    };
  }

  return { r: 59, g: 120, b: 231, a: 1 };
}

function rgbaToHsva({ r, g, b, a }: RgbaColor): HsvaColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max, a };
}

function hsvaToRgba({ h, s, v, a }: HsvaColor): RgbaColor {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (h < 60) {
    rn = c;
    gn = x;
  } else if (h < 120) {
    rn = x;
    gn = c;
  } else if (h < 180) {
    gn = c;
    bn = x;
  } else if (h < 240) {
    gn = x;
    bn = c;
  } else if (h < 300) {
    rn = x;
    bn = c;
  } else {
    rn = c;
    bn = x;
  }
  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
    a: clamp(a, 0, 1),
  };
}

function formatColor({ r, g, b, a }: RgbaColor): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  if (a >= 0.995) {
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(2))})`;
}

export function ColorPicker({
  value,
  onValueChange,
  showAlpha = true,
  presets = DEFAULT_SWATCHES,
  className,
}: ColorPickerProps) {
  const [open, setOpen] = useState(false);
  const [draftText, setDraftText] = useState(value);
  const padRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const rgba = parseColor(value);
  const hsva = rgbaToHsva(rgba);
  const hueHex = formatColor(hsvaToRgba({ h: hsva.h, s: 1, v: 1, a: 1 }));

  useEffect(() => {
    if (!draggingRef.current) {
      setDraftText(value);
    }
  }, [value]);

  const emitHsva = (next: HsvaColor) => {
    const nextStr = formatColor(hsvaToRgba(next));
    setDraftText(nextStr);
    onValueChange(nextStr);
  };

  const pickFromPad = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const s = clamp((clientX - rect.left) / rect.width, 0, 1);
    const v = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
    emitHsva({ ...hsva, s, v });
  };

  const handlePadPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    pickFromPad(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    pickFromPad(e.clientX, e.clientY);
  };

  const handlePadPointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      minWidth={240}
      maxHeight={340}
      trigger={
        <button
          type="button"
          data-dalamud-interactive=""
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border',
            'border-[color:var(--ui-border)] bg-[color:var(--ui-surface-control)] px-2',
            'text-xs text-[color:var(--ui-text)] transition-colors',
            'hover:border-[color:var(--ui-accent)]/60 focus-visible:outline-none',
            'focus-visible:ring-1 focus-visible:ring-ring',
            className,
          )}
        >
          <span
            className={cn(
              'relative size-4 shrink-0 overflow-hidden rounded',
              'border border-[color:var(--ui-border)] shadow-inner',
            )}
            style={{
              backgroundImage:
                'repeating-conic-gradient(rgba(128,128,128,0.3) 0% 25%, transparent 0% 50%)',
              backgroundSize: '6px 6px',
            }}
          >
            <span className="absolute inset-0" style={{ background: value }} />
          </span>
          <span className="max-w-44 truncate font-mono text-xs">{value}</span>
          <ChevronDown className="size-3 shrink-0 text-[color:var(--ui-text-muted)]" />
        </button>
      }
    >
      <div className="w-56 space-y-2.5 p-1" data-dalamud-interactive="">
        <div
          ref={padRef}
          data-dalamud-interactive=""
          onPointerDown={handlePadPointerDown}
          onPointerMove={handlePadPointerMove}
          onPointerUp={handlePadPointerUp}
          onPointerCancel={handlePadPointerUp}
          className={cn(
            'relative h-32 w-full cursor-crosshair overflow-hidden',
            'rounded-lg border border-[color:var(--ui-border)]',
          )}
          style={{ backgroundColor: hueHex }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-white to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-black to-transparent" />
          <div
            className={cn(
              'pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2',
              'rounded-full border-2 border-white shadow-[0_0_4px_rgba(0,0,0,0.85)]',
            )}
            style={{ left: `${hsva.s * 100}%`, top: `${(1 - hsva.v) * 100}%` }}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="w-6 font-mono text-xs text-[color:var(--ui-text-muted)]">H</span>
            <Slider
              min={0}
              max={359}
              step={1}
              value={Math.round(hsva.h)}
              onChange={(e) => emitHsva({ ...hsva, h: Number(e.target.value) })}
              style={{
                background:
                  'linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)',
              }}
            />
          </div>

          {showAlpha && (
            <div className="flex items-center gap-2">
              <span className="w-6 font-mono text-xs text-[color:var(--ui-text-muted)]">A</span>
              <Slider
                min={0}
                max={100}
                step={1}
                value={Math.round(hsva.a * 100)}
                onChange={(e) => emitHsva({ ...hsva, a: Number(e.target.value) / 100 })}
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {presets.map((swatch) => (
            <Tooltip key={swatch} content={swatch} side="top">
              <button
                type="button"
                data-dalamud-interactive=""
                aria-label={swatch}
                onClick={() => {
                  setDraftText(swatch);
                  onValueChange(swatch);
                }}
                className={cn(
                  'size-5.5 cursor-pointer rounded-md border border-[color:var(--ui-border)]',
                  'transition-transform hover:scale-110 focus-visible:outline-none',
                  'focus-visible:ring-1 focus-visible:ring-ring',
                  value.toLowerCase() === swatch.toLowerCase() && 'ring-2 ring-[color:var(--ui-accent)]',
                )}
                style={{ background: swatch }}
              />
            </Tooltip>
          ))}
        </div>

        <Input
          value={draftText}
          onChange={(e) => {
            const next = e.target.value;
            setDraftText(next);
            const trimmed = next.trim();
            if (
              /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed) ||
              /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(trimmed)
            ) {
              onValueChange(trimmed);
            }
          }}
          className="h-7 font-mono text-xs"
        />
      </div>
    </Popover>
  );
}
