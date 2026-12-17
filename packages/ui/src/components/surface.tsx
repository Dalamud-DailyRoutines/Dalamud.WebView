import { type HTMLMotionProps, motion } from 'motion/react';
import { SPRING_FOLD, syncDalamudRegions } from '../motion';
import { cn } from '../utils';

export type SurfaceMaterial = 'acrylic' | 'glass' | 'gaussian' | 'solid' | 'passthrough';

export interface SurfaceProps extends HTMLMotionProps<'div'> {
  material?: SurfaceMaterial;
  blur?: number;
  noise?: number;
  blurRounding?: number;
  refraction?: number;
  chroma?: number;
  edge?: number;
  warp?: number;
  tint?: string;
  tintStrength?: number;
  glow?: string;
  glowStrength?: number;
}

const MATERIAL_STYLES: Record<SurfaceMaterial, string> = {
  acrylic: [
    'rounded-[var(--ui-radius-shell)] border border-[color:var(--ui-border)]',
    'bg-[color:var(--ui-surface-acrylic)] text-[color:var(--ui-text)]',
  ].join(' '),
  glass: [
    'rounded-[calc(var(--ui-radius-shell)+2px)] border border-[color:var(--ui-border)]',
    'bg-[color:var(--ui-surface-glass)] text-[color:var(--ui-text)]',
  ].join(' '),
  gaussian: [
    'rounded-[var(--ui-radius-shell)] border border-[color:var(--ui-border)]',
    'bg-[color:var(--ui-surface-gaussian)] text-[color:var(--ui-text)]',
  ].join(' '),
  solid: [
    'rounded-[11px] border border-[color:var(--ui-surface-solid-border)]',
    'bg-[color:var(--ui-surface-solid-bg)] text-[color:var(--ui-surface-solid-text)]',
  ].join(' '),
  passthrough: [
    'rounded-[var(--ui-radius-shell)] border-[1.5px] border-dashed border-white/60',
    'bg-transparent text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.88)]',
  ].join(' '),
};

export function Surface({
  material = 'acrylic',
  blur,
  noise,
  blurRounding,
  refraction,
  chroma,
  edge,
  warp,
  tint,
  tintStrength,
  glow,
  glowStrength,
  className,
  onUpdate,
  onAnimationComplete,
  transition,
  ...rest
}: SurfaceProps) {
  const resolvedBlur = blur ?? (material === 'acrylic' ? 3.2 : material === 'gaussian' ? 3.6 : undefined);
  const resolvedNoise = noise ?? (material === 'acrylic' ? 0.12 : undefined);

  const materialAttrs: Record<string, string | number | undefined> =
    material === 'passthrough'
      ? { 'data-dalamud-passthrough': '' }
      : material === 'solid'
        ? {}
        : {
            'data-dalamud-material': material,
            'data-dalamud-blur': resolvedBlur,
            'data-dalamud-blur-noise': resolvedNoise,
            'data-dalamud-blur-rounding': blurRounding,
            'data-dalamud-refraction': refraction,
            'data-dalamud-chroma': chroma,
            'data-dalamud-edge': edge,
            'data-dalamud-warp': warp,
            'data-dalamud-tint': tint,
            'data-dalamud-tint-strength': tintStrength,
            'data-dalamud-glow': glow,
            'data-dalamud-glow-strength': glowStrength,
          };

  return (
    <motion.div
      className={cn(MATERIAL_STYLES[material], className)}
      transition={transition ?? SPRING_FOLD}
      onUpdate={(latest) => {
        syncDalamudRegions();
        onUpdate?.(latest);
      }}
      onAnimationComplete={(def) => {
        syncDalamudRegions();
        onAnimationComplete?.(def);
      }}
      {...materialAttrs}
      {...rest}
    />
  );
}
