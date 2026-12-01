// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { today } from '@/lib/dates';

const mocks = vi.hoisted(() => ({ request: vi.fn(), attendance: vi.fn() }));
vi.mock('@/lib/api', () => ({
  request: mocks.request,
  api: {
    classes: { list: () => Promise.resolve([{ id: 'c1', name: 'JSS1A' }]) },
    students: { list: () => Promise.resolve([{ id: 's1', first_name: 'Ada', last_name: 'Obi', admission_no: 'A1' }]) },
    attendance: { list: mocks.attendance },
  },
}));

import TeacherAttendancePage from '@/app/teacher/attendance/page';

async function chooseClass() {
  render(<TeacherAttendancePage />);
  await waitFor(() => screen.getByRole('option', { name: 'JSS1A' }));
  fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'c1' } });
}
const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

describe('teacher attendance', () => {
  beforeEach(() => {
    mocks.request.mockReset().mockResolvedValue({ created: 0, updated: 1, unchanged: 0 });
    mocks.attendance.mockReset().mockResolvedValue([{ student: 's1', status: 'present' }]);
  });
  afterEach(cleanup);

  it('saves a correction in one request and says what happened', async () => {
    await chooseClass();
    await waitFor(() => expect(pressed('present')).toBe('true'));
    fireEvent.click(screen.getByRole('button', { name: 'absent' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('1 corrected'));
    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(mocks.request.mock.calls[0][2].records).toEqual([{ student: 's1', status: 'absent' }]);
  });

  it('shows a failure and keeps the choice', async () => {
    mocks.request.mockRejectedValue(new Error('You can only mark attendance for your own class.'));
    await chooseClass();
    await waitFor(() => expect(pressed('present')).toBe('true'));
    fireEvent.click(screen.getByRole('button', { name: 'late' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Not saved'));
    expect(pressed('late')).toBe('true');
  });

  it('never offers to save when the saved day could not be read', async () => {
    mocks.attendance.mockRejectedValue(new Error('offline'));
    await chooseClass();
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('could not be loaded'));
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });

  it('uses the local calendar day', () => {
    expect(today(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});
