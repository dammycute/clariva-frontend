'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { api, ApiError, type HubExam, type HubRoom, type RoomState } from '@/lib/api';
import { useAsk } from '@/components/ask';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { FormError } from '@/components/auth-shell';
import { SyncCard } from '@/components/hub/sync-card';
import { StudentAddress } from '@/components/hub/student-address';
import { MoreTimeForm } from '@/components/hub/room-tools';

const POLL_MS = 5000;
const passKey = (id: string) => `hub-pass:${id}`;
const when = (iso: string | null) => iso
  ? new Date(iso).toLocaleString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  : 'No time set';
const clock = (s: number | null) => s === null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const STATES: Record<RoomState, { label: string; tone: string }> = {
  writing: { label: 'Writing', tone: 'bg-brand/10 text-brand' },
  signed_in: { label: 'Signed in', tone: 'bg-warning/10 text-warning' },
  waiting: { label: 'Not signed in', tone: 'bg-line/60 text-muted' },
  submitted: { label: 'Submitted', tone: 'bg-success/10 text-success' },
};

/**
 * The exam teacher's screen on the hub laptop. Pick the exam, type both codes (principal's and exam teacher's):
 * that opens the exam and shows the room. The same two codes get back in later. No scores are shown: the hub has
 * none, the cloud marks the answers after sync.
 */
