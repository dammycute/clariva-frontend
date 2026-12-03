/**
 * Plan session S1: marks follow the school's term, wrong marks are never changed silently,
 * approved marks can be reopened with a reason, and a locked-out owner can be reset.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const gradesList = vi.fn();
const request = vi.fn();
const school = { current_term: '2nd Term', current_academic_year: '2026/2027' };

vi.mock('@/components/cbt/counts-panel', () => ({ CountsPanel: () => null }));  // its own tests are in counts-panel.test.tsx
vi.mock('@/lib/api', () => ({
  api: {
    schools: { get: () => Promise.resolve(school) },
    subjects: { list: () => Promise.resolve([{ id: 's1', name: 'Maths', year_group: 'JSS1' }]) },
    classes: { list: () => Promise.resolve([
      { id: 'c1', name: 'JSS1A', year_group: 'JSS1', form_teacher: null },
      { id: 'c2', name: 'JSS1B', year_group: 'JSS1', form_teacher: null },
    ]) },
    students: { list: () => Promise.resolve([
      { id: 'st1', first_name: 'Ada', last_name: 'Lovelace', admission_no: 'A1', class_group: 'c1' },
    ]) },
    grades: { list: (...a: unknown[]) => gradesList(...a) },
    gradingConfig: { forYearGroup: () => Promise.resolve({ components: [
      { key: 'ca1', label: 'CA 1', max: 10, enabled: true },
      { key: 'exam', label: 'Exam', max: 70, enabled: true },
    ] }), get: () => Promise.resolve({ components: [
      { key: 'ca1', label: 'CA 1', max: 10, enabled: true },
      { key: 'exam', label: 'Exam', max: 70, enabled: true },
    ] }) },
  },
  auth: { me: () => Promise.resolve({ school_id: 'sch1' }) },
  request: (...a: unknown[]) => request(...a),
}));

import TeacherGradesPage from '@/app/teacher/grades/page';
import PrincipalGradesPage from '@/app/principal/grades/page';
import { ResetOwnerPassword } from '@/components/reset-owner-password';
import { GUIDES } from '@/components/walkthrough';

beforeEach(() => {
  gradesList.mockReset(); gradesList.mockResolvedValue([]);
  request.mockReset(); request.mockResolvedValue({});
});
afterEach(() => cleanup());

async function openTeacher() {
  render(<TeacherGradesPage />);
  fireEvent.change(await screen.findByLabelText('Class'), { target: { value: 'c1' } });
  fireEvent.change(await screen.findByLabelText('Subject'), { target: { value: 's1' } });
  await screen.findByLabelText('CA 1 for Ada Lovelace');
}

describe('teacher marks', () => {
  it('start on the school term and year, and show them', async () => {
    await openTeacher();
    expect(screen.getByLabelText('Term')).toHaveValue('2nd Term');
    expect(screen.getByLabelText('Academic year')).toHaveValue('2026/2027');
    await waitFor(() => expect(gradesList).toHaveBeenCalled());
    expect(gradesList.mock.calls[0][0]).toMatchObject({ term: '2nd Term', academic_year: '2026/2027' });
  });

  it('keep an out-of-range mark as typed, explain it and block saving', async () => {
    await openTeacher();
    const box = screen.getByLabelText('CA 1 for Ada Lovelace');
    fireEvent.change(box, { target: { value: '95' } });
    expect(box).toHaveValue('95');                       // not changed to 10
    expect(screen.getByText('The most is 10.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Save All Grades'));
    expect(await screen.findByText(/Some marks are not valid/)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it('keeps text that is not a number instead of turning it into 0', async () => {
    await openTeacher();
    const box = screen.getByLabelText('CA 1 for Ada Lovelace');
    fireEvent.change(box, { target: { value: 'abc' } });
    expect(box).toHaveValue('abc');
    expect(screen.getByText('Enter a number.')).toBeInTheDocument();
  });

  it('ask before leaving a class with unsaved marks', async () => {
    await openTeacher();
    fireEvent.change(screen.getByLabelText('CA 1 for Ada Lovelace'), { target: { value: '7' } });
    fireEvent.change(screen.getByLabelText('Class'), { target: { value: 'c2' } });
    expect(await screen.findByText('Leave without saving?')).toBeInTheDocument();
    expect(screen.getByLabelText('Class')).toHaveValue('c1');
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.getByLabelText('CA 1 for Ada Lovelace')).toHaveValue('7');
  });

  it('save unsaved marks before sending to the principal', async () => {
    request.mockResolvedValue({ created: 1, updated: 0, submitted: 1 });
    await openTeacher();
    fireEvent.change(screen.getByLabelText('CA 1 for Ada Lovelace'), { target: { value: '7' } });
    fireEvent.click(screen.getByText('Send to principal'));
    await waitFor(() => expect(request.mock.calls.map(c => c[1])).toEqual(['/grades/save_class/', '/grades/submit_class/']));
  });

  it('show the note when marks were sent back', async () => {
    gradesList.mockResolvedValue([{ id: 'g1', student: 'st1', subject: 's1', ca1: 5, exam: 40, total: 45, grade: 'C', results_status: 'rejected', rejection_note: 'Exam mark looks wrong' }]);
    await openTeacher();
    expect(await screen.findByText('Exam mark looks wrong')).toBeInTheDocument();
  });
});

describe('principal approval', () => {
  const graded = (status: string) => [{ id: 'g1', student: 'st1', student_name: 'Ada Lovelace', subject: 's1', subject_name: 'Maths', ca1: 5, ca2: null, assignment: null, exam: 40, total: 45, grade: 'C', results_status: status }];

  async function open(status: string) {
    gradesList.mockResolvedValue(graded(status));
    render(<PrincipalGradesPage />);
    const [classBox] = await screen.findAllByRole('combobox');
    fireEvent.change(classBox, { target: { value: 'c1' } });
    const subject = (await screen.findAllByRole('combobox'))[1];
    fireEvent.change(subject, { target: { value: 's1' } });
  }

  it('use the school term and never stay on "Loading…" before a choice is made', async () => {
    render(<PrincipalGradesPage />);
    await waitFor(() => expect(screen.getByLabelText('Term')).toHaveValue('2nd Term'));
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
    expect(screen.getByText('Select a class and subject.')).toBeInTheDocument();
  });

  it('ask for confirmation with the count before approving', async () => {
    await open('submitted');
    fireEvent.click(await screen.findByText('Approve 1 mark'));
    expect(await screen.findByText('Approve 1 mark?')).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Approve 1'));
    await waitFor(() => expect(request).toHaveBeenCalledWith('POST', '/grades/approve_class/', expect.objectContaining({ term: '2nd Term', academic_year: '2026/2027' })));
  });

  it('reopen approved marks only with a reason', async () => {
    await open('approved');
    fireEvent.click(await screen.findByText('Approved'));
    fireEvent.click(await screen.findByText('Reopen these marks'));
    const confirm = await screen.findByText('Reopen marks');
    expect(confirm.closest('button')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Why are you reopening them?'), { target: { value: 'Typo in exam mark' } });
    fireEvent.click(confirm);
    await waitFor(() => expect(request).toHaveBeenCalledWith('POST', '/grades/reopen_class/', expect.objectContaining({ reason: 'Typo in exam mark' })));
  });
});

describe('owner password reset', () => {
  it('sends the typed email, shows the password once and does not close on outside tap', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    request.mockResolvedValue({ email: 'owner@a.test', password: 'Abc123xyz789' });
    render(<ResetOwnerPassword schoolId="sch1" adminEmails={['owner@a.test']} />);
    fireEvent.change(screen.getByLabelText('School admin email'), { target: { value: 'owner@a.test' } });
    fireEvent.click(screen.getByText('Reset password'));
    expect(await screen.findByTestId('new-password')).toHaveTextContent('Abc123xyz789');
    expect(request).toHaveBeenCalledWith('POST', '/schools/sch1/reset_owner_password/', { email: 'owner@a.test' });
    fireEvent.mouseDown(screen.getByRole('dialog').parentElement!);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('new-password')).toBeInTheDocument();
    fireEvent.click(screen.getByText('I have saved it'));
    expect(screen.queryByTestId('new-password')).not.toBeInTheDocument();
  });
});

describe('announcements are hidden', () => {
  it('are not in any walkthrough', () => {
    for (const steps of Object.values(GUIDES)) {
      expect(steps.some(s => (s.href ?? '').includes('/comms'))).toBe(false);
    }
  });
});
