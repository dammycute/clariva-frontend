// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  hubsList: vi.fn(), unpair: vi.fn(), revoke: vi.fn(), newCode: vi.fn(),
  syncStatus: vi.fn(), handled: vi.fn(), pairInfo: vi.fn(), localUnpair: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/components/offline-batches', () => ({ OfflineBatches: () => null }));
vi.mock('@/components/hub-results-upload', () => ({ HubResultsUpload: () => null }));
vi.mock('@/lib/api', () => ({
  CLOUD_ADDRESS: 'https://api.example.com',
  api: {
    hubs: {
      list: mocks.hubsList, unpair: mocks.unpair, revoke: mocks.revoke, newCode: mocks.newCode,
      create: vi.fn(),
      installer: () => Promise.reject(new Error('not needed here')),
      local: {
        syncStatus: mocks.syncStatus, handled: mocks.handled, pairInfo: mocks.pairInfo, unpair: mocks.localUnpair,
        syncNow: vi.fn(), resultsFile: vi.fn(), pair: vi.fn(),
      },
    },
  },
}));

import { HubsSettings } from '@/components/hubs-settings';
import { SyncCard } from '@/components/hub/sync-card';
import { PairHub } from '@/components/hub/pair-hub';

const hub = (over = {}) => ({
  id: 'h1', name: 'Lab laptop', status: 'paired', created_at: '2026-12-01T10:00:00Z', pairing_expires_at: null,
  paired_at: '2026-12-02T10:00:00Z', last_seen_at: '2026-12-20T09:00:00Z', revoked_at: null, ...over,
});

describe('Exam hubs: unpair', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(m => m.mockReset());
    mocks.hubsList.mockResolvedValue([hub()]);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('offers Unpair on a paired hub and shows the new pairing code once', async () => {
    mocks.unpair.mockResolvedValue(hub({ status: 'waiting', paired_at: null, pairing_code: 'ABCDE-FGH23',
      pairing_expires_at: '2026-12-21T09:00:00Z' }));
    render(<HubsSettings />);
    fireEvent.click(await screen.findByRole('button', { name: 'Unpair' }));
    await waitFor(() => expect(mocks.unpair).toHaveBeenCalledWith('h1'));
    expect(await screen.findByText('ABCDE-FGH23')).toBeTruthy();
  });

  it('asks first, and does nothing when the answer is no', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<HubsSettings />);
    fireEvent.click(await screen.findByRole('button', { name: 'Unpair' }));
    await new Promise(r => setTimeout(r, 20));
    expect(mocks.unpair).not.toHaveBeenCalled();
  });

  it('does not offer Unpair on a hub that is not paired', async () => {
    mocks.hubsList.mockResolvedValue([hub({ status: 'waiting', paired_at: null })]);
    render(<HubsSettings />);
    await screen.findByText('Lab laptop');
    expect(screen.queryByRole('button', { name: 'Unpair' })).toBeNull();
  });
});

const sync = (over = {}) => ({
  paired: true, school: 'Queens', hub_time: '2026-12-20T10:00:00Z', last_try_at: null, last_ok_at: null, last_error: '',
  last_summary: {}, clock_skew_seconds: 0, clock_off: false, results_waiting: 1, still_writing: 0, exams_on_hub: 1,
  syncing: false, auto_every_seconds: 300, auto_on: true, needs_attention_count: 0, needs_attention: [], ...over,
});
const stuck = { session_id: 's1', student: 'Ada Obi', exam: 'Science test', reason: 'This student was not given a slip for this exam.' };

describe('Sync card: results that need attention', () => {
  beforeEach(() => Object.values(mocks).forEach(m => m.mockReset()));
  afterEach(cleanup);

  it('lists a refused result with its reason', async () => {
    mocks.syncStatus.mockResolvedValue(sync({ needs_attention_count: 1, needs_attention: [stuck] }));
    render(<SyncCard />);
    expect(await screen.findByText(/Ada Obi/)).toBeTruthy();
    expect(screen.getByText(/not given a slip/)).toBeTruthy();
  });

  it('marks it handled, then the list is empty', async () => {
    mocks.syncStatus.mockResolvedValueOnce(sync({ needs_attention_count: 1, needs_attention: [stuck] }))
      .mockResolvedValue(sync({ results_waiting: 0 }));
    mocks.handled.mockResolvedValue({ handled: true });
    render(<SyncCard />);
    fireEvent.click(await screen.findByRole('button', { name: /mark as handled/i }));
    await waitFor(() => expect(mocks.handled).toHaveBeenCalledWith('s1'));
    await waitFor(() => expect(screen.queryByText(/Ada Obi/)).toBeNull());
  });

  it('shows only a count (no names) when the server gives no names', async () => {
    mocks.syncStatus.mockResolvedValue(sync({ needs_attention_count: 2, needs_attention: [] }));
    render(<SyncCard />);
    expect(await screen.findByText(/2 results need attention/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /mark as handled/i })).toBeNull();
  });
});

describe('Pair screen: unpair this laptop', () => {
  beforeEach(() => {
    Object.values(mocks).forEach(m => m.mockReset());
    mocks.pairInfo.mockResolvedValue({ paired: true, school: 'Queens', cloud_url: 'https://api.example.com', on_this_laptop: true });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('unpairs after a yes and goes back to the pairing form', async () => {
    mocks.localUnpair.mockResolvedValue({ unpaired: true });
    mocks.pairInfo.mockResolvedValueOnce({ paired: true, school: 'Queens', cloud_url: 'https://api.example.com', on_this_laptop: true })
      .mockResolvedValue({ paired: false, school: '', cloud_url: 'https://api.example.com', on_this_laptop: true });
    render(<PairHub />);
    fireEvent.click(await screen.findByRole('button', { name: /unpair this laptop/i }));
    await waitFor(() => expect(mocks.localUnpair).toHaveBeenCalledWith(false));
    expect(await screen.findByLabelText('Pairing code')).toBeTruthy();
  });

  it('asks a second time when results are still waiting', async () => {
    mocks.localUnpair
      .mockRejectedValueOnce(Object.assign(new Error('3 finished result(s) have not reached Clarriva yet.'), { code: 'results_waiting' }))
      .mockResolvedValue({ unpaired: true });
    render(<PairHub />);
    fireEvent.click(await screen.findByRole('button', { name: /unpair this laptop/i }));
    await waitFor(() => expect(mocks.localUnpair).toHaveBeenCalledWith(true));
    expect(window.confirm).toHaveBeenCalledTimes(2);
  });

  it('shows the built-in server address without a box to change it', async () => {
    mocks.pairInfo.mockResolvedValue({ paired: false, school: '', cloud_url: 'https://api.example.com', on_this_laptop: true });
    render(<PairHub />);
    expect(await screen.findByText('https://api.example.com')).toBeTruthy();
    expect(screen.queryByLabelText('Clarriva address')).toBeNull();
  });

  it('asks for the address only when the hub has none built in', async () => {
    mocks.pairInfo.mockResolvedValue({ paired: false, school: '', cloud_url: '', on_this_laptop: true });
    render(<PairHub />);
    expect(await screen.findByLabelText('Clarriva address')).toBeTruthy();
  });

  it('does not show Unpair away from the laptop', async () => {
    mocks.pairInfo.mockResolvedValue({ paired: true, school: 'Queens', cloud_url: '', on_this_laptop: false });
    render(<PairHub />);
    await screen.findByText(/paired with/i);
    expect(screen.queryByRole('button', { name: /unpair this laptop/i })).toBeNull();
  });
});
