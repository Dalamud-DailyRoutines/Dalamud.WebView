import {
  type CSSProperties,
  type HTMLAttributes,
  type Ref,
  type UIEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { syncDalamudRegions } from '../motion';
import { cn } from '../utils';

export interface ScrollAreaProps extends HTMLAttributes<HTMLDivElement> {
  fadeSize?: number;
  innerRef?: Ref<HTMLDivElement>;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (!ref) return;
  if (typeof ref === 'function') {
    ref(value);
  } else {
    (ref as { current: T | null }).current = value;
  }
}

function buildMaskGradient(top: boolean, bottom: boolean, fadeSize: number): string | undefined {
  if (top && bottom) {
    return [
      'linear-gradient(to bottom, transparent 0px,',
      `#000 ${fadeSize}px, #000 calc(100% - ${fadeSize}px), transparent 100%)`,
    ].join(' ');
  }
  if (top) {
    return `linear-gradient(to bottom, transparent 0px, #000 ${fadeSize}px, #000 100%)`;
  }
  if (bottom) {
    return `linear-gradient(to bottom, #000 0px, #000 calc(100% - ${fadeSize}px), transparent 100%)`;
  }
  return undefined;
}

export function ScrollArea({
  fadeSize = 20,
  innerRef,
  className,
  style,
  onScroll,
  children,
  ...rest
}: ScrollAreaProps) {
  const localRef = useRef<HTMLDivElement | null>(null);
  const syncRafRef = useRef(0);
  const [edges, setEdges] = useState<{ top: boolean; bottom: boolean }>({
    top: false,
    bottom: false,
  });

  const measure = useCallback(() => {
    const el = localRef.current;
    if (!el) return;
    const top = el.scrollTop > 2;
    const bottom = el.scrollHeight - el.clientHeight - el.scrollTop > 2;
    setEdges((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
  }, []);

  const scheduleRegionSync = useCallback(() => {
    if (syncRafRef.current !== 0) return;
    syncRafRef.current = requestAnimationFrame(() => {
      syncRafRef.current = 0;
      syncDalamudRegions();
    });
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure, children]);

  useEffect(() => {
    const el = localRef.current;
    if (!el) return;

    let rafId = 0;
    const scheduleMeasure = () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        measure();
      });
    };

    const ro = new ResizeObserver(scheduleMeasure);
    ro.observe(el);

    const mo = new MutationObserver(scheduleMeasure);
    mo.observe(el, { childList: true, subtree: true });

    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      if (syncRafRef.current !== 0) cancelAnimationFrame(syncRafRef.current);
      ro.disconnect();
      mo.disconnect();
    };
  }, [measure]);

  const maskGradient = buildMaskGradient(edges.top, edges.bottom, fadeSize);

  const mergedStyle: CSSProperties | undefined = maskGradient
    ? {
        ...style,
        maskImage: maskGradient,
        WebkitMaskImage: maskGradient,
      }
    : style;

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    measure();
    scheduleRegionSync();
    onScroll?.(e);
  };

  return (
    <div
      ref={(node) => {
        localRef.current = node;
        assignRef(innerRef, node);
      }}
      data-dalamud-interactive=""
      onScroll={handleScroll}
      style={mergedStyle}
      className={cn('overflow-y-auto', className)}
      {...rest}
    >
      {children}
    </div>
  );
}
