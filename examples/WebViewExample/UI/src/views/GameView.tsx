import { iconUrl, openMap } from '@dalamud-dr/webview';
import { useDalamudTheme } from '@dalamud-dr/webview/react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Surface } from '@/components/ui/surface';
import { WindowShell } from '@/components/ui/window-shell';
import { useI18n } from '@/i18n/useI18n';
import { SPRING_SNAPPY, STAGGER_ITEM } from '@/lib/motion';

const DEMO_ITEMS = [
  { itemId: 2, iconId: 20001, label: 'Fire Shard', hq: false },
  { itemId: 3, iconId: 20002, label: 'Ice Shard', hq: false },
  { itemId: 4, iconId: 20003, label: 'Wind Shard', hq: false },
  { itemId: 4551, iconId: 20601, label: 'Hi-Potion', hq: true },
  { itemId: 1, iconId: 65002, label: 'Gil', hq: false },
] as const;

export function GameView() {
  const theme = useDalamudTheme();
  const { t } = useI18n();
  const [imeVal, setImeVal] = useState('');

  const swatches: [string, string][] = [
    ['accent', theme.accent],
    ['windowBg', theme.windowBg],
    ['childBg', theme.childBg],
    ['header', theme.header],
    ['border', theme.border],
  ];

  return (
    <WindowShell
      index="04"
      title={t.game.title}
      gridCols={12}
      bodyClassName="grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden md:grid-cols-24 md:grid-rows-[auto_minmax(0,1fr)]"
      footerLeft={
        <span id="themeMeta" className="truncate font-mono text-slate-200">
          scheme={theme.colorScheme} | font={theme.fontSize}px | round={theme.windowRounding}px
        </span>
      }
      footerRight={<Badge variant="outline">{t.game.footerRight}</Badge>}
    >
      <Surface
        material="acrylic"
        blur={4.5}
        noise={0.12}
        variants={STAGGER_ITEM}
        className="col-span-12 md:col-span-24 flex flex-col gap-1.5 sm:gap-2 overflow-hidden p-2.5 sm:p-3"
      >
        <h4 className="m-0 text-xs font-bold text-sky-300">
          {t.game.sectionAssets}
        </h4>
        <div id="iconGrid" className="flex gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {DEMO_ITEMS.map((item) => (
            <motion.div
              key={item.itemId}
              data-dalamud-interactive=""
              data-dalamud-item={String(item.itemId)}
              data-dalamud-link="true"
              data-dalamud-hq={item.hq ? '' : undefined}
              whileHover={{ y: -2, scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              transition={SPRING_SNAPPY}
              className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-white/16 bg-white/8 px-2.5 py-1.5 text-xs hover:border-sky-400"
            >
              <img
                src={iconUrl(item.iconId, { hq: item.hq })}
                alt={item.label}
                className="size-7 rounded-md"
              />
              <span>{item.label}</span>
            </motion.div>
          ))}
        </div>
      </Surface>

      <Surface
        material="gaussian"
        blur={5.2}
        variants={STAGGER_ITEM}
        style={{
          background: 'color-mix(in srgb, var(--dalamud-window-bg, #1a1e2b) 72%, transparent)',
          borderColor: 'var(--dalamud-accent, #4a85e6)',
        }}
        className="col-span-12 md:col-span-14 min-h-0 flex flex-col gap-1.5 sm:gap-2 overflow-hidden p-2.5 sm:p-3 transition-colors duration-300"
      >
        <h4 className="m-0 text-xs font-bold" style={{ color: 'var(--dalamud-accent, #6ea3ff)' }}>
          {t.game.sectionTheme}
        </h4>
        <div id="swatches" className="flex min-h-0 flex-1 flex-wrap content-start gap-1.5 overflow-y-auto text-[11px]">
          {swatches.map(([k, v]) => (
            <div
              key={k}
              className="flex items-center gap-1.5 rounded-md bg-black/35 px-2 py-1"
            >
              <span
                className="size-3 shrink-0 rounded-[3px] border border-white/35 transition-colors duration-300"
                style={{ background: v }}
              />
              <span className="font-mono text-[10.5px]">
                {k}: {v}
              </span>
            </div>
          ))}
        </div>
      </Surface>

      <Surface
        material="glass"
        refraction={12}
        chroma={1.8}
        edge={20}
        tint="#ffffff16"
        variants={STAGGER_ITEM}
        className="col-span-12 md:col-span-10 min-h-0 flex flex-col justify-between gap-1.5 sm:gap-2 overflow-hidden p-2.5 sm:p-3"
      >
        <h4 className="m-0 text-xs font-bold text-white">{t.game.sectionInput}</h4>
        <Input
          id="imeBox"
          value={imeVal}
          onChange={(e) => setImeVal(e.target.value)}
          placeholder={t.game.imePlaceholder}
        />
        <Button id="btnMap" size="xs" onClick={() => openMap(129, 15, 11.4, 11.3)}>
          {t.game.btnMap}
        </Button>
      </Surface>
    </WindowShell>
  );
}
