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

export function Popover({
  open,
  onOpenChange,
  trigger,
  children,
  align = 'start',
  minWidth,
  maxHeight = 280,
  className,
}: PopoverProps) {
  const triggerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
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
    const el = contentRef.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (!open || !anchor || !el) return;
    el.setAttribute('popover', 'manual');
    try {
      if (!el.matches(':popover-open')) {
        el.showPopover?.();
      }
    } catch {
      // ignore if unsupported in non-browser environment
    }
    return () => {
      try {
        el.hidePopover?.();
      } catch {
        // ignore
      }
    };
  }, [open, anchor]);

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
  const openAbove = anchor ? viewportH - anchor.bottom < maxHeight + 16 && anchor.top > maxHeight + 16 : false;
  const resolvedMinW = anchor ? Math.max(minWidth ?? 0, anchor.width) : minWidth ?? 160;
  const clampedLeft = anchor
    ? align === 'end'
      ? Math.max(8, Math.min(viewportW - resolvedMinW - 8, anchor.right - resolvedMinW))
      : Math.max(8, Math.min(viewportW - resolvedMinW - 8, anchor.left))
    : 8;

  return (
    <div ref={triggerRef} className="inline-flex">
      {trigger}
      <AnimatePresence>
        {open && anchor && (
          <div
            ref={contentRef}
            data-dalamud-interactive=""
            style={{
              position: 'fixed',
              margin: 0,
              inset: 'auto',
              left: clampedLeft,
              top: openAbove ? undefined : Math.min(viewportH - 24, anchor.bottom + 6),
              bottom: openAbove ? Math.max(8, viewportH - anchor.top + 6) : undefined,
              minWidth: resolvedMinW,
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
              data-dalamud-interactive=""
              style={{ maxHeight }}
              className={cn(
                'overflow-y-auto border-white/22 bg-[rgba(18,21,31,0.94)] p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.55)] backdrop-blur-xl',
                className,
              )}
            >
              {children}
            </Surface>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
