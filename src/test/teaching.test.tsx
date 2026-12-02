/** Plan session S5: who teaches what, as a grid, and optional subject groups. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn();
const classesUpdate = vi.fn();
const groupCreate = vi.fn();
const groupApply = vi.fn();
const school = { current_term: '1st Term', current_academic_year: '2026/2027' };

const level = (name: string, section: string, order: number) =>
  ({ id: name, name, section, order, is_active: true, in_use: false, next_level: null, next_level_name: null });

const grid = {
  classes: [
    { id: 'c1', name: 'JSS1A', year_group: 'JSS1', form_teacher: null, form_teacher_name: null },
    { id: 'c2', name: 'JSS1B', year_group: 'JSS1', form_teacher: null, form_teacher_name: null },
  ],
  subjects: [{
    id: 's1', name: 'Maths', year_group: 'JSS1', default_teacher: 't1',
    cells: [
      { class_id: 'c1', teacher_id: 't1', teacher_name: 'Ada Obi', is_override: false },
      { class_id: 'c2', teacher_id: null, teacher_name: null, is_override: false },
    ],
  }],
  unmatched_subjects: [{ id: 'x', name: 'Typed Wrongly', year_group: 'Yr 99' }],
};

vi.mock('@/lib/api', () => ({
  api: {
    schools: { get: () => Promise.resolve(school) },
    levels: { list: () => Promise.resolve([level('JSS1', 'junior_secondary', 10), level('SS1', 'senior_secondary', 20)]) },
    staff: { list: () => Promise.resolve([
      { user_id: 't1', full_name: 'Ada Obi', role: 'Teacher' },
      { user_id: 't2', full_name: 'Bayo Ade', role: 'Teacher' },
      { user_id: 'b1', full_name: 'Bursar Bee', role: 'Bursary' },
    ]) },
    classes: {
      update: (...a: unknown[]) => classesUpdate(...a),
      list: () => Promise.resolve([{ id: 'k1', name: 'SS1A', year_group: 'SS1' }]),
    },
    subjects: { list: () => Promise.resolve([
      { id: 'p1', name: 'Physics', year_group: 'SS1' }, { id: 'p2', name: 'Biology', year_group: 'SS1' },
    ]) },
    subjectGroups: {
      list: () => Promise.resolve([{ id: 'g1', name: 'Science', year_group: 'SS1', subjects: ['p1', 'p2'] }]),
      create: (...a: unknown[]) => groupCreate(...a),
      delete: vi.fn(),
      apply: (...a: unknown[]) => groupApply(...a),
    },
  },
  auth: { me: () => Promise.resolve({ school_id: 'sch1' }) },
  request: (...a: unknown[]) => request(...a),
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import TeachingTab from '@/app/dashboard/grades/teaching-tab';
import { SubjectGroups } from '@/components/subject-groups';

beforeEach(() => {
  request.mockReset();
  request.mockImplementation((method: string) => Promise.resolve(method === 'GET' ? grid : {}));
  classesUpdate.mockReset(); classesUpdate.mockResolvedValue({});
  groupCreate.mockReset(); groupCreate.mockResolvedValue({});
  groupApply.mockReset(); groupApply.mockResolvedValue({ students: 2, subjects_added: 4 });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('who teaches what', () => {
  it('shows who teaches each subject in each class, and warns about gaps', async () => {
    render(<TeachingTab />);
    expect(await screen.findByLabelText('Maths in JSS1A')).toHaveValue('t1');
    expect(screen.getByLabelText('Maths in JSS1B')).toHaveValue('');
    expect(screen.getByText(/1 subject has no teacher in some classes/)).toBeInTheDocument();
    expect(request.mock.calls[0][1]).toContain('year_group=JSS1');
  });

  it('lists only teaching staff to choose from', async () => {
    render(<TeachingTab />);
    const cell = await screen.findByLabelText('Maths in JSS1B');
    const options = Array.from(cell.querySelectorAll('option')).map(o => o.textContent);
    expect(options).toContain('Bayo Ade');
    expect(options).not.toContain('Bursar Bee');
  });

  it('gives one class its own teacher', async () => {
    render(<TeachingTab />);
    fireEvent.change(await screen.findByLabelText('Maths in JSS1B'), { target: { value: 't2' } });
    await waitFor(() => expect(request).toHaveBeenCalledWith(
      'POST', '/classes/assignments/assign/', { subject: 's1', classes: ['c2'], teacher: 't2' }));
  });

  it('sends no teacher to go back to the subject\'s teacher', async () => {
    render(<TeachingTab />);
    fireEvent.change(await screen.findByLabelText('Maths in JSS1A'), { target: { value: '' } });
    await waitFor(() => expect(request).toHaveBeenCalledWith(
      'POST', '/classes/assignments/assign/', { subject: 's1', classes: ['c1'], teacher: null }));
  });

  it('sets the same teacher for the whole level in one pick', async () => {
    render(<TeachingTab />);
    fireEvent.change(await screen.findByLabelText('Maths: same teacher for all JSS1 classes'), { target: { value: 't2' } });
    await waitFor(() => expect(request).toHaveBeenCalledWith(
      'POST', '/classes/assignments/assign/', { subject: 's1', classes: 'all', teacher: 't2' }));
  });

  it('saves a form teacher', async () => {
    render(<TeachingTab />);
    fireEvent.change(await screen.findByLabelText('Form teacher of JSS1A'), { target: { value: 't2' } });
    await waitFor(() => expect(classesUpdate).toHaveBeenCalledWith('c1', { form_teacher: 't2' }));
  });

  it('names subjects that match none of the levels', async () => {
    render(<TeachingTab />);
    expect(await screen.findByText(/Typed Wrongly \(Yr 99\)/)).toBeInTheDocument();
  });

  it('says so, and offers Try again, when the grid cannot be loaded', async () => {
    request.mockRejectedValue(new Error('down'));
    render(<TeachingTab />);
    expect(await screen.findByText(/could not load who teaches what/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('subject groups', () => {
  it('lists the groups of the level with their subjects', async () => {
    render(<SubjectGroups />);
    expect(await screen.findByText('Science')).toBeInTheDocument();
    expect(screen.getByText('Physics, Biology')).toBeInTheDocument();
  });

  it('gives a group to a class only after asking', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<SubjectGroups />);
    fireEvent.change(await screen.findByLabelText('Class to give Science to'), { target: { value: 'k1' } });
    await waitFor(() => expect(screen.getByText('Give to this class')).toBeEnabled());
    fireEvent.click(screen.getByText('Give to this class'));
    await waitFor(() => expect(groupApply).toHaveBeenCalledWith('g1', { class_id: 'k1', academic_year: '2026/2027' }));
  });

  it('does nothing when the person says no', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<SubjectGroups />);
    fireEvent.change(await screen.findByLabelText('Class to give Science to'), { target: { value: 'k1' } });
    await waitFor(() => expect(screen.getByText('Give to this class')).toBeEnabled());
    fireEvent.click(screen.getByText('Give to this class'));
    expect(groupApply).not.toHaveBeenCalled();
  });

  it('makes a new group from ticked subjects', async () => {
    render(<SubjectGroups />);
    fireEvent.change(await screen.findByLabelText(/New group for SS1/), { target: { value: 'Arts' } });
    fireEvent.click(screen.getByLabelText('Biology'));
    fireEvent.click(screen.getByText('Save group'));
    await waitFor(() => expect(groupCreate).toHaveBeenCalledWith({ name: 'Arts', year_group: 'SS1', subjects: ['p2'] }));
  });
});
