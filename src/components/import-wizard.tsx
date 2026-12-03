'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, auth, request } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { markHandedOut, printSlips } from '@/lib/slips';
import { downloadSlipsPdf } from '@/lib/slips-pdf';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { LoadError } from '@/components/load-error';
import { useAsk } from '@/components/ask';

type Kind = 'students' | 'staff';
interface FieldInfo { key: string; label: string; help: string; also_called: string[] }
interface Heading { index: number; heading: string; field: string | null; sure: boolean; why: string; samples: string[] }
interface Analysis {
  id: string; kind: Kind; filename: string; sheets: { index: number; name: string; rows: number }[];
  sheet: number; header_row: number; first_rows: string[][]; headings: Heading[];
  mapping: Record<string, string | null>; row_count: number; too_many: boolean; fields: FieldInfo[]; problems: string[];
}
interface PlanRow {
  row: number; status: 'add' | 'skip' | 'problem'; reason: string; warnings: string[]; name: string;
  class_raw?: string; email?: string; fix?: string[];
}
const FIX_BOXES: Record<string, { label: string; placeholder: string; type?: string }> = {
  full_name: { label: 'Name', placeholder: 'Full name' },
  email: { label: 'Email', placeholder: 'name@example.com', type: 'email' },
  class: { label: 'Class', placeholder: 'Class, such as JSS1A' },
  admission_no: { label: 'Admission number', placeholder: 'Admission number' },
  role: { label: 'Job title', placeholder: 'Teacher, Bursar, Principal...' },
};
interface ClassGroup { raw: string; key: string; name: string; count: number; state: 'missing' | 'unclear'; reason: string; options: string[] }
interface Sibling { key: string; label: string; guardian_name: string; confirmed: boolean; rows: { row: number; name: string; class: string }[]; existing: { id: string; name: string; class: string; admission_no: string }[] }
interface Plan {
  summary: { total: number; to_add: number; skipped: number; problems: number; classes_to_create?: { name: string; count: number }[]; with_classes?: number };
  questions: { key: string; text: string; choices: { value: string; label: string }[] }[];
  class_decisions_needed: ClassGroup[]; siblings: Sibling[]; blockers: string[]; can_run: boolean;
  attention_rows: PlanRow[]; sample_rows: PlanRow[]; hidden_attention: number;
}
interface Made {
  row: number; name: string; class?: string; admission_no?: string; email: string; password: string;
  parent_password?: string; shares_parent_with?: string; role?: string; assigned?: number;
}
interface RunAnswer { done: number; total: number; finished: boolean; created: Made[]; failed: { row: number; error: string }[] }
interface Saved { id: string; kind: Kind; status: string; filename: string; total: number; created: number; created_at: string }
type Step = 'start' | 'headings' | 'columns' | 'review' | 'saving' | 'done';
type Config = Record<string, unknown>;

const NO_FIELD = '';
const STEP_TITLES: Record<Step, string> = {
  start: '1. Choose your file', headings: '2. Check the headings', columns: '3. Match the columns',
  review: '4. Check and confirm', saving: '5. Saving', done: 'Finished',
};

/** The example file a school can fill in. Not required: any file with headings works. */
const SAMPLES: Record<Kind, { headers: string[]; rows: string[][] }> = {
  students: {
    headers: ['Surname', 'Other names', 'Gender', 'Class', 'Date of birth', 'Admission number', 'Parent name', 'Parent phone'],
    rows: [['Obi', 'Ada Grace', 'F', 'JSS 1A', '12/04/2013', '', 'Mrs Obi', '08031234567'],
      ['Eze', 'Bayo', 'M', 'JSS 1B', '03/09/2012', '', 'Mr Eze', '08051234567']],
  },
  staff: {
    headers: ['First name', 'Surname', 'Email', 'Phone', 'Job title', 'Subjects', 'Classes'],
    rows: [['Ada', 'Obi', 'ada@yourschool.com', '08031234567', 'Teacher', 'Mathematics, English', 'JSS1A, JSS1B']],
  },
};

