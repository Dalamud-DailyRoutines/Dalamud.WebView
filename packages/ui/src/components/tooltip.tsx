import { AnimatePresence, motion } from 'motion/react';
import {
  type ReactElement,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { cn } from '../utils';

export interface TooltipProps {
  content?: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  delayMs?: number;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  children: ReactElement;
}

interface TooltipCoords {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
  transform?: string;
}

function invokePopover(el: HTMLDivElement | null, method: 'showPopover' | 'hidePopover'): void {
  if (!el) return;
  const fn = (el as unknown as Record<string, unknown>)[method];
  if (typeof fn !== 'function') return;
  try {
    (fn as () => void).call(el);
  } catch {
    // ignore DOM state errors if element was detached or already hidden
  }
}

function computeCoords(rect: DOMRect, side: 'top' | 'bottom' | 'left' | 'right'): TooltipCoords {
  const pad = 6;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cx = rect.left + rect.width / 2;
  const cy = Math.min(Math.max(rect.top + rect.height / 2, pad), vh - pad);

  if (side === 'left') {
    return {
      right: Math.max(pad, vw - rect.left + 6),
      top: cy,
      transform: 'translateY(-50%)',
    };
  }
  if (side === 'right') {
    return {
      left: Math.min(rect.right + 6, vw - pad),
      top: cy,
      transform: 'translateY(-50%)',
    };
  }

  const alignRight = cx > vw - 80;
  const alignLeft = !alignRight && cx < 80;
  const horiz: TooltipCoords = alignRight
    ? { right: Math.max(pad, vw - rect.right) }
    : alignLeft
      ? { left: Math.max(pad, rect.left) }
      : { left: cx, transform: 'translateX(-50%)' };

  const effectiveSide =
    side === 'top' && rect.top < 40
      ? 'bottom'
      : side === 'bottom' && vh - rect.bottom < 40
        ? 'top'
        : side;

  if (effectiveSide === 'bottom') {
    return { ...horiz, top: Math.min(rect.bottom + 6, vh - pad) };
  }
  return { ...horiz, bottom: Math.max(pad, vh - rect.top + 6) };
}

export function Tooltip({
  content,
  side = 'top',
  delayMs = 250,
  disabled = false,
  className,
  triggerClassName,
  children,
}: TooltipProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearTimer();
      invokePopover(tipRef.current, 'hidePopover');
    };
  }, []);

  useLayoutEffect(() => {
    if (!open || !coords) return;
    const el = tipRef.current;
    if (!el) return;
    el.setAttribute('popover', 'manual');
    invokePopover(el, 'showPopover');
  }, [open, coords]);

  useEffect(() => {
    if (!open) return;
    const closeNow = () => {
      clearTimer();
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeNow();
    };
    window.addEventListener('scroll', closeNow, true);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('scroll', closeNow, true);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (disabled || content === undefined || content === null || content === '') {
    return children;
  }

  const showWithDelay = () => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      const el = triggerRef.current;
      if (!el) return;
      setCoords(computeCoords(el.getBoundingClientRect(), side));
      setOpen(true);
    }, delayMs);
  };

  const hideNow = () => {
    clearTimer();
    setOpen(false);
  };

  return (
    <span
      ref={triggerRef}
      onMouseEnter={showWithDelay}
      onMouseLeave={hideNow}
      onFocus={showWithDelay}
      onBlur={hideNow}
      onPointerDown={hideNow}
      className={cn('inline-flex items-center', triggerClassName)}
    >
      {children}
      <AnimatePresence
        onExitComplete={() => {
          if (!openRef.current) {
            invokePopover(tipRef.current, 'hidePopover');
          }
        }}
      >
        {open && coords && (
          <div
            ref={tipRef}
            style={{
              position: 'fixed',
              margin: 0,
              left: coords.left ?? 'auto',
              right: coords.right ?? 'auto',
              top: coords.top ?? 'auto',
              bottom: coords.bottom ?? 'auto',
              transform: coords.transform,
              background: 'transparent',
              border: 'none',
              padding: 0,
              overflow: 'visible',
              pointerEvents: 'none',
              zIndex: 9999,
            }}
          >
            <motion.div
              role="tooltip"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.1 }}
              className={cn(
                'max-w-72 whitespace-pre-wrap break-words rounded-lg border border-[color:var(--ui-border)] bg-[color:var(--ui-surface-popover)] px-2 py-1 text-[11px] font-medium text-[color:var(--ui-text)] shadow-lg',
                className,
              )}
            >
              {content}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </span>
  );
}
