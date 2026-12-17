import type { HTMLAttributes } from 'react';
import { cn } from '../utils';

export type SkeletonProps = HTMLAttributes<HTMLDivElement>;

export function Skeleton({ className, ...rest }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-md bg-[color:var(--ui-surface-card-hover)]',
        className,
      )}
      {...rest}
    />
  );
}
