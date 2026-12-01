'use client';
import { useState, useEffect } from 'react';
import { api, auth, request } from '@/lib/api';
import { Check, X, RotateCcw } from 'lucide-react';
import ConfirmDialog from '@/components/confirm-dialog';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import { TERM_NAMES, useSchoolTerm } from '@/lib/use-school-term';
import { TermLoadError } from '@/components/term-error';

interface Grade { id: string; student: string; student_name: string; subject: string; subject_name: string; ca1: number | null; ca2: number | null; assignment: number | null; exam: number | null; total: number | null; grade: string | null; results_status: string; }

const markOf = (g: Grade, key: string): number | null => {
  const marks: Record<string, number | null> = { ca1: g.ca1, ca2: g.ca2, assignment: g.assignment, exam: g.exam };
  return marks[key] ?? null;
};
interface Subject { id: string; name: string; year_group: string | null; }
interface Cls { id: string; name: string; year_group: string | null; }

const STATUS_TABS = ['pending', 'submitted', 'approved', 'rejected'];
const TAB_WORDS: Record<string, string> = {
  pending: 'Not sent yet', submitted: 'Waiting for approval', approved: 'Approved', rejected: 'Sent back',
};
const STATUS_WORDS: Record<string, string> = {
  draft: 'Not sent yet', submitted: 'Waiting for approval', approved: 'Approved', rejected: 'Sent back',
};

