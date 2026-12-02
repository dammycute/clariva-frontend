import type { Slip } from '@/lib/slips';

/**
 * A PDF of sign-in slips for the hand-out: ten to a page (2 across, 5 down), each in a dashed box so the page can
 * be cut into single slips and given to each student or parent one by one. Passwords are only in this file.
 */
export async function downloadSlipsPdf(kind: 'students' | 'staff', schoolCode: string, rows: Slip[], filename: string) {
  const { default: jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 95, H = 54, LEFT = 10, TOP = 12, PER_PAGE = 10;
  const small = (text: string, x: number, y: number, size = 8, grey = 110) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(size); doc.setTextColor(grey); doc.text(text, x, y);
  };
  rows.forEach((m, i) => {
    if (i > 0 && i % PER_PAGE === 0) doc.addPage();
    const slot = i % PER_PAGE;
    if (slot === 0) small('Cut along the dashed lines. Give each slip to the person named on it only.', LEFT, 8, 8, 120);
    const x = LEFT + (slot % 2) * W, y = TOP + Math.floor(slot / 2) * H;
    doc.setDrawColor(150); doc.setLineDashPattern([1.5, 1.5], 0); doc.rect(x, y, W, H);
    const line = (label: string, value: string, at: number, mono = false) => {
      small(label, x + 5, y + at);
      doc.setFont(mono ? 'courier' : 'helvetica', 'bold'); doc.setFontSize(mono ? 12 : 10); doc.setTextColor(20);
      doc.text(value, x + 38, y + at);
    };
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(20);
    doc.text(m.name.slice(0, 40), x + 5, y + 8);
    if (kind === 'staff') {
      if (m.role) small(m.role, x + 5, y + 13);
      line('Email', m.email ?? '', 22);
      line('Password', m.password, 31, true);
      small('You will choose a new password when you first sign in.', x + 5, y + 46, 7.5);
    } else {
      if (m.class) small(m.class, x + 5, y + 13);
      line('School code', schoolCode, 20);
      line('Admission no.', m.admission_no ?? '', 27);
      line('Student password', m.password || '(unchanged)', 35, true);
      if (m.parent_password) line('Parent password', m.parent_password, 43, true);
      else if (m.shares_parent_with) small(`Parent: use the same parent password as ${m.shares_parent_with}`, x + 5, y + 43, 7.5);
      small('Student and parent each sign in with the admission number and their own password.', x + 5, y + 50, 7, 130);
    }
  });
  doc.setLineDashPattern([], 0);
  doc.save(filename);
}
