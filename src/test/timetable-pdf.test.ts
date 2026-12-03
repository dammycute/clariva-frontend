import { describe, it, expect, vi } from 'vitest';

const seen = { text: [] as string[], saved: '', orientation: '' };
vi.mock('jspdf', () => ({
  default: class {
    constructor(o: { orientation: string }) { seen.orientation = o.orientation; }
    rect() {}
    text(t: string | string[]) { seen.text.push(...(Array.isArray(t) ? t : [t])); }
    splitTextToSize(t: string) { return [t]; }
    save(name: string) { seen.saved = name; }
    setFont() {} setFontSize() {} setTextColor() {} setFillColor() {} setDrawColor() {}
  },
}));

import { downloadTimetablePdf } from '@/lib/timetable-pdf';

describe('timetable PDF', () => {
  it('prints the class, the days, the period times and each lesson with its teacher, on a landscape page', async () => {
    await downloadTimetablePdf({
      title: 'Timetable: JSS1A', subtitle: '1st Term 2026/2027', days: ['Monday', 'Tuesday'],
      periods: [{ label: '1', time: '08:00–08:40' }, { label: '2', time: '08:40–09:20' }],
      cell: (d, p) => (d === 0 && p === 1 ? { subject: 'Mathematics', teacher: 'Mrs Obi', room: 'R2' } : undefined),
      filename: 'tt.pdf',
    });
    expect(seen.orientation).toBe('landscape');
    expect(seen.saved).toBe('tt.pdf');
    for (const t of ['Timetable: JSS1A', 'Monday', 'Tuesday', '08:00–08:40', 'Mathematics', 'Mrs Obi · R2']) expect(seen.text).toContain(t);
  });
});
