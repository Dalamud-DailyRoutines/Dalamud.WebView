import {
  WindowShell as BaseWindowShell,
  type WindowShellProps as BaseWindowShellProps,
} from '@dalamud-dr/ui';
import { useI18n } from '@/i18n/useI18n';

export type WindowShellProps = BaseWindowShellProps;

export function WindowShell({ labels, ...rest }: WindowShellProps) {
  const { t } = useI18n();
  return <BaseWindowShell labels={{ ...t.shell, ...labels }} {...rest} />;
}
