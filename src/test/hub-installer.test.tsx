// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ installer: vi.fn() }));
vi.mock('@/lib/api', () => ({ api: { hubs: { installer: mocks.installer } } }));

import { HubInstallerCard } from '@/components/hub/installer-card';

const offer = { version: '0.4', size: 81237351, sha256: 'ab'.repeat(32), filename: 'Clarriva Hub Setup.exe',
  url: 'https://files.example/a?sig=1', expires_in: 300 };

describe('Hub installer download', () => {
  beforeEach(() => { mocks.installer.mockReset(); mocks.installer.mockResolvedValue(offer); });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('shows the version, size and SHA-256', async () => {
    render(<HubInstallerCard />);
    expect(await screen.findByText(/Version 0\.4/)).toBeTruthy();
    expect(screen.getByText(/77\.5 MB/)).toBeTruthy();
    expect(screen.getByText('ab'.repeat(32))).toBeTruthy();
  });

  it('never prints the signed link on the page', async () => {
    const { container } = render(<HubInstallerCard />);
    await screen.findByText(/Version 0\.4/);
    expect(container.innerHTML).not.toContain('sig=1');
  });

  it('asks for a fresh link when Download is pressed, and downloads with it', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<HubInstallerCard />);
    await screen.findByText(/Version 0\.4/);
    mocks.installer.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /Download/ }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(mocks.installer).toHaveBeenCalledTimes(1);
  });

  it('tells how to install past the unsigned-app Windows warning', async () => {
    render(<HubInstallerCard />);
    await screen.findByText(/Version 0\.4/);
    expect(screen.getByText(/Windows protected your PC/)).toBeTruthy();
    expect(screen.getByText('More info')).toBeTruthy();
    expect(screen.getByText('Run anyway')).toBeTruthy();
    expect(screen.getByText(/match the number above/)).toBeTruthy();
  });

  it('says plainly when the installer is not ready, with no Download button', async () => {
    mocks.installer.mockRejectedValue(new Error('404'));
    render(<HubInstallerCard />);
    expect(await screen.findByText(/not ready/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Download/ })).toBeNull();
  });
});
