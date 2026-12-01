'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { auth } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { BackupDialog } from '@/components/backup-dialog';

export default function BackupPage() {
  // null until the browser has told us who is signed in
  const [role, setRole] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => { setRole(auth.getRole() || ''); }, []);

  const allowed = role === 'school_admin';

  return (
    <div className="max-w-[720px]">
      <header className="mb-5">
        <h1 className="text-2xl font-semibold text-ink">Backup</h1>
        <p className="text-sm text-muted mt-1">Download a locked copy of your school&apos;s records.</p>
      </header>

      <div className="bg-surface border border-line rounded p-5 space-y-3">
        <p className="text-sm text-ink">
          The file holds your students, staff, classes, subjects, timetables, attendance, grades, report
          cards, online exams, fees and announcements. It includes children&apos;s personal details and exam
          answers, so keep it private. It holds no passwords or payment references.
        </p>
        <p className="text-sm text-muted">
          Restoring from this file is not available yet. To recover lost data, contact the platform team.
        </p>
        {role !== null && !allowed && (
          <p role="status" className="text-sm text-warning">Only the school admin can download the backup.</p>
        )}
        <Button onClick={() => { setDone(false); setAsking(true); }} disabled={!allowed}>
          <Download size={16} aria-hidden="true" /> Download backup
        </Button>
      </div>

      {done && (
        <p role="status" className="mt-4 text-sm px-4 py-3 rounded bg-success/10 text-success">
          Backup downloaded. Keep the passphrase safe: the file cannot be opened without it.
        </p>
      )}

      {asking && (
        <BackupDialog
          filename={`clarriva-backup-${new Date().toISOString().slice(0, 10)}.json`}
          onClose={() => setAsking(false)}
          onDone={() => { setAsking(false); setDone(true); }}
        />
      )}
    </div>
  );
}
