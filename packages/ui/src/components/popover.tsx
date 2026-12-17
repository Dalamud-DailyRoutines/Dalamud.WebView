import { AnimatePresence } from 'motion/react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { EASE_FOLD_EXIT, SPRING_SNAPPY, syncDalamudRegions } from '../motion';
import { invokeTopLayerPopover } from '../top-layer';
import { cn } from '../utils';
import { Surface } from './surface';

export interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
  minWidth?: number;
  maxWidth?: number;
  maxHeight?: number;
  className?: string;
}

interface AnchorRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
}

interface PopoverLayout {
  readonly openAbove: boolean;
  readonly top: number | 'auto';
  readonly bottom: number | 'auto';
  readonly left: number | 'auto';
  readonly right: number | 'auto';
  readonly minWidth: number;
  readonly maxWidth: number;
  readonly maxHeight: number;
}

function computeUnanchoredLayout(
  viewportW: number,
  minWidthProp: number | undefined,
  maxWidthProp: number,
  maxHeight: number,
): PopoverLayout {
  const maxWidth = Math.max(140, Math.min(maxWidthProp, viewportW - 16));
  return {
    openAbove: false,
    top: 24,
    bottom: 'auto',
    left: 8,
    right: 'auto',
    minWidth: Math.min(minWidthProp ?? 160, maxWidth),
    maxWidth,
    maxHeight: Math.max(120, maxHeight),
  };
}

function computeAnchoredLayout(
  anchor: AnchorRect,
  viewportW: number,
  viewportH: number,
  align: 'start' | 'end',
  minWidthProp: number | undefined,
  maxWidthProp: number,
  maxHeight: number,
): PopoverLayout {
  const spaceBelow = Math.max(0, viewportH - anchor.bottom - 16);
  const spaceAbove = Math.max(0, anchor.top - 16);
  const openAbove = spaceBelow < maxHeight && spaceAbove > spaceBelow;
  const clampedMaxHeight = Math.max(120, Math.min(maxHeight, openAbove ? spaceAbove : spaceBelow));

  const isEnd = align === 'end';
  const clampedLeft = isEnd ? undefined : Math.max(8, Math.round(anchor.left));
  const clampedRight = isEnd ? Math.max(8, Math.round(viewportW - anchor.right)) : undefined;
  const availWidth = isEnd ? anchor.right - 8 : viewportW - (clampedLeft ?? 8) - 8;
  const maxWidth = Math.max(140, Math.min(maxWidthProp, Math.round(availWidth)));
  const resolvedMinW = Math.max(minWidthProp ?? 0, anchor.width);

  return {
    openAbove,
    top: openAbove ? 'auto' : Math.min(viewportH - 24, anchor.bottom + 6),
    bottom: openAbove ? Math.max(8, viewportH - anchor.top + 6) : 'auto',
    left: clampedLeft ?? 'auto',
    right: clampedRight ?? 'auto',
    minWidth: Math.min(resolvedMinW, maxWidth),
    maxWidth,
    maxHeight: clampedMaxHeight,
  };
}

function computePopoverLayout(
  anchor: AnchorRect | null,
  align: 'start' | 'end',
  minWidthProp: number | undefined,
  maxWidthProp: number,
  maxHeight: number,
): PopoverLayout {
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 720;
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;

  if (!anchor) {
    return computeUnanchoredLayout(viewportW, minWidthProp, maxWidthProp, maxHeight);
  }
  return computeAnchoredLayout(anchor, viewportW, viewportH, align, minWidthProp, maxWidthProp, maxHeight);
}

export function Popover({
  open,
  onOpenChange,
  trigger,
  children,
  align = 'start',
  minWidth,
  maxWidth: maxWidthProp = 360,
  maxHeight = 280,
  className,
}: PopoverProps) {
  const triggerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const [anchor, setAnchor] = useState<AnchorRect | null>(null);

  const measure = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setAnchor((prev) =>
      prev &&
      prev.left === rect.left &&
      prev.right === rect.right &&
      prev.top === rect.top &&
      prev.bottom === rect.bottom &&
      prev.width === rect.width
        ? prev
        : {
            left: rect.left,
            right: rect.right,
            top: rect.top,
            bottom: rect.bottom,
            width: rect.width,
          },
    );
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    measure();
  }, [open, measure]);

  useLayoutEffect(() => {
    if (!open || !anchor) return;
    const el = contentRef.current;
    if (!el) return;
    el.setAttribute('popover', 'manual');
    invokeTopLayerPopover(el, 'showPopover');
  }, [open, anchor]);

  useEffect(() => {
    return () => {
      invokeTopLayerPopover(contentRef.current, 'hidePopover');
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        (triggerRef.current && target && triggerRef.current.contains(target)) ||
        (contentRef.current && target && contentRef.current.contains(target))
      ) {
        return;
      }
      onOpenChange(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onOpenChange(false);
      }
    };

    const handleScroll = () => measure();

    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleScroll);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleScroll);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [open, onOpenChange, measure]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => syncDalamudRegions());
    return () => cancelAnimationFrame(raf);
  }, [open, anchor]);

  const layout = computePopoverLayout(anchor, align, minWidth, maxWidthProp, maxHeight);

  const portalBody = (
    <AnimatePresence
      onExitComplete={() => {
        if (!openRef.current) {
          invokeTopLayerPopover(contentRef.current, 'hidePopover');
          syncDalamudRegions();
        }
      }}
    >
      {open && anchor && (
        <div
          ref={contentRef}
          data-dalamud-interactive=""
          style={{
            position: 'fixed',
            margin: 0,
            left: layout.left,
            right: layout.right,
            top: layout.top,
            bottom: layout.bottom,
            minWidth: layout.minWidth,
            maxWidth: layout.maxWidth,
            background: 'transparent',
            border: 'none',
            padding: 0,
            overflow: 'visible',
            zIndex: 9999,
          }}
        >
          <Surface
            material="gaussian"
            blur={3.6}
            initial={{ opacity: 0, y: layout.openAbove ? 4 : -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: SPRING_SNAPPY }}
            exit={{ opacity: 0, y: layout.openAbove ? 4 : -4, scale: 0.98, transition: EASE_FOLD_EXIT }}
            onAnimationStart={syncDalamudRegions}
            data-dalamud-interactive=""
            style={{ maxHeight: layout.maxHeight }}
            className={cn(
              'overflow-y-auto border-[color:var(--ui-border)] bg-[color:var(--ui-surface-popover)]',
              'p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)]',
              className,
            )}
          >
            {children}
          </Surface>
        </div>
      )}
    </AnimatePresence>
  );

  return (
    <div ref={triggerRef} className="inline-flex">
      {trigger}
      {portalBody}
    </div>
  );
}
