/**
 * Grade entry screens (review findings 6 and 10).
 *
 * Finding 6: the teacher page saves as 1st Term 2025/2026 but used to load every term, so it
 * could relabel another term's row or send its `id` with this term's marks.
 * Finding 10: after a save both screens reloaded and threw away what was typed for the students
 * whose save failed; a failed reload left the teacher page stuck on "Saving…".
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const gradesList = vi.fn();
const gradesCreate = vi.fn();
const gradesUpdate = vi.fn();
const request = vi.fn();

vi.mock('@/components/cbt/counts-panel', () => ({ CountsPanel: () => null }));  // its own tests are in counts-panel.test.tsx
vi.mock('@/lib/api', () => ({
  api: {
    schools: { get: () => Promise.resolve({ current_term: '1st Term', current_academic_year: '2025/2026' }) },
    levels: { list: () => Promise.resolve(['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'].map((name, i) => ({ id: name, name, order: i, is_active: true, in_use: false, section: i < 3 ? 'junior_secondary' : 'senior_secondary', next_level: null, next_level_name: null }))) },
    subjects: { list: () => Promise.resolve([{ id: 's1', name: 'Maths', year_group: 'JSS1' }]) },
    classes: {
      list: () => Promise.resolve([
        { id: 'c1', name: 'JSS1A', year_group: 'JSS1', form_teacher: null },
      ]),
    },
    students: {
      list: () => Promise.resolve([
        { id: 'st1', first_name: 'Ada', last_name: 'Lovelace', admission_no: 'A1', class_group: 'c1' },
        { id: 'st2', first_name: 'Grace', last_name: 'Hopper', admission_no: 'A2', class_group: 'c1' },
      ]),
    },
    grades: {
      list: (...args: unknown[]) => gradesList(...args),
      create: (...args: unknown[]) => gradesCreate(...args),
      update: (...args: unknown[]) => gradesUpdate(...args),
    },
    gradingConfig: {
      forYearGroup: () => Promise.resolve({
        components: [
          { key: 'ca1', label: 'CA 1', max: 10, enabled: true },
          { key: 'exam', label: 'Exam', max: 70, enabled: true },
        ],
        grade_boundaries: [{ name: 'A1', min_pct: 75 }, { name: 'F9', min_pct: 0 }],
      }),
      get: () => Promise.resolve({
        components: [
          { key: 'ca1', label: 'CA 1', max: 10, enabled: true },
          { key: 'exam', label: 'Exam', max: 70, enabled: true },
        ],
        grade_boundaries: [{ name: 'A1', min_pct: 75 }, { name: 'F9', min_pct: 0 }],
      }),
    },
    studentSubjects: {
      list: () => Promise.resolve([]),
      create: () => Promise.resolve({}),
    },
  },
  auth: { me: () => Promise.resolve({ school_id: 'sch1' }), getRole: () => 'school_admin' },
  request: (...args: unknown[]) => request(...args),
}));

import TeacherGradesPage from '@/app/teacher/grades/page';
import GradeEntryTab from '@/app/dashboard/grades/grade-entry-tab';

beforeEach(() => {
  gradesList.mockReset();
  gradesList.mockResolvedValue([]);
  gradesCreate.mockReset();
  gradesCreate.mockResolvedValue({});
  gradesUpdate.mockReset();
  gradesUpdate.mockResolvedValue({});
  request.mockReset();
  request.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** Open the teacher page on Maths / JSS1A, where Ada has an empty CA 1 box. */
async function openTeacherPage() {
  render(<TeacherGradesPage />);
  fireEvent.change(await screen.findByLabelText('Class'), { target: { value: 'c1' } });
  fireEvent.change(await screen.findByLabelText('Subject'), { target: { value: 's1' } });
  await screen.findByLabelText('CA 1 for Ada Lovelace');
}

describe('teacher grade entry', () => {
  it('loads and reloads only the term and year it will save as', async () => {
    await openTeacherPage();
    fireEvent.change(screen.getByLabelText('CA 1 for Ada Lovelace'), { target: { value: '7' } });
    fireEvent.click(screen.getByText('Save All Grades'));

    await waitFor(() => expect(request).toHaveBeenCalled());
    await waitFor(() => expect(gradesList.mock.calls.length).toBeGreaterThanOrEqual(2));

    for (const call of gradesList.mock.calls) {
      expect(call[0]).toMatchObject({ term: '1st Term', academic_year: '2025/2026' });
    }
  });

  it('sends the whole class in one request, without students who have no marks', async () => {
    request.mockResolvedValue({ created: 1, updated: 0 });
    await openTeacherPage();
    fireEvent.change(screen.getByLabelText('CA 1 for Ada Lovelace'), { target: { value: '7' } });
    fireEvent.click(screen.getByText('Save All Grades'));

    await screen.findByText('Saved 1 grade.');
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][1]).toBe('/grades/save_class/');
    expect(request.mock.calls[0][2]).toMatchObject({ subject: 's1', term: '1st Term', academic_year: '2025/2026' });
    expect(request.mock.calls[0][2].rows).toEqual([{ student: 'st1', ca1: 7, exam: null }]);
  });

  it('keeps what was typed and names the student when the save is refused', async () => {
    request.mockRejectedValueOnce(Object.assign(new Error('x'), {
      fields: { rows: ['st1: Exam cannot be more than 70.'] },
    }));
    await openTeacherPage();
    fireEvent.change(screen.getByLabelText('Exam for Ada Lovelace'), { target: { value: '55' } });
    fireEvent.click(screen.getByText('Save All Grades'));

    await screen.findByText(/Nothing was saved/);
    expect(screen.getByText('Ada Lovelace (Exam cannot be more than 70.)')).toBeTruthy();
    expect((screen.getByLabelText('Exam for Ada Lovelace') as HTMLInputElement).value).toBe('55');
    expect(gradesList).toHaveBeenCalledTimes(1);            // no reload to overwrite it
  });

  it('leaves Saving when the refresh after a save fails', async () => {
    gradesList.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('network'));
    await openTeacherPage();
    fireEvent.change(screen.getByLabelText('CA 1 for Ada Lovelace'), { target: { value: '7' } });
    fireEvent.click(screen.getByText('Save All Grades'));

    await waitFor(
      () => expect(screen.getByText('Save All Grades')).toBeTruthy(),
      { timeout: 2500 },
    );
  });
});

describe('admin grade entry', () => {
  it('keeps the marks typed when the save is refused', async () => {
    request.mockRejectedValueOnce(new Error('The connection dropped.'));
    render(<GradeEntryTab onRefresh={() => {}} />);

    fireEvent.change(await screen.findByLabelText('Class'), { target: { value: 'c1' } });
    fireEvent.change(await screen.findByLabelText('Subject'), { target: { value: 's1' } });
    const box = await screen.findByLabelText('CA 1 for Ada Lovelace');
    fireEvent.change(box, { target: { value: '9' } });
    fireEvent.click(screen.getByText('Save Grades'));

    await screen.findByText(/Nothing was saved/);
    expect(screen.getByText(/The connection dropped/)).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(1);
    expect((screen.getByLabelText('CA 1 for Ada Lovelace') as HTMLInputElement).value).toBe('9');
  });
});
