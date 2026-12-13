import type * as React from 'react';
import { cn } from '@/lib/utils';

export interface SliderProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {}

export function Slider({ className, ...props }: SliderProps) {
  return (
    <input
      type="range"
      data-dalamud-interactive=""
      className={cn(
        'h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/20 accent-sky-400',
        className,
      )}
      {...props}
    />
  );
}
