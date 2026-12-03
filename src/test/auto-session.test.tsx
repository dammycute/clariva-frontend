import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { shiftSession } from '@/lib/session-guess';

const update = vi.fn();
vi.mock('@/lib/api', () => ({ api: { schools: { update: (...a: unknown[]) => update(...a) } } }));

import { TermChangedNotice } from '@/components/term-changed-notice';

describe('moving by whole terms', () => {
  it('goes across a year end and matches the server', () => {
    const day = new Date(2027, 0, 12);                         // 2nd Term 2026/2027
    expect(shiftSession(0, day)).toEqual({ session: '2026/2027', term: '2nd Term' });
    expect(shiftSession(-1, day)).toEqual({ session: '2026/2027', term: '1st Term' });
    expect(shiftSession(-2, day)).toEqual({ session: '2025/2026', term: '3rd Term' });
    expect(shiftSession(2, day)).toEqual({ session: '2027/2028', term: '1st Term' });
  });
});

describe('the notice after a term changes by itself', () => {
  const today = new Date().toISOString().slice(0, 10);
  const school = { id: 's1', current_term: '2nd Term', current_academic_year: '2026/2027', session_auto: true, session_offset: 0, session_changed_on: today };

  beforeEach(() => { update.mockReset(); update.mockResolvedValue({}); localStorage.clear(); });

  it('says what it is now and lets the admin go back one term, keeping the shift', async () => {
    const changed = vi.fn();
    render(<TermChangedNotice school={school} canChange onChanged={changed} />);
    expect(screen.getByText(/2nd Term 2026\/2027/)).toBeInTheDocument();
    fireEvent.click(screen.getByText('Not yet? Go back one term'));
    await waitFor(() => expect(update).toHaveBeenCalledWith('s1', { session_offset: -1 }));
    expect(changed).toHaveBeenCalled();
  });

  it('is only information for someone who cannot change it, and stays away once dismissed', () => {
    const { unmount } = render(<TermChangedNotice school={school} canChange={false} onChanged={() => {}} />);
    expect(screen.queryByText('Not yet? Go back one term')).toBeNull();
    fireEvent.click(screen.getByText('OK'));
    unmount();
    render(<TermChangedNotice school={school} canChange={false} onChanged={() => {}} />);
    expect(screen.queryByText(/changed by itself/)).toBeNull();
  });

  it('shows nothing for a school that sets its own term, or an old change', () => {
    render(<TermChangedNotice school={{ ...school, session_auto: false }} canChange onChanged={() => {}} />);
    expect(screen.queryByText(/changed by itself/)).toBeNull();
    render(<TermChangedNotice school={{ ...school, session_changed_on: '2020-01-01' }} canChange onChanged={() => {}} />);
    expect(screen.queryByText(/changed by itself/)).toBeNull();
  });
});
