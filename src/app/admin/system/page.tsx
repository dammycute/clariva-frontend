'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { request } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Panel } from '@/components/ui/summary';
import { BackupDialog } from '@/components/backup-dialog';
import { listAll, type AdminSchool } from '@/lib/admin';

interface SystemStats {
  total_schools: number;
  total_students: number;
  total_staff: number;
  total_classes: number;
  total_subjects: number;
}

const fieldClass = 'w-full h-11 px-3 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand';

export default function ConsoleMaintenance() {
  const [schools, setSchools] = useState<AdminSchool[]>([]);
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [schoolId, setSchoolId] = useState('');
  const [asking, setAsking] = useState<AdminSchool | null>(null);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    listAll<AdminSchool>('/schools/').then(setSchools).catch(() => {});
    request<SystemStats>('GET', '/schools/system-stats/').then(setStats).catch(() => {});
  }, []);

  function backup() {
    const school = schools.find(s => s.id === schoolId);
    if (!school) { setIsError(true); setMessage('Pick a school first.'); return; }
    setMessage('');
    setIsError(false);
    setAsking(school);
  }

  return (
    <div className="max-w-[1120px]">
      <header className="mb-5">
        <h1 className="text-[22px] font-semibold text-ink leading-tight">Maintenance</h1>
        <p className="text-[13px] text-muted mt-1">Encrypted per-school backups and what the platform is running.</p>
      </header>

      {message && (
        <div
          role={isError ? 'alert' : 'status'}
          className={`mb-4 px-3 py-2 rounded text-sm border ${
            isError ? 'bg-danger-soft text-danger border-danger/30' : 'bg-success/10 text-success border-success/30'
          }`}
        >
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel title="Backup">
          <div className="p-4 space-y-3">
            <p className="text-[13px] text-muted">
              Downloads an encrypted file of one school&apos;s students, classes, staff, fees, attendance, grades,
              subjects, timetables, report cards and announcements. It opens only with the passphrase you choose
              and holds no passwords or payment references.
            </p>
            <select value={schoolId} onChange={e => setSchoolId(e.target.value)} aria-label="School to back up" className={fieldClass}>
              <option value="">Pick a school…</option>
              {schools.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <Button onClick={backup} disabled={!schoolId} className="w-full">
              <Download size={15} /> Download encrypted backup
            </Button>
            <p className="text-xs text-muted">
              Restore is switched off until it has its own approved design and a practice run. Use the database
              backups instead.
            </p>
          </div>
        </Panel>

        <Panel title="Platform">
          <ul className="divide-y divide-line text-sm">
            {[
              { label: 'Schools', value: stats ? stats.total_schools.toLocaleString() : '—' },
              { label: 'Students', value: stats ? stats.total_students.toLocaleString() : '—' },
              { label: 'Staff', value: stats ? stats.total_staff.toLocaleString() : '—' },
              { label: 'Classes', value: stats ? stats.total_classes.toLocaleString() : '—' },
              { label: 'Subjects', value: stats ? stats.total_subjects.toLocaleString() : '—' },
            ].map(row => (
              <li key={row.label} className="px-4 py-2.5 flex items-center justify-between">
                <span className="text-muted">{row.label}</span>
                <span className="text-ink font-medium tabular-nums">{row.value}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Sessions and limits">
          <ul className="divide-y divide-line text-sm">
            {[
              { label: 'Access token', value: '2 hours' },
              { label: 'Refresh token', value: '7 days, rotating' },
              { label: 'One sign-in name from one address', value: '5 / minute, 20 / hour' },
              { label: 'All sign-in traffic from one address', value: '200 / minute' },
              { label: 'One sign-in name from any address', value: '30 / hour' },
              { label: 'New school sign-up from one address', value: '5 / hour' },
              { label: 'Anonymous requests', value: '30 / minute' },
              { label: 'Signed-in requests', value: '300 / minute' },
              { label: 'Demo form', value: '5 / hour' },
            ].map(row => (
              <li key={row.label} className="px-4 py-2.5 flex items-center justify-between gap-4">
                <span className="text-muted">{row.label}</span>
                <span className="text-ink font-medium whitespace-nowrap">{row.value}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {asking && (
        <BackupDialog
          schoolId={asking.id}
          filename={`clarriva-backup-${asking.subdomain}-${new Date().toISOString().slice(0, 10)}.json`}
          onClose={() => setAsking(null)}
          onDone={() => { setAsking(null); setIsError(false); setMessage('Encrypted backup downloaded. Keep the passphrase safe — the file cannot be opened without it.'); }}
        />
      )}
    </div>
  );
}
