import { useDalamudWindow } from '@dalamud-dr/webview/react';
import { motion } from 'motion/react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Surface } from '@/components/ui/surface';
import { WindowShell } from '@/components/ui/window-shell';
import { useI18n } from '@/i18n/useI18n';
import { SPRING_SNAPPY, STAGGER_ITEM } from '@/lib/motion';

export function ChromeView() {
  const st = useDalamudWindow();
  const { t } = useI18n();
  const win = window.dalamud?.window;

  const flags = [
    {
      id: 'bTitle',
      label: 'ShowTitleBar',
      on: st.showTitleBar,
      toggle: () => win?.setShowTitleBar(!st.showTitleBar),
    },
    {
      id: 'bBorder',
      label: 'ShowBorder',
      on: st.showBorder,
      toggle: () => win?.setShowBorder(!st.showBorder),
    },
    {
      id: 'bTop',
      label: 'IsTopMost',
      on: st.isTopMost,
      toggle: () => win?.setTopMost(!st.isTopMost),
    },
    {
      id: 'bPin',
      label: 'IsPinned',
      on: st.isPinned,
      toggle: () => win?.setPinned(!st.isPinned),
    },
    {
      id: 'bClick',
      label: 'Clickthrough',
      on: st.isClickthrough,
      toggle: () => win?.setClickthrough(!st.isClickthrough),
    },
    {
      id: 'bResize',
      label: 'AllowResize',
      on: st.allowResize,
      toggle: () => win?.setResizable(!st.allowResize),
    },
  ];

  const opacityPct = Math.round((st.opacity ?? 1) * 100);

  return (
    <WindowShell
      index="01"
      title={t.chrome.title}
      gridCols={12}
      bodyClassName="grid-rows-[auto_minmax(0,1fr)] overflow-hidden"
      headerActions={
        <Button
          id="bDev"
          variant={st.isDevToolsOpen ? 'pillActive' : 'pill'}
          size="xs"
          onClick={() => win?.toggleDevTools?.()}
        >
          {st.isDevToolsOpen ? t.chrome.devToolsOn : t.chrome.devToolsOff}
        </Button>
      }
      footerLeft={
        <div className="flex w-36 sm:w-44 items-center gap-2">
          <span className="shrink-0 text-muted-foreground">{t.chrome.opacity}</span>
          <Slider
            id="opSlider"
            min={0.2}
            max={1}
            step={0.02}
            value={st.opacity ?? 1}
            onChange={(e) => win?.setOpacity(parseFloat(e.target.value))}
          />
          <span id="opVal" className="w-9 text-right font-mono text-white">
            {opacityPct}%
          </span>
        </div>
      }
      footerRight={<Badge variant="outline">{t.chrome.footerRight}</Badge>}
    >
      <Surface
        material="acrylic"
        blur={4.8}
        noise={0.14}
        variants={STAGGER_ITEM}
        className="col-span-12 grid grid-cols-12 gap-2 p-2.5"
      >
        {flags.map((f) => (
          <motion.button
            key={f.id}
            id={f.id}
            type="button"
            data-dalamud-interactive=""
            whileTap={{ scale: 0.97 }}
            onClick={f.toggle}
            className={`col-span-6 lg:col-span-4 flex items-center justify-between rounded-lg border px-2 py-1.5 sm:px-2.5 sm:py-2 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
              f.on
                ? 'border-sky-400/65 bg-primary/35 text-white'
                : 'border-white/14 bg-white/6 text-slate-200 hover:bg-white/12'
            }`}
          >
            <span className="truncate">{f.label}</span>
            <span
              className={`relative flex h-4 w-8 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                f.on ? 'bg-sky-400' : 'bg-white/20'
              }`}
            >
              <motion.span
                layout
                transition={SPRING_SNAPPY}
                className={`block h-3 w-3 rounded-full bg-white shadow ${
                  f.on ? 'ml-auto' : 'mr-auto'
                }`}
              />
            </span>
          </motion.button>
        ))}
      </Surface>

      <Surface
        material="gaussian"
        blur={5.5}
        variants={STAGGER_ITEM}
        className="col-span-12 flex min-h-0 flex-col overflow-hidden p-2.5"
      >
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-sky-300">
          <span>{t.chrome.snapshotTitle}</span>
          <span className="font-mono text-muted-foreground">useDalamudWindow()</span>
        </div>
        <pre
          id="snapOut"
          className="m-0 min-h-0 flex-1 overflow-auto rounded-lg border border-white/10 bg-black/45 p-2.5 font-mono text-[11px] leading-relaxed text-slate-200"
        >
          {JSON.stringify(st, null, 2)}
        </pre>
      </Surface>
    </WindowShell>
  );
}
