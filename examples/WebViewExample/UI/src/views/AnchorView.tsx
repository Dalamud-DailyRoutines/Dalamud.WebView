import { invoke } from '@dalamud-dr/webview';
import { useDalamudChannel } from '@dalamud-dr/webview/react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Surface } from '@/components/ui/surface';
import { WindowShell } from '@/components/ui/window-shell';
import { useI18n } from '@/i18n/useI18n';
import { SPRING_SNAPPY, STAGGER_ITEM } from '@/lib/motion';

const ADDONS = ['auto', '_PartyList', '_NaviMap', '_ToDoList', 'ChatLog'] as const;
const POINTS = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'] as const;

export function AnchorView() {
  const anchorState = useDalamudChannel<{ addon: string | null }>('example.anchor.status');
  const { t } = useI18n();
  const [point, setPoint] = useState<(typeof POINTS)[number]>('TopLeft');
  const activeAddon = anchorState?.addon ?? null;

  const anchorTo = (addon: string | null, nextPoint = point) => {
    invoke('example.anchor', { addon, point: nextPoint }).catch(() => {});
  };

  return (
    <WindowShell
      index="05"
      title={t.anchor.title}
      gridCols={12}
      bodyClassName="grid-rows-1 overflow-hidden"
      footerMaterial="gaussian"
      headerActions={
        <Badge id="stText" variant={activeAddon ? 'accent' : 'secondary'}>
          {activeAddon ? `${activeAddon} (${point})` : t.anchor.freeStatus}
        </Badge>
      }
      footerLeft={
        <div className="flex items-center gap-0.5 sm:gap-1">
          {POINTS.map((pt) => {
            const active = point === pt;
            return (
              <button
                key={pt}
                type="button"
                data-dalamud-interactive=""
                onClick={() => {
                  setPoint(pt);
                  if (activeAddon) anchorTo(activeAddon, pt);
                }}
                className="relative cursor-pointer rounded-full px-1.5 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-white"
              >
                {active && (
                  <motion.span
                    layoutId="anchor-point-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full bg-primary"
                  />
                )}
                <span className="relative z-10">{pt}</span>
              </button>
            );
          })}
        </div>
      }
      footerRight={<Badge variant="outline">{t.anchor.footerRight}</Badge>}
    >
      <Surface
        material="glass"
        refraction={12}
        chroma={1.8}
        edge={18}
        tint="#7ab8ff18"
        variants={STAGGER_ITEM}
        className="col-span-12 min-h-0 flex flex-wrap content-center items-center gap-1.5 sm:gap-2 overflow-y-auto p-2.5 sm:p-3"
      >
        {ADDONS.map((addon) => {
          const active = activeAddon === addon;
          const label = addon === 'auto' ? t.anchor.smartAuto : addon;
          return (
            <button
              key={addon}
              type="button"
              data-dalamud-interactive=""
              onClick={() => anchorTo(addon)}
              className="relative cursor-pointer rounded-full bg-white/14 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20"
            >
              {active && (
                <motion.span
                  layoutId="anchor-addon-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full bg-primary shadow-[0_0_12px_rgba(59,120,231,0.5)]"
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
        <button
          id="btnDetach"
          type="button"
          data-dalamud-interactive=""
          onClick={() => anchorTo(null)}
          className="cursor-pointer rounded-full bg-rose-500/75 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500"
        >
          {t.anchor.detach}
        </button>
      </Surface>
    </WindowShell>
  );
}
