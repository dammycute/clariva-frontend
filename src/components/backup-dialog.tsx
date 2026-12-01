'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/text-field';
import { BACKUP_MIN_PASSPHRASE, downloadBackup } from '@/lib/admin';

/**
 * Asks for the passphrase that locks a school backup. It is typed twice and hidden: a typing
 * mistake would leave a file that nobody can ever open.
 */
export function BackupDialog({
  filename, schoolId, onClose, onDone,
}: {
  filename: string;
  /** Needed for the platform admin only. A school admin always gets their own school. */
  schoolId?: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [passphrase, setPassphrase] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    // The server trims spaces from the ends, so check what it will really use.
    const phrase = passphrase.trim();
    if (phrase.length < BACKUP_MIN_PASSPHRASE) {
      setError(`Use at least ${BACKUP_MIN_PASSPHRASE} characters.`);
      return;
    }
    if (phrase !== again.trim()) {
      setError('The two passphrases do not match.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await downloadBackup(filename, phrase, schoolId);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not build the backup.');
      setBusy(false);
    }
  }

  return (
    <Modal title="Lock your backup with a passphrase" onClose={busy ? () => {} : onClose} width={460}>
      <form onSubmit={submit} className="p-5 space-y-4">
        <p className="text-sm text-muted">
          The file can only be opened with this passphrase. We do not keep it and cannot reset it.
          Store it somewhere safe, away from the file.
        </p>
        <PasswordField id="backup-passphrase" label="Passphrase" autoComplete="new-password"
          value={passphrase} onChange={e => setPassphrase(e.target.value)}
          hint={`At least ${BACKUP_MIN_PASSPHRASE} characters. Several words work well.`} />
        <PasswordField id="backup-passphrase-again" label="Type it again" autoComplete="new-password"
          value={again} onChange={e => setAgain(e.target.value)} />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Building…' : 'Download backup'}</Button>
        </div>
      </form>
    </Modal>
  );
}
