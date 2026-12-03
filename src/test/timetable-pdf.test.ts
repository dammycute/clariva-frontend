import { describe, it, expect, vi } from 'vitest';

const seen = { text: [] as string[], saved: '', orientation: '', events: [] as string[] };
vi.mock('jspdf', () => ({
  default: class {
    constructor(o: { orientation: string }) { seen.orientation = o.orientation; }
    rect(_x: number, _y: number, _w: number, _h: number, style?: string) { seen.events.push(`rect:${style ?? 'S'}`); }
    text(t: string | string[]) { seen.text.push(...(Array.isArray(t) ? t : [t])); }
    splitTextToSize(t: string) { return [t]; }
    save(name: string) { seen.saved = name; }
    setFillColor(r: number, g: number, b: number) { seen.events.push(`fill:${r},${g},${b}`); }
    setFont() {} setFontSize() {} setTextColor() {} setDrawColor() {} setLineWidth() {}
  },
}));

import { downloadTimetablePdf } from '@/lib/timetable-pdf';

const opts = {
  title: 'Timetable: JSS1A', subtitle: '1st Term 2026/2027', days: ['Monday', 'Tuesday'],
  periods: [{ label: '1', time: '08:00–08:40' }, { label: '2', time: '08:40–09:20' }],
  cell: (d: number, p: number) => (d === 0 && p === 1 ? { subject: 'Mathematics', teacher: 'Mrs Obi', room: 'R2' } : undefined),
  filename: 'tt.pdf',
};

describe('timetable PDF', () => {
  it('prints the class, the days, the period times and each lesson with its teacher, on a landscape page', async () => {
    await downloadTimetablePdf(opts);
    expect(seen.orientation).toBe('landscape');
    expect(seen.saved).toBe('tt.pdf');
    for (const t of ['Timetable: JSS1A', 'Monday', 'Tuesday', '08:00–08:40', 'Mathematics', 'Mrs Obi · R2']) expect(seen.text).toContain(t);
  });

  it('chooses the fill colour before every filled box, so no box (the day headings, for one) can come out black', async () => {
    seen.events.length = 0;
    await downloadTimetablePdf(opts);
    let filled = false;
    for (const e of seen.events) {
      if (e.startsWith('fill:')) filled = true;
      else if (e === 'rect:F' || e === 'rect:FD') { expect(filled).toBe(true); filled = false; }
    }
    // title band + header (1 + 2 days) + 2 periods x (1 + 2 cells) + 1 coloured edge for the one lesson
    expect(seen.events.filter(e => e.startsWith('fill:')).length).toBe(1 + 3 + 6 + 1);
  });
});
