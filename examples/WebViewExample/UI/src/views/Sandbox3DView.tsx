import { invoke } from '@dalamud-dr/webview';
import { useDalamudChannel, useDalamudWindow } from '@dalamud-dr/webview/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/surface';
import { WindowShell } from '@/components/ui/window-shell';
import type { SandboxMeta, StageAnchorMode } from '@/features/sandbox/protocol';
import { SandboxEngine } from '@/features/sandbox/SandboxEngine';
import { useI18n } from '@/i18n/useI18n';
import { SPRING_SNAPPY, STAGGER_ITEM } from '@/lib/motion';

export function Sandbox3DView() {
  const winSnap = useDalamudWindow();
  const { t } = useI18n();
  const meta = useDalamudChannel<SandboxMeta>('example.sandbox.meta');
  const [camSync, setCamSync] = useState(true);
  const [showMapFloor, setShowMapFloor] = useState(true);
  const [pixelArt, setPixelArt] = useState(true);
  const [stageMode, setStageMode] = useState<StageAnchorMode>('auto');
  const [isPinned, setIsPinned] = useState(false);
  const [arenaRadius, setArenaRadius] = useState(30);
  const [maxEntities, setMaxEntities] = useState(12);
  const [mockRaid, setMockRaid] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const metaOutRef = useRef<HTMLSpanElement | null>(null);
  const engineRef = useRef<SandboxEngine | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const engine = new SandboxEngine(
      stage,
      {
        camSync,
        showMapFloor,
        pixelArt,
        stageMode,
        arenaRadius,
        maxEntities,
        mockRaid,
        isOpen: winSnap.isOpen,
      },
      (line) => {
        if (metaOutRef.current) metaOutRef.current.textContent = line;
      },
      () => setCamSync(false),
    );
    engineRef.current = engine;
    invoke('example.sandbox.config', { range: arenaRadius, maxEntities }).catch(() => {});

    return () => {
      engineRef.current = null;
      engine.dispose();
    };
    // Mount Three.js engine once per view lifetime; live toggles flow via setOptions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setOptions(
      {
        camSync,
        showMapFloor,
        pixelArt,
        stageMode,
        arenaRadius,
        maxEntities,
        mockRaid,
        isOpen: winSnap.isOpen,
      },
      meta,
    );
  }, [camSync, showMapFloor, pixelArt, stageMode, arenaRadius, maxEntities, mockRaid, winSnap.isOpen, meta]);

  const showBoss = !mockRaid && !!meta?.bossName;
  const hpPct =
    meta && meta.bossMaxHp > 0 ? Math.max(0, Math.min(100, (meta.bossHp / meta.bossMaxHp) * 100)) : 100;
  const showCast = showBoss && !!meta?.castName && (meta?.castTotal ?? 0) > 0.05;
  const castPct =
    meta && meta.castTotal > 0.05
      ? Math.max(0, Math.min(100, (meta.castElapsed / meta.castTotal) * 100))
      : 0;

  const stageLabel = stageMode === 'auto'
    ? t.sandbox.stageAuto
    : stageMode === 'arena'
      ? t.sandbox.stageArena
      : t.sandbox.stageFollow;

  return (
    <WindowShell
      index="06"
      title={t.sandbox.title}
      gridCols={12}
      bodyClassName="grid-rows-1 overflow-hidden"
      overflowBreakpoint="lg"
      keepFooterRightOnCompact
      headerActions={
        <>
          <Button
            id="bStage"
            variant={stageMode === 'follow' ? 'pill' : 'pillBlue'}
            size="xs"
            onClick={() => {
              setStageMode((m) => (m === 'auto' ? 'arena' : m === 'arena' ? 'follow' : 'auto'));
            }}
          >
            {stageLabel}
          </Button>
          <Button
            id="bCam"
            variant={camSync ? 'pillBlue' : 'pill'}
            size="xs"
            onClick={() => setCamSync((v) => !v)}
          >
            {t.sandbox.camSync}
          </Button>
          <Button
            id="bMock"
            variant={mockRaid ? 'pillActive' : 'pill'}
            size="xs"
            onClick={() => setMockRaid((v) => !v)}
          >
            {t.sandbox.mockRaid}
          </Button>
        </>
      }
      headerOverflow={
        <>
          <Button
            id="bPin"
            variant={isPinned ? 'pillActive' : 'pill'}
            size="xs"
            onClick={() => {
              if (isPinned) {
                engineRef.current?.unpinStage();
                setIsPinned(false);
              } else if (engineRef.current?.pinStage()) {
                setIsPinned(true);
              }
            }}
          >
            {isPinned ? t.sandbox.pinned : t.sandbox.pin}
          </Button>
          <Button
            id="bMap"
            variant={showMapFloor ? 'pillBlue' : 'pill'}
            size="xs"
            onClick={() => setShowMapFloor((v) => !v)}
          >
            {t.sandbox.map}
          </Button>
          <Button
            id="bPixel"
            variant={pixelArt ? 'pillBlue' : 'pill'}
            size="xs"
            onClick={() => setPixelArt((v) => !v)}
          >
            {pixelArt ? t.sandbox.pixelArt : t.sandbox.smooth}
          </Button>
          <Button
            id="bRange"
            variant="pill"
            size="xs"
            onClick={() => {
              const next = arenaRadius === 30 ? 45 : arenaRadius === 45 ? 20 : 30;
              setArenaRadius(next);
              engineRef.current?.setZoomForRadius(next);
              invoke('example.sandbox.config', { range: next, maxEntities }).catch(() => {});
            }}
          >
            {arenaRadius}m
          </Button>
          <Button
            id="bCap"
            variant="pill"
            size="xs"
            onClick={() => {
              const next = maxEntities === 12 ? 16 : maxEntities === 16 ? 8 : 12;
              setMaxEntities(next);
              invoke('example.sandbox.config', { range: arenaRadius, maxEntities: next }).catch(() => {});
            }}
          >
            {t.sandbox.capPrefix} {maxEntities}
          </Button>
          <Button
            id="bReset"
            variant="pill"
            size="xs"
            onClick={() => engineRef.current?.resetCamera()}
          >
            {t.sandbox.reset}
          </Button>
        </>
      }
      footerLeft={
        <div className="flex shrink-0 items-center gap-2.5 text-[11px]">
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-[#4af2ff]" /> {t.sandbox.legendYou}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-[#ff6699]" /> {t.sandbox.legendTarget}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-[#ff9457]" /> {t.sandbox.legendEnemy}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <span className="size-2 rounded-full bg-[#74b9ff]" /> {t.sandbox.legendParty}
          </span>
        </div>
      }
      footerRight={
        <Badge variant="outline" className="max-w-full font-mono text-[10.5px] text-sky-200">
          <span id="metaOut" ref={metaOutRef} className="truncate">
            {t.sandbox.waitingStream}
          </span>
        </Badge>
      }
    >
      <Surface
        material="gaussian"
        blur={2.2}
        variants={STAGGER_ITEM}
        className="col-span-12 relative min-h-0 overflow-hidden rounded-2xl border border-sky-300/28 bg-[rgba(10,14,24,0.34)] p-0"
      >
        <div id="stage" ref={stageRef} className="relative h-full w-full cursor-grab active:cursor-grabbing">
          <AnimatePresence>
            {showBoss && (
              <motion.div
                id="bossCard"
                initial={{ opacity: 0, y: -10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.96 }}
                transition={SPRING_SNAPPY}
                className="pointer-events-none absolute top-2.5 right-2.5 left-2.5 flex flex-col gap-1 rounded-xl border border-sky-300/30 bg-[#0a0e18]/75 px-3 py-1.5 text-[11px] text-slate-100"
              >
                <div className="flex items-center justify-between font-semibold">
                  <span id="bossName">
                    {meta.bossName}
                    {meta.zoneName ? ` · ${meta.zoneName}` : ''}
                  </span>
                  <span id="bossHpText" className="font-mono text-rose-300">
                    {hpPct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-orange-400 transition-[width] duration-150"
                    style={{ width: `${hpPct.toFixed(1)}%` }}
                  />
                </div>
                {showCast && (
                  <div className="flex items-center gap-2 text-[10.5px] text-amber-300">
                    <span className="shrink-0 font-semibold">{meta.castName}</span>
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/12">
                      <div className="h-full bg-amber-400" style={{ width: `${castPct.toFixed(1)}%` }} />
                    </div>
                    <span className="shrink-0 font-mono">
                      {meta.castElapsed.toFixed(1)}/{meta.castTotal.toFixed(1)}s
                    </span>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Surface>
    </WindowShell>
  );
}
