import { describe, it, expect, vi } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';

let me = { id: '1', email: 'ad@x.org', first_name: 'Ada', last_name: 'Obi', role: 'school_admin', school_id: 's1', walkthrough_done: true };

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/dashboard', useSearchParams: () => new URLSearchParams() }));
vi.mock('@/lib/api', () => ({
  PROFILE_CHANGED: 'clarriva:profile-changed',
  ApiError: class extends Error {},
  api: { schools: { get: () => Promise.resolve({ name: 'Queens' }) } },
  auth: { getToken: () => 'tok', me: () => Promise.resolve({ ...me }), logout: vi.fn() },
}));

import { PortalShell } from '@/components/portal-shell';

describe('the name under the menu', () => {
  it('follows a change made on another page without a reload', async () => {
    render(<PortalShell nav={[]}>page</PortalShell>);
    expect((await screen.findAllByText('Ada Obi')).length).toBeGreaterThan(0);
    me = { ...me, first_name: 'Adaeze' };
    await act(async () => { window.dispatchEvent(new Event('clarriva:profile-changed')); });
    await waitFor(() => expect(screen.getAllByText('Adaeze Obi').length).toBeGreaterThan(0));
    expect(screen.queryByText('Ada Obi')).toBeNull();
  });
});
