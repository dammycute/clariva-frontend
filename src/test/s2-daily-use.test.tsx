/** Plan session S2: receipts, passwords that are not lost, honest load errors, plain words. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const feeInvoices = vi.fn();
const studentsList = vi.fn();
const attendanceList = vi.fn();
const generate = vi.fn();
const history = vi.fn();

vi.mock('@/lib/receipt', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/receipt')>();
  return { ...real, generateReceiptPDF: (...a: unknown[]) => generate(...a) };
});
vi.mock('@/lib/fee-payments', () => ({
  feePayments: { history: (...a: unknown[]) => history(...a), reverse: vi.fn() },
  newRequestKey: () => 'k',
}));
vi.mock('@/lib/api', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...real,
    api: {
      feeInvoices: { list: () => feeInvoices() },
      students: { list: () => studentsList() },
      classes: { list: () => Promise.resolve([{ id: 'c1', name: 'JSS1A' }]) },
      attendance: { list: () => attendanceList() },
    },
  };
});

import OutstandingTab from '@/app/dashboard/fees/outstanding-tab';
import StudentAttendancePage from '@/app/student/attendance/page';
import { PaymentHistory } from '@/app/dashboard/fees/payment-history';
import { Modal } from '@/components/ui/modal';
import { receiptNumber, ngn } from '@/lib/receipt';
import { waitMessage } from '@/lib/api';

beforeEach(() => {
  feeInvoices.mockReset(); studentsList.mockReset(); attendanceList.mockReset();
  generate.mockReset(); history.mockReset();
});
afterEach(() => cleanup());

describe('receipts', () => {
  const payments = [
    { id: 'aaaaaaaa-1111', kind: 'payment', amount: '20000', method: 'cash', reference: 'RF1', reason: '', reversed: false, recorded_by_name: 'Bursar', created_at: '2026-10-05T09:00:00Z' },
    { id: 'bbbbbbbb-2222', kind: 'payment', amount: '25000', method: 'transfer', reference: 'RF2', reason: '', reversed: false, recorded_by_name: 'Bursar', created_at: '2026-10-20T09:00:00Z' },
  ];

  it('are made per payment, with its own date, method, number and the running balance', async () => {
    history.mockResolvedValue(payments);
    render(<PaymentHistory invoiceId="i1" canReverse={false} version="1" onChanged={() => {}}
      receipt={{ schoolName: 'Test School', studentName: 'Ada', admissionNo: 'A-1', items: [{ feeName: 'Tuition', amountDue: 45000 }], amountDue: 45000 }} />);
    const buttons = await screen.findAllByText('Receipt');
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    const first = generate.mock.calls[0][0];
    expect(first).toMatchObject({ admissionNo: 'A-1', receivedNow: 20000, amountPaid: 20000, balance: 25000, paymentMethod: 'cash', paymentRef: 'RF1' });
    expect(first.receiptNo).toBe(receiptNumber('aaaaaaaa-1111'));
    expect(first.date).toContain('2026');                       // the payment day, not today
    expect(first.date).toContain('October');
    fireEvent.click(buttons[1]);
    expect(generate.mock.calls[1][0]).toMatchObject({ receivedNow: 25000, amountPaid: 45000, balance: 0 });
  });

  it('write money in a way the PDF font can print', () => {
    expect(ngn(1500)).toBe('NGN 1,500.00');
    expect(ngn(1500)).not.toContain('₦');
  });

  it('have no button for a reversal or a reversed payment', async () => {
    history.mockResolvedValue([{ ...payments[0], reversed: true }, { ...payments[1], kind: 'reversal' }]);
    render(<PaymentHistory invoiceId="i1" canReverse={false} version="1" onChanged={() => {}}
      receipt={{ schoolName: 'S', studentName: 'A', admissionNo: '', items: [], amountDue: 1 }} />);
    await screen.findAllByText(/reversed/i);
    expect(screen.queryByText('Receipt')).not.toBeInTheDocument();
  });
});

describe('unpaid fees list', () => {
  it('keeps a leaver who still owes money, and says so', async () => {
    feeInvoices.mockResolvedValue([{ student: 's1', amount_due: 1000, amount_paid: 0 }, { student: 's2', amount_due: 500, amount_paid: 0 }]);
    studentsList.mockResolvedValue([
      { id: 's1', first_name: 'Ada', last_name: 'A', class_group: 'c1', student_status: 'active' },
      { id: 's2', first_name: 'Bayo', last_name: 'B', class_group: 'c1', student_status: 'graduated' },
    ]);
    render(<OutstandingTab />);
    expect(await screen.findByText('Bayo B')).toBeInTheDocument();
    expect(screen.getByText('(graduated)')).toBeInTheDocument();
  });

  it('does not say "fully paid" when there is nothing to show, and offers retry when loading fails', async () => {
    feeInvoices.mockRejectedValue(new Error('network'));
    studentsList.mockResolvedValue([]);
    render(<OutstandingTab />);
    expect(await screen.findByText(/could not load the unpaid fees list/)).toBeInTheDocument();
    expect(screen.queryByText(/fully paid/i)).not.toBeInTheDocument();
    feeInvoices.mockResolvedValue([]);
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText(/Nobody owes anything/)).toBeInTheDocument();
  });
});

describe('student attendance', () => {
  it('shows a retry instead of loading forever', async () => {
    attendanceList.mockRejectedValueOnce(new Error('network'));
    render(<StudentAttendancePage />);
    expect(await screen.findByText(/could not load your attendance/)).toBeInTheDocument();
    attendanceList.mockResolvedValue([{ status: 'present', date: '2026-10-01' }]);
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => expect(screen.getByText('My Attendance')).toBeInTheDocument());
  });
});

describe('one-time passwords', () => {
  it('stay on screen after an outside tap or Escape when the box is not dismissible', () => {
    const close = vi.fn();
    render(<Modal title="Passwords" onClose={close} dismissible={false}><p>secret-1</p></Modal>);
    fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByText('secret-1')).toBeInTheDocument();
  });
});

describe('rate-limit wording', () => {
  it('is plain, with the wait when the server gives it', () => {
    expect(waitMessage('120')).toBe('Too many tries. Please wait about 2 minutes, then try again.');
    expect(waitMessage('30')).toBe('Too many tries. Please wait about 1 minute, then try again.');
    expect(waitMessage(null)).toMatch(/Too many tries/);
    expect(waitMessage(null)).not.toMatch(/throttl/i);
  });
});
