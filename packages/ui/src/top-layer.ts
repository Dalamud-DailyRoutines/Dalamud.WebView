export function invokeTopLayerPopover(
  el: HTMLElement | null,
  method: 'showPopover' | 'hidePopover',
): void {
  const hostEl = el as (HTMLElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
  if (!hostEl) return;

  const isOpen = hostEl.matches?.(':popover-open');
  if (method === 'showPopover' && isOpen) return;
  if (method === 'hidePopover' && !isOpen) return;

  try {
    hostEl[method]?.();
  } catch (err) {
    // popover top-layer calls throw DOMException if detached mid-transition
    if (!(err instanceof DOMException)) throw err;
  }
}
