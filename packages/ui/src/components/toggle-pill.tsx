import { cn } from '../utils';
import { Button, type ButtonProps } from './button';

export interface TogglePillProps extends Omit<ButtonProps, 'variant'> {
  active: boolean;
}

const IDLE_PILL_CLS = [
  'border-[color:var(--ui-border-subtle)] bg-transparent text-[color:var(--ui-text-muted)]',
  'shadow-none [background-image:none]',
  'hover:bg-[color:var(--ui-surface-card-hover)] hover:text-[color:var(--ui-text)]',
].join(' ');

export function TogglePill({ active, size = 'xs', className, ...rest }: TogglePillProps) {
  return (
    <Button
      variant={active ? 'pillBlue' : 'pill'}
      size={size}
      aria-pressed={active}
      className={cn(!active && IDLE_PILL_CLS, className)}
      {...rest}
    />
  );
}
