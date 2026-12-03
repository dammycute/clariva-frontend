'use client';

import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Slip } from '@/lib/slips';
import { downloadSlipsPdf } from '@/lib/slips-pdf';

/**
 * The finished list, in front of the page so nobody has to scroll to find it. The buttons stay at the top;
 * only the list scrolls. Passwords are shown here once and are not kept.
 */
export function SlipsModal({ kind = 'students', slips, schoolCode, fileName, onPrint, onDownloaded, onClose }: {
  kind?: 'students' | 'staff'; slips: Slip[]; schoolCode: string; fileName: string;
  onPrint: () => void; onDownloaded?: () => void; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="slips-title" onClick={e => e.stopPropagation()}
        className="bg-surface rounded w-[560px] max-w-[95vw] max-h-[85vh] flex flex-col">
        <div className="flex items-start justify-between gap-3 p-5 pb-3">
          <div>
            <h2 id="slips-title" className="text-base font-semibold text-ink">Ready to hand out ({slips.length})</h2>
            <p className="text-xs text-muted mt-1">
              Passwords are shown only now and are not kept. The PDF has ten slips to a page: print it, cut along the dashed lines and give each person their own.
              {kind === 'students' && schoolCode && <> School code: <strong className="text-ink">{schoolCode}</strong>.</>}
            </p>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-muted hover:text-ink"><X size={16} aria-hidden="true" /></button>
        </div>
        <div className="flex flex-wrap gap-2 px-5 pb-3">
          <Button className="h-9" onClick={async () => { await downloadSlipsPdf(kind, schoolCode, slips, fileName); onDownloaded?.(); }}>Download PDF</Button>
          <Button variant="secondary" className="h-9" onClick={onPrint}>Print slips</Button>
          <Button variant="ghost" className="h-9 ml-auto" onClick={onClose}>Done</Button>
        </div>
        <ul className="divide-y divide-line border-t border-line overflow-y-auto text-xs">
          {slips.map((s, i) => (
            <li key={`${s.admission_no ?? s.email ?? s.name}-${i}`} className="px-5 py-2">
              <p className="font-semibold text-ink">{s.name}{s.admission_no ? ` · ${s.admission_no}` : ''}{kind === 'staff' && s.email ? ` · ${s.email}` : ''}</p>
              {s.password && <p className="text-muted">{kind === 'students' ? 'Student' : 'Password'}: <span className="font-mono text-ink">{s.password}</span></p>}
              {s.parent_password && <p className="text-muted">Parent: <span className="font-mono text-ink">{s.parent_password}</span></p>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
