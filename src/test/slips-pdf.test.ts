import { describe, it, expect, vi } from 'vitest';

const calls = { addPage: 0, rect: 0, saved: '', text: [] as string[] };
vi.mock('jspdf', () => ({
  default: class {
    addPage() { calls.addPage += 1; }
    rect() { calls.rect += 1; }
    text(t: string) { calls.text.push(t); }
    save(name: string) { calls.saved = name; }
    setFont() {} setFontSize() {} setTextColor() {} setDrawColor() {} setLineDashPattern() {}
  },
}));

import { downloadSlipsPdf } from '@/lib/slips-pdf';

describe('sign-in slips PDF', () => {
  it('puts ten dashed slips on a page, one per person, and saves under the given name', async () => {
    const rows = Array.from({ length: 23 }, (_, i) => ({ name: `Pupil ${i}`, admission_no: `A${i}`, password: `pw${i}`, parent_password: `pp${i}` }));
    await downloadSlipsPdf('students', 'queens', rows, 'slips.pdf');
    expect(calls.rect).toBe(23);
    expect(calls.addPage).toBe(2);           // 23 slips: 10 + 10 + 3
    expect(calls.saved).toBe('slips.pdf');
    expect(calls.text).toContain('pw22');
    expect(calls.text).toContain('pp22');
  });
});