/** Plain-words guide to preparing the file. Always on screen at the start, and each column has its own help later. */
function Instructions({ kind, fields, limits }: { kind: Kind; fields: FieldInfo[]; limits: { rows: number; mb: number } }) {
  const noun = kind === 'students' ? 'student' : 'staff member';
  return (
    <section aria-labelledby="import-help" className="bg-page border border-line rounded p-4 text-sm text-ink">
      <h3 id="import-help" className="font-semibold mb-2">How to prepare your file</h3>
      <ol className="list-decimal ml-5 space-y-1.5 text-[13px]">
        <li>Use an Excel file (.xlsx), a CSV file, or copy the rows from Excel and paste them here. Old .xls files: open them in Excel and choose Save As, then Excel Workbook (.xlsx).</li>
        <li>Put <strong>one {noun} on each row</strong>. The most we can read at once is {limits.rows} rows and {limits.mb} MB. Bigger lists: split them into files.</li>
        <li>The first row of your table should hold <strong>headings</strong> (Surname, Class and so on). A title above the headings is fine: you can pick the heading row next.</li>
        <li><strong>Your headings do not have to match ours.</strong> We guess what each column is, and you confirm every guess before anything is saved. Columns we do not need can be left out.</li>
        <li>Nothing is saved until you press the final button. Anything unclear is shown and asked, never guessed silently.</li>
      </ol>
      <details className="mt-3" open>
        <summary className="cursor-pointer font-medium text-[13px]">What we understand, and other names for each column</summary>
        <ul className="mt-2 space-y-2 text-[13px]">
          {fields.map(f => (
            <li key={f.key} title={f.help}>
              <span className="font-medium">{f.label}</span>: {f.help}
              {f.also_called.length > 0 && <span className="text-muted"> Also written as: {f.also_called.join(', ')}.</span>}
            </li>
          ))}
        </ul>
        {kind === 'students' && (
          <ul className="mt-3 list-disc ml-5 space-y-1 text-[13px] text-muted">
            <li>Classes: JSS1A, JSS 1 A, Js1-A and jss 1a are all the same class. Primary 3B, P3B and Basic 3 B too.</li>
            <li>Gender: M, F, Male, Female, Boy or Girl.</li>
            <li>Dates: any usual way. If 03/04/2015 could mean two dates, we ask you which.</li>
            <li>Phone numbers: 08031234567, 8031234567 or +234 803 123 4567 are all understood.</li>
            <li>Leave Admission number out, or empty, and we make numbers for you. Include it and we keep yours.</li>
            <li>Brothers and sisters: if two rows share a parent phone or email, we ask whether to give them one parent login. We never join students by name alone.</li>
          </ul>
        )}
        {kind === 'staff' && (
          <ul className="mt-3 list-disc ml-5 space-y-1 text-[13px] text-muted">
            <li>Every staff member needs an email address. It is how they sign in.</li>
            <li>Subjects and classes are matched to the ones you already have; anything not found is left out and listed.</li>
            <li>Staff who already have an account are skipped, so adding the same file twice is safe.</li>
          </ul>
        )}
      </details>
      <Button variant="secondary" className="mt-3 h-9" onClick={() => downloadCsv(`${kind}-example.csv`, SAMPLES[kind].headers, SAMPLES[kind].rows)}>
        Download an example file
      </Button>
    </section>
  );
}

