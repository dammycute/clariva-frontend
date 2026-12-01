// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api', () => ({ request: mocks.request }));

import { PromoteDialog } from '@/app/dashboard/students/promote-dialog';

const preview = {
  target_class: 'JSS2A',
  moving: [{ id: 'a', name: 'Ada' }],
  staying: [{ id: 'g', name: 'Gone', reason: 'Not active (withdrawn).' }],
  new_class_fees: [{ name: 'JSS2 levy', amount: '500' }],
};
const sent = () => mocks.request.mock.calls.map(call => call[1]);

function open() {
  render(
    <PromoteDialog classes={[{ id: 'c1', name: 'JSS1A' }, { id: 'c2', name: 'JSS2A' }]}
      roster={[{ id: 'a', class_group: 'c1' }, { id: 'g', class_group: 'c1' }, { id: 'z', class_group: 'c2' }]}
      onClose={() => {}} onChanged={() => {}} />,
  );
  fireEvent.change(screen.getByLabelText('From class'), { target: { value: 'c1' } });
  fireEvent.change(screen.getByLabelText('To class'), { target: { value: 'c2' } });
}

describe('promoting students', () => {
  beforeEach(() => {
    mocks.request.mockReset().mockImplementation((_m: string, path: string) => Promise.resolve(
      path === '/students/promotions/' ? [] : path === '/students/promote_preview/' ? preview : { promoted: 1 },
    ));
  });
  afterEach(cleanup);

  it('moves nobody until the person has seen the check and confirmed', async () => {
    open();
    fireEvent.click(screen.getByText('Check who will move'));
    await screen.findByText('1 student will move to JSS2A.');
    expect(screen.getByText('Gone: Not active (withdrawn).')).toBeTruthy();
    expect(screen.getByText(/JSS2 levy/)).toBeTruthy();
    expect(sent()).not.toContain('/students/promote/');

    const button = screen.getByText('Move 1 student');
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByText('1 student moved.');
    expect(sent().filter(path => path === '/students/promote/')).toHaveLength(1);
    expect(mocks.request.mock.calls.find(call => call[1] === '/students/promote/')![2])
      .toEqual({ student_ids: ['a', 'g'], target_class_id: 'c2' });
  });

  it('drops the check when a class is changed', async () => {
    open();
    fireEvent.click(screen.getByText('Check who will move'));
    await screen.findByText('Move 1 student');
    fireEvent.change(screen.getByLabelText('To class'), { target: { value: 'c1' } });
    await waitFor(() => expect(screen.queryByText('Move 1 student')).toBeNull());
  });
});
