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

function invokePopoverMethod(el: HTMLElement | null, method: 'showPopover' | 'hidePopover') {
  const hostEl = el as (HTMLElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
  if (!hostEl) return;
  const isOpen = hostEl.matches?.(':popover-open');
  if (method === 'showPopover' && isOpen) return;
  if (method === 'hidePopover' && !isOpen) return;
  try {
    hostEl[method]?.();
  } catch (err) {
    // popover top-layer calls throw DOMException if detached mid-transition
    if (!(err instanceof DOMException)) throw err;
  }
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
    setAnchor({
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      width: rect.width,
    });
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
    invokePopoverMethod(el, 'showPopover');
  }, [open, anchor]);

  useEffect(() => {
    return () => {
      invokePopoverMethod(contentRef.current, 'hidePopover');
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

  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 720;
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const spaceBelow = anchor ? Math.max(0, viewportH - anchor.bottom - 16) : maxHeight;
  const spaceAbove = anchor ? Math.max(0, anchor.top - 16) : maxHeight;
  const openAbove = anchor ? spaceBelow < maxHeight && spaceAbove > spaceBelow : false;
  const clampedMaxHeight = Math.max(120, Math.min(maxHeight, openAbove ? spaceAbove : spaceBelow));
  const resolvedMinW = anchor ? Math.max(minWidth ?? 0, anchor.width) : minWidth ?? 160;
  const isEnd = align === 'end';
  const clampedRight = anchor && isEnd ? Math.max(8, Math.round(viewportW - anchor.right)) : undefined;
  const clampedLeft = anchor && !isEnd ? Math.max(8, Math.round(anchor.left)) : !anchor ? 8 : undefined;
  const maxWidth = anchor
    ? isEnd
      ? Math.max(140, Math.min(maxWidthProp, Math.round(anchor.right - 8)))
      : Math.max(140, Math.min(maxWidthProp, Math.round(viewportW - (clampedLeft ?? 8) - 8)))
    : Math.max(140, Math.min(maxWidthProp, viewportW - 16));
  const boundedMinW = Math.min(resolvedMinW, maxWidth);

  const portalBody = (
    <AnimatePresence
      onExitComplete={() => {
        if (!openRef.current) {
          invokePopoverMethod(contentRef.current, 'hidePopover');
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
            left: clampedLeft ?? 'auto',
            right: clampedRight ?? 'auto',
            top: openAbove ? 'auto' : Math.min(viewportH - 24, anchor.bottom + 6),
            bottom: openAbove ? Math.max(8, viewportH - anchor.top + 6) : 'auto',
            minWidth: boundedMinW,
            maxWidth,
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
            initial={{ opacity: 0, y: openAbove ? 4 : -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: SPRING_SNAPPY }}
            exit={{ opacity: 0, y: openAbove ? 4 : -4, scale: 0.98, transition: EASE_FOLD_EXIT }}
            onAnimationStart={syncDalamudRegions}
            data-dalamud-interactive=""
            style={{ maxHeight: clampedMaxHeight }}
            className={cn(
              'overflow-y-auto border-[color:var(--ui-border)] bg-[color:var(--ui-surface-popover)] p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)]',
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
