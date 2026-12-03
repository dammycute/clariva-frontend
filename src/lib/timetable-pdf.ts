import type { jsPDF } from 'jspdf';

export interface TimetablePdfCell { subject: string; teacher?: string; room?: string }

export interface TimetablePdfOptions {
  title: string; subtitle: string; days: string[]; periods: { label: string; time?: string }[];
  cell: (day: number, period: number) => TimetablePdfCell | undefined; filename: string;
}

type Rgb = [number, number, number];
const BRAND: Rgb = [22, 25, 228];
const HEAD: Rgb = [28, 30, 92];
const RULE: Rgb = [208, 210, 226];
// Each subject keeps one soft colour (a tint for the box, a stronger one for its edge) so a week reads at a glance.
const TINTS: { tint: Rgb; edge: Rgb }[] = [
  { tint: [232, 232, 252], edge: [22, 25, 228] },
  { tint: [222, 245, 233], edge: [30, 150, 90] },
  { tint: [254, 238, 214], edge: [214, 130, 20] },
  { tint: [252, 228, 236], edge: [208, 52, 108] },
  { tint: [221, 240, 250], edge: [20, 130, 180] },
  { tint: [240, 232, 252], edge: [124, 70, 200] },
  { tint: [250, 244, 208], edge: [170, 140, 10] },
  { tint: [226, 238, 226], edge: [90, 130, 60] },
];

/**
 * Draws a class timetable on one landscape A4 page: a coloured title band, Monday to Friday across, periods down the
 * side with their times, and each lesson in a box coloured by subject. `cell(day, period)` uses day 0 = first day and
 * period 1 = first period. Every colour is set explicitly before each shape, so nothing inherits a dark fill.
 */
export function drawTimetable(doc: jsPDF, opts: TimetablePdfOptions) {
  const PAGE_W = 297, PAGE_H = 210, left = 10, right = 10, bandH = 24, top = bandH + 7, headH = 10, firstCol = 28;
  const gridW = PAGE_W - left - right;
  const colW = (gridW - firstCol) / Math.max(opts.days.length, 1);
  const rowH = Math.min(20, (PAGE_H - top - headH - 14) / Math.max(opts.periods.length, 1));
  const fill = (c: Rgb) => doc.setFillColor(c[0], c[1], c[2]);
  const stroke = (c: Rgb) => doc.setDrawColor(c[0], c[1], c[2]);
  const ink = (c: Rgb) => doc.setTextColor(c[0], c[1], c[2]);
  // The first subject met gets the first colour, and so on, so neighbours never share one until there are more
  // subjects than colours.
  const seen: string[] = [];
  for (let r = 1; r <= opts.periods.length; r++) {
    for (let d = 0; d < opts.days.length; d++) {
      const s = opts.cell(d, r)?.subject.trim().toLowerCase();
      if (s && !seen.includes(s)) seen.push(s);
    }
  }
  const tintOf = (subject: string) => TINTS[seen.indexOf(subject.trim().toLowerCase()) % TINTS.length];

  // title band
  fill(BRAND); doc.rect(0, 0, PAGE_W, bandH, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); ink([255, 255, 255]);
  doc.text(opts.title, left, 12);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); ink([214, 216, 255]);
  doc.text(opts.subtitle, left, 19);

  // days header
  doc.setLineWidth(0.2); stroke(RULE);
  fill(HEAD); doc.rect(left, top, firstCol, headH, 'FD');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); ink([255, 255, 255]);
  doc.text('Period', left + firstCol / 2, top + headH / 2 + 1.4, { align: 'center' });
  opts.days.forEach((d, i) => {
    const x = left + firstCol + i * colW;
    fill(HEAD); doc.rect(x, top, colW, headH, 'FD');
    ink([255, 255, 255]); doc.text(d, x + colW / 2, top + headH / 2 + 1.4, { align: 'center' });
  });

  // periods and lessons
  opts.periods.forEach((p, r) => {
    const y = top + headH + r * rowH;
    fill([244, 245, 251]); stroke(RULE); doc.rect(left, y, firstCol, rowH, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); ink([28, 30, 92]);
    doc.text(p.label, left + firstCol / 2, y + (p.time ? rowH / 2 - 0.5 : rowH / 2 + 1.5), { align: 'center' });
    if (p.time) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); ink([100, 104, 130]);
      doc.text(p.time, left + firstCol / 2, y + rowH / 2 + 4, { align: 'center' });
    }
    opts.days.forEach((_, d) => {
      const x = left + firstCol + d * colW;
      const c = opts.cell(d, r + 1);
      const look = c ? tintOf(c.subject) : undefined;
      fill(look ? look.tint : [255, 255, 255]); stroke(RULE); doc.rect(x, y, colW, rowH, 'FD');
      if (!c || !look) return;
      fill(look.edge); doc.rect(x, y, 1.4, rowH, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); ink([24, 26, 48]);
      doc.text(doc.splitTextToSize(c.subject, colW - 7).slice(0, 2), x + 4, y + 6);
      const note = [c.teacher, c.room].filter(Boolean).join(' · ');
      if (note) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); ink([80, 84, 110]);
        doc.text(doc.splitTextToSize(note, colW - 7).slice(0, 2), x + 4, y + rowH - 3.5);
      }
    });
  });

  // footer
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); ink([130, 134, 156]);
  doc.text(`Printed ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, left, PAGE_H - 6);
  doc.text('Clarriva', PAGE_W - right, PAGE_H - 6, { align: 'right' });
}

export async function downloadTimetablePdf(opts: TimetablePdfOptions) {
  const { default: PDF } = await import('jspdf');
  const doc = new PDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  drawTimetable(doc, opts);
  doc.save(opts.filename);
}
