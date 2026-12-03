/** Plan S14: subject cards from what the server allows, copy for another class, check and publish with a preview. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const create = vi.fn();
const publishCheck = vi.fn();
vi.mock('@/lib/api', () => ({
  api: { exams: { create: (...a: unknown[]) => create(...a), update: vi.fn(), publishCheck: (...a: unknown[]) => publishCheck(...a) } },
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import { ExamForm } from '@/components/cbt/exam-form';
import { PublishCheckDialog } from '@/components/cbt/publish-check';

const scale = [{ key: 'ca1', label: 'CA 1', max: 10, enabled: true }];
const choices = [
  { subject: 's1', name: 'Mathematics', year_group: 'JSS1', classes: [{ id: 'c1', name: 'JSS1A' }] },   // the teacher has only JSS1A
  { subject: 's3', name: 'English', year_group: 'JSS2', classes: [{ id: 'c4', name: 'JSS2A' }, { id: 'c5', name: 'JSS2B' }] },
];
const classes = [
  { id: 'c1', name: 'JSS1A', year_group: 'JSS1' }, { id: 'c2', name: 'JSS1B', year_group: 'JSS1' },
  { id: 'c4', name: 'JSS2A', year_group: 'JSS2' }, { id: 'c5', name: 'JSS2B', year_group: 'JSS2' },
];

beforeEach(() => { create.mockReset(); create.mockResolvedValue({}); publishCheck.mockReset(); });
afterEach(() => cleanup());

function openForm() {
  render(<ExamForm exam={null} subjects={[]} classes={classes} choices={choices} componentsFor={() => scale}
    term="1st Term" year="2026/2027" onClose={vi.fn()} onSaved={vi.fn()} />);
  fireEvent.click(screen.getByLabelText(/^TestA test/));
  fireEvent.click(screen.getByLabelText(/^Test 1/));
  fireEvent.click(screen.getByText('Next'));
}

describe('step 1 uses only what the server allows', () => {
  it('lists each subject once by name, then shows only the classes the teacher teaches', () => {
    openForm();
    expect(screen.getByText('Mathematics')).toBeInTheDocument();
    expect(screen.queryByText('Mathematics (JSS1)')).toBeNull();
    fireEvent.click(screen.getByLabelText(/^Mathematics/));
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByRole('checkbox', { name: 'JSS1A' })).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'JSS1B' })).toBeNull();
  });

  it('ticks every allowed class by default and sends only those', async () => {
    openForm();
    fireEvent.click(screen.getByLabelText(/^English/));
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getAllByRole('checkbox').filter(c => (c as HTMLInputElement).checked)).toHaveLength(2);
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Save as a draft'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][0]).toMatchObject({ subject: 's3', classes: ['c4', 'c5'] });
  });

  it('says what to do when there is no subject this person may set a test for', () => {
    render(<ExamForm exam={null} subjects={[]} classes={[]} choices={[]} componentsFor={() => scale}
      term="1st Term" year="2026/2027" onClose={vi.fn()} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByLabelText(/^Assignment/));
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText(/ask your school admin to set who teaches what/i)).toBeInTheDocument();
  });
});

const ready = {
  title: 'JSS1 Mathematics Test 1', status: 'draft', subject: 'Mathematics', classes: ['JSS1A'], students: 24,
  questions: 2, total_marks: 5, duration_mins: 30, start_time: null, end_time: null, component: 'ca1',
  counts_as: 'Test 1', scores: 'held until you release them', blocking: [], warnings: [], can_publish: true,
};
const questions = [
  { id: 'q1', body: 'What is 2 + 2?', question_type: 'mcq', options: ['3', '4'], mark: 2 },
  { id: 'q2', body: 'The Earth is round.', question_type: 'true_false', options: null, mark: 3 },
];

describe('check and publish', () => {
  it('shows who will see it, the marks and where the score goes, then publishes', async () => {
    publishCheck.mockResolvedValue(ready);
    const onPublish = vi.fn();
    render(<PublishCheckDialog examId="e1" questions={questions} busy={false} onClose={vi.fn()} onPublish={onPublish} />);
    expect(await screen.findByText(/JSS1A \(24 students\)/)).toBeInTheDocument();
    expect(screen.getByText(/2 questions, 5 marks in all/)).toBeInTheDocument();
    expect(screen.getByText(/The grade book, as Test 1/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(onPublish).toHaveBeenCalled();
  });

  it('cannot publish while something blocks it, and says what', async () => {
    publishCheck.mockResolvedValue({ ...ready, questions: 0, total_marks: 0, blocking: ['Add at least one question.'], can_publish: false });
    render(<PublishCheckDialog examId="e1" questions={[]} busy={false} onClose={vi.fn()} onPublish={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Add at least one question.');
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Preview as a student' })).toBeDisabled();
  });

  it('shows a warning without stopping the publish', async () => {
    publishCheck.mockResolvedValue({ ...ready, warnings: ['JSS1A also has "Same slot" at the same time.'] });
    render(<PublishCheckDialog examId="e1" questions={questions} busy={false} onClose={vi.fn()} onPublish={vi.fn()} />);
    expect(await screen.findByRole('note')).toHaveTextContent('Same slot');
    expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled();
  });

  it('previews the questions as a student sees them, with no answers', async () => {
    publishCheck.mockResolvedValue(ready);
    render(<PublishCheckDialog examId="e1" questions={questions} busy={false} onClose={vi.fn()} onPublish={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Preview as a student' }));
    expect(screen.getByText(/What is 2 \+ 2\?/)).toBeInTheDocument();
    expect(screen.getByText(/○ 4/)).toBeInTheDocument();
    expect(screen.getByText(/○ True/)).toBeInTheDocument();
    expect(screen.queryByText(/correct/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await screen.findByText(/JSS1A \(24 students\)/)).toBeInTheDocument();
  });

  it('says so when the check cannot load', async () => {
    publishCheck.mockRejectedValue(new Error('x'));
    render(<PublishCheckDialog examId="e1" questions={[]} busy={false} onClose={vi.fn()} onPublish={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not check');
  });
});
