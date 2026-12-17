import { useCallback, useEffect, useRef } from 'react';

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.8,
};

export const SPRING_FOLD = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 28,
  mass: 0.9,
};

export const EASE_FOLD_EXIT = {
  duration: 0.14,
  ease: [0.4, 0, 1, 1] as const,
};

export const SPRING_GENTLE = {
  type: 'spring' as const,
  stiffness: 240,
  damping: 24,
};

export const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 8, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRING_SNAPPY,
  },
};

export function syncDalamudRegions(): void {
  if (typeof window !== 'undefined') {
    window.dalamud?.refreshRegions?.();
  }
}

export function useThrottledRegionSync(): () => void {
  const rafRef = useRef(0);

  useEffect(() => {
    return () => {
      if (rafRef.current !== 0) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return useCallback(() => {
    if (rafRef.current !== 0) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      syncDalamudRegions();
    });
  }, []);
}
