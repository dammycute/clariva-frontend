'use client';

/** One "could not load" message for every screen. Never show 0 or an empty list instead. */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="p-8 text-center text-sm text-danger">
      <p className="mb-3">We could not load {what}. Check your internet and try again.</p>
      <button onClick={onRetry} className="text-sm px-4 py-2 rounded border border-danger text-danger hover:bg-danger-soft">Try again</button>
    </div>
  );
}