export function ImportWizard({ kind, defaultClassId, onClose, onDone }: { kind: Kind; defaultClassId?: string; onClose: () => void; onDone?: () => void }) {
  const { confirm } = useAsk();
  const [step, setStep] = useState<Step>('start');
  const [fields, setFields] = useState<FieldInfo[]>([]);
  const [limits, setLimits] = useState({ rows: 2000, mb: 5 });
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [sheetUrl, setSheetUrl] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [mapping, setMapping] = useState<Record<string, string | null>>({});
  const startConfig = (): Config => (defaultClassId ? { default_class: defaultClassId } : {});
  const [config, setConfig] = useState<Config>(startConfig);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [made, setMade] = useState<Made[]>([]);
  const [failedRows, setFailedRows] = useState<{ row: number; error: string }[]>([]);
  const [schoolCode, setSchoolCode] = useState('');
  const [schoolId, setSchoolId] = useState<string | number | null>(null);
  const [handedOut, setHandedOut] = useState(false);
  const [undone, setUndone] = useState<string>('');
  const [fixes, setFixes] = useState<Record<string, Record<string, string>>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const recordId = analysis?.id ?? '';

  const loadBasics = useCallback(async () => {
    setLoadFailed(false);
    try {
      const [f, list, me] = await Promise.all([
        request<{ fields: FieldInfo[]; max_rows: number; max_mb: number }>('GET', `/imports/fields/?kind=${kind}`),
        request<Saved[]>('GET', '/imports/'),
        auth.me(),
      ]);
      setFields(f.fields); setLimits({ rows: f.max_rows, mb: f.max_mb });
      setSaved(list.filter(s => s.kind === kind && (s.status === 'planned' || s.status === 'running' || s.status === 'uploaded')));
      if (kind === 'students') setClasses(((await api.classes.list()) as { id: string; name: string }[]).map(c => ({ id: c.id, name: c.name })));
      if (me?.school_id) {
        setSchoolId(me.school_id);
        try { setSchoolCode(((await api.schools.get(me.school_id)) as { subdomain?: string }).subdomain ?? ''); } catch { /* the slips just lack the code */ }
      }
    } catch { setLoadFailed(true); }
  }, [kind]);
  useEffect(() => { void loadBasics(); }, [loadBasics]);

  async function guarded<T>(work: () => Promise<T>): Promise<T | undefined> {
    setBusy(true); setError('');
    try { return await work(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'); return undefined; }
    finally { setBusy(false); }
  }

  const take = (a: Analysis) => { setAnalysis(a); setMapping(a.mapping); };

  async function upload() {
    const file = fileRef.current?.files?.[0];
    if (!file && !text.trim() && !sheetUrl.trim()) { setError('Choose a file, paste a Google Sheets link, or paste the rows.'); return; }
    const body = new FormData();
    body.append('kind', kind);
    if (file) body.append('file', file);
    else if (sheetUrl.trim()) body.append('sheet_url', sheetUrl.trim());
    else body.append('text', text);
    const a = await guarded(() => request<Analysis>('POST', '/imports/', body));
    if (a) { take(a); setConfig(startConfig()); setPlan(null); setStep(a.sheets.length > 1 || a.header_row > 0 ? 'headings' : 'columns'); }
  }

  async function reanalyze(sheet: number, headerRow: number) {
    const a = await guarded(() => request<Analysis>('POST', `/imports/${recordId}/analyze/`, { sheet, header_row: headerRow }));
    if (a) take(a);
  }

  async function check(extra: Config = {}, nextFixes = fixes) {
    if (!analysis) return;
    const next = { ...config, ...extra };
    const body: Config = { ...next, sheet: analysis.sheet, header_row: analysis.header_row, mapping, row_fixes: nextFixes };
    const p = await guarded(() => request<Plan>('POST', `/imports/${recordId}/plan/`, body));
    if (p) { setConfig(next); setPlan(p); setStep('review'); }
  }

  async function resume(s: Saved) {
    const r = await guarded(() => request<{ analysis?: Analysis; config?: Config; plan?: Plan; status: string; total: number; created: number }>('GET', `/imports/${s.id}/`));
    if (!r) return;
    if (r.analysis) {
      take(r.analysis);
      setConfig(r.config ?? {});
      if (r.config && typeof r.config === 'object' && 'mapping' in r.config) setMapping((r.config.mapping as Record<string, string | null>) ?? r.analysis.mapping);
    } else {
      setAnalysis({ id: s.id, kind, filename: s.filename, sheets: [], sheet: 0, header_row: 0, first_rows: [], headings: [], mapping: {}, row_count: 0, too_many: false, fields, problems: [] });
    }
    if (r.status === 'running') { setProgress({ done: r.created, total: r.total }); setStep('saving'); void save(s.id); }
    else if (r.plan) { setPlan(r.plan); setStep('review'); }
    else setStep('columns');
  }

  async function save(id = recordId) {
    setStep('saving'); setBusy(true); setError('');
    try {
      for (let guard = 0; guard < 500; guard++) {
        const r = await request<RunAnswer>('POST', `/imports/${id}/run/`, { size: 20 });
        setProgress({ done: r.done, total: r.total });
        if (r.created.length) setMade(m => [...m, ...r.created]);
        setFailedRows(r.failed);
        if (r.finished) { setStep('done'); onDone?.(); break; }
      }
    } catch (e) {
      setError((e instanceof Error ? e.message : 'The connection stopped.') + ' Nothing is lost: press Continue to carry on where it stopped.');
    } finally { setBusy(false); }
  }

  async function newPasswords() {
    const r = await guarded(() => request<{ logins: { name: string; admission_no: string; password: string; parent_password: string }[] }>(
      'POST', `/imports/${recordId}/regenerate/`, { include_parents: true }));
    if (r) {
      setMade(r.logins.map((l, i) => ({ row: i, name: l.name, email: '', admission_no: l.admission_no, password: l.password, parent_password: l.parent_password })));
      setHandedOut(false);
    }
  }

  async function undo() {
    if (!(await confirm({ title: 'Undo this import?', message: 'The people it made are removed, unless they already have marks, attendance or payments. Classes it made are removed if they are empty.', confirmLabel: 'Undo import' }))) return;
    const r = await guarded(() => request<{ removed: number; kept: string[]; classes_removed: number }>('POST', `/imports/${recordId}/undo/`, {}));
    if (r) { setUndone(`${r.removed} removed.${r.kept.length ? ` Kept because they already have records: ${r.kept.join(', ')}.` : ''}`); onDone?.(); }
  }

  async function leave() {
    if (step === 'saving' && busy) return;
    if (step === 'done' && made.length > 0 && !handedOut && !undone) {
      if (!(await confirm({ title: 'Close without saving the sign-in details?', message: 'You have not downloaded or printed them. They cannot be shown again (you can make new ones).', confirmLabel: 'Close anyway' }))) return;
    } else if (step === 'review' || step === 'columns') {
      if (!(await confirm({ title: 'Leave this import?', message: 'Your choices are kept, and you can continue this import later.', confirmLabel: 'Leave', tone: 'brand' }))) return;
    }
    onClose();
  }

  const noun = kind === 'students' ? 'students' : 'staff';
  const chosen = new Set(Object.values(mapping).filter(Boolean) as string[]);
  const hasName = chosen.has('full_name') || (chosen.has('first_name') && chosen.has('last_name')) || (chosen.has('last_name') && chosen.has('other_names'));
  const columnsOk = hasName && (kind === 'students' || chosen.has('email'));
  const fieldByKey = Object.fromEntries((analysis?.fields ?? fields).map(f => [f.key, f]));
  const decisions = (config.class_decisions as Record<string, string>) ?? {};
  const confirmed = (config.sibling_confirmed as string[]) ?? [];
  const addAnyway = (config.add_duplicates as number[]) ?? [];

  return (
    <Modal title={`Import ${noun}`} onClose={leave} width={1240} dismissible={false}>
      <div className="px-5 pb-5 pt-2">
      <p className="text-[13px] text-muted mb-3" aria-live="polite">{STEP_TITLES[step]}</p>
      {/* Stays at the top of the visible part of the box, so an error is seen without scrolling up. */}
      {error && <p role="alert" className="sticky top-0 z-10 text-sm text-danger bg-danger-soft border border-danger/30 rounded px-3 py-2 mb-3">{error}</p>}
      {loadFailed && <LoadError what="the import tool" onRetry={loadBasics} />}

      {step === 'start' && !loadFailed && (
        <div className="space-y-4">
          <Instructions kind={kind} fields={fields} limits={limits} />
          {saved.length > 0 && (
            <section className="border border-line rounded p-3">
              <h3 className="text-sm font-semibold mb-2">Unfinished imports</h3>
              <ul className="space-y-1.5">
                {saved.map(s => (
                  <li key={s.id} className="flex items-center justify-between gap-3 text-[13px]">
                    <span>{s.filename || 'An earlier file'} · {s.status === 'running' ? `saving, ${s.created} of ${s.total} done` : 'checked, not saved yet'}</span>
                    <Button variant="secondary" className="h-9" disabled={busy} onClick={() => resume(s)}>Continue</Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div>
            <label htmlFor="import-file" className="block text-sm font-medium mb-1.5">Choose a file (Excel or CSV)</label>
            <input ref={fileRef} id="import-file" type="file" accept=".xlsx,.csv,.tsv,.txt"
              className="block w-full text-sm border border-line rounded p-2 bg-surface" />
          </div>
          <div>
            <label htmlFor="import-sheet" className="block text-sm font-medium mb-1.5">Or paste a Google Sheets link</label>
            <input id="import-sheet" type="url" value={sheetUrl} onChange={e => setSheetUrl(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/…"
              className="w-full text-sm border border-line rounded p-2 bg-surface" />
            <p className="text-xs text-muted mt-1">In Google Sheets press Share, choose &quot;Anyone with the link&quot; as Viewer, then copy the address. We read the sheet once; later changes to it are not picked up.</p>
          </div>
          <div>
            <label htmlFor="import-paste" className="block text-sm font-medium mb-1.5">Or paste the rows here (copy them from Excel, headings first)</label>
            <textarea id="import-paste" value={text} onChange={e => setText(e.target.value)} rows={4}
              className="w-full text-sm border border-line rounded p-2 bg-surface font-mono" placeholder={'Surname\tOther names\tClass\nObi\tAda\tJSS1A'} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={leave}>Cancel</Button>
            <Button onClick={upload} disabled={busy}>{busy ? 'Reading…' : 'Read my file'}</Button>
          </div>
        </div>
      )}

      {step === 'headings' && analysis && (
        <div className="space-y-4">
          {analysis.sheets.length > 1 && (
            <div>
              <label htmlFor="import-sheet" className="block text-sm font-medium mb-1.5">Which sheet?</label>
              <select id="import-sheet" value={analysis.sheet} onChange={e => reanalyze(Number(e.target.value), 0)}
                className="text-sm border border-line rounded px-3 py-2 bg-surface">
                {analysis.sheets.map(s => <option key={s.index} value={s.index}>{s.name} ({s.rows} rows)</option>)}
              </select>
            </div>
          )}
          <p className="text-sm">Pick the row that holds the headings (Surname, Class ...). We guessed row {analysis.header_row + 1}.</p>
          <div className="overflow-x-auto border border-line rounded">
            <table className="w-full text-xs">
              <tbody>
                {analysis.first_rows.map((row, i) => (
                  <tr key={i} className={i === analysis.header_row ? 'bg-brand-soft font-semibold' : i < analysis.header_row ? 'text-muted' : ''}>
                    <td className="px-2 py-1.5 w-28">
                      <label className="flex items-center gap-1.5">
                        <input type="radio" name="header-row" checked={i === analysis.header_row} onChange={() => reanalyze(analysis.sheet, i)} />
                        Row {i + 1}
                      </label>
                    </td>
                    {row.slice(0, 8).map((c, j) => <td key={j} className="px-2 py-1.5 whitespace-nowrap">{c}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setStep('start')}>Back</Button>
            <Button onClick={() => setStep('columns')}>These are the headings</Button>
          </div>
        </div>
      )}

      {step === 'columns' && analysis && (
        <div className="space-y-4">
          <p className="text-sm">We found <strong>{analysis.row_count}</strong> rows. Tell us what each column is. We guessed; please check every line. Columns you do not need can stay as &quot;Do not import&quot;.</p>
          {analysis.too_many && <p role="alert" className="text-sm text-danger">This sheet has too many rows. Split it into files of {limits.rows} rows or fewer.</p>}
          <div className="overflow-x-auto border border-line rounded">
            <table className="w-full text-sm">
              <thead><tr className="text-xs font-semibold text-muted bg-page text-left">
                <th className="px-3 py-2">Your heading</th><th className="px-3 py-2">Examples from your file</th><th className="px-3 py-2">This column is</th>
              </tr></thead>
              <tbody>
                {analysis.headings.map(h => {
                  const picked = mapping[String(h.index)] ?? NO_FIELD;
                  const info = picked ? fieldByKey[picked] : undefined;
                  return (
                    <tr key={h.index} className="border-t border-line align-top">
                      <td className="px-3 py-2 font-medium">{h.heading || <span className="text-muted">(no heading)</span>}</td>
                      <td className="px-3 py-2 text-xs text-muted">{h.samples.filter(Boolean).slice(0, 3).join(' · ') || '(empty)'}</td>
                      <td className="px-3 py-2">
                        <select aria-label={`What is the column "${h.heading || h.index + 1}"?`} value={picked}
                          onChange={e => setMapping(m => ({ ...m, [String(h.index)]: e.target.value || null }))}
                          className="w-full text-sm border border-line rounded px-2 py-1.5 bg-surface" title={info?.help}>
                          <option value={NO_FIELD}>Do not import</option>
                          {(analysis.fields).map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
                        </select>
                        {info && <p className="text-xs text-muted mt-1">{info.help}</p>}
                        {picked && !h.sure && mapping[String(h.index)] === h.field && <p className="text-xs text-warning mt-1">Our guess: {h.why.toLowerCase()}. Please check.</p>}
                        {picked && h.sure && mapping[String(h.index)] === h.field && h.why && <p className="text-xs text-muted mt-1">{h.why}.</p>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {chosen.has('full_name') && !(chosen.has('first_name') || chosen.has('last_name')) && (
            <div>
              <label htmlFor="name-order" className="block text-sm font-medium mb-1">In the full name, which comes first?</label>
              <select id="name-order" value={(config.name_order as string) ?? 'first_last'} onChange={e => setConfig(c => ({ ...c, name_order: e.target.value }))}
                className="text-sm border border-line rounded px-3 py-2 bg-surface">
                <option value="first_last">First name first (Ada Obi)</option>
                <option value="last_first">Surname first (Obi Ada)</option>
              </select>
            </div>
          )}
          {kind === 'students' && !chosen.has('class') && !chosen.has('level') && (
            <div>
              <label htmlFor="default-class" className="block text-sm font-medium mb-1">There is no class column. Put all these students in:</label>
              <select id="default-class" value={(config.default_class as string) ?? ''} onChange={e => setConfig(c => ({ ...c, default_class: e.target.value || null }))}
                className="text-sm border border-line rounded px-3 py-2 bg-surface">
                <option value="">No class (add the class later)</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          )}
          {!columnsOk && (
            <p role="status" className="text-sm text-warning">
              {kind === 'students'
                ? 'Say which column holds the name: one Full name column, or a First name and a Surname.'
                : 'Staff need a name (Full name, or First name and Surname) and an Email.'}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setStep(analysis.sheets.length > 1 || analysis.header_row > 0 ? 'headings' : 'start')}>Back</Button>
            <Button onClick={() => check()} disabled={busy || !columnsOk || analysis.too_many}>{busy ? 'Checking…' : 'Check my file'}</Button>
          </div>
        </div>
      )}

      {step === 'review' && analysis && plan && (
        <div className="space-y-5">
          <p className="text-sm" role="status">
            <strong>{plan.summary.to_add}</strong> {noun} will be added
            {plan.summary.classes_to_create && plan.summary.classes_to_create.length > 0 && <>, and <strong>{plan.summary.classes_to_create.length}</strong> {plan.summary.classes_to_create.length === 1 ? 'class' : 'classes'} created ({plan.summary.classes_to_create.map(c => `${c.name}: ${c.count}`).join(', ')})</>}.
            {plan.summary.skipped > 0 && <> {plan.summary.skipped} will be skipped.</>}
            {plan.summary.problems > 0 && <> {plan.summary.problems} {plan.summary.problems === 1 ? 'row has' : 'rows have'} problems.</>}
          </p>

          {plan.questions.map(q => (
            <fieldset key={q.key} className="border border-warning/40 bg-warning/10 rounded p-3">
              <legend className="text-sm font-medium px-1">{q.text}</legend>
              {q.choices.map(c => (
                <label key={c.value} className="flex items-center gap-2 text-sm py-1">
                  <input type="radio" name={q.key} checked={config[q.key] === c.value} onChange={() => check({ [q.key]: c.value })} /> {c.label}
                </label>
              ))}
            </fieldset>
          ))}

          {plan.class_decisions_needed.length > 0 && (
            <section className="border border-line rounded p-3">
              <h3 className="text-sm font-semibold mb-1">Classes we could not find</h3>
              <p className="text-xs text-muted mb-2">Choose what to do for each. Nothing is created until you press the final button.</p>
              <ul className="space-y-2">
                {plan.class_decisions_needed.map(g => (
                  <li key={g.key} className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="min-w-40"><strong>&quot;{g.raw}&quot;</strong> · {g.count} {g.count === 1 ? 'student' : 'students'}</span>
                    <select aria-label={`What to do with the class ${g.raw}`} value={decisions[g.key] ?? ''}
                      onChange={e => check({ class_decisions: { ...decisions, [g.key]: e.target.value || undefined } })}
                      className="text-sm border border-line rounded px-2 py-1.5 bg-surface">
                      <option value="">Choose…</option>
                      {g.state === 'missing' && kind === 'students' && <option value="create">Create the class {g.name}</option>}
                      <optgroup label="These are the same as…">
                        {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </optgroup>
                      <option value="skip">Leave these students out</option>
                    </select>
                    {g.reason && <span className="text-xs text-muted basis-full">{g.reason}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {plan.siblings.length > 0 && (
            <section className="border border-line rounded p-3">
              <h3 className="text-sm font-semibold mb-1">Brothers and sisters?</h3>
              <p className="text-xs text-muted mb-2">These students share a parent phone number or email. If they are brothers and sisters, tick the box and they will share one parent login (the parent signs in with any child&apos;s number). We never join students by name alone.</p>
              <ul className="space-y-2">
                {plan.siblings.map(s => (
                  <li key={s.key} className="text-sm">
                    <label className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={confirmed.includes(s.key)}
                        onChange={e => check({ sibling_confirmed: e.target.checked ? [...confirmed, s.key] : confirmed.filter(k => k !== s.key) })} />
                      <span>
                        <strong>{s.label}</strong>{s.guardian_name ? ` (${s.guardian_name})` : ''}: {s.rows.map(r => `${r.name}${r.class ? ` (${r.class})` : ''}`).join(', ')}
                        {s.existing.length > 0 && <span className="text-muted"> · already in your school: {s.existing.map(x => `${x.name}${x.class ? ` (${x.class})` : ''}`).join(', ')}</span>}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {plan.attention_rows.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold mb-2">Rows that need a look</h3>
              <div className="overflow-x-auto border border-line rounded">
                <table className="w-full text-xs">
                  <thead><tr className="bg-page text-left font-semibold text-muted">
                    <th className="px-2 py-2">Row</th><th className="px-2 py-2">Name</th><th className="px-2 py-2">What we found</th><th className="px-2 py-2">Fix</th>
                  </tr></thead>
                  <tbody>
                    {plan.attention_rows.map(r => (
                      <tr key={r.row} className="border-t border-line align-top">
                        <td className="px-2 py-2">{r.row}</td>
                        <td className="px-2 py-2">{r.name || <span className="text-muted">(none)</span>}</td>
                        <td className="px-2 py-2">
                          <span className={r.status === 'problem' ? 'text-danger' : r.status === 'skip' ? 'text-muted' : 'text-warning'}>
                            {r.status === 'add' ? 'Will be added, with a note: ' : r.status === 'skip' ? 'Skipped: ' : 'Problem: '}{r.reason}
                          </span>
                          {r.warnings.map((w, i) => <div key={i} className="text-warning">{w}</div>)}
                        </td>
                        <td className="px-2 py-2">
                          {r.status === 'problem' && (
                            <div className="space-y-1">
                              {(r.fix?.length ? r.fix : kind === 'students' ? ['full_name', 'class'] : ['full_name']).filter(f => FIX_BOXES[f]).map(f => (
                                <input key={f} aria-label={`${FIX_BOXES[f].label} for row ${r.row}`} placeholder={FIX_BOXES[f].placeholder}
                                  type={FIX_BOXES[f].type ?? 'text'} value={fixes[r.row]?.[f] ?? ''}
                                  onChange={e => setFixes(x => ({ ...x, [r.row]: { ...x[r.row], [f]: e.target.value } }))}
                                  className="w-full border border-line rounded px-2 py-1 bg-surface" />
                              ))}
                            </div>
                          )}
                          {r.status === 'skip' && r.reason.startsWith('Possibly') && (
                            <label className="flex items-center gap-1.5">
                              <input type="checkbox" checked={addAnyway.includes(r.row)}
                                onChange={e => check({ add_duplicates: e.target.checked ? [...addAnyway, r.row] : addAnyway.filter(n => n !== r.row) })} />
                              Add anyway
                            </label>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {plan.hidden_attention > 0 && <p className="text-xs text-muted mt-1">And {plan.hidden_attention} more. Fix the first ones and check again.</p>}
              <div className="flex flex-wrap items-center gap-3 mt-3">
                <Button variant="secondary" className="h-9" disabled={busy} onClick={() => check({}, fixes)}>Check again with my fixes</Button>
                {plan.summary.problems > 0 && (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={Boolean(config.skip_problem_rows)} onChange={e => check({ skip_problem_rows: e.target.checked })} />
                    Leave out the rows with problems
                  </label>
                )}
                <Button variant="ghost" className="h-9" onClick={() => {
                  const bad = plan.attention_rows.filter(r => r.status === 'problem');
                  downloadCsv('rows-with-problems.csv', ['Row', 'Name', 'Problem'], bad.map(r => [String(r.row), r.name, r.reason]));
                }}>Download the problem rows</Button>
              </div>
            </section>
          )}

          {plan.blockers.length > 0 && (
            <ul role="status" className="text-sm text-warning list-disc ml-5">{plan.blockers.map(b => <li key={b}>{b}</li>)}</ul>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setStep('columns')}>Back to the columns</Button>
            <Button onClick={() => save()} disabled={busy || !plan.can_run}>
              Add {plan.summary.to_add} {noun}{plan.summary.classes_to_create?.length ? ` and create ${plan.summary.classes_to_create.length} ${plan.summary.classes_to_create.length === 1 ? 'class' : 'classes'}` : ''}
            </Button>
          </div>
        </div>
      )}

      {step === 'saving' && (
        <div className="space-y-4 py-4">
          <p className="text-sm" role="status">{busy ? 'Saving' : 'Paused'}: <strong>{progress.done} of {progress.total}</strong></p>
          <div className="h-3 bg-surface-2 rounded overflow-hidden" aria-hidden="true">
            <div className="h-full bg-brand" style={{ width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%` }} />
          </div>
          <p className="text-xs text-muted">Please keep this page open. We save in small groups. If the connection drops, press Continue: nobody is added twice.</p>
          {!busy && <Button onClick={() => save()}>Continue</Button>}
        </div>
      )}

      {step === 'done' && (
        <div className="space-y-4">
          <p className="text-sm" role="status">
            {undone ? <strong>Import undone. {undone}</strong> : <><strong>{progress.done - failedRows.length}</strong> {noun} added{failedRows.length > 0 && <>, <span className="text-danger">{failedRows.length} could not be added</span></>}.</>}
          </p>
          {failedRows.length > 0 && (
            <ul className="text-xs text-danger list-disc ml-5">{failedRows.map(f => <li key={f.row}>Row {f.row}: {f.error}</li>)}</ul>
          )}
          {!undone && made.length > 0 && (
            <section className="border border-line rounded p-3 space-y-2">
              <h3 className="text-sm font-semibold">Sign-in details</h3>
              <p className="text-xs text-muted">Passwords are shown only now and are not kept. Download the PDF (ten slips to a page, cut along the dashed lines) or print them before you close.{kind === 'students' && schoolCode ? ` The school code is ${schoolCode}.` : ''}</p>
              <div className="flex flex-wrap gap-2">
                <Button className="h-9" onClick={async () => { await downloadSlipsPdf(kind, schoolCode, made, `${kind}-sign-in-slips.pdf`); setHandedOut(true); void markHandedOut(schoolId); }}>Download PDF</Button>
                <Button variant="secondary" className="h-9" onClick={() => { if (printSlips(kind, schoolCode, made)) { setHandedOut(true); void markHandedOut(schoolId); } else setError('Your browser blocked the print window. Allow pop-ups, or download the file.'); }}>Print slips</Button>
              </div>
            </section>
          )}
          <div className="flex flex-wrap justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {kind === 'students' && !undone && <Button variant="secondary" className="h-9" disabled={busy} onClick={newPasswords}>I lost the slips: make new passwords</Button>}
              {!undone && <Button variant="ghost" className="h-9 text-danger" disabled={busy} onClick={undo}>Undo this import</Button>}
            </div>
            <Button onClick={leave}>Close</Button>
          </div>
          {!undone && made.length + (progress.done - failedRows.length) > 0 && (
            <p className="text-xs text-muted">
              Spotted a typo? Close this box and press the pencil beside {kind === 'students' ? 'the student' : 'the staff member'}. Every detail can be corrected there.
            </p>
          )}
        </div>
      )}
      </div>
    </Modal>
  );
}