export default function PrincipalGradesPage() {
  const [clsList, setClsList] = useState<Cls[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const { term, academicYear, setTerm, setAcademicYear, failed: termFailed, retry: retryTerm } = useSchoolTerm();
  const [statusFilter, setStatusFilter] = useState('submitted');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [ask, setAsk] = useState<'approve' | 'sendback' | 'reopen' | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [message, setMessage] = useState('');
  const [components, setComponents] = useState<{ key: string; label: string; max: number; enabled: boolean }[]>([]);

  useEffect(() => {
    Promise.all([api.classes.list(), api.subjects.list()]).then(([c, s]) => {
      setClsList(c as Cls[]);
      setSubjects(s as Subject[]);
    });
    auth.me().then(me => {
      if (me?.school_id) {
        api.gradingConfig.get(me.school_id).then((gc: unknown) => {
          const cfg = gc as { components?: { key: string; label: string; max: number }[] };
          setComponents((cfg.components || []) as { key: string; label: string; max: number; enabled: boolean }[]);
        }).catch(() => {});
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedClass || !selectedSubject || !term || !academicYear) { setGrades([]); setLoading(false); return; }
    setLoading(true); setLoadError(false);
    api.grades.list({ class_id: selectedClass, subject: selectedSubject, term, academic_year: academicYear })
      .then((g: unknown) => setGrades(g as Grade[]))
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, [selectedClass, selectedSubject, term, academicYear, reloadKey]);

  const filtered = grades.filter(g => statusFilter === 'pending' ? g.results_status === 'draft' : g.results_status === statusFilter);

  const body = () => ({ class_id: selectedClass, term, academic_year: academicYear, subject_id: selectedSubject });
  const refresh = async () => {
    const g = await api.grades.list({ class_id: selectedClass, subject: selectedSubject, term, academic_year: academicYear });
    setGrades(g as Grade[]);
  };
  const waitingCount = grades.filter(g => g.results_status === 'submitted').length;
  const approvedCount = grades.filter(g => g.results_status === 'approved').length;

  async function runAction(path: 'approve_class' | 'reject_class' | 'reopen_class', extra: Record<string, string>, done: (n: number) => string) {
    if (busy) return;
    setBusy(true); setMessage('');
    try {
      const data = await request<Record<string, number>>('POST', `/grades/${path}/`, { ...body(), ...extra });
      setMessage(done(Object.values(data)[0] ?? 0));
      setAsk(null); setNote('');
      await refresh();
    } catch (err: unknown) {
      setMessage(err instanceof Error ? err.message : 'That did not work. Try again.');
      setAsk(null);
    } finally { setBusy(false); }
  }

  const handleApprove = () => runAction('approve_class', {}, n => `Approved ${n} mark${n === 1 ? '' : 's'}.`);
  const handleReject = () => runAction('reject_class', { note: note.trim() }, n => `Sent ${n} mark${n === 1 ? '' : 's'} back to the teacher.`);
  const handleReopen = () => runAction('reopen_class', { reason: note.trim() }, n => `Reopened ${n} mark${n === 1 ? '' : 's'}. The teacher can correct them.`);

  // Marks nobody has sent yet (typed by an admin, or posted by an online exam).
  async function handleSubmitForApproval() {
    if (!selectedClass || !selectedSubject) return;
    setMessage('');
    try {
      const data = await request<{ submitted: number }>('POST', '/grades/submit_class/', {
        class_id: selectedClass, term, academic_year: academicYear, subject_id: selectedSubject,
      });
      setMessage(`Submitted ${data.submitted} grade(s) for approval.`);
      const g = await api.grades.list({ class_id: selectedClass, subject: selectedSubject, term, academic_year: academicYear });
      setGrades(g as Grade[]);
      setStatusFilter('submitted');
    } catch (err: unknown) { setMessage(err instanceof Error ? err.message : 'Could not send them.'); }
  }

  const currentCls = clsList.find(c => String(c.id) === selectedClass);
  const ygSubjects = subjects.filter(s => s.year_group === currentCls?.year_group);

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div><h1 className="text-xl font-semibold text-ink">Grade Approval</h1><p className="text-xs text-muted mt-0.5">Review and approve teacher-submitted grades</p></div>
      </div>

      {termFailed && <TermLoadError onRetry={retryTerm} />}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <select value={selectedClass} onChange={e => { setSelectedClass(e.target.value); setSelectedSubject(''); }} className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          <option value="">Select class</option>
          {clsList.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {ygSubjects.length > 0 && <select value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)} className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          <option value="">Select subject</option>
          {ygSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>}
        <select value={term} onChange={e => setTerm(e.target.value)} aria-label="Term" className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          {TERM_NAMES.map(t => <option key={t}>{t}</option>)}
        </select>
        <input value={academicYear} onChange={e => setAcademicYear(e.target.value)} aria-label="Academic year" className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none w-[120px]" />
      </div>

      {message && <div className={`px-4 py-2 rounded text-xs mb-3 ${/^(Approved|Sent|Reopened|Submitted)/.test(message) ? 'bg-success/10 text-success' : 'bg-danger-soft text-danger'}`}>{message}</div>}

      <div className="flex items-center gap-2 mb-4">
        <div className="flex gap-1 bg-surface border border-line rounded p-1">
          {STATUS_TABS.map(st => (
            <button key={st} onClick={() => setStatusFilter(st)} className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors ${statusFilter === st ? 'bg-brand text-brand-ink' : 'text-muted hover:text-ink'}`}>
              {TAB_WORDS[st]}
            </button>
          ))}
        </div>
        {selectedSubject && statusFilter === 'pending' && filtered.length > 0 && (
          <button onClick={handleSubmitForApproval} className="ml-auto text-sm px-4 py-1.5 rounded border border-brand text-ink hover:bg-surface-2">Send for approval</button>
        )}
        {selectedSubject && statusFilter === 'submitted' && (
          <div className="flex gap-2 ml-auto">
            <button onClick={() => setAsk('approve')} disabled={waitingCount === 0} className="text-sm px-4 py-1.5 rounded bg-brand text-brand-ink hover:opacity-90 inline-flex items-center gap-1.5 disabled:opacity-50"><Check size={16} aria-hidden="true" /> Approve {waitingCount} mark{waitingCount === 1 ? '' : 's'}</button>
            <button onClick={() => { setNote(''); setAsk('sendback'); }} disabled={waitingCount === 0} className="text-sm px-4 py-1.5 rounded border border-danger text-danger hover:bg-danger-soft inline-flex items-center gap-1.5 disabled:opacity-50"><X size={16} aria-hidden="true" /> Send back to teacher</button>
          </div>
        )}
        {selectedSubject && statusFilter === 'approved' && approvedCount > 0 && (
          <div className="ml-auto">
            <button onClick={() => { setNote(''); setAsk('reopen'); }} className="text-sm px-4 py-1.5 rounded border border-line text-ink hover:bg-surface-2 inline-flex items-center gap-1.5"><RotateCcw size={16} aria-hidden="true" /> Reopen these marks</button>
          </div>
        )}
      </div>

      <div className="bg-surface border border-line rounded overflow-x-auto">
        {!selectedSubject ? <div className="p-8 text-center text-sm text-muted">Select a class and subject.</div>
        : loading ? <div className="p-8 text-center text-sm text-muted">Loading…</div>
        : loadError ? <div role="alert" className="p-8 text-center text-sm text-danger">The marks could not be loaded. <button className="underline font-semibold" onClick={() => setReloadKey(k => k + 1)}>Try again</button></div>
        : filtered.length === 0 ? <div className="p-8 text-center text-sm text-muted">No marks in &quot;{TAB_WORDS[statusFilter]}&quot;.</div>
        : <table className="w-full text-xs">
            <thead><tr className="text-xs font-semibold text-muted bg-page">
              <th className="text-left px-4 py-3">Student</th>
              {components.map(c => <th key={c.key} className="text-center px-2 py-3">{c.label}</th>)}
              <th className="text-center px-2 py-3">Total</th><th className="text-center px-2 py-3">Grade</th>
              <th className="text-center px-2 py-3">Status</th>
            </tr></thead>
            <tbody>{filtered.map(g => (
              <tr key={g.id} className="hover:bg-page border-t border-line">
                <td className="px-4 py-2 font-semibold">{g.student_name}</td>
                {components.map(c => <td key={c.key} className="px-2 py-2 text-center">{markOf(g, c.key) ?? '-'}</td>)}
                <td className="px-2 py-2 text-center font-semibold">{g.total ?? '-'}</td>
                <td className="px-2 py-2 text-center"><span className={`px-2 py-0.5 rounded text-xs font-semibold ${g.grade === 'F9' ? 'bg-danger-soft text-danger' : g.grade === 'A1' ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}`}>{g.grade || '-'}</span></td>
                <td className="px-2 py-2 text-center">
                  <span className={`px-2 py-0.5 rounded text-xs font-semibold ${g.results_status === 'approved' ? 'bg-success/10 text-success' : g.results_status === 'rejected' ? 'bg-danger-soft text-danger' : g.results_status === 'submitted' ? 'bg-warning/10 text-warning' : 'bg-brand-soft text-muted'}`}>{STATUS_WORDS[g.results_status] ?? g.results_status}</span>
                </td>
              </tr>
            ))}</tbody>
          </table>}
      </div>
      <ConfirmDialog open={ask === 'approve'} title={`Approve ${waitingCount} mark${waitingCount === 1 ? '' : 's'}?`}
        message="Families will be able to see these marks once their report cards are released."
        confirmLabel={`Approve ${waitingCount}`} tone="brand" loading={busy} loadingLabel="Approving…"
        onCancel={() => setAsk(null)} onConfirm={handleApprove} />
      {(ask === 'sendback' || ask === 'reopen') && (
        <Modal title={ask === 'sendback' ? 'Send marks back to the teacher' : 'Reopen approved marks'} onClose={() => !busy && setAsk(null)} width={440}>
          <div className="p-5 space-y-3">
            <p className="text-sm text-muted">
              {ask === 'sendback'
                ? `${waitingCount} mark${waitingCount === 1 ? '' : 's'} will go back to the teacher, who will see your note.`
                : `${approvedCount} approved mark${approvedCount === 1 ? '' : 's'} will go back to the teacher to correct. The reason is kept on record.`}
            </p>
            <label htmlFor="note" className="block text-sm font-medium text-ink">{ask === 'sendback' ? 'Note for the teacher (optional)' : 'Why are you reopening them?'}</label>
            <textarea id="note" value={note} onChange={e => setNote(e.target.value)} rows={3}
              className="w-full px-3 py-2 rounded border border-line bg-surface text-sm outline-none focus:border-brand" />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setAsk(null)} disabled={busy}>Cancel</Button>
              <Button onClick={ask === 'sendback' ? handleReject : handleReopen} disabled={busy || (ask === 'reopen' && note.trim() === '')}>
                {busy ? 'Working…' : ask === 'sendback' ? 'Send back' : 'Reopen marks'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
