// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const me = { id: 1, role: 'school_admin', first_name: 'Ada', last_name: 'Obi', email: 'a@b.c', is_centre: false, walkthrough_done: true };
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/dashboard/settings' }));
vi.mock('@/lib/api', () => ({
  api: { schools: { get: vi.fn() } }, PROFILE_CHANGED: 'profile-changed',
  ApiError: class extends Error { status = 0; },
  auth: { getToken: () => 't', me: () => Promise.resolve(me), getRole: () => 'school_admin' },
}));
vi.mock('@/components/sidebar', () => ({ Sidebar: () => null }));
vi.mock('@/components/notification-bell', () => ({ default: () => null }));
vi.mock('@/components/theme-switch', () => ({ ThemeSwitch: () => null }));
vi.mock('@/components/walkthrough', () => ({ Walkthrough: () => null }));
vi.mock('@/components/logo', () => ({ Logo: () => null }));

import { PortalShell } from '@/components/portal-shell';

describe('the portal shell scrolls inside its main area only', () => {
  afterEach(cleanup);

  // Visually hidden labels and file inputs (sr-only) are absolutely positioned. With no positioned parent they
  // escape the shell's overflow clip and stretch the whole window, so the page scrolls past its last item.
  it('main is a positioning box, so hidden items stay inside it', async () => {
    render(<PortalShell nav={[]}><p>Content</p></PortalShell>);
    const main = (await screen.findByText('Content')).closest('main');
    expect(main).not.toBeNull();
    expect(main!.className).toMatch(/(^|\s)relative(\s|$)/);
    expect(main!.className).toContain('overflow-y-auto');
  });
});