export function Invigilator() {
  const [exams, setExams] = useState<HubExam[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<HubExam | null>(null);
  const [pass, setPass] = useState<string | null>(null);

  const loadExams = useCallback(() => {
    api.hubs.local.exams().then(r => { setExams(r.exams); setFailed(false); }).catch(() => setFailed(true));
  }, []);
  useEffect(() => { loadExams(); }, [loadExams]);

  function choose(exam: HubExam) {
    setChosen(exam);
    setPass(sessionStorage.getItem(passKey(exam.exam_id)));
  }
  function leave() {
    setChosen(null); setPass(null); loadExams();
  }
  function lock() {
    if (chosen) sessionStorage.removeItem(passKey(chosen.exam_id));
    leave();
  }

  return (
    <div className="min-h-dvh bg-page">
      <header className="bg-surface border-b border-line px-5 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Exam hub</p>
          <h1 className="text-lg font-semibold text-ink">Invigilator screen</h1>
        </div>
        {chosen ? (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={leave}>All exams</Button>
            {pass && <Button variant="secondary" onClick={lock}>Lock this screen</Button>}
          </div>
        ) : (
          <div className="flex gap-4">
            <Link href="/invigilator/health/" className="text-sm text-muted underline underline-offset-2">Hub health</Link>
            <Link href="/invigilator/sign/" className="text-sm text-muted underline underline-offset-2">Room sign</Link>
            <Link href="/login/" className="text-sm text-muted underline underline-offset-2">Student sign-in</Link>
          </div>
        )}
      </header>
      <main className="max-w-5xl mx-auto px-5 py-6">
        {!chosen && (
          <>
            <StudentAddress />
            <SyncCard onSynced={loadExams} />
            <ExamList exams={exams} failed={failed} onChoose={choose} />
          </>
        )}
        {chosen && !pass && (
          <OpenForm exam={chosen} onOpened={p => { sessionStorage.setItem(passKey(chosen.exam_id), p); setPass(p); }} />
        )}
        {chosen && pass && (
          <Room exam={chosen} pass={pass} onPassGone={() => { sessionStorage.removeItem(passKey(chosen.exam_id)); setPass(null); }} />
        )}
      </main>
    </div>
  );
}

function ExamList({ exams, failed, onChoose }: { exams: HubExam[] | null; failed: boolean; onChoose: (e: HubExam) => void }) {
  if (failed) return <p role="alert" className="text-sm text-danger">The hub did not answer. Check that the hub is running, then reload this page.</p>;
  if (!exams) return <p role="status" className="text-sm text-muted">Loading…</p>;
  if (exams.length === 0) {
    return <p className="text-sm text-muted">No exams are on this hub yet. Sync the hub while it is online, then reload this page.</p>;
  }
  return (
    <section>
      <h2 className="text-sm font-semibold text-ink mb-3">Choose the exam</h2>
      <ul className="bg-surface border border-line rounded divide-y divide-line">
        {exams.map(e => (
          <li key={e.exam_id}>
            <button type="button" onClick={() => onChoose(e)} className="w-full text-left px-4 py-3 hover:bg-page cursor-pointer flex items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-medium text-ink">{e.title}</span>
                <span className="block text-xs text-muted">{when(e.start_time)} · {e.duration_mins} min</span>
              </span>
              <span className={`text-xs px-2 py-0.5 rounded ${e.open ? 'bg-success/10 text-success' : 'bg-line/60 text-muted'}`}>
                {e.open ? 'Open' : e.has_codes ? 'Locked' : 'No exam teacher picked'}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OpenForm({ exam, onOpened }: { exam: HubExam; onOpened: (pass: string) => void }) {
  const [principal, setPrincipal] = useState('');
  const [teacher, setTeacher] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The laptop clock was far off at the last check: the teacher may still open it once they have set the clock.
  const [clockOff, setClockOff] = useState(false);

  async function open(clockOk: boolean) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const r = await api.hubs.local.unlock(exam.exam_id, principal, teacher, clockOk);
      onOpened(r.pass);
    } catch (err) {
      setClockOff(err instanceof ApiError && err.code === 'clock_off');
      setError(err instanceof Error ? err.message : 'The codes are wrong. Check both codes and try again.');
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    open(false);
  }

  if (!exam.has_codes) {
    return <p className="text-sm text-muted">No exam teacher has been picked for <strong className="text-ink">{exam.title}</strong>, so it has no codes yet. Pick one on the exam page in Clarriva, then sync the hub.</p>;
  }
  return (
    <section className="max-w-md bg-surface border border-line rounded p-5">
      <h2 className="text-base font-semibold text-ink">{exam.title}</h2>
      <p className="text-xs text-muted mb-4">{when(exam.start_time)} · {exam.duration_mins} min</p>
      <p className="text-sm text-muted mb-4">
        {exam.open ? 'This exam is open. Type both codes again to see the room.'
          : 'Type both codes to open this exam. It can be opened from 30 minutes before it starts.'}
        {' '}Each code is under My account in Clarriva.
      </p>
      <form onSubmit={submit} className="space-y-4">
        <FormError>{error}</FormError>
        <TextField id="code-principal" label={`Principal's code${exam.principal ? ` (${exam.principal})` : ''}`}
          autoComplete="off" placeholder="XXXX-XXXX" value={principal} onChange={e => setPrincipal(e.target.value.toUpperCase())} />
        <TextField id="code-teacher" label={`Exam teacher's code${exam.teacher ? ` (${exam.teacher})` : ''}`}
          autoComplete="off" placeholder="XXXX-XXXX" value={teacher} onChange={e => setTeacher(e.target.value.toUpperCase())} />
        <Button type="submit" disabled={busy || principal.trim().length < 8 || teacher.trim().length < 8} className="w-full">
          {busy ? 'Checking…' : exam.open ? 'Show the room' : 'Open the exam'}
        </Button>
        {clockOff && (
          <Button type="button" variant="secondary" className="w-full" disabled={busy} onClick={() => open(true)}>
            Open anyway (the clock is right now)
          </Button>
        )}
      </form>
    </section>
  );
}

function Room({ exam, pass, onPassGone }: { exam: HubExam; pass: string; onPassGone: () => void }) {
  const { confirm } = useAsk();
  const [room, setRoom] = useState<HubRoom | null>(null);
  const [newPin, setNewPin] = useState<{ name: string; admission_no: string; pin: string } | null>(null);
  const [offline, setOffline] = useState(false);
  // Who the "more time" form is for: everyone, or one student who is writing.
  const [moreTime, setMoreTime] = useState<null | { student?: HubRoom['students'][number] }>(null);

  const load = useCallback(async () => {
    try {
      setRoom(await api.hubs.local.room(exam.exam_id, pass));
      setOffline(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) { onPassGone(); return; }
      setOffline(true);
    }
  }, [exam.exam_id, pass, onPassGone]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  async function givePin(student: HubRoom['students'][number]) {
    const yes = await confirm({
      title: `New PIN for ${student.name}?`, confirmLabel: 'Make a new PIN',
      message: `For a lost slip. Check it is really ${student.name} first. Their old slip stops working; their answers so far `
        + 'are kept and the clock keeps running. Clarriva is told when the hub next syncs.',
    });
    if (!yes) return;
    try {
      const { pin } = await api.hubs.local.newPin(exam.exam_id, pass, student.student_id);
      setNewPin({ name: student.name, admission_no: student.admission_no, pin });
    } catch { /* request() already says why */ }
  }

  async function free(student: HubRoom['students'][number]) {
    const yes = await confirm({
      title: `Free ${student.name}'s account?`, confirmLabel: 'Free the account',
      message: `${student.name} is signed in on ${student.device || 'a device'}. Freeing signs that device out, so they can `
        + 'sign in on another device with the same slip. Their answers so far are kept and the clock keeps running.',
    });
    if (!yes) return;
    try { await api.hubs.local.free(exam.exam_id, pass, student.student_id); } catch { /* request() already says why */ }
    load();
  }

  async function giveTime(minutes: number, reason: string) {
    const student = moreTime?.student;
    await api.hubs.local.extend(exam.exam_id, pass, minutes, reason, student?.student_id);
    toast.success(student ? `${minutes} more minutes for ${student.name}.` : `${minutes} more minutes for everyone.`);
    setMoreTime(null);
    load();
  }

  async function closeExam() {
    const writing = room?.counts.writing ?? 0;
    const yes = await confirm({
      title: 'Close this exam?', confirmLabel: 'Close the exam',
      message: `${writing} ${writing === 1 ? 'student is' : 'students are'} still writing. Closing hands in every attempt with the `
        + 'answers saved so far. Nobody can start or carry on after that, and the codes do not open it again. Only a Clarriva '
        + 'admin can reopen it. Clarriva is told when the hub next syncs.',
    });
    if (!yes) return;
    try {
      const { submitted } = await api.hubs.local.close(exam.exam_id, pass);
      toast.success(`The exam is closed. ${submitted} ${submitted === 1 ? 'attempt was' : 'attempts were'} handed in.`);
    } catch { /* request() already says why */ }
    load();
  }

  if (!room) return <p role="status" className="text-sm text-muted">Loading the room…</p>;
  const c = room.counts;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-ink">{room.title}</h2>
          <p className="text-xs text-muted">{when(room.start_time)} · {room.duration_mins} min · ends {when(room.end_time)}</p>
        </div>
        <p className="text-xs text-muted" role="status">
          {offline ? <span className="text-danger">Cannot reach the hub. Trying again…</span> : 'Updates every 5 seconds. No scores are shown here.'}
        </p>
      </div>
      {room.closed ? (
        <p role="status" className="bg-line/40 border border-line rounded p-3 text-sm text-ink">
          This exam is closed. Every attempt was handed in, and nobody can start or carry on. Only a Clarriva admin can reopen it, and attempts already handed in stay handed in.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="h-9" onClick={() => setMoreTime({})}>More time for everyone</Button>
          <Button variant="secondary" className="h-9" onClick={closeExam}>Close exam</Button>
        </div>
      )}
      {moreTime && !room.closed && (
        <MoreTimeForm who={moreTime.student ? moreTime.student.name : 'everyone'} onGive={giveTime} onCancel={() => setMoreTime(null)} />
      )}
      {newPin && (
        <div role="alert" className="bg-brand/5 border border-brand/30 rounded p-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink">
            New PIN for <strong>{newPin.name}</strong>{newPin.admission_no && <> ({newPin.admission_no})</>}:{' '}
            <span className="font-mono text-lg tracking-widest">{newPin.pin}</span>
            <span className="block text-xs text-muted">Write it down for them now: it is not shown again. Their old slip no longer works.</span>
          </p>
          <Button variant="secondary" className="h-9" onClick={() => setNewPin(null)}>Done</Button>
        </div>
      )}
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(['writing', 'signed_in', 'waiting', 'submitted'] as RoomState[]).map(s => (
          <div key={s} className="bg-surface border border-line rounded p-3">
            <dt className="text-xs text-muted">{STATES[s].label}</dt>
            <dd className="text-2xl font-semibold text-ink">{c[s]}</dd>
          </div>
        ))}
      </dl>
      <div className="bg-surface border border-line rounded overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted text-left">
            <tr className="border-b border-line">
              <th className="px-3 py-2 font-medium">Student</th>
              <th className="px-3 py-2 font-medium">State</th>
              <th className="px-3 py-2 font-medium">Answered</th>
              <th className="px-3 py-2 font-medium">Time left</th>
              <th className="px-3 py-2 font-medium">Device</th>
              <th className="px-3 py-2"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {room.students.map(s => (
              <tr key={s.student_id}>
                <td className="px-3 py-2">
                  <span className="block text-ink">{s.name}</span>
                  <span className="block text-xs text-muted">{[s.admission_no, s.class].filter(Boolean).join(' · ')}</span>
                </td>
                <td className="px-3 py-2">
                  <span className={`text-xs px-2 py-0.5 rounded ${STATES[s.state].tone}`}>{STATES[s.state].label}</span>
                  {s.left_window > 0 && <span className="block text-xs text-warning mt-1">Left the exam window {s.left_window}×</span>}
                  {s.auto_submitted && <span className="block text-xs text-muted mt-1">Handed in automatically (time ran out or the exam was closed)</span>}
                </td>
                <td className="px-3 py-2 tabular-nums">{s.state === 'waiting' || s.state === 'signed_in' ? '—' : `${s.answered} of ${s.total}`}</td>
                <td className="px-3 py-2 tabular-nums">{clock(s.seconds_left)}</td>
                <td className="px-3 py-2 text-xs text-muted">{s.device}</td>
                <td className="px-3 py-2 text-right">
                  <span className="inline-flex flex-wrap justify-end gap-3">
                    {s.state === 'writing' && !room.closed && (
                      <button type="button" onClick={() => setMoreTime({ student: s })} className="text-xs text-brand underline underline-offset-2 cursor-pointer">
                        More time
                      </button>
                    )}
                    {(s.state === 'writing' || s.state === 'signed_in') && (
                      <button type="button" onClick={() => free(s)} className="text-xs text-brand underline underline-offset-2 cursor-pointer">
                        Free device
                      </button>
                    )}
                    {s.state !== 'submitted' && (
                      <button type="button" onClick={() => givePin(s)} className="text-xs text-brand underline underline-offset-2 cursor-pointer">
                        New PIN
                      </button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {room.students.length === 0 && <p className="text-sm text-muted p-4">No students have slips for this exam.</p>}
      </div>
    </section>
  );
}
