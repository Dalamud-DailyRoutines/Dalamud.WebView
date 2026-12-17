import type * as React from 'react';
import { cn } from '../utils';

export type TableProps = React.TableHTMLAttributes<HTMLTableElement>;

export function Table({ className, ...props }: TableProps) {
  return <table className={cn('w-full border-collapse text-left text-xs', className)} {...props} />;
}

export type TableHeaderProps = React.HTMLAttributes<HTMLTableSectionElement>;

export function TableHeader({ className, ...props }: TableHeaderProps) {
  return (
    <thead
      className={cn(
        'sticky top-0 z-10 border-b border-[color:var(--ui-border)] bg-[color:var(--ui-surface-acrylic)] text-[10.5px] font-semibold tracking-wide text-[color:var(--ui-text-muted)] uppercase backdrop-blur-md',
        className,
      )}
      {...props}
    />
  );
}

export type TableBodyProps = React.HTMLAttributes<HTMLTableSectionElement>;

export function TableBody({ className, ...props }: TableBodyProps) {
  return <tbody className={cn('divide-y divide-[color:var(--ui-border-subtle)]', className)} {...props} />;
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
  return <th className={cn('px-3 py-2 font-semibold', className)} {...props} />;
}

export type TableCellProps = React.TdHTMLAttributes<HTMLTableCellElement>;

export function TableCell({ className, ...props }: TableCellProps) {
  return <td className={cn('px-3 py-2 text-[color:var(--ui-text)] tabular-nums', className)} {...props} />;
}
