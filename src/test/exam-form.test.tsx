/** Setting an assignment, test, exam or practice: short steps, only the classes that take the subject. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.fn();
const update = vi.fn();
vi.mock('@/lib/api', () => ({
  api: { exams: { create: (...a: unknown[]) => create(...a), update: (...a: unknown[]) => update(...a) } },
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import { ExamForm } from '@/components/cbt/exam-form';
import type { Exam } from '@/components/cbt/exam-list';

const subjects = [
  { id: 's1', name: 'Mathematics', year_group: 'JSS1' },
  { id: 's2', name: 'Physics', year_group: 'SS1' },
];
const classes = [
  { id: 'c1', name: 'JSS1A', year_group: 'JSS1' }, { id: 'c2', name: 'JSS1B', year_group: 'JSS1' },
  { id: 'c3', name: 'SS1A', year_group: 'SS1' },
];
const scale = [
  { key: 'ca1', label: 'CA 1', max: 10, enabled: true }, { key: 'ca2', label: 'CA 2', max: 10, enabled: true },
  { key: 'assignment', label: 'Assignment', max: 10, enabled: true }, { key: 'exam', label: 'Exam', max: 70, enabled: true },
];

function open(exam: Exam | null = null, onSaved = vi.fn(), onClose = vi.fn()) {
  render(<ExamForm exam={exam} subjects={subjects} classes={classes} componentsFor={() => scale}
    term="1st Term" year="2026/2027" onClose={onClose} onSaved={onSaved} />);
  return { onSaved, onClose };
}

beforeEach(() => { create.mockReset(); create.mockResolvedValue({}); update.mockReset(); update.mockResolvedValue({}); });
afterEach(() => cleanup());

async function chooseKind(name: string) {
  if (name === 'Test 1' || name === 'Test 2') {
    fireEvent.click(screen.getByLabelText(/^TestA test/));
    fireEvent.click(screen.getByLabelText(new RegExp(`^${name}`)));
  } else fireEvent.click(screen.getByLabelText(new RegExp(`^${name}`)));
  fireEvent.click(screen.getByText('Next'));
}

describe('what is it', () => {
  it('offers an assignment, a test, an exam and practice', () => {
    open();
    for (const name of ['Assignment', 'Test', 'Exam', 'Practice']) expect(screen.getByLabelText(new RegExp(`^${name}[A-Z]`))).toBeInTheDocument();
    expect(screen.queryByLabelText(/End-of-term exam \(set before\)/)).toBeNull();
  });

  it('asks which test it is, Test 1 or Test 2, once Test is chosen, with the school\'s maximum', () => {
    open();
    expect(screen.queryByLabelText(/^Test 1/)).toBeNull();
    fireEvent.click(screen.getByLabelText(/^TestA test/));
    expect(screen.getByLabelText(/^Test 1, out of 10/)).toBeChecked();
    fireEvent.click(screen.getByLabelText(/^Test 2, out of 10/));
    expect(screen.getByLabelText(/^Test 2/)).toBeChecked();
  });

  it('says what the assignment and the exam count towards, out of the school\'s maximum', () => {
    open();
    expect(screen.getByText(/Counts towards the grade book, out of 10/)).toBeInTheDocument();
    expect(screen.getByText(/Counts towards the grade book, out of 70/)).toBeInTheDocument();
  });

  it('cannot go on until something is chosen', () => {
    open();
    expect(screen.getByText('Next')).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Choose what you are setting.');
  });
});

describe('which subject, then which classes', () => {
  async function toSubject(kind = 'Test 1') { open(); await chooseKind(kind); }

  it('lists each subject once, and shows only the classes that take it, all ticked, with a suggested name', async () => {
    await toSubject();
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Mathematics' } });
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByLabelText('JSS1A')).toBeChecked();
    expect(screen.getByLabelText('JSS1B')).toBeChecked();
    expect(screen.queryByLabelText('SS1A')).toBeNull();
    expect(screen.getByLabelText('Name students will see')).toHaveValue('JSS1 Mathematics Test 1, 1st Term');
  });

  it('asks for a subject first, then for at least one class', async () => {
    await toSubject('Assignment');
    expect(screen.getByRole('status')).toHaveTextContent('Choose a subject.');
    expect(screen.getByText('Next')).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Mathematics' } });
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByLabelText('JSS1A')); fireEvent.click(screen.getByLabelText('JSS1B'));
    expect(screen.getByRole('status')).toHaveTextContent('Choose at least one class.');
  });

  it('keeps a name the teacher typed when the subject changes', async () => {
    await toSubject('Test 2');
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Mathematics' } });
    fireEvent.click(screen.getByText('Next'));
    fireEvent.change(screen.getByLabelText('Name students will see'), { target: { value: 'Fractions quiz' } });
    fireEvent.click(screen.getByText('Back'));
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Physics' } });
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByLabelText('Name students will see')).toHaveValue('Fractions quiz');
  });
});

describe('a subject kept for several year groups', () => {
  const choices = [
    { subject: 's1', name: 'Mathematics', year_group: 'JSS1', classes: [{ id: 'c1', name: 'JSS1A' }, { id: 'c2', name: 'JSS1B' }] },
    { subject: 's9', name: 'Mathematics', year_group: 'JSS2', classes: [{ id: 'c8', name: 'JSS2A' }] },
  ];

  it('is listed once, shows the classes grouped by year group, and saves one draft for each year group', async () => {
    render(<ExamForm exam={null} subjects={subjects} classes={classes} choices={choices} componentsFor={() => scale}
      term="1st Term" year="2026/2027" onClose={vi.fn()} onSaved={vi.fn()} />);
    await chooseKind('Test 1');
    expect(screen.getAllByLabelText('Mathematics')).toHaveLength(1);
    fireEvent.click(screen.getByLabelText('Mathematics'));
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('JSS1')).toBeInTheDocument();
    expect(screen.getByText('JSS2')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Next')); fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Save as a draft'));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(create.mock.calls[0][0]).toMatchObject({ subject: 's1', classes: ['c1', 'c2'], title: 'Mathematics Test 1, 1st Term (JSS1)' });
    expect(create.mock.calls[1][0]).toMatchObject({ subject: 's9', classes: ['c8'], title: 'Mathematics Test 1, 1st Term (JSS2)' });
  });
});

describe('saving', () => {
  async function toCheck(kind = 'Test 1') {
    const handlers = open();
    await chooseKind(kind);
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Mathematics' } });
    fireEvent.click(screen.getByText('Next'));       // classes
    fireEvent.click(screen.getByText('Next'));       // when and how
    fireEvent.click(screen.getByText('Next'));       // check
    return handlers;
  }

  it('saves a test as a draft: counts as CA 1, no status sent, term from the school', async () => {
    const { onSaved, onClose } = await toCheck('Test 1');
    expect(screen.getByText(/It is saved as a draft/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Save as a draft'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    const body = create.mock.calls[0][0];
    expect(body).toMatchObject({ component: 'ca1', subject: 's1', classes: ['c1', 'c2'], duration_mins: 30,
      release_mode: 'on_release', title: 'JSS1 Mathematics Test 1, 1st Term', term: null });
    expect('status' in body).toBe(false);
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
  });

  it('an exam counts as the exam and gets the longest default time', async () => {
    await toCheck('Exam');
    fireEvent.click(screen.getByText('Save as a draft'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][0]).toMatchObject({ component: 'exam', duration_mins: 60 });
  });

  it('an assignment gets a longer default time', async () => {
    await toCheck('Assignment');
    fireEvent.click(screen.getByText('Save as a draft'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][0]).toMatchObject({ component: 'assignment', duration_mins: 45 });
  });

  it('practice posts no marks and has no term', async () => {
    await toCheck('Practice');
    fireEvent.click(screen.getByText('Save as a draft'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][0]).toMatchObject({ component: null, term: null, academic_year: null });
  });

  it('stays open when the server refuses, so nothing typed is lost', async () => {
    create.mockRejectedValue(new Error('refused'));
    const { onClose } = await toCheck();
    fireEvent.click(screen.getByText('Save as a draft'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Save as a draft')).toBeEnabled();
  });

  it('has the more options tucked away, with the pass mark and shuffles', async () => {
    open();
    await chooseKind('Test 1');
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Mathematics' } });
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('More options')).toBeInTheDocument();
    expect(screen.getByLabelText('Pass mark (%)')).toHaveValue(40);
    expect(screen.getByLabelText('Hold the scores until I release them (recommended)')).toBeChecked();
  });
});

describe('changing one that exists', () => {
  const base: Exam = {
    id: 'e1', title: 'Old', subject: 's1', subject_name: 'Mathematics', classes: ['c1'], class_names: ['JSS1A'], class_name: 'JSS1A',
    duration_mins: 40, pass_mark: 50, question_count: 3, total_marks: 10, start_time: null, end_time: null, status: 'draft',
    instructions: '', is_open: false, shuffle_questions: false, shuffle_options: false, time_limit_enforced: true,
    release_mode: 'on_release', results_released: false, component: 'ca2', term: null, academic_year: null,
  };

  it('keeps what it was set as, and saves changes without publishing', async () => {
    open(base);
    expect(screen.getByLabelText(/^Test 2/)).toBeChecked();
    fireEvent.click(screen.getByText('Next')); fireEvent.click(screen.getByText('Next')); fireEvent.click(screen.getByText('Next')); fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Save changes'));
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0][0]).toBe('e1');
    expect('status' in update.mock.calls[0][1]).toBe(false);
    expect(update.mock.calls[0][1]).toMatchObject({ duration_mins: 40, pass_mark: 50, component: 'ca2' });
  });

  it('shows an exam as an Exam, so it can be edited', () => {
    open({ ...base, component: 'exam' });
    expect(screen.getByLabelText(/^ExamThe end-of-term/)).toBeChecked();
  });
});
