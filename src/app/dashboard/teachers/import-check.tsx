'use client';

import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

export interface ImportCheck {
  csv: string;
  ready: { name: string; email: string; role: string }[];
  errors: string[];
  warnings: string[];
}

/** What a staff file would do. Nothing is saved until the person confirms a file with no problems. */
export function ImportCheckDialog({
  check, busy, onConfirm, onClose,
}: {
  check: ImportCheck;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const bad = check.errors.length > 0;
  const count = check.ready.length;
  return (
    <Modal title="Check your file" onClose={onClose} width={460}>
      <div className="p-5 space-y-3 text-sm">
        {bad ? (
          <>
            <p role="alert" className="font-semibold text-danger">
              Nothing will be imported until these are fixed. Correct the file and choose it again.
            </p>
            <ul className="max-h-56 overflow-y-auto text-xs text-danger space-y-1">
              {check.errors.map(e => <li key={e}>{e}</li>)}
            </ul>
          </>
        ) : (
          <>
            <p className="font-semibold text-ink">{count} staff will be added. Check their roles.</p>
            <ul className="max-h-56 overflow-y-auto divide-y divide-line text-xs">
              {check.ready.map(r => (
                <li key={r.email} className="py-1.5">
                  <span className="font-semibold text-ink">{r.name}</span>
                  <span className="text-muted"> · {r.role} · {r.email}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {check.warnings.length > 0 && (
          <ul className="text-xs text-warning space-y-1">
            {check.warnings.map(w => <li key={w}>{w}</li>)}
          </ul>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          {!bad && (
            <Button onClick={onConfirm} disabled={busy || count === 0}>
              {busy ? 'Adding…' : `Add ${count} staff`}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
