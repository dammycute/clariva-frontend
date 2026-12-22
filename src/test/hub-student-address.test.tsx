// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// A plain function, not vi.fn: vitest reports a vi.fn's own rejected promise as a test error.
const hub = vi.hoisted(() => ({ next: (): Promise<unknown> => Promise.resolve(null) }));
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock('@/lib/api', () => ({ api: { hubs: { local: { addresses: () => hub.next() } } } }));

import { StudentAddress } from '@/components/hub/student-address';

const info = (over = {}) => ({ addresses: ['http://192.168.1.102:8000', 'http://172.20.0.1:8000'], wifi: 'School Wi-Fi',
  firewall_allowed: true, ...over });

describe('Student address card (hub home)', () => {
  beforeEach(() => { hub.next = () => Promise.resolve(null); });
  afterEach(cleanup);

  it('shows the address students type, big, without http://, and the Wi-Fi name', async () => {
    hub.next = () => Promise.resolve(info());
    render(<StudentAddress />);
    expect(await screen.findByText('192.168.1.102:8000')).toBeTruthy();
    expect(screen.getByText(/School Wi-Fi/)).toBeTruthy();
    expect(screen.queryByText(/^http:\/\//)).toBeNull();
  });

  it('draws a QR code that phones can scan, with a readable label', async () => {
    hub.next = () => Promise.resolve(info());
    render(<StudentAddress />);
    const qr = await screen.findByRole('img', { name: /QR code.*192\.168\.1\.102:8000/i });
    expect(qr.querySelector('path')?.getAttribute('d')?.length).toBeGreaterThan(50);
  });

  it('offers the other addresses in case the first does not open', async () => {
    hub.next = () => Promise.resolve(info());
    render(<StudentAddress />);
    expect(await screen.findByText(/172\.20\.0\.1:8000/)).toBeTruthy();
  });

  it('says plainly when Windows is blocking students and what to do, with no commands', async () => {
    hub.next = () => Promise.resolve(info({ firewall_allowed: false }));
    render(<StudentAddress />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/students cannot reach this laptop/i);
    expect(alert.textContent).toMatch(/installer again/i);
    expect(alert.textContent).not.toMatch(/powershell|netsh|\.cmd/i);
  });

  it('shows no warning when the firewall is fine or cannot be told', async () => {
    hub.next = () => Promise.resolve(info({ firewall_allowed: null }));
    render(<StudentAddress />);
    await screen.findByText('192.168.1.102:8000');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks to join the Wi-Fi when the laptop has no network address', async () => {
    hub.next = () => Promise.resolve(info({ addresses: [], wifi: '' }));
    render(<StudentAddress />);
    expect(await screen.findByText(/join the exam wi-fi/i)).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('says so when the hub does not answer', async () => {
    hub.next = () => Promise.reject(new Error('down'));
    render(<StudentAddress />);
    expect(await screen.findByText(/did not answer/i)).toBeTruthy();
  });

  it('links to the printable room sign', async () => {
    hub.next = () => Promise.resolve(info());
    render(<StudentAddress />);
    const link = await screen.findByRole('link', { name: /room sign/i });
    expect(link.getAttribute('href')).toBe('/invigilator/sign/');
  });
});
