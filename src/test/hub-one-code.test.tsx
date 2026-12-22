// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ exams: vi.fn(), unlock: vi.fn(), room: vi.fn(), addresses: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock('@/components/hub/sync-card', () => ({ SyncCard: () => null }));
vi.mock('@/lib/api', () => ({
  ApiError: class ApiError extends Error { status = 0; },
  api: { hubs: { local: { exams: mocks.exams, unlock: mocks.unlock, room: mocks.room, addresses: mocks.addresses } } },
}));

import { Invigilator } from '@/components/hub/invigilator';
import { printExamSlips } from '@/lib/exam-slips';

const EXAM = { exam_id: 'ex1', title: 'Science test', start_time: null, end_time: null, duration_mins: 30,
  open: false, has_codes: true, teacher: 'Mr B' };

describe('One code opens an exam', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(m => m.mockReset());
    sessionStorage.clear();
    mocks.exams.mockResolvedValue({ exams: [EXAM] });
    mocks.addresses.mockResolvedValue({ addresses: [], wifi: '', firewall_allowed: null });
    mocks.unlock.mockResolvedValue({ pass: 'tok', exam_id: 'ex1', title: 'Science test' });
    mocks.room.mockReturnValue(new Promise(() => {}));
  });
  afterEach(cleanup);

  it("asks only for the exam teacher's code", async () => {
    render(<Invigilator />);
    fireEvent.click(await screen.findByText('Science test'));
    expect(screen.queryByLabelText(/principal/i)).toBeNull();
    fireEvent.change(screen.getByLabelText("Exam teacher's code (Mr B)"), { target: { value: 'abcd-efgh' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open the exam' }));
    await waitFor(() => expect(mocks.unlock).toHaveBeenCalledWith('ex1', 'ABCD-EFGH', false));
  });
});

describe('One exam slip for the term', () => {
  it('names the term and says the PIN works for all its exams', () => {
    let html = '';
    const win = { document: { write: (s: string) => { html = s; }, close: () => {} }, focus: () => {}, print: () => {} };
    vi.spyOn(window, 'open').mockReturnValue(win as unknown as Window);
    printExamSlips({ exam: 'Science test', starts: '2026-12-21T09:00:00Z', term: '1st Term', academic_year: '2026/2027',
      school_code: 'queens', slips: [{ name: 'Ada Obi', admission_no: 'Q001', class: 'SS2A', pin: '123456' }] });
    expect(html).toContain('1st Term 2026/2027');
    expect(html).toContain('all your exams this term');
    expect(html).not.toContain('Science test');
    vi.restoreAllMocks();
  });
});
