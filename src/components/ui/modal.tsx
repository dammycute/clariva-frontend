'use client';

import { useEffect, useRef, useId } from 'react';
import { X } from 'lucide-react';

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A dialog that closes on Escape or a click outside, keeps keyboard focus inside while
 * open, and gives focus back to whatever opened it.
 */
export function Modal({
  title, onClose, children, width = 560, dismissible = true,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: number;
  /** False for a box that holds something shown once (a password): no Escape, no outside click. */
  dismissible?: boolean;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>(FOCUSABLE);
    (first || panel)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); if (dismissible) onClose(); return; }
      if (e.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstItem) { e.preventDefault(); lastItem.focus(); }
      else if (!e.shiftKey && document.activeElement === lastItem) { e.preventDefault(); firstItem.focus(); }
    };
    document.addEventListener('keydown', onKey);

    // A new or changed error message scrolls into view, so it is never hidden above a long form.
    let lastAlert = '';
    const showAlert = () => {
      const alert = panel?.querySelector<HTMLElement>('[role="alert"]');
      const text = alert?.textContent ?? '';
      if (alert && text && text !== lastAlert) alert.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      lastAlert = text;
    };
    const watcher = panel ? new MutationObserver(showAlert) : null;
    if (panel) watcher?.observe(panel, { childList: true, subtree: true, characterData: true });

    return () => { document.removeEventListener('keydown', onKey); watcher?.disconnect(); opener?.focus?.(); };
    // onClose changes every render in most callers; the listener only needs the latest one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onMouseDown={dismissible ? onClose : undefined}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onMouseDown={e => e.stopPropagation()}
        style={{ width }}
        className="bg-surface border border-line rounded max-w-full max-h-[90vh] overflow-y-auto outline-none"
      >
        <div className="flex items-center justify-between px-5 pt-5">
          <h2 id={titleId} className="text-base font-semibold text-ink">{title}</h2>
          {dismissible && <button onClick={onClose} aria-label="Close" className="text-muted hover:text-ink p-2 -mr-2 cursor-pointer"><X size={18} aria-hidden="true" /></button>}
        </div>
        {children}
      </div>
    </div>
  );
}
