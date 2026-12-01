'use client';

/** Shown when the school's term and year could not be loaded. Never guess them. */
export function TermLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="mb-3 px-4 py-3 rounded border border-danger/30 bg-danger-soft text-danger text-sm flex items-center gap-3 flex-wrap">
      <span>We could not load your school&apos;s current term and year.</span>
      <button onClick={onRetry} className="underline font-semibold">Try again</button>
    </div>
  );
}
