import { useCallback, useEffect, useRef } from 'react';
import type * as React from 'react';
import { syncDalamudRegions } from '../motion';
import { cn } from '../utils';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  containerClassName?: string;
}

export function Table({ className, containerClassName, ...props }: TableProps) {
  const syncRafRef = useRef(0);

  const scheduleRegionSync = useCallback(() => {
    if (syncRafRef.current !== 0) return;
    syncRafRef.current = requestAnimationFrame(() => {
      syncRafRef.current = 0;
      syncDalamudRegions();
    });
  }, []);

  useEffect(() => {
    return () => {
      if (syncRafRef.current !== 0) cancelAnimationFrame(syncRafRef.current);
    };
  }, []);

  return (
    <div
      className={cn(
        'relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl',
        'border border-[color:var(--ui-border-subtle)] bg-[color:var(--ui-surface-card)] [isolation:isolate]',
        containerClassName,
      )}
    >
      {/* keep top-right scrollbar corner aligned cleanly with opaque sticky header bar */}
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-0 right-0 left-0 z-[5] h-8',
          'border-b border-[color:var(--ui-border)] bg-[color:var(--ui-surface-table-header)]',
        )}
      />
      <div
        data-dalamud-interactive=""
        onScroll={scheduleRegionSync}
        className="relative z-10 min-h-0 flex-1 overflow-auto"
      >
        <table
          className={cn('w-full border-separate border-spacing-0 text-left text-xs', className)}
          {...props}
        />
      </div>
    </div>
  );
}

export type TableHeaderProps = React.HTMLAttributes<HTMLTableSectionElement>;

export function TableHeader({ className, ...props }: TableHeaderProps) {
  return (
    <thead
      className={cn(
        'text-[10.5px] font-semibold tracking-wide text-[color:var(--ui-text-muted)] uppercase',
        '[&_th]:sticky [&_th]:top-0 [&_th]:z-20 [&_th]:h-8',
        '[&_th]:border-b [&_th]:border-[color:var(--ui-border)]',
        '[&_th]:bg-[color:var(--ui-surface-table-header)]',
        '[&_th]:py-0 [&_th]:align-middle [&_th]:whitespace-nowrap',
        className,
      )}
      {...props}
    />
  );
}

export type TableBodyProps = React.HTMLAttributes<HTMLTableSectionElement>;

export function TableBody({ className, ...props }: TableBodyProps) {
  return (
    <tbody
      className={cn(
        '[&_tr:not(:last-child)_td]:border-b [&_tr:not(:last-child)_td]:border-[color:var(--ui-border-subtle)]',
        className,
      )}
      {...props}
    />
  );
}

export type TableRowProps = React.HTMLAttributes<HTMLTableRowElement>;

export function TableRow({ className, ...props }: TableRowProps) {
  return (
    <tr
      className={cn('transition-colors hover:bg-[color:var(--ui-surface-card-hover)]', className)}
      {...props}
    />
  );
}

export type TableHeadProps = React.ThHTMLAttributes<HTMLTableCellElement>;

export function TableHead({ className, ...props }: TableHeadProps) {
  return <th className={cn('px-3 font-semibold', className)} {...props} />;
}

export type TableCellProps = React.TdHTMLAttributes<HTMLTableCellElement>;

export function TableCell({ className, ...props }: TableCellProps) {
  return (
    <td className={cn('px-3 py-2 text-[color:var(--ui-text)] tabular-nums', className)} {...props} />
  );
}
