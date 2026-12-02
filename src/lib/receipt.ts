import jsPDF from 'jspdf';

interface ReceiptItem {
  feeName: string;
  amountDue: number;
}

export interface ReceiptData {
  schoolName: string;
  studentName: string;
  admissionNo: string;
  /** What the bill is for. */
  items: ReceiptItem[];
  /** Total of the bill. */
  amountDue: number;
  /** Money received so far on the whole bill. */
  amountPaid: number;
  balance: number;
  /** This one payment. */
  receivedNow: number;
  paymentMethod: string | null;
  paymentRef: string | null;
  /** The day the money was recorded, not the day the receipt is printed. */
  date: string;
  receiptNo: string;
}

/** The built-in PDF font has no naira sign, so the money is written as NGN. */
export const ngn = (n: number) => `NGN ${n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** A short number a person can read out: the first 8 characters of the payment id. */
export const receiptNumber = (paymentId: string) => `R-${paymentId.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

export function generateReceiptPDF(data: ReceiptData) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(13, 43, 85);
  doc.rect(0, 0, pageW, 30, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('CLARRIVA', pageW / 2, 14, { align: 'center' });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('School Management Platform', pageW / 2, 22, { align: 'center' });

  doc.setTextColor(13, 43, 85);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('PAYMENT RECEIPT', pageW / 2, 42, { align: 'center' });

  const lineY = 48;
  doc.setDrawColor(26, 122, 74);
  doc.setLineWidth(0.5);
  doc.line(15, lineY, pageW - 15, lineY);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(data.schoolName, 15, 56);

  let y = 66;
  const leftX = 15;
  const rightX = pageW / 2 + 5;
  const labelColor: [number, number, number] = [100, 116, 139];
  const valueColor: [number, number, number] = [13, 43, 85];
  const lineH = 7;

  doc.setFontSize(9);
  const fields = [
    { label: 'Student:', value: data.studentName, col: 'left' },
    { label: 'Admission No:', value: data.admissionNo || '—', col: 'left' },
    { label: 'Receipt No:', value: data.receiptNo, col: 'left' },
    { label: 'Date:', value: data.date, col: 'right' },
    { label: 'Method:', value: data.paymentMethod || '—', col: 'right' },
    { label: 'Ref No:', value: data.paymentRef || '—', col: 'right' },
  ];

  fields.forEach(f => {
    const x = f.col === 'left' ? leftX : rightX;
    doc.setTextColor(...labelColor);
    doc.setFont('helvetica', 'normal');
    doc.text(f.label, x, y);
    doc.setTextColor(...valueColor);
    doc.setFont('helvetica', 'bold');
    doc.text(f.value, x + 28, y);
    y += lineH;
  });

  y += 4;
  const tableX = 15;
  const colWidths = [40, 32, 32, 32];
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const headers = ['Fee Item', 'Due', 'Paid', 'Balance'];

  doc.setFillColor(13, 43, 85);
  doc.rect(tableX, y, totalW, 6, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  let cx = tableX;
  headers.forEach((h, i) => {
    doc.text(h, cx + 2, y + 4);
    cx += colWidths[i];
  });
  y += 6;

  const items = data.items.length > 0 ? data.items : [{ feeName: 'Fee', amountDue: data.amountDue }];
  items.forEach((item, idx) => {
    const rowColor = idx % 2 === 0 ? 247 : 255;
    doc.setFillColor(rowColor, rowColor, rowColor);
    doc.rect(tableX, y, totalW, 6, 'F');
    doc.setTextColor(13, 43, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const rowValues = [
      item.feeName,
      ngn(item.amountDue),
      '',
      '',
    ];
    cx = tableX;
    rowValues.forEach((v, i) => {
      doc.text(v, cx + 2, y + 4);
      cx += colWidths[i];
    });
    y += 6;
  });

  doc.setFillColor(247, 249, 252);
  doc.rect(tableX, y, totalW, 6, 'F');
  doc.setTextColor(13, 43, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const totalValues = ['Total', ngn(data.amountDue), ngn(data.amountPaid), ngn(data.balance)];
  cx = tableX;
  totalValues.forEach((v, i) => {
    if (i === 3 && data.balance > 0) {
      doc.setTextColor(185, 28, 28);
    } else if (i === 2) {
      doc.setTextColor(26, 122, 74);
    } else {
      doc.setTextColor(13, 43, 85);
    }
    doc.text(v, cx + 2, y + 4);
    cx += colWidths[i];
  });
  y += 9;

  doc.setTextColor(13, 43, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Received now: ${ngn(data.receivedNow)}`, tableX, y);
  y += 2;

  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);
  doc.line(15, y + 4, pageW - 15, y + 4);
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text('This is a computer-generated receipt. No signature required.', pageW / 2, y + 12, { align: 'center' });
  doc.text(`Payment recorded on ${data.date} via Clarriva`, pageW / 2, y + 17, { align: 'center' });

  doc.save(`receipt-${data.receiptNo}.pdf`);
}
