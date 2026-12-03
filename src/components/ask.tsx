'use client';

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import ConfirmDialog from '@/components/confirm-dialog';

type Words = { title: string; message: string; confirmLabel?: string; tone?: 'danger' | 'brand' };
type Ask = {
  /** Opens a modal and resolves true on the confirm button, false on Cancel or Escape. */
  confirm: (words: Words) => Promise<boolean>;
  /** Opens a modal with a text box. Resolves the trimmed text, or null on Cancel. The text may not be empty. */
  prompt: (words: Words & { label: string }) => Promise<string | null>;
};

// Without a provider (unit tests) the browser's own dialogs answer, so nothing else has to change.
const fallback: Ask = {
  confirm: async w => window.confirm(`${w.title}\n${w.message}`),
  prompt: async w => window.prompt(`${w.title}\n${w.message}`)?.trim() || null,
};

const AskContext = createContext<Ask>(fallback);

/** `const { confirm } = useAsk(); if (!(await confirm({ title, message }))) return;` */
export const useAsk = () => useContext(AskContext);

type Open = { kind: 'confirm'; words: Words } | { kind: 'prompt'; words: Words & { label: string } } | null;

export function AskProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState<Open>(null);
  const [text, setText] = useState('');
  const settle = useRef<(value: boolean | string | null) => void>(() => {});

  const show = useCallback((next: NonNullable<Open>) => new Promise<boolean | string | null>(resolve => {
    settle.current = resolve;
    setText('');
    setOpen(next);
  }), []);

  const close = (value: boolean | string | null) => { settle.current(value); setOpen(null); };

  const value = useMemo<Ask>(() => ({
    confirm: w => show({ kind: 'confirm', words: w }).then(v => v === true),
    prompt: w => show({ kind: 'prompt', words: w }).then(v => (typeof v === 'string' ? v : null)),
  }), [show]);

  return (
    <AskContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={open?.kind === 'confirm'}
        title={open?.words.title ?? ''} message={open?.words.message ?? ''}
        confirmLabel={open?.words.confirmLabel ?? 'Yes, continue'} tone={open?.words.tone ?? 'danger'}
        onConfirm={() => close(true)} onCancel={() => close(false)} />
      {open?.kind === 'prompt' && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => close(null)}>
          <form role="dialog" aria-modal="true" aria-labelledby="ask-title"
            onClick={e => e.stopPropagation()}
            onSubmit={e => { e.preventDefault(); if (text.trim()) close(text.trim()); }}
            onKeyDown={e => { if (e.key === 'Escape') close(null); }}
            className="bg-surface rounded w-[420px] max-w-[95vw] p-5">
            <h3 id="ask-title" className="text-base font-semibold text-ink mb-2">{open.words.title}</h3>
            <p className="text-sm text-muted mb-3">{open.words.message}</p>
            <label className="block text-sm font-medium text-ink mb-1" htmlFor="ask-text">{open.words.label}</label>
            <textarea id="ask-text" autoFocus rows={3} value={text} onChange={e => setText(e.target.value)}
              className="w-full text-sm border border-line rounded px-3 py-2 bg-surface mb-4" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => close(null)}
                className="text-sm px-4 py-2.5 rounded border border-line bg-surface hover:bg-surface-2 cursor-pointer min-h-[40px]">Cancel</button>
              <button type="submit" disabled={!text.trim()}
                className={`text-sm px-4 py-2.5 rounded text-brand-ink disabled:opacity-50 cursor-pointer min-h-[40px] ${open.words.tone === 'brand' ? 'bg-brand' : 'bg-danger'}`}>
                {open.words.confirmLabel ?? 'Continue'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AskContext.Provider>
  );
}
