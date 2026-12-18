import type { ExamSlips } from '@/lib/api';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

/** Opens the print window with one cut-out exam slip per student. False when the browser blocked the window. */
export function printExamSlips(data: ExamSlips): boolean {
  const when = data.starts
    ? new Date(data.starts).toLocaleString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : '';
  const cards = data.slips.map(s => `<div class="c"><b>${esc(s.name)}</b>${s.class ? ` (${esc(s.class)})` : ''}<br>`
    + `Exam: ${esc(data.exam)}${when ? `<br>Starts: ${esc(when)}` : ''}<br>`
    + `Admission number: <b>${esc(s.admission_no)}</b><br>Exam PIN: <b class="p">${esc(s.pin)}</b><br>`
    + `<small>Join the school's exam Wi-Fi and sign in with your admission number and this PIN. It works for this exam only.</small></div>`).join('');
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(`<!doctype html><title>Exam slips</title><style>body{font:14px sans-serif}.c{border:1px dashed #888;padding:10px;margin:0;width:48%;box-sizing:border-box;display:inline-block;vertical-align:top;break-inside:avoid;height:52mm}.p{font-size:18px;letter-spacing:2px}@page{margin:10mm}</style>${cards}`);
  w.document.close();
  w.focus();
  w.print();
  return true;
}
