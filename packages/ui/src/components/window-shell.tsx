import { Minus, Plus, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { type CSSProperties, type ReactNode, useState } from 'react';
import {
  EASE_FOLD_EXIT,
  SPRING_FOLD,
  SPRING_SNAPPY,
  STAGGER_CONTAINER,
  syncDalamudRegions,
} from '../motion';
import { cn } from '../utils';
import { Badge } from './badge';
import { Button } from './button';
import { Surface, type SurfaceMaterial } from './surface';
import { Tooltip } from './tooltip';

export interface WindowShellLabels {
  controls: string;
  foldPanel: string;
  expandPanel: string;
  closeWindow: string;
  resizeHint: string;
}

export const DEFAULT_WINDOW_SHELL_LABELS: WindowShellLabels = {
  controls: 'Controls',
  foldPanel: 'Fold panel',
  expandPanel: 'Expand panel',
  closeWindow: 'Close window',
  resizeHint: 'Drag corner to resize',
};

export interface WindowShellProps {
  index?: string;
  title: string;
  gridCols?: 12 | 24;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  headerActions?: ReactNode;
  headerOverflow?: ReactNode;
  overflowBreakpoint?: 'md' | 'lg';
  headerStyle?: CSSProperties;
  footerLeft?: ReactNode;
  footerRight?: ReactNode;
  keepFooterRightOnCompact?: boolean;
  footerMaterial?: Exclude<SurfaceMaterial, 'glass' | 'passthrough'>;
  showFooter?: boolean;
  headerClassName?: string;
  bodyClassName?: string;
  defaultFolded?: boolean;
  folded?: boolean;
  onFoldedChange?: (folded: boolean) => void;
  onClose?: () => void;
  labels?: Partial<WindowShellLabels>;
  children: ReactNode;
}

export function WindowShell({
  index,
  title,
  gridCols = 12,
  minWidth,
  minHeight,
  maxWidth,
  maxHeight,
  headerActions,
  headerOverflow,
  overflowBreakpoint = 'lg',
  headerStyle,
  footerLeft,
  footerRight,
  keepFooterRightOnCompact = false,
  footerMaterial = 'acrylic',
  showFooter = true,
  headerClassName,
  bodyClassName,
  defaultFolded = false,
  folded: controlledFolded,
  onFoldedChange,
  onClose,
  labels: labelOverrides,
  children,
}: WindowShellProps) {
  const [uncontrolledFolded, setUncontrolledFolded] = useState(defaultFolded);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const folded = controlledFolded ?? uncontrolledFolded;
  const labels: WindowShellLabels = { ...DEFAULT_WINDOW_SHELL_LABELS, ...labelOverrides };

  const setFolded = (next: boolean) => {
    if (controlledFolded === undefined) {
      setUncontrolledFolded(next);
    }
    onFoldedChange?.(next);
  };

  const handleClose = onClose ?? (() => window.dalamud?.window?.close());
  const gridClass = gridCols === 24 ? 'grid-cols-24' : 'grid-cols-12';
  const inlineOverflowClass =
    overflowBreakpoint === 'md'
      ? 'hidden items-center gap-1.5 md:flex'
      : 'hidden items-center gap-1.5 lg:flex';
  const toggleOverflowClass = overflowBreakpoint === 'md' ? 'md:hidden' : 'lg:hidden';
  const drawerVisibilityClass = overflowBreakpoint === 'md' ? 'md:hidden' : 'lg:hidden';
  const hideFooterRightOnCompact = !!footerLeft && !keepFooterRightOnCompact;

  return (
    <div
      data-dalamud-window=""
      style={{ minWidth, minHeight, maxWidth, maxHeight }}
      className="flex h-full w-full flex-col gap-2 overflow-hidden p-2 sm:gap-2.5 sm:p-3"
    >
      <Surface
        material="acrylic"
        blur={3.2}
        noise={0.12}
        data-dalamud-drag=""
        style={headerStyle}
        className={cn(
          'z-10 flex shrink-0 cursor-move items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2',
          headerClassName,
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          {index && (
            <Badge variant="secondary" className="shrink-0 font-mono text-[10px]">
              {index}
            </Badge>
          )}
          <span className="truncate text-[13px] font-bold tracking-tight text-foreground">
            {title}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5" data-dalamud-no-drag="">
          {headerActions}
          {headerOverflow && (
            <>
              <div className={inlineOverflowClass}>{headerOverflow}</div>
              <Button
                variant={overflowOpen ? 'pillActive' : 'pill'}
                size="xs"
                className={toggleOverflowClass}
                onClick={() => setOverflowOpen((v) => !v)}
              >
                <SlidersHorizontal className="size-3" />
                <span className="hidden sm:inline">{labels.controls}</span>
              </Button>
            </>
          )}
          <Tooltip content={folded ? labels.expandPanel : labels.foldPanel} side="bottom">
            <Button
              id="btnFold"
              variant="secondary"
              size="icon"
              aria-label={folded ? labels.expandPanel : labels.foldPanel}
              onClick={() => setFolded(!folded)}
            >
              {folded ? <Plus className="size-3.5" /> : <Minus className="size-3.5" />}
            </Button>
          </Tooltip>
          <Tooltip content={labels.closeWindow} side="bottom">
            <Button
              id="btnClose"
              variant="secondary"
              size="icon"
              aria-label={labels.closeWindow}
              className="hover:bg-destructive hover:text-white"
              onClick={handleClose}
            >
              <X className="size-3.5" />
            </Button>
          </Tooltip>
        </div>
      </Surface>

      <AnimatePresence initial={false} mode="popLayout">
        {!folded ? (
          <motion.div
            key="shell-content"
            initial={{ opacity: 0, scaleY: 0.92, y: -6 }}
            animate={{ opacity: 1, scaleY: 1, y: 0 }}
            exit={{ opacity: 0, scaleY: 0.88, y: -10, transition: EASE_FOLD_EXIT }}
            transition={SPRING_FOLD}
            style={{ originY: 0 }}
            onAnimationStart={syncDalamudRegions}
            onUpdate={syncDalamudRegions}
            onAnimationComplete={syncDalamudRegions}
            className="flex min-h-0 flex-1 flex-col gap-2 sm:gap-2.5"
          >
            <AnimatePresence initial={false}>
              {headerOverflow && overflowOpen && (
                <motion.div
                  key="overflow-drawer"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4, transition: EASE_FOLD_EXIT }}
                  transition={SPRING_SNAPPY}
                  onAnimationStart={syncDalamudRegions}
                  onUpdate={syncDalamudRegions}
                  onAnimationComplete={syncDalamudRegions}
                  className={cn('shrink-0', drawerVisibilityClass)}
                >
                  <Surface
                    material="acrylic"
                    blur={3.2}
                    noise={0.12}
                    className="flex flex-wrap items-center gap-1.5 rounded-xl px-2.5 py-1.5"
                  >
                    {headerOverflow}
                  </Surface>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              variants={STAGGER_CONTAINER}
              initial="hidden"
              animate="visible"
              onScroll={syncDalamudRegions}
              className={cn(
                '@container grid min-h-0 flex-1 gap-2 overflow-hidden sm:gap-2.5',
                gridClass,
                bodyClassName,
              )}
            >
              {children}
            </motion.div>

            {showFooter && (
              <Surface
                material={footerMaterial}
                blur={footerMaterial === 'solid' ? undefined : 3.6}
                noise={footerMaterial === 'acrylic' ? 0.1 : undefined}
                className={cn(
                  'footer-bar group relative z-10 flex shrink-0 items-center justify-between gap-2 pl-3 pr-7 py-1.5 text-[11.5px]',
                  footerMaterial === 'solid' ? 'text-[#221f1c]' : 'text-foreground/90',
                )}
              >
                <div className="flex min-w-0 items-center gap-2">{footerLeft}</div>
                <div
                  className={cn(
                    'min-w-0 items-center gap-2',
                    hideFooterRightOnCompact ? 'hidden sm:flex shrink-0' : 'flex shrink',
                  )}
                >
                  {footerRight}
                </div>
                <Tooltip content={labels.resizeHint} side="left" triggerClassName="absolute right-1.5 bottom-1.5">
                  <div
                    data-dalamud-resize="se"
                    aria-label={labels.resizeHint}
                    className="h-3 w-3 cursor-nwse-resize rounded-br-[4px] border-r-2 border-b-2 border-[color:var(--ui-accent)]/60 opacity-65 transition-all duration-150 group-hover:scale-105 group-hover:border-[color:var(--ui-accent)] group-hover:opacity-100"
                  />
                </Tooltip>
              </Surface>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="shell-passthrough"
            id="collapsedPass"
            data-dalamud-passthrough=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onAnimationStart={syncDalamudRegions}
            onUpdate={syncDalamudRegions}
            onAnimationComplete={syncDalamudRegions}
            className="flex-1 bg-transparent"
          />
        )}
      </AnimatePresence>
    </div>
  );
}
