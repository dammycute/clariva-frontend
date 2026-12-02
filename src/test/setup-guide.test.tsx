/** Plan S2A / 4.1a: one ordered list, open before payment, honest about what is locked. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SETUP_GUIDE, stepStates } from '@/lib/setup-guide';
import { SetupGuide } from '@/components/setup-guide';

afterEach(cleanup);

describe('the setup order', () => {
  it('only needs steps that come before it, so the order can always be followed', () => {
    for (const step of SETUP_GUIDE) for (const n of step.needs) expect(n).toBeLessThan(step.id);
  });

  it('points every step at a screen of the school admin dashboard', () => {
    for (const step of SETUP_GUIDE) expect(step.href).toMatch(/^\/dashboard\//);
    expect(SETUP_GUIDE.map(s => s.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('before payment opens only what the server lets through', () => {
    const states = stepStates(true);
    expect(states[1].state).toBe('do-first');
    for (const step of SETUP_GUIDE.filter(s => s.id !== 1)) expect(states[step.id].state).toBe('after-payment');
    expect(SETUP_GUIDE.filter(s => s.beforePayment).map(s => s.href)).toEqual(['/dashboard/settings']);
  });

  it('after payment marks the first open step, then the rest wait for what they need', () => {
    const states = stepStates(false);
    expect(states[1].state).toBe('do-first');
    expect(states[2].state).toBe('next');                          // levels need nothing
    expect(states[3]).toEqual({ state: 'waiting', waitingFor: [2] });
    const afterOne = stepStates(false, new Set([1]));
    expect(afterOne[1].state).toBe('done');
    expect(afterOne[2].state).toBe('do-first');
    expect(afterOne[6].state).toBe('next');         // staff need nothing
    const afterLevels = stepStates(false, new Set([1, 2]));
    expect(afterLevels[3].state).toBe('do-first');
  });
});

describe('the guide window', () => {
  it('lists every step and says what payment unlocks, and can be closed and read again', () => {
    const close = vi.fn();
    const { unmount } = render(<SetupGuide unpaid canPay onPay={() => {}} onClose={close} />);
    expect(screen.getByText(/Pay to open your whole school/)).toBeInTheDocument();
    for (const step of SETUP_GUIDE) expect(screen.getByText(step.title)).toBeInTheDocument();
    expect(screen.getAllByText('Opens after payment').length).toBe(SETUP_GUIDE.length - 1);
    fireEvent.click(screen.getAllByText('Close').at(-1)!);
    expect(close).toHaveBeenCalled();
    unmount();
    render(<SetupGuide unpaid canPay onPay={() => {}} onClose={close} />);
    expect(screen.getByText('Confirm the school year and term')).toBeInTheDocument();
  });

  it('gives one pay button, or says why paying is not open', () => {
    const pay = vi.fn();
    const first = render(<SetupGuide unpaid canPay onPay={pay} onClose={() => {}} />);
    fireEvent.click(screen.getByText('Pay for this term'));
    expect(pay).toHaveBeenCalled();
    first.unmount();
    render(<SetupGuide unpaid canPay={false} payBlockedReason="Payment opens on 5 January." onPay={pay} onClose={() => {}} />);
    expect(screen.getByText('Payment opens on 5 January.')).toBeInTheDocument();
    expect(screen.queryByText('Pay for this term')).not.toBeInTheDocument();
  });

  it('shows no payment box for a paid school', () => {
    render(<SetupGuide unpaid={false} onClose={() => {}} />);
    expect(screen.queryByText(/Pay to open/)).not.toBeInTheDocument();
    expect(screen.queryByText('Opens after payment')).not.toBeInTheDocument();
  });
});

describe('the guide with the school\'s real progress', () => {
  const status = Object.fromEntries(SETUP_GUIDE.map(s => [s.id, { done: s.id <= 2, detail: s.id === 3 ? '2 classes' : '' }]));

  it('says how many steps are done, shows the count behind a step and links to it', () => {
    render(<SetupGuide unpaid={false} status={status} onClose={() => {}} />);
    expect(screen.getByRole('status')).toHaveTextContent('2 of 10 steps are done');
    expect(screen.getByText('Now: 2 classes')).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    expect(links.some(l => l.getAttribute('href') === '/dashboard/students?tab=classes')).toBe(true);
    expect(screen.getAllByText('Done').length).toBe(2);
  });

  it('before payment offers a link only into a step the server lets through', () => {
    render(<SetupGuide unpaid status={status} onClose={() => {}} />);
    const links = screen.queryAllByRole('link');
    expect(links.map(l => l.getAttribute('href'))).toEqual(['/dashboard/settings']);
  });
});
