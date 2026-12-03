export interface TimetablePdfCell { subject: string; teacher?: string; room?: string }

/**
 * A class timetable as one landscape A4 page: periods down the side, Monday to Friday across.
 * `cells[day][period]` uses day 0 = first day and period 1 = first period.
 */
export async function downloadTimetablePdf(opts: {
  title: string; subtitle: string; days: string[]; periods: { label: string; time?: string }[];
  cell: (day: number, period: number) => TimetablePdfCell | undefined; filename: string;
}) {
  const { default: jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const left = 10, top = 28, pageW = 297 - 2 * left;
  const firstCol = 28;
  const colW = (pageW - firstCol) / opts.days.length;
  const rowH = Math.min(22, (210 - top - 12) / (opts.periods.length + 1));

  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(20);
  doc.text(opts.title, left, 14);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(100);
  doc.text(opts.subtitle, left, 21);

  // header row
  doc.setFillColor(238, 238, 248); doc.setDrawColor(190);
  doc.rect(left, top, firstCol, rowH, 'FD');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(60);
  doc.text('Period', left + 3, top + rowH / 2 + 1.5);
  opts.days.forEach((d, i) => {
    doc.rect(left + firstCol + i * colW, top, colW, rowH, 'FD');
    doc.text(d, left + firstCol + i * colW + colW / 2, top + rowH / 2 + 1.5, { align: 'center' });
  });

  opts.periods.forEach((p, r) => {
    const y = top + (r + 1) * rowH;
    doc.setFillColor(255, 255, 255);
    doc.rect(left, y, firstCol, rowH, 'S');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(20);
    doc.text(p.label, left + 3, y + 6);
    if (p.time) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(100); doc.text(p.time, left + 3, y + 11); }
    opts.days.forEach((_, d) => {
      const x = left + firstCol + d * colW;
      const c = opts.cell(d, r + 1);
      doc.setFillColor(c ? 232 : 250, c ? 232 : 250, c ? 252 : 250);
      doc.rect(x, y, colW, rowH, 'FD');
      if (!c) return;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(20);
      doc.text(doc.splitTextToSize(c.subject, colW - 4).slice(0, 2), x + 2, y + 5.5);
      const note = [c.teacher, c.room].filter(Boolean).join(' · ');
      if (note) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(90);
        doc.text(doc.splitTextToSize(note, colW - 4).slice(0, 2), x + 2, y + rowH - 4.5);
      }
    });
  });
  doc.save(opts.filename);
}
