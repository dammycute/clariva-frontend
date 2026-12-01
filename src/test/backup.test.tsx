// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn(), role: 'school_admin' }));
vi.mock('@/lib/api', () => ({ request: mocks.request, auth: { getRole: () => mocks.role } }));

import BackupPage from '@/app/dashboard/backup/page';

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
