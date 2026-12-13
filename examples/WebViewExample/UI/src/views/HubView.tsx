import { invoke } from '@dalamud-dr/webview';
import { useDalamudChannel } from '@dalamud-dr/webview/react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Surface } from '@/components/ui/surface';
import { WindowShell } from '@/components/ui/window-shell';
import { useI18n } from '@/i18n/useI18n';
import { SPRING_FOLD, SPRING_SNAPPY, STAGGER_ITEM, syncDalamudRegions } from '@/lib/motion';

interface HubOpenMap {
  readonly chrome?: boolean;
  readonly materials?: boolean;
  readonly bridge?: boolean;
  readonly game?: boolean;
  readonly anchor?: boolean;
  readonly sandbox?: boolean;
  readonly peer?: boolean;
}

interface HubStatus {
  readonly fps: number;
  readonly avgMs: number;
  readonly p95Ms: number;
  readonly benchRunning: boolean;
  readonly capabilities: string;
  readonly openWindows: HubOpenMap;
}

type MotionFeel = 'soft' | 'snappy' | 'crisp';

const MOTION_FEEL_TRANSITIONS = {
  soft: SPRING_FOLD,
  snappy: SPRING_SNAPPY,
  crisp: { type: 'spring' as const, stiffness: 620, damping: 36, mass: 0.6 },
};

const SHOWCASE_IDS = [
  { id: 'chrome', index: '01' },
  { id: 'materials', index: '02' },
  { id: 'bridge', index: '03' },
  { id: 'game', index: '04' },
  { id: 'anchor', index: '05' },
  { id: 'sandbox', index: '06' },
] as const;

const SIZE_PRESETS = [
  { key: 'presetCompact', w: 480, h: 400 },
  { key: 'presetDefault', w: 640, h: 460 },
  { key: 'presetWide', w: 840, h: 520 },
] as const;

