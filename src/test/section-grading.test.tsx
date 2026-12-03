/**
 * Plan session S4: each section can be marked its own way. Screens ask for the scale of the
 * class's year group, the grading settings have a tab per section, and the key printed on a
 * report card is written from the boundaries, not typed.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const forYearGroup = vi.fn();
const sectionGet = vi.fn();
const sectionSave = vi.fn();
const sectionReset = vi.fn();
const levelRows = vi.hoisted(() => ({ rows: [] as unknown[] }));

const primaryScale = {
  section: 'primary', is_custom: false, total_possible: 100,
  components: [
    { key: 'ca1', label: 'CA 1', max: 20, enabled: true },
    { key: 'ca2', label: 'CA 2', max: 20, enabled: true },
    { key: 'assignment', label: 'Assignment', max: 0, enabled: false },
    { key: 'exam', label: 'Exam', max: 60, enabled: true },
  ],
  grade_boundaries: [{ name: 'A', min_pct: 70 }, { name: 'F', min_pct: 0 }],
};

vi.mock('@/components/cbt/counts-panel', () => ({ CountsPanel: () => null }));  // its own tests are in counts-panel.test.tsx
vi.mock('@/lib/api', () => ({
  api: {
    schools: { get: () => Promise.resolve({ current_term: '1st Term', current_academic_year: '2026/2027' }) },
    subjects: { list: () => Promise.resolve([{ id: 's1', name: 'Number Work', year_group: 'Primary 3' }]) },
    classes: { list: () => Promise.resolve([{ id: 'c1', name: 'Primary 3A', year_group: 'Primary 3', form_teacher: null }]) },
    students: { list: () => Promise.resolve([
      { id: 'st1', first_name: 'Ada', last_name: 'Lovelace', admission_no: 'A1', class_group: 'c1' },
    ]) },
    grades: { list: () => Promise.resolve([]) },
    levels: { list: () => Promise.resolve(levelRows.rows) },
    gradingConfig: {
      get: () => Promise.resolve({
        components: [{ key: 'exam', label: 'Exam', max: 70, enabled: true }],
        grade_boundaries: [{ name: 'A1', min_pct: 75 }, { name: 'F9', min_pct: 0 }],
      }),
      update: vi.fn(),
      forYearGroup: (...a: unknown[]) => forYearGroup(...a),
      section: {
        get: (...a: unknown[]) => sectionGet(...a),
        save: (...a: unknown[]) => sectionSave(...a),
        reset: (...a: unknown[]) => sectionReset(...a),
      },
    },
  },
  auth: { me: () => Promise.resolve({ school_id: 'sch1' }), getRole: () => 'school_admin' },
  request: vi.fn(() => Promise.resolve({})),
}));

import TeacherGradesPage from '@/app/teacher/grades/page';
import GradingSettingsTab from '@/app/dashboard/grades/grading-settings-tab';
import { gradeKeyText } from '@/lib/grade-key';

const level = (name: string, section: string, order: number) =>
  ({ id: name, name, section, order, is_active: true, in_use: false, next_level: null, next_level_name: null });

beforeEach(() => {
  forYearGroup.mockReset(); forYearGroup.mockResolvedValue(primaryScale);
  sectionGet.mockReset(); sectionGet.mockResolvedValue(primaryScale);
  sectionSave.mockReset(); sectionSave.mockResolvedValue({ ...primaryScale, is_custom: true });
  sectionReset.mockReset(); sectionReset.mockResolvedValue(primaryScale);
  levelRows.rows = [level('JSS1', 'junior_secondary', 10), level('Primary 3', 'primary', 20), level('Nursery 1', 'early_years', 30)];
});
afterEach(() => cleanup());

describe('marks for a primary class', () => {
  it('ask for the scale of the class\'s year group and use its limits', async () => {
    render(<TeacherGradesPage />);
    fireEvent.change(await screen.findByLabelText('Class'), { target: { value: 'c1' } });
    fireEvent.change(await screen.findByLabelText('Subject'), { target: { value: 's1' } });
    const box = await screen.findByLabelText('CA 1 for Ada Lovelace');
    expect(forYearGroup).toHaveBeenCalledWith('sch1', 'Primary 3');
    fireEvent.change(box, { target: { value: '25' } });
    expect(screen.getByText('The most is 20.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Assignment for Ada Lovelace')).toBeNull();     // switched off for primary
  });

  it('say so, and offer Try again, when the scale cannot be loaded', async () => {
    forYearGroup.mockRejectedValue(new Error('down'));
    render(<TeacherGradesPage />);
    fireEvent.change(await screen.findByLabelText('Class'), { target: { value: 'c1' } });
    expect(await screen.findByText(/could not load the marking scale/i)).toBeInTheDocument();
    expect(screen.queryByText(/No marking components are switched on/)).toBeNull();
  });
});

describe('grading settings by section', () => {
  it('show a tab for each section the school teaches', async () => {
    render(<GradingSettingsTab />);
    expect(await screen.findByRole('tab', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Early years' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Secondary (JSS and SS)' })).toBeInTheDocument();
  });

  it('save the primary scale as its own', async () => {
    render(<GradingSettingsTab />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Primary' }));
    expect(await screen.findByText(/starting scale for Primary/i)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Save Grading Settings'));
    await waitFor(() => expect(sectionSave).toHaveBeenCalled());
    expect(sectionSave.mock.calls[0][1]).toBe('primary');
    expect(await screen.findByText(/your own scale for Primary/i)).toBeInTheDocument();
  });

  it('go back to the starting scale after asking', async () => {
    sectionGet.mockResolvedValue({ ...primaryScale, is_custom: true });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<GradingSettingsTab />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Primary' }));
    fireEvent.click(await screen.findByText('Go back to the starting scale'));
    await waitFor(() => expect(sectionReset).toHaveBeenCalledWith('sch1', 'primary'));
  });

  it('say that early years have no marks yet', async () => {
    render(<GradingSettingsTab />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Early years' }));
    expect(await screen.findByText(/do not get marks yet/i)).toBeInTheDocument();
    expect(screen.queryByText('Save Grading Settings')).toBeNull();
  });

  it('show Try again when a section cannot be loaded', async () => {
    sectionGet.mockRejectedValue(new Error('down'));
    render(<GradingSettingsTab />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Primary' }));
    expect(await screen.findByText(/could not load the grading settings/i)).toBeInTheDocument();
  });
});

describe('the report card key', () => {
  it('is written from the boundaries, highest first', () => {
    expect(gradeKeyText([{ name: 'F9', min_pct: 0 }, { name: 'A1', min_pct: 75 }, { name: 'B2', min_pct: 70 }]))
      .toBe('A1 (75-100%)  B2 (70-74%)  F9 (0-69%)');
  });

  it('shows a single value when a grade covers only one percentage', () => {
    expect(gradeKeyText([{ name: 'A', min_pct: 100 }, { name: 'B', min_pct: 0 }])).toBe('A (100%)  B (0-99%)');
  });
});
