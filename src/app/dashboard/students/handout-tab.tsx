'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api, auth, request } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { markHandedOut, printSlips, slipsCsv, type Slip } from '@/lib/slips';
import { Button } from '@/components/ui/button';
import { LoadError } from '@/components/load-error';
import { useAsk } from '@/components/ask';

interface Cls { id: string; name: string }
interface Pupil { id: string; first_name: string; last_name: string; admission_no: string | null; has_account: boolean }

/**
 * Hand out sign-in details, class by class. Make logins for students who have none, make new
 * passwords when slips were lost, then download or print. Passwords are shown only when they are
 * made, so this page keeps them in the browser only until it is closed.
 */
export default function HandoutTab() {
  const { confirm } = useAsk();
  const [classes, setClasses] = useState<Cls[]>([]);
  const [classId, setClassId] = useState('');
  const [pupils, setPupils] = useState<Pupil[]>([]);
  const [issued, setIssued] = useState<Slip[]>([]);
  const [schoolId, setSchoolId] = useState<string | number | null>(null);
  const [schoolCode, setSchoolCode] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const className = classes.find(c => c.id === classId)?.name ?? '';

  const loadBasics = useCallback(async () => {
    setFailed(false);
    try {
      const me = await auth.me();
      setSchoolId(me.school_id);
      setClasses(((await api.classes.list()) as Cls[]).map(c => ({ id: c.id, name: c.name })));
      if (me.school_id) {
        try { setSchoolCode(((await api.schools.get(me.school_id)) as { subdomain?: string }).subdomain ?? ''); } catch { /* slips lack the code */ }
      }
    } catch { setFailed(true); }
  }, []);
  useEffect(() => { void loadBasics(); }, [loadBasics]);

  const loadPupils = useCallback(async () => {
    if (!classId) { setPupils([]); return; }
    try { setPupils(((await api.students.list({ class_id: classId, status: 'active' })) as unknown as Pupil[])); setFailed(false); }
    catch { setFailed(true); }
  }, [classId]);
  useEffect(() => { void loadPupils(); }, [loadPupils]);

  const remember = (rows: Slip[]) => setIssued(prev => {
    const merged = new Map(prev.map(s => [s.admission_no ?? s.name, s]));
    for (const r of rows) {
      const key = r.admission_no ?? r.name;
      merged.set(key, { ...merged.get(key), ...r, class: className, password: r.password || merged.get(key)?.password || '',
        parent_password: r.parent_password || merged.get(key)?.parent_password || '' });
    }
    return [...merged.values()];
  });

  async function run<T>(work: () => Promise<T>, done: (r: T) => void) {
    if (busy) return;
    setBusy(true); setError('');
    try { done(await work()); }
    catch (e) { setError(e instanceof Error ? e.message : 'That did not work. Try again.'); }
    finally { setBusy(false); await loadPupils(); }
  }

  const withoutLogin = pupils.filter(p => !p.has_account && p.admission_no).length;
  const noNumber = pupils.filter(p => !p.admission_no).length;

  const createMissing = () => run(
    () => request<{ created: Slip[] }>('POST', '/students/bulk_create_accounts/', { class_id: classId }),
    r => { remember(r.created); toast(r.created.length ? `${r.created.length} logins made.` : 'Everyone in this class already has a login.'); });

  const renewAll = async () => {
    if (!(await confirm({ title: `Make new passwords for ${className}?`, message: 'Every student in the class and their parents get a new password. The old passwords stop working at once and everyone is signed out.', confirmLabel: 'Make new passwords' }))) return;
    void run(() => request<{ school_code: string; logins: Slip[] }>('POST', '/students/regenerate_logins/', { class_id: classId, include_parents: true }),
      r => { if (r.school_code) setSchoolCode(r.school_code); remember(r.logins); toast.success(`New passwords for ${r.logins.length} students.`); });
  };

  const createOne = (p: Pupil) => run(
    () => request<Slip & { parent_password?: string }>('POST', `/students/${p.id}/create_account/`, {}),
    r => remember([{ ...r, name: `${p.first_name} ${p.last_name}` }]));
  const renewStudent = (p: Pupil) => run(
    () => request<Slip>('POST', `/students/${p.id}/reset_password/`, {}),
    r => remember([{ ...r, name: `${p.first_name} ${p.last_name}`, password: r.password }]));
  const renewParent = (p: Pupil) => run(
    () => request<{ admission_no: string; parent_password: string }>('POST', `/students/${p.id}/reset_parent_password/`, {}),
    r => remember([{ name: `${p.first_name} ${p.last_name}`, admission_no: r.admission_no, password: '', parent_password: r.parent_password }]));

  function download() {
    const c = slipsCsv('students', schoolCode, issued);
    downloadCsv(`sign-in-details-${className || 'students'}.csv`, c.headers, c.rows);
    void markHandedOut(schoolId);
  }
  function print() {
    if (printSlips('students', schoolCode, issued)) void markHandedOut(schoolId);
    else setError('Your browser blocked the print window. Allow pop-ups, or download the file.');
  }

  if (failed && classes.length === 0) return <LoadError what="your classes" onRetry={loadBasics} />;

  return (
    <div className="space-y-5 max-w-[960px]">
      <p className="text-sm text-muted">
        Pick a class. Make logins for students who have none, or make new passwords if the slips were lost. Then download or print.
        {schoolCode && <> The school code on every slip is <strong className="text-ink">{schoolCode}</strong>.</>}
      </p>
      <div>
        <label htmlFor="handout-class" className="block text-xs font-semibold text-muted mb-1">Class</label>
        <select id="handout-class" value={classId} onChange={e => setClassId(e.target.value)}
          className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none min-h-[40px]">
          <option value="">Choose a class</option>
          {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {failed && classId && <LoadError what="the students" onRetry={loadPupils} />}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {classId && !failed && (
        <section className="space-y-3">
          <p className="text-sm" role="status">
            {pupils.length === 0 ? 'No active students in this class.' : <><strong>{pupils.length - withoutLogin - noNumber}</strong> of {pupils.length} students have a login.</>}
            {noNumber > 0 && <span className="text-warning"> {noNumber} have no admission number yet, so they cannot have one.</span>}
          </p>
          {pupils.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy || withoutLogin === 0} onClick={createMissing}>Make logins for {withoutLogin} {withoutLogin === 1 ? 'student who has' : 'students who have'} none</Button>
              <Button variant="secondary" disabled={busy} onClick={renewAll}>New passwords for the whole class</Button>
            </div>
          )}
          <div className="overflow-x-auto border border-line rounded bg-surface">
            <table className="w-full text-sm">
              <thead><tr className="text-xs font-semibold text-muted bg-page text-left">
                <th className="px-3 py-2">Student</th><th className="px-3 py-2">Admission number</th><th className="px-3 py-2">Login</th><th className="px-3 py-2" />
              </tr></thead>
              <tbody>
                {pupils.map(p => (
                  <tr key={p.id} className="border-t border-line">
                    <td className="px-3 py-2 font-medium">{p.first_name} {p.last_name}</td>
                    <td className="px-3 py-2 text-muted">{p.admission_no ?? 'None'}</td>
                    <td className="px-3 py-2">{p.has_account ? 'Has a login' : 'No login yet'}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {p.has_account ? (
                        <>
                          <button type="button" disabled={busy} onClick={() => renewStudent(p)} className="text-xs text-brand underline mr-3">New password</button>
                          <button type="button" disabled={busy} onClick={() => renewParent(p)} className="text-xs text-brand underline">New parent password</button>
                        </>
                      ) : p.admission_no ? (
                        <button type="button" disabled={busy} onClick={() => createOne(p)} className="text-xs text-brand underline">Make a login</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {issued.length > 0 && (
        <section className="border border-line rounded p-4 space-y-2 bg-surface" aria-labelledby="issued-heading">
          <h2 id="issued-heading" className="text-sm font-semibold">Ready to hand out ({issued.length})</h2>
          <p className="text-xs text-muted">These passwords are shown only now and are not kept. Download or print them before you leave this page.</p>
          <ul className="text-xs text-ink grid sm:grid-cols-2 gap-x-6 gap-y-1">
            {issued.map(s => (
              <li key={s.admission_no ?? s.name}>
                <strong>{s.name}</strong> · {s.admission_no}
                {s.password && <> · student: <span className="font-mono">{s.password}</span></>}
                {s.parent_password && <> · parent: <span className="font-mono">{s.parent_password}</span></>}
              </li>
            ))}
          </ul>
          <div className="flex gap-2 pt-1">
            <Button className="h-9" onClick={download}>Download as a file</Button>
            <Button variant="secondary" className="h-9" onClick={print}>Print slips</Button>
          </div>
        </section>
      )}
    </div>
  );
}