export function HubView() {
  const { locale, t, setLocale } = useI18n();
  const status = useDalamudChannel<HubStatus>('example.hub.status');
  const open = status?.openWindows ?? {};

  const [motionFeel, setMotionFeel] = useState<MotionFeel>('snappy');
  const [glowEnabled, setGlowEnabled] = useState(true);
  const [glowIntensity, setGlowIntensity] = useState(0.4);

  useEffect(() => {
    syncDalamudRegions();
  }, [glowEnabled, glowIntensity]);

  const act = (action: string, extra?: Record<string, unknown>) => {
    invoke('example.hub.action', { action, ...extra }).catch(() => {});
  };

  const activeTransition = MOTION_FEEL_TRANSITIONS[motionFeel];

  return (
    <WindowShell
      index="00"
      title={t.hub.title}
      gridCols={12}
      bodyClassName="grid-rows-[auto_minmax(0,1fr)] overflow-hidden md:grid-cols-24 md:grid-rows-1"
      overflowBreakpoint="md"
      footerMaterial="gaussian"
      headerActions={
        <div
          id="btnLocale"
          role="group"
          data-dalamud-interactive=""
          className="flex items-center rounded-full border border-white/18 bg-black/30 p-0.5 text-[11px] font-semibold"
        >
          {(['zh-CN', 'en-US'] as const).map((loc) => {
            const active = locale === loc;
            return (
              <button
                key={loc}
                type="button"
                onClick={() => setLocale(loc)}
                className="relative cursor-pointer rounded-full px-2 py-0.5 text-white"
              >
                {active && (
                  <motion.span
                    layoutId="hub-locale-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-primary shadow-[0_0_10px_rgba(59,120,231,0.55)]"
                  />
                )}
                <span className="relative z-10">{loc === 'zh-CN' ? '中' : 'EN'}</span>
              </button>
            );
          })}
        </div>
      }
      headerOverflow={
        <>
          <Button variant="pillBlue" size="xs" onClick={() => act('openAll')}>
            {t.hub.openAll}
          </Button>
          <Button variant="pill" size="xs" onClick={() => act('closeAll')}>
            {t.hub.closeAll}
          </Button>
          <Button
            variant={open.peer ? 'pillActive' : 'pill'}
            size="xs"
            onClick={() => act('toggle', { target: 'peer' })}
          >
            {t.hub.imguiInterop}
          </Button>
        </>
      }
      footerLeft={
        <div className="flex items-center gap-1.5">
          {SIZE_PRESETS.map((p) => (
            <Button
              key={p.key}
              variant="pill"
              size="xs"
              onClick={() => {
                act('setSize', { width: p.w, height: p.h });
                window.dalamud?.window?.setSize?.(p.w, p.h);
              }}
            >
              {t.hub[p.key]}
            </Button>
          ))}
        </div>
      }
      footerRight={
        <Badge variant="outline">
          {t.hub.footerRight}
        </Badge>
      }
    >
      <Surface
        material="acrylic"
        blur={4.8}
        noise={0.14}
        variants={STAGGER_ITEM}
        className="col-span-12 md:col-span-14 min-h-0 flex flex-col overflow-hidden p-2 sm:p-2.5"
      >
        <div className="grid min-h-0 flex-1 grid-cols-3 md:grid-cols-2 auto-rows-fr gap-1.5 sm:gap-2 overflow-y-auto">
          {SHOWCASE_IDS.map((s) => {
            const isOpen = !!open[s.id];
            const cardText = t.hub.showcases[s.id];
            return (
              <motion.button
                key={s.id}
                type="button"
                data-dalamud-interactive=""
                whileHover={{ y: -1.5 }}
                whileTap={{ scale: 0.97 }}
                transition={SPRING_SNAPPY}
                onClick={() => act('toggle', { target: s.id })}
                className={`flex cursor-pointer flex-col justify-between rounded-xl border p-2 md:p-2.5 text-left transition-colors ${
                  isOpen
                    ? 'border-sky-400/65 bg-primary/28 text-white'
                    : 'border-white/14 bg-white/6 text-slate-200 hover:bg-white/12'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono text-[10.5px] font-bold text-sky-300">{s.index}</span>
                  <span
                    className={`size-2 rounded-full transition-colors ${
                      isOpen ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-white/25'
                    }`}
                  />
                </div>
                <div>
                  <div className="truncate text-[11px] md:text-xs font-bold leading-tight">{cardText.name}</div>
                  <div className="hidden md:block mt-0.5 text-[10.5px] text-muted-foreground">{cardText.desc}</div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </Surface>

      <Surface
        material="glass"
        refraction={14}
        chroma={2.0}
        edge={22}
        tint="#6ea8ff16"
        glow="#7cc4ff"
        glowStrength={glowEnabled ? glowIntensity : 0}
        variants={STAGGER_ITEM}
        className="col-span-12 md:col-span-10 min-h-0 flex flex-col overflow-hidden p-2 md:p-3"
      >
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5 md:gap-2 overflow-y-auto">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-sky-200">
              <span>{t.hub.telemetryTitle}</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] text-emerald-300">
                  {status ? `${status.fps.toFixed(1)} fps` : '-- fps'}
                </span>
                <Button
                  variant={status?.benchRunning ? 'destructive' : 'pill'}
                  size="xs"
                  onClick={() => act('bench', { seconds: 5 })}
                >
                  {status?.benchRunning ? t.hub.benchRunning : t.hub.runBench}
                </Button>
              </div>
            </div>
            <div className="rounded-lg border border-white/14 bg-black/35 px-2 py-1.5 md:px-2.5 md:py-2 font-mono text-[11px] text-slate-200">
              <div>
                Avg: {status ? `${status.avgMs.toFixed(2)}ms` : '--'} | P95:{' '}
                {status ? `${status.p95Ms.toFixed(2)}ms` : '--'}
              </div>
              <div className="mt-1 truncate text-[10px] text-muted-foreground">
                {status?.capabilities ?? 'CEF DX11 ZeroCopy'}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 md:gap-2 rounded-xl border border-white/14 bg-black/28 p-2 md:p-2.5">
            <div className="text-[11px] font-bold text-sky-200">{t.hub.componentsTitle}</div>

            <div
              role="group"
              data-dalamud-interactive=""
              className="grid grid-cols-3 rounded-lg border border-white/14 bg-black/35 p-0.5 text-[11px] font-semibold"
            >
              {(['soft', 'snappy', 'crisp'] as const).map((feel) => {
                const active = motionFeel === feel;
                const label = feel === 'soft'
                  ? t.hub.presetSoft
                  : feel === 'snappy'
                    ? t.hub.presetSnappy
                    : t.hub.presetCrisp;
                return (
                  <button
                    key={feel}
                    type="button"
                    onClick={() => setMotionFeel(feel)}
                    className="relative cursor-pointer rounded-md py-1 text-white"
                  >
                    {active && (
                      <motion.span
                        layoutId="hub-motion-preset"
                        transition={activeTransition}
                        className="absolute inset-0 rounded-md bg-white/18"
                      />
                    )}
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 items-center gap-1.5 md:flex md:flex-col md:items-stretch md:gap-2">
              <button
                type="button"
                data-dalamud-interactive=""
                onClick={() => setGlowEnabled((v) => !v)}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-white/12 bg-white/6 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/12"
              >
                <span className="truncate">{t.hub.glowToggle}</span>
                <span
                  className={`relative flex h-4 w-8 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    glowEnabled ? 'bg-sky-400' : 'bg-white/20'
                  }`}
                >
                  <motion.span
                    layout
                    transition={activeTransition}
                    className={`block h-3 w-3 rounded-full bg-white shadow ${
                      glowEnabled ? 'ml-auto' : 'mr-auto'
                    }`}
                  />
                </span>
              </button>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="truncate text-muted-foreground">{t.hub.intensityLabel}</span>
                  <span className="font-mono text-white">
                    {(glowEnabled ? glowIntensity : 0).toFixed(2)}
                  </span>
                </div>
                <Slider
                  min={0.1}
                  max={0.85}
                  step={0.05}
                  value={glowIntensity}
                  disabled={!glowEnabled}
                  onChange={(e) => setGlowIntensity(parseFloat(e.target.value))}
                />
              </div>
            </div>
          </div>
        </div>
      </Surface>
    </WindowShell>
  );
}
