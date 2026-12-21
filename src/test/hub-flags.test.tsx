// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ reopen: vi.fn(), toastSuccess: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { success: mocks.toastSuccess, error: vi.fn() } }));
vi.mock('@/lib/api', () => ({ api: { hubs: { reopen: mocks.reopen } } }));

import { HubFlags } from '@/components/cbt/hub-flags';

const closed = { kind: 'closed_early', text: 'The exam was closed on the hub while 7 students were still writing.', can_reopen: true };
const extended = { kind: 'time_extended', text: 'More time was given on the hub: 10 minutes for everyone (Power cut).' };

describe('Exam hub warnings', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(m => m.mockReset());
    mocks.reopen.mockResolvedValue({ reopen_requested: true });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('shows nothing when there are no warnings', () => {
    const { container } = render(<HubFlags examId="e1" flags={[]} onChanged={vi.fn()} />);
    expect(container.innerHTML).toBe('');
  });

  it('shows the extra-time warning with no reopen button', () => {
    render(<HubFlags examId="e1" flags={[extended]} onChanged={vi.fn()} />);
    expect(screen.getByText(/10 minutes for everyone/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reopen on the hub' })).toBeNull();
  });

  it('asks first, then asks for the reopen and reloads', async () => {
    const onChanged = vi.fn();
    render(<HubFlags examId="e1" flags={[closed]} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reopen on the hub' }));
    await waitFor(() => expect(mocks.reopen).toHaveBeenCalledWith('e1'));
    expect(window.confirm).toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalled();
    expect(mocks.toastSuccess).toHaveBeenCalled();
  });

  it('does nothing when the answer is no', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<HubFlags examId="e1" flags={[closed]} onChanged={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reopen on the hub' }));
    await new Promise(r => setTimeout(r, 20));
    expect(mocks.reopen).not.toHaveBeenCalled();
  });

  it('does not offer a second reopen once one is asked for', () => {
    render(<HubFlags examId="e1" flags={[{ ...closed, can_reopen: false }]} onChanged={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Reopen on the hub' })).toBeNull();
  });

  it('does not reload when the reopen is refused', async () => {
    mocks.reopen.mockRejectedValue(new Error('no'));
    const onChanged = vi.fn();
    render(<HubFlags examId="e1" flags={[closed]} onChanged={onChanged} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reopen on the hub' }));
    await waitFor(() => expect(mocks.reopen).toHaveBeenCalled());
    expect(onChanged).not.toHaveBeenCalled();
  });
});
