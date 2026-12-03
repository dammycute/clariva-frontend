import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const request = vi.fn();
vi.mock('@/lib/api', () => ({
  request: (...a: unknown[]) => request(...a),
  ApiError: class extends Error {},
}));

import { SubjectSplit } from '@/components/subject-split';

const scale = {
  section: null, is_custom: false, total_possible: 100, grade_boundaries: [],
  components: [
    { key: 'ca1', label: 'CA 1', max: 20, enabled: true },
    { key: 'ca2', label: 'CA 2', max: 20, enabled: true },
    { key: 'assignment', label: 'Assignment', max: 0, enabled: false },
    { key: 'exam', label: 'Exam', max: 60, enabled: true },
  ],
};

describe('a teacher\'s own marks split', () => {
  beforeEach(() => { request.mockReset(); request.mockResolvedValue({}); });

  it('saves only when the marks add up to the school total', async () => {
    const changed = vi.fn();
    render(<SubjectSplit subjectId="sub1" scale={scale} onChanged={changed} />);
    fireEvent.click(screen.getByText(/Set a different split/));
    fireEvent.change(screen.getByLabelText('Exam marks'), { target: { value: '70' } });
    expect(screen.getByRole('status').textContent).toMatch(/Total: 110 of 100/);
    expect((screen.getByText('Save') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('CA 1 marks'), { target: { value: '15' } });
    fireEvent.change(screen.getByLabelText('CA 2 marks'), { target: { value: '15' } });
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(changed).toHaveBeenCalled());
    const [method, url, body] = request.mock.calls[0];
    expect(method).toBe('PUT');
    expect(url).toBe('/exams/subject-grading/sub1/');
    expect(body.components.map((c: { max: number }) => c.max)).toEqual([15, 15, 0, 70]);
  });

  it('can go back to the school\'s split', async () => {
    const changed = vi.fn();
    render(<SubjectSplit subjectId="sub1" scale={{ ...scale, is_custom: true }} onChanged={changed} />);
    fireEvent.click(screen.getByText(/Change this subject/));
    fireEvent.click(screen.getByText(/Use the school/));
    await waitFor(() => expect(changed).toHaveBeenCalled());
    expect(request.mock.calls[0][0]).toBe('DELETE');
  });
});
