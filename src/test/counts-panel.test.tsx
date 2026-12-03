import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const request = vi.fn();
vi.mock('@/lib/api', () => ({ request: (...a: unknown[]) => request(...a) }));

import { CountsPanel } from '@/components/cbt/counts-panel';

const parts = [{ key: 'ca1', label: 'CA 1', max: 10 }, { key: 'assignment', label: 'Assignment', max: 10 }];
const rows = [
  { id: 'e1', title: 'Maths Test A', component: 'ca1', status: 'published', taken: 20, students: 25, scores_visible: true },
  { id: 'e2', title: 'Maths Test B', component: '', status: 'published', taken: 3, students: 25, scores_visible: false },
];

beforeEach(() => {
  request.mockReset();
  request.mockImplementation(async (method: string) => (method === 'GET' ? rows : { ok: true }));
});

function show(onChanged = vi.fn()) {
  render(<CountsPanel classId="c1" subjectId="s1" term="1st Term" academicYear="2025/2026" parts={parts} onChanged={onChanged} />);
  return onChanged;
}

describe('CBTs that count towards the grade', () => {
  it('lists every CBT with how many sat it and what it counts towards', async () => {
    show();
    expect(await screen.findByText('Maths Test A')).toBeInTheDocument();
    expect(screen.getByText(/20 of 25 sat it$/)).toBeInTheDocument();
    expect(screen.getByText(/3 of 25 sat it · scores are held/)).toBeInTheDocument();
    expect(screen.getByLabelText('What Maths Test A counts towards')).toHaveValue('ca1');
    expect(screen.getByLabelText('What Maths Test B counts towards')).toHaveValue('');
  });

  it('sends the choice, then reloads the list and the scores', async () => {
    const onChanged = show();
    await screen.findByText('Maths Test B');
    fireEvent.change(screen.getByLabelText('What Maths Test B counts towards'), { target: { value: 'assignment' } });
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(request).toHaveBeenCalledWith('POST', '/grades/count_assessment/', { exam_id: 'e2', class_id: 'c1', component: 'assignment' });
  });

  it('shows the reason when the server refuses', async () => {
    show();
    await screen.findByText('Maths Test B');
    request.mockImplementation(async (method: string) => {
      if (method === 'GET') return rows;
      throw new Error('You do not teach this subject or class.');
    });
    fireEvent.change(screen.getByLabelText('What Maths Test B counts towards'), { target: { value: 'ca1' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('You do not teach this subject or class.');
  });

  it('shows nothing when no CBT was set', async () => {
    request.mockImplementation(async () => []);
    const { container } = render(<CountsPanel classId="c1" subjectId="s1" term="t" academicYear="y" parts={parts} onChanged={() => {}} />);
    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
