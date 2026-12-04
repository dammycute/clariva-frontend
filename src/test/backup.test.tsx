// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn(), role: 'school_admin' }));
vi.mock('@/lib/api', () => ({ request: mocks.request, auth: { getRole: () => mocks.role } }));

import BackupPage from '@/app/dashboard/backup/page';
import { backupTiming, downloadBackup } from '@/lib/admin';

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const open = () => fireEvent.click(screen.getByRole('button', { name: /download backup/i }));
const submit = () => fireEvent.submit(screen.getByLabelText('Passphrase').closest('form')!);

describe('school backup page', () => {
  beforeEach(() => {
    mocks.role = 'school_admin';
    mocks.request.mockReset().mockResolvedValue({ format: 'clarriva-backup' });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    HTMLAnchorElement.prototype.click = vi.fn();
  });
  afterEach(cleanup);

  it('no longer offers restore', () => {
    render(<BackupPage />);
    expect(screen.queryByRole('button', { name: /restore/i })).toBeNull();
  });

  it('hides the passphrase and refuses a short one', () => {
    render(<BackupPage />);
    open();
    expect(screen.getByLabelText('Passphrase').getAttribute('type')).toBe('password');
    type('Passphrase', 'short');
    type('Type it again', 'short');
    submit();
    expect(screen.getByRole('alert').textContent).toMatch(/at least 12/i);
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it('refuses two different passphrases', () => {
    render(<BackupPage />);
    open();
    type('Passphrase', 'a-long-backup-pass');
    type('Type it again', 'a-long-backup-pose');
    submit();
    expect(screen.getByRole('alert').textContent).toMatch(/do not match/i);
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it('sends the passphrase in the body, once, with no school id', async () => {
    render(<BackupPage />);
    open();
    type('Passphrase', 'a-long-backup-pass');
    type('Type it again', 'a-long-backup-pass');
    submit();
    submit();
    await waitFor(() => expect(screen.getByText(/backup downloaded/i)).toBeTruthy());
    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(mocks.request).toHaveBeenCalledWith('POST', '/schools/backup/', { passphrase: 'a-long-backup-pass' });
  });

  it('tells other admin roles that only the school admin can download', () => {
    mocks.role = 'admin_officer';
    render(<BackupPage />);
    expect(screen.getByText(/only the school admin/i)).toBeTruthy();
    expect((screen.getByRole('button', { name: /download backup/i }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('backup made in the background', () => {
  beforeEach(() => {
    mocks.request.mockReset();
    backupTiming.pollMs = 1;
    backupTiming.giveUpMs = 60_000;
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    HTMLAnchorElement.prototype.click = vi.fn();
  });
  afterEach(() => { backupTiming.pollMs = 2000; backupTiming.giveUpMs = 5 * 60 * 1000; });

  it('waits until the file is ready, then opens the short-lived link', async () => {
    mocks.request
      .mockResolvedValueOnce({ id: 'b1', status: 'waiting' })
      .mockResolvedValueOnce({ id: 'b1', status: 'waiting' })
      .mockResolvedValueOnce({ id: 'b1', status: 'done', url: 'https://files.example/b1.json' });
    const opened: string[] = [];
    HTMLAnchorElement.prototype.click = vi.fn(function (this: HTMLAnchorElement) { opened.push(this.href); });
    await downloadBackup('b.json', 'a-long-backup-pass');
    expect(mocks.request).toHaveBeenCalledTimes(3);
    expect(mocks.request).toHaveBeenLastCalledWith('GET', '/schools/backup-status/?id=b1');
    expect(opened).toEqual(['https://files.example/b1.json']);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('names the school for a platform admin when it asks', async () => {
    mocks.request
      .mockResolvedValueOnce({ id: 'b1', status: 'waiting' })
      .mockResolvedValueOnce({ id: 'b1', status: 'done', url: 'https://files.example/b1.json' });
    await downloadBackup('b.json', 'a-long-backup-pass', 's1');
    expect(mocks.request).toHaveBeenLastCalledWith('GET', '/schools/backup-status/?id=b1&school_id=s1');
  });

  it('says so when the backup failed, and does not open anything', async () => {
    mocks.request
      .mockResolvedValueOnce({ id: 'b1', status: 'waiting' })
      .mockResolvedValueOnce({ id: 'b1', status: 'failed', reason: 'RuntimeError' });
    await expect(downloadBackup('b.json', 'a-long-backup-pass')).rejects.toThrow(/could not be made/i);
    expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
  });

  it('gives up after a while instead of waiting forever', async () => {
    backupTiming.giveUpMs = 5;
    mocks.request.mockImplementation(async (method: string) =>
      method === 'POST' ? { id: 'b1', status: 'waiting' } : { id: 'b1', status: 'waiting' });
    await expect(downloadBackup('b.json', 'a-long-backup-pass')).rejects.toThrow(/longer than usual/i);
  });
});
