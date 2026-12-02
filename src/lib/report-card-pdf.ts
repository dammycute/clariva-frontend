import jsPDF from 'jspdf';
import type { PortalCard, PortalReportCards } from '@/lib/api';

const COLUMNS: { key: string; label: string }[] = [
  { key: 'ca1', label: 'CA 1' }, { key: 'ca2', label: 'CA 2' }, { key: 'assignment', label: 'Assign.' }, { key: 'exam', label: 'Exam' },
];
const show = (value: number | null | undefined) => (value == null ? '-' : String(value));

/** The grade key as one line, when the card kept one (for example "A 70+, B 60+, C 50+"). */
export function gradeKeyText(key: PortalCard['grading_key']): string {
  const rows = (key || []) as { grade?: string; min?: number }[];
  return rows.filter(r => r.grade != null && r.min != null).map(r => `${r.grade} ${r.min}+`).join(', ');
}

/** A released report card as an A4 PDF. Money-free, answer-free: only what the school released. */
export function generateReportCardPDF(student: PortalReportCards['student'], school: string, card: PortalCard) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(school || 'School', w / 2, 18, { align: 'center' });
  doc.setFontSize(12);
  doc.text('REPORT CARD', w / 2, 26, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${card.term}, ${card.academic_year}`, w / 2, 32, { align: 'center' });

  let y = 44;
  doc.text(`Student: ${student.full_name}`, 15, y);
  doc.text(`Admission no: ${student.admission_no || '-'}`, w / 2 + 5, y);
  y += 6;
  doc.text(`Class: ${student.class_name || '-'}`, 15, y);
  y += 10;

  const widths = [58, 17, 17, 17, 17, 17, 17];
  const heads = ['Subject', ...COLUMNS.map(c => c.label), 'Total', 'Grade'];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  let x = 15;
  heads.forEach((h, i) => { doc.text(h, x + 1, y); x += widths[i]; });
  y += 2;
  doc.line(15, y, 15 + widths.reduce((a, b) => a + b, 0), y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  for (const g of card.grades) {
    if (y > 270) { doc.addPage(); y = 20; }
    x = 15;
    const cells = [g.subject, ...COLUMNS.map(c => show(g.scores?.[c.key])), show(g.total), g.grade || '-'];
    cells.forEach((cell, i) => { doc.text(String(cell), x + 1, y); x += widths[i]; });
    y += 6;
  }
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.text(`Total: ${show(card.total_score)} of ${show(card.total_possible)}`, 15, y);
  doc.text(`Average: ${card.average != null ? `${card.average}%` : '-'}`, 80, y);
  doc.text(`Position in class: ${card.class_rank ?? '-'}`, 130, y);
  const key = gradeKeyText(card.grading_key);
  if (key) {
    y += 8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Grade key: ${key}`, 15, y);
  }
  const name = `${student.full_name}-${card.term}-${card.academic_year}`.replace(/[^A-Za-z0-9]+/g, '-');
  doc.save(`report-card-${name}.pdf`);
}
