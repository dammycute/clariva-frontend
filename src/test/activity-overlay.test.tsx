import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { ActivityOverlay } from '@/components/activity-overlay';
import { BusyNotice } from '@/components/busy-notice';
import { request } from '@/lib/api';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

/** A server that answers only when the test says so. */
function slowServer() {
  const waiting: (() => void)[] = [];
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(resolve => {
    waiting.push(() => resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })));
  })));
  return { answer: async () => { waiting.splice(0).forEach(f => f()); await act(async () => { await Promise.resolve(); }); } };
}

describe('the working box', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('stays quiet for a quick save, then covers the page when a save is slow, and goes away when it is done', async () => {
    const s = slowServer();
    render(<ActivityOverlay />);
    let job!: Promise<unknown>;
    await act(async () => { job = request('POST', '/students/regenerate_logins/', {}); });
    await act(async () => { vi.advanceTimersByTime(200); });
    expect(screen.queryByRole('status')).toBeNull();                      // too soon to bother anyone
    await act(async () => { vi.advanceTimersByTime(500); });
    expect(screen.getByRole('status').textContent).toMatch(/Making passwords/);
    await act(async () => { vi.advanceTimersByTime(15000); });
    expect(screen.getByRole('status').textContent).toMatch(/Still working/);
    await s.answer();
    await act(async () => { await job; });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('never covers the screen for exam answer saves', async () => {
    slowServer();
    render(<ActivityOverlay />);
    await act(async () => { void request('POST', '/exams/sessions/s1/save/', {}); });
    await act(async () => { vi.advanceTimersByTime(3000); });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('steps aside when a page shows its own box', async () => {
    slowServer();
    render(<><ActivityOverlay /><BusyNotice show title="Making passwords" /></>);
    await act(async () => { void request('POST', '/students/regenerate_logins/', {}); });
    await act(async () => { vi.advanceTimersByTime(2000); });
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });
});
