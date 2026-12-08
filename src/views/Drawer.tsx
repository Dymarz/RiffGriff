// A panel that slides up from the bottom of the screen (phone layout), over a dimmed page.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { t } from '../lib/i18n';

/**
 * Shown while rendered and `open` (default). With `open` false it stays mounted but hidden, so what it holds
 * keeps running (a metronome) and keeps its state. `onClose` runs on a tap on the dimmed page, on Escape and on the close button.
 * The focus moves into the drawer when it opens and back to where it was when it closes.
 */
export function Drawer({
  label,
  open = true,
  onClose,
  children,
  class: cls = '',
}: {
  label: string;
  open?: boolean;
  onClose: () => void;
  children: ComponentChildren;
  class?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(onClose);
  latest.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      latest.current();
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      before?.focus?.({ preventScroll: true });
    };
  }, [open]);
  return (
    <>
      {open && <div class="drawer-dim" onClick={onClose} aria-hidden="true" />}
      <div class={`drawer ${cls}`} hidden={!open} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} ref={ref}>
        <div class="drawer-head">
          <span class="drawer-grip" aria-hidden="true" />
          <button class="icon drawer-close" onClick={onClose} aria-label={t().top.close} title={t().top.close}>
            ✕
          </button>
        </div>
        <div class="drawer-body">{children}</div>
      </div>
    </>
  );
}
