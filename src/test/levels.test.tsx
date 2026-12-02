import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const state = vi.hoisted(() => ({ fail: false, rows: [] as unknown[] }));
const setSection = vi.hoisted(() => vi.fn(() => Promise.resolve([])));
const update = vi.hoisted(() => vi.fn(() => Promise.resolve({})));

vi.mock('@/lib/api', () => ({
  api: {
    levels: {
      list: () => (state.fail ? Promise.reject(new Error('down')) : Promise.resolve(state.rows)),
      setSection, update, create: vi.fn(),
    },
  },
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import { LevelsSettings } from '@/components/levels-settings';
import { levelCategories } from '@/lib/use-levels';

const level = (name: string, section: string, order: number, is_active: boolean, in_use = false) =>
  ({ id: name, name, section, order, is_active, in_use, next_level: null, next_level_name: null });

beforeEach(() => {
  state.fail = false;
  state.rows = [
    level('Primary 1', 'primary', 20, false),
    level('JSS1', 'junior_secondary', 30, true, true),
    level('JSS2', 'junior_secondary', 40, true),
  ];
  setSection.mockClear();
  update.mockClear();
});

describe('levels and sections settings', () => {
  it('shows each section with its levels', async () => {
    render(<LevelsSettings />);
    expect(await screen.findByRole('group', { name: 'Junior secondary' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Primary' })).toBeTruthy();
    expect(screen.getByLabelText('Name of JSS2')).toBeTruthy();
  });

  it('switches a whole section on with one tick', async () => {
    render(<LevelsSettings />);
    fireEvent.click(await screen.findByLabelText('Primary'));
    await waitFor(() => expect(setSection).toHaveBeenCalledWith('primary', true));
  });

  it('does not let a level with classes be renamed', async () => {
    render(<LevelsSettings />);
    const box = await screen.findByLabelText('Name of JSS1') as HTMLInputElement;
    expect(box.disabled).toBe(true);
    expect((screen.getByLabelText('Name of JSS2') as HTMLInputElement).disabled).toBe(false);
  });

  it('saves a new name when the box is left', async () => {
    render(<LevelsSettings />);
    const box = await screen.findByLabelText('Name of JSS2');
    fireEvent.change(box, { target: { value: 'Year 8' } });
    fireEvent.blur(box);
    await waitFor(() => expect(update).toHaveBeenCalledWith('JSS2', { name: 'Year 8' }));
  });

  it('says so, and offers Try again, when the levels cannot be loaded', async () => {
    state.fail = true;
    render(<LevelsSettings />);
    expect(await screen.findByText(/could not load your levels/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});

describe('fee categories', () => {
  it('offers only groups some level begins with', () => {
    expect(levelCategories(['JSS1', 'JSS2', 'SS1'])).toEqual(['JSS', 'SS']);
    expect(levelCategories(['Nursery 1', 'Primary 1', 'Primary 2'])).toEqual(['Nursery', 'Primary']);
    expect(levelCategories(['Year 7'])).toEqual([]);
  });
});
