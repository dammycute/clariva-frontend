// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  exams: vi.fn(), room: vi.fn(), extend: vi.fn(), close: vi.fn(), health: vi.fn(), syncStatus: vi.fn(),
  addresses: vi.fn(), toastSuccess: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ default: { success: mocks.toastSuccess, error: vi.fn() } }));
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock('@/components/hub/sync-card', () => ({ SyncCard: () => null }));
vi.mock('@/lib/api', () => ({
  ApiError: class ApiError extends Error { status = 0; constructor(m: string, s: number) { super(m); this.status = s; } },
  api: {
    hubs: {
      local: {
        exams: mocks.exams, room: mocks.room, extend: mocks.extend, close: mocks.close, health: mocks.health,
        syncStatus: mocks.syncStatus, addresses: mocks.addresses, free: vi.fn(), newPin: vi.fn(),
      },
    },
  },
}));

import { Invigilator } from '@/components/hub/invigilator';
import { HealthPage } from '@/components/hub/health-page';
import { ApiError } from '@/lib/api';

const EXAM = { exam_id: 'ex1', title: 'Science test', start_time: null, end_time: null, duration_mins: 30,
  open: true, has_codes: true, principal: 'Mrs A', teacher: 'Mr B' };
const student = (over = {}) => ({ student_id: 's1', name: 'Ada Obi', admission_no: 'Q001', class: 'SS2A', state: 'writing',
  device: 'phone-1', answered: 1, total: 2, seconds_left: 900, left_window: 0, late: false, auto_submitted: false,
  last_saved_at: null, ...over });
const room = (over = {}) => ({ exam_id: 'ex1', title: 'Science test', start_time: null, end_time: null, duration_mins: 30,
  principal: 'Mrs A', teacher: 'Mr B', now: '2026-12-21T09:00:00Z', closed: false,
  counts: { writing: 1, signed_in: 0, waiting: 0, submitted: 0 }, students: [student()], ...over });

async function openRoom() {
  sessionStorage.setItem('hub-pass:ex1', 'tok');
  render(<Invigilator />);
  fireEvent.click(await screen.findByText('Science test'));
  await screen.findByText('Ada Obi');
}

describe('Invigilator: more time and close exam', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(m => m.mockReset());
    sessionStorage.clear();
    mocks.exams.mockResolvedValue({ exams: [EXAM] });
    mocks.addresses.mockResolvedValue({ addresses: [], wifi: '', firewall_allowed: null });   // the home screen's address card
    mocks.room.mockResolvedValue(room());
    mocks.extend.mockResolvedValue({ extended: true, minutes: 10, whole_room: true, students: 1 });
    mocks.close.mockResolvedValue({ closed: true, submitted: 1 });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('gives the whole room more time with a reason', async () => {
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: 'More time for everyone' }));
    fireEvent.change(screen.getByLabelText('Extra minutes'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Power cut at 9:10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Give more time' }));
    await waitFor(() => expect(mocks.extend).toHaveBeenCalledWith('ex1', 'tok', 10, 'Power cut at 9:10', undefined));
  });

  it('gives one writing student more time', async () => {
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: 'More time' }));
    expect(screen.getByText('More time for Ada Obi')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Laptop restarted' } });
    fireEvent.click(screen.getByRole('button', { name: 'Give more time' }));
    await waitFor(() => expect(mocks.extend).toHaveBeenCalledWith('ex1', 'tok', 5, 'Laptop restarted', 's1'));
  });

  it('refuses a bad number of minutes or a missing reason without asking the hub', async () => {
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: 'More time for everyone' }));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Fire drill' } });
    for (const bad of ['0', '16', '2.5', '']) {
      fireEvent.change(screen.getByLabelText('Extra minutes'), { target: { value: bad } });
      fireEvent.click(screen.getByRole('button', { name: 'Give more time' }));
      expect(await screen.findByText(/whole number of minutes from 1 to 15/)).toBeTruthy();
    }
    fireEvent.change(screen.getByLabelText('Extra minutes'), { target: { value: '5' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Give more time' }));
    expect(await screen.findByText(/Say why more time is needed/)).toBeTruthy();
    expect(mocks.extend).not.toHaveBeenCalled();
  });

  it('keeps the form open and says so when the hub refuses', async () => {
    mocks.extend.mockRejectedValue(new Error('no'));
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: 'More time for everyone' }));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Power cut' } });
    fireEvent.click(screen.getByRole('button', { name: 'Give more time' }));
    expect(await screen.findByText(/The extra time was not given/)).toBeTruthy();
    expect(screen.getByLabelText('Reason')).toBeTruthy();
  });

  it('only offers More time on a student who is writing', async () => {
    mocks.room.mockResolvedValue(room({ students: [student({ state: 'submitted', seconds_left: null })] }));
    await openRoom();
    expect(screen.queryByRole('button', { name: 'More time' })).toBeNull();
  });

  it('closes the exam after asking, and says how many were handed in', async () => {
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: 'Close exam' }));
    await waitFor(() => expect(mocks.close).toHaveBeenCalledWith('ex1', 'tok'));
    expect(window.confirm).toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalledWith('The exam is closed. 1 attempt was handed in.');
  });

  it('does nothing when the answer to "close the exam?" is no', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await openRoom();
    fireEvent.click(screen.getByRole('button', { name: 'Close exam' }));
    await new Promise(r => setTimeout(r, 20));
    expect(mocks.close).not.toHaveBeenCalled();
  });

  it('a closed exam shows a note and offers neither more time nor close', async () => {
    mocks.room.mockResolvedValue(room({ closed: true, students: [student({ state: 'submitted', seconds_left: null })] }));
    await openRoom();
    expect(screen.getByText(/This exam is closed/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Close exam' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'More time for everyone' })).toBeNull();
  });
});

describe('Hub health page', () => {
  beforeEach(() => { Object.values(mocks).forEach(m => m.mockReset()); });
  afterEach(() => cleanup());

  it('shows each check with a word as well as a dot, and what to do for the ones that are not good', async () => {
    mocks.health.mockResolvedValue({ level: 'red', checked_at: '2026-12-21T09:00:00Z', items: [
      { key: 'paired', label: 'Paired with Clarriva', level: 'green', value: 'paired with Queens', advice: '' },
      { key: 'clock', label: 'Laptop clock', level: 'red', value: 'about 10 min out', advice: 'Set the date and time on this laptop.' },
      { key: 'disk', label: 'Disk space', level: 'amber', value: '3.0 GB free', advice: 'Getting low.' },
    ] });
    render(<HealthPage />);
    expect(await screen.findByText(/about 10 min out/)).toBeTruthy();
    expect(screen.getByText('(Good)')).toBeTruthy();
    expect(screen.getByText('(Fix now)')).toBeTruthy();
    expect(screen.getByText('(Check)')).toBeTruthy();
    expect(screen.getByText('Set the date and time on this laptop.')).toBeTruthy();
    expect(screen.getByText('Something needs fixing before an exam.')).toBeTruthy();
  });

  it('says to open it on the laptop when the hub refuses a phone', async () => {
    mocks.health.mockRejectedValue(new ApiError('no', 403));
    render(<HealthPage />);
    expect(await screen.findByText('Open the health page on the hub laptop itself.')).toBeTruthy();
  });

  it('keeps trying when the hub does not answer', async () => {
    mocks.health.mockRejectedValue(new Error('down'));
    render(<HealthPage />);
    expect(await screen.findByText('Cannot reach the hub. Trying again…')).toBeTruthy();
  });
});
