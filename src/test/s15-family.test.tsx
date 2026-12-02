/** Plan S15: families read released report cards and get receipts. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const reportCards = vi.fn();
const payments = vi.fn();
const generateCard = vi.fn();
const generateReceipt = vi.fn();
let search = 'child=kid1';
const push = vi.fn();
const router = { push };

vi.mock('@/lib/api', () => ({
  ApiError: class ApiError extends Error { status = 0; constructor(m: string, s = 0) { super(m); this.status = s; } },
  portal: { reportCards: (...a: unknown[]) => reportCards(...a), payments: (...a: unknown[]) => payments(...a) },
}));
vi.mock('next/navigation', () => ({ useRouter: () => router, useSearchParams: () => new URLSearchParams(search) }));
vi.mock('next/link', () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock('@/lib/report-card-pdf', async () => {
  const real = await vi.importActual<typeof import('@/lib/report-card-pdf')>('@/lib/report-card-pdf');
  return { ...real, generateReportCardPDF: (...a: unknown[]) => generateCard(...a) };
});
vi.mock('@/lib/receipt', async () => {
  const real = await vi.importActual<typeof import('@/lib/receipt')>('@/lib/receipt');
  return { ...real, generateReceiptPDF: (...a: unknown[]) => generateReceipt(...a) };
});

import { ApiError } from '@/lib/api';
import GuardianResultsPage from '@/app/guardian/results/page';
import GuardianPaymentsPage from '@/app/guardian/payments/page';
import { paidSoFar } from '@/lib/paid-so-far';
import { ReportCardView } from '@/components/report-card-view';
import { gradeKeyText } from '@/lib/report-card-pdf';

const student = { id: 'kid1', full_name: 'Ada Obi', admission_no: 'F-1', class_name: 'JSS1A' };
const card = {
  id: 'c1', term: '1st Term', academic_year: '2026/2027',
  grades: [{ subject: 'Maths', scores: { ca1: 8, ca2: 9, assignment: null, exam: 55 }, total: 72, grade: 'A' }],
  total_score: 72, total_possible: 100, average: 72, class_rank: 2,
  grading_key: [{ grade: 'A', min: 70 }, { grade: 'B', min: 60 }], released_at: '2026-12-01T10:00:00Z',
};

beforeEach(() => { reportCards.mockReset(); payments.mockReset(); generateCard.mockReset(); generateReceipt.mockReset(); push.mockReset(); search = 'child=kid1'; });
afterEach(() => cleanup());

describe('report cards', () => {
  it('shows each released card with its marks, rank and grade key, and a blank mark stays a dash', () => {
    render(<ReportCardView data={{ student, school: 'Family School', cards: [card] }} />);
    expect(screen.getByText('1st Term, 2026/2027')).toBeInTheDocument();
    expect(screen.getByText('Maths')).toBeInTheDocument();
    expect(screen.getByText('-')).toBeInTheDocument();                 // the blank assignment mark
    expect(screen.getByText(/Position 2/)).toBeInTheDocument();
    expect(screen.getByText(/Grade key: A 70\+, B 60\+/)).toBeInTheDocument();
  });

  it('downloads a PDF of that card', () => {
    render(<ReportCardView data={{ student, school: 'Family School', cards: [card] }} />);
    fireEvent.click(screen.getByText('Download PDF'));
    expect(generateCard).toHaveBeenCalledWith(student, 'Family School', card);
  });

  it('says when nothing has been released, instead of an empty page', () => {
    render(<ReportCardView data={{ student, school: 'Family School', cards: [] }} />);
    expect(screen.getByText(/No report cards have been released yet/)).toBeInTheDocument();
  });

  it('writes the grade key from the card, and nothing when there is none', () => {
    expect(gradeKeyText([{ grade: 'A', min: 70 }])).toBe('A 70+');
    expect(gradeKeyText([])).toBe('');
  });

  it('the parent page asks for the named child and shows the cards', async () => {
    reportCards.mockResolvedValue({ student, school: 'Family School', cards: [card] });
    render(<GuardianResultsPage />);
    expect(await screen.findByText('Ada Obi: report cards')).toBeInTheDocument();
    expect(reportCards).toHaveBeenCalledWith('kid1');
  });

  it('says it could not load, with Try again, and does not send the person to sign in', async () => {
    reportCards.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ student, school: 'S', cards: [] });
    render(<GuardianResultsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not load');
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText(/No report cards have been released yet/)).toBeInTheDocument();
  });

  it('goes to sign in only on a real sign-out', async () => {
    reportCards.mockRejectedValue(new ApiError('no', 401));
    render(<GuardianResultsPage />);
    await waitFor(() => expect(push).toHaveBeenCalledWith('/guardian'));
  });
});

const invoice = {
  id: 'i1', items: [{ name: 'Tuition', amount_due: 50000 }], amount_due: 50000, amount_paid: 30000, balance: 20000, status: 'partial', due_date: null,
  payments: [
    { id: 'aaaa1111-0000-0000-0000-000000000000', kind: 'payment' as const, amount: 10000, method: 'cash', reference: 'R1', date: '2026-10-01T09:00:00Z', reversed: false },
    { id: 'bbbb2222-0000-0000-0000-000000000000', kind: 'payment' as const, amount: 20000, method: 'transfer', reference: 'R2', date: '2026-11-01T09:00:00Z', reversed: false },
  ],
};

describe('payments and receipts', () => {
  it('works out what was paid up to each payment, so an old receipt shows what was true then', () => {
    expect(paidSoFar(invoice, invoice.payments[0])).toBe(10000);
    expect(paidSoFar(invoice, invoice.payments[1])).toBe(30000);
  });

  it('takes a reversal off the running total', () => {
    const withReversal = { ...invoice, payments: [...invoice.payments, { id: 'cccc', kind: 'reversal' as const, amount: 20000, method: 'transfer', reference: null, date: '2026-11-02T09:00:00Z', reversed: false }] };
    expect(paidSoFar(withReversal, withReversal.payments[2])).toBe(10000);
  });

  it('shows the bill, what is left to pay, and a receipt for each payment', async () => {
    payments.mockResolvedValue({ student, school: 'Family School', invoices: [invoice] });
    render(<GuardianPaymentsPage />);
    expect(await screen.findByText('Ada Obi: fees')).toBeInTheDocument();
    expect(screen.getByText(/₦20,000 to pay/)).toBeInTheDocument();
    expect(screen.getAllByText('Receipt')).toHaveLength(2);
  });

  it('builds the receipt from that payment, with the number a person can read out', async () => {
    payments.mockResolvedValue({ student, school: 'Family School', invoices: [invoice] });
    render(<GuardianPaymentsPage />);
    fireEvent.click((await screen.findAllByText('Receipt'))[0]);
    const data = generateReceipt.mock.calls[0][0];
    expect(data).toMatchObject({ schoolName: 'Family School', studentName: 'Ada Obi', receivedNow: 10000, amountPaid: 10000, balance: 40000, receiptNo: 'R-AAAA1111' });
  });

  it('offers no receipt for a payment that was corrected', async () => {
    payments.mockResolvedValue({ student, school: 'S', invoices: [{ ...invoice, payments: [{ ...invoice.payments[0], reversed: true }] }] });
    render(<GuardianPaymentsPage />);
    await screen.findByText('Ada Obi: fees');
    expect(screen.queryByText('Receipt')).toBeNull();
  });

  it('says so when nothing has been charged, and when a bill is paid in full', async () => {
    payments.mockResolvedValue({ student, school: 'S', invoices: [] });
    render(<GuardianPaymentsPage />);
    expect(await screen.findByText(/No fees have been charged yet/)).toBeInTheDocument();
    cleanup();
    payments.mockResolvedValue({ student, school: 'S', invoices: [{ ...invoice, balance: 0, amount_paid: 50000 }] });
    render(<GuardianPaymentsPage />);
    expect(await screen.findByText('Fully paid')).toBeInTheDocument();
  });

  it('does not ask the server for fees when no child is named', async () => {
    search = '';
    render(<GuardianPaymentsPage />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(payments).not.toHaveBeenCalled();
  });
});
