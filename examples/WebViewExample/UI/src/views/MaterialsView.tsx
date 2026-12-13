import { invoke } from '@dalamud-dr/webview';
import { useDalamudChannel, useDalamudWindow } from '@dalamud-dr/webview/react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Surface, type SurfaceMaterial } from '@/components/ui/surface';
import { WindowShell } from '@/components/ui/window-shell';
import { useI18n } from '@/i18n/useI18n';
import { SPRING_FOLD, STAGGER_ITEM, syncDalamudRegions } from '@/lib/motion';

type MaterialKey = 'passthrough' | 'glass' | 'acrylic' | 'gaussian';

const CARD_SPECS: readonly { id: MaterialKey; material: SurfaceMaterial; tag: string }[] = [
  { id: 'passthrough', material: 'passthrough', tag: 'data-dalamud-passthrough' },
  { id: 'glass', material: 'glass', tag: 'material = "glass" | refraction 18' },
  { id: 'acrylic', material: 'acrylic', tag: 'material = "acrylic" | blur 5.5' },
  { id: 'gaussian', material: 'gaussian', tag: 'material = "gaussian" | sigma 6.0' },
];

export function MaterialsView() {
  const st = useDalamudWindow();
  const { t } = useI18n();
  const win = window.dalamud?.window;
  const matConfig = useDalamudChannel<{ blurScale?: number }>('example.materials.config', {
    initialValue: { blurScale: 1 },
  });
  const hostBlurScale = typeof matConfig?.blurScale === 'number' ? matConfig.blurScale : 1;
  const [blurScale, setBlurScale] = useState(hostBlurScale);
  const [spotlight, setSpotlight] = useState<SurfaceMaterial | null>(null);

  useEffect(() => {
    setBlurScale(hostBlurScale);
  }, [hostBlurScale]);

  useEffect(() => {
    syncDalamudRegions();
  }, [blurScale]);

  const handleBlurScaleChange = (next: number) => {
    setBlurScale(next);
    invoke('example.materials.setBlurScale', { value: next }).catch(() => {});
  };

  return (
    <WindowShell
      index="02"
      title={t.materials.title}
      gridCols={12}
      bodyClassName={
        spotlight
          ? 'grid-rows-[minmax(0,1.4fr)_minmax(0,1fr)] overflow-hidden'
          : 'grid-rows-2 overflow-hidden'
      }
      overflowBreakpoint="md"
      footerMaterial="solid"
      headerActions={
        spotlight ? (
          <Button
            variant="pillBlue"
            size="xs"
            onClick={() => setSpotlight(null)}
          >
            {t.materials.resetGrid}
          </Button>
        ) : null
      }
      headerOverflow={
        <>
          <Button
            variant={st.isTopMost ? 'pillActive' : 'pill'}
            size="xs"
            onClick={() => win?.setTopMost(!st.isTopMost)}
          >
            {st.isTopMost ? t.materials.topMostOn : t.materials.topMostOff}
          </Button>
          <Button
            variant={st.isPinned ? 'pillActive' : 'pill'}
            size="xs"
            onClick={() => win?.setPinned(!st.isPinned)}
          >
            {st.isPinned ? t.materials.pinnedOn : t.materials.pinnedOff}
          </Button>
          <Button
            variant={st.isClickthrough ? 'pillActive' : 'pill'}
            size="xs"
            onClick={() => win?.setClickthrough(!st.isClickthrough)}
          >
            {st.isClickthrough ? t.materials.clickOn : t.materials.clickOff}
          </Button>
        </>
      }
      footerLeft={
        <div className="flex w-44 sm:w-52 items-center gap-2 text-stone-800">
          <span className="shrink-0 font-semibold">{t.materials.blurScale}</span>
          <Slider
            min={0}
            max={2}
            step={0.05}
            value={blurScale}
            className="accent-sky-600"
            onChange={(e) => handleBlurScaleChange(parseFloat(e.target.value))}
          />
          <span className="w-10 shrink-0 text-right font-mono font-semibold text-stone-900">
            {blurScale.toFixed(2)}x
          </span>
        </div>
      }
      footerRight={
        <Badge className="border-stone-400/50 bg-stone-800/10 text-stone-700">
          {t.materials.footerRight}
        </Badge>
      }
    >
      {CARD_SPECS.map((spec) => {
        const cardText = t.materials.cards[spec.id];
        const isHero = spotlight === spec.material;
        const spanClass = spotlight
          ? isHero
            ? 'col-span-12'
            : 'col-span-4'
          : 'col-span-6';

        const materialProps =
          spec.id === 'glass'
            ? {
                refraction: 18,
                chroma: 2.8,
                edge: 26,
                warp: 1.4,
                tint: '#ffffff22',
                tintStrength: 0.1,
                glow: '#8cd3ff',
                glowStrength: 0.45,
              }
            : spec.id === 'acrylic'
              ? { blur: Number((5.5 * blurScale).toFixed(2)), noise: 0.2 }
              : spec.id === 'gaussian'
                ? { blur: Number((6.0 * blurScale).toFixed(2)) }
                : {};

        return (
          <Surface
            key={spec.id}
            layout
            variants={STAGGER_ITEM}
            transition={SPRING_FOLD}
            material={spec.material}
            data-dalamud-interactive=""
            whileHover={{ y: -2 }}
            onClick={() => setSpotlight((prev) => (prev === spec.material ? null : spec.material))}
            className={`${spanClass} min-h-0 flex cursor-pointer flex-col justify-between overflow-hidden p-2 sm:p-3 text-xs transition-shadow ${
              isHero ? 'ring-1 ring-white/50' : ''
            }`}
            {...materialProps}
          >
            <div className="min-h-0">
              <div className="mb-1 flex items-center justify-between gap-2">
                <h4 className="m-0 truncate text-xs sm:text-[13px] font-bold">{cardText.title}</h4>
                <motion.span
                  layout
                  className="hidden sm:inline-flex shrink-0 rounded-full bg-white/14 px-2 py-0.5 text-[10px] font-semibold"
                >
                  {isHero ? t.materials.focused : t.materials.clickHint}
                </motion.span>
              </div>
              <p
                className={`m-0 text-[11px] sm:text-xs leading-snug sm:leading-relaxed ${
                  spotlight && !isHero
                    ? 'line-clamp-1 sm:line-clamp-2'
                    : 'line-clamp-2 sm:line-clamp-none'
                } opacity-90`}
              >
                {cardText.subtitle}
              </p>
            </div>
            <div className="mt-1 sm:mt-2 truncate font-mono text-[10px] sm:text-[10.5px] opacity-80">{spec.tag}</div>
          </Surface>
        );
      })}
    </WindowShell>
  );
}
