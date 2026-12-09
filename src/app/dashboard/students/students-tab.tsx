'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { downloadCsv } from '@/lib/csv';
import { ImportWizard } from '@/components/import-wizard';
import { PromoteDialog } from './promote-dialog';
import { useIsCentre } from '@/lib/centre';
import Link from 'next/link';
import { Search, Download, Upload, ChevronUp, Eye, Pencil, X } from 'lucide-react';

interface Student { id: string; admission_no: string; first_name: string; last_name: string; gender: string | null; class_group: string | null; guardian_name: string | null; guardian_phone: string | null; guardian_email?: string | null; date_of_birth?: string | null;
  state_of_origin?: string | null; lga_of_origin?: string | null; student_status: string; class_name?: string; }
interface Class { id: string; name: string; }
interface State { id: number; name: string; }
interface LGA { id: number; name: string; }

const COLORS = [
  { bg: '#E8E8FC', text: '#14145A' }, { bg: '#DCFCE7', text: '#1A7A4A' },
  { bg: '#FEF3C7', text: '#D4930A' }, { bg: '#FEE2E2', text: '#B91C1C' },
  { bg: '#F3E8FF', text: '#7C3AED' }, { bg: '#FFE4E6', text: '#9F1234' },
];

function getInitials(name: string) { return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2); }
function getColorFromName(name: string) { const i = name.split('').reduce((a, c) => a + c.charCodeAt(0), 0); return COLORS[i % COLORS.length]; }
function fullName(s: { first_name: string; last_name: string }) { return `${s.first_name} ${s.last_name}`.trim(); }

/** The edit form fills these from the student's record. */
const LOADED_ON_EDIT = ['gender', 'class_group', 'guardian_name', 'guardian_phone', 'guardian_email', 'date_of_birth', 'state_of_origin', 'lga_of_origin'];
const STATUSES = ['active', 'suspended', 'inactive', 'graduated', 'transferred', 'withdrawn'];

export default function StudentsTab() {
  const centre = useIsCentre();
  const group = centre ? 'batch' : 'class';
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [states, setStates] = useState<State[]>([]);
  const [lgas, setLgas] = useState<LGA[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPromote, setShowPromote] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [form, setForm] = useState({
    first_name: '', last_name: '', gender: '', date_of_birth: '', state_of_origin: '', lga_of_origin: '',
    class_group: '', guardian_name: '', guardian_phone: '', guardian_email: '', admission_no: '', student_status: 'active',
  });

  useEffect(() => {
    loadData();
    api.locations.states.list().then(d => setStates(d as State[])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!form.state_of_origin) { setLgas([]); return; }
    const stateId = states.find(s => s.name === form.state_of_origin)?.id;
    if (stateId) api.locations.lgas.list({ state: String(stateId) }).then(d => setLgas(d as LGA[])).catch(() => {});
  }, [form.state_of_origin, states]);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [stuRes, clsRes] = await Promise.all([api.students.list({ page_size: '500' }), api.classes.list()]);
      setClasses(clsRes as Class[]);
      setStudents(stuRes as Student[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }

  const filtered = students.filter(s => {
    const q = !search || fullName(s).toLowerCase().includes(search.toLowerCase()) || s.admission_no?.includes(search);
    const c = !filterClass || String(s.class_group) === filterClass;
    return q && c;
  });

  function openAdd() {
    setEditingId(null);
    setForm({ first_name: '', last_name: '', gender: '', date_of_birth: '', state_of_origin: '', lga_of_origin: '', class_group: '', guardian_name: '', guardian_phone: '', guardian_email: '', admission_no: '', student_status: 'active' });
    setShowModal(true);
  }
  function openEdit(s: Student) {
    setEditingId(s.id);
    // Everything the record holds is shown, so a typo from an import can be seen and corrected.
    setForm({
      first_name: s.first_name, last_name: s.last_name, gender: s.gender || '', date_of_birth: s.date_of_birth || '',
      state_of_origin: s.state_of_origin || '', lga_of_origin: s.lga_of_origin || '', class_group: s.class_group || '',
      guardian_name: s.guardian_name || '', guardian_phone: s.guardian_phone || '', guardian_email: s.guardian_email || '',
      admission_no: s.admission_no || '', student_status: (s.student_status || 'active').toLowerCase(),
    });
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const payload: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(form)) {
      if (v !== '') payload[k] = v;
      // A box the person emptied is sent as empty. Only boxes this screen loaded count: the
      // others start blank here, so sending them would erase what the server holds.
      else if (editingId && LOADED_ON_EDIT.includes(k)) payload[k] = k === 'class_group' ? null : '';
    }
    try {
      if (editingId) {
        await api.students.update(editingId, payload);
      } else {
        await api.students.create(payload);
      }
      setSaving(false);
      setShowModal(false);
      loadData();
    } catch (err) {
      setSaving(false);
      toast.error(err instanceof Error ? err.message : 'Failed to save student');
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5 bg-surface border border-line rounded px-3.5 py-2.5 flex-1 max-w-lg">
          <span className="text-sm" aria-hidden="true"><Search size={16} /></span>
          <input type="text" placeholder={centre ? 'Search by name or student ID…' : 'Search by name, admission number…'} value={search}
            onChange={e => setSearch(e.target.value)}
            className="flex-1 border-none bg-transparent text-sm text-ink outline-none placeholder:text-muted" />
          <select value={filterClass} onChange={e => setFilterClass(e.target.value)}
            className="text-sm border border-line rounded px-2.5 py-1.5 bg-surface text-muted outline-none">
            <option value="">{centre ? 'All batches' : 'All classes'}</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div className="flex gap-2">
          <button onClick={() => {
            const h = ['full_name', 'admission_no', 'gender', 'class', 'guardian_name', 'guardian_phone', 'status'];
            const r = filtered.map(s => [fullName(s), s.admission_no, s.gender || '', s.class_name || '', s.guardian_name || '', s.guardian_phone || '', s.student_status]);
            downloadCsv('students.csv', h, r);
          }} className="text-sm px-3.5 py-2 rounded border border-line text-muted hover:bg-surface-2 inline-flex items-center gap-1.5"><Download size={16} aria-hidden="true" /> Export CSV</button>
          <button onClick={() => setShowImport(true)} className="text-sm px-3.5 py-2 rounded border border-line text-muted hover:bg-surface-2 inline-flex items-center gap-1.5"><Upload size={16} aria-hidden="true" /> Import from spreadsheet</button>
          {!centre && <button onClick={() => setShowPromote(true)} className="text-sm px-3.5 py-2 rounded border border-brand text-ink hover:bg-surface-2 inline-flex items-center gap-1.5"><ChevronUp size={16} aria-hidden="true" /> Promote</button>}
          <button onClick={openAdd} className="text-sm px-3.5 py-2 rounded bg-brand text-brand-ink hover:opacity-90">+ Add Student</button>
        </div>
      </div>

      {error && (
        <div className="bg-danger-soft border border-danger/30 text-danger rounded p-6 text-center mb-4">
          <p className="text-sm mb-3">{error}</p>
          <button onClick={loadData} className="text-sm px-4 py-2 rounded bg-danger text-brand-ink hover:bg-danger">Try Again</button>
        </div>
      )}

      <div className="bg-surface border border-line rounded overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-muted">Loading students…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted">{students.length === 0 ? 'No students yet. Add your first student' : 'No students match your search.'}</div>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-xs font-semibold text-muted bg-page">
                <th className="text-left px-4 py-3">Student</th>
                <th className="text-left px-4 py-3">Adm. No.</th>
                <th className="text-left px-4 py-3">{centre ? 'Batch' : 'Class'}</th>
                <th className="text-left px-4 py-3">Guardian</th>
                <th className="text-left px-4 py-3">Phone</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-right px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(s => {
                const name = fullName(s);
                const c = getColorFromName(name);
                return (
                  <tr key={s.id} className="hover:bg-page border-t border-line">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0" style={{ background: c.bg, color: c.text }}>{getInitials(name)}</div>
                        {name}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted">{s.admission_no || '-'}</td>
                    <td className="px-4 py-3">{s.class_name || '-'}</td>
                    <td className="px-4 py-3">{s.guardian_name || '-'}</td>
                    <td className="px-4 py-3">{s.guardian_phone || '-'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
                        s.student_status === 'active' ? 'bg-success/10 text-success' : 'bg-danger-soft text-danger'
                      }`}>{s.student_status}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex gap-1 justify-end">
                        <Link href={`/dashboard/students/${s.id}`} className="text-xs px-2.5 py-1 rounded border border-line bg-surface hover:bg-surface-2 inline-flex items-center gap-1"><Eye size={16} aria-hidden="true" /> View</Link>
                        <button onClick={() => openEdit(s)} aria-label="Edit" className="text-xs px-2.5 py-1 rounded border border-line bg-surface hover:bg-surface-2"><Pencil size={16} aria-hidden="true" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {showImport && <ImportWizard kind="students" onClose={() => setShowImport(false)} onDone={loadData} />}

      {showPromote && (
        <PromoteDialog classes={classes} roster={students} onClose={() => setShowPromote(false)} onChanged={loadData} />
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
          <div className="bg-surface rounded w-[520px] max-w-[95vw] max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 pb-0">
              <h2 className="text-base font-semibold text-ink">{editingId ? 'Edit Student' : 'Add New Student'}</h2>
              <button onClick={() => setShowModal(false)} className="text-muted hover:text-ink text-lg" aria-label="Close"><X size={16} aria-hidden="true" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">First name</label>
                  <input value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} required
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Last name</label>
                  <input value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} required
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="stu-admission" className="block text-xs font-semibold text-muted mb-1">{centre ? 'Student ID' : 'Admission number'}</label>
                  <input id="stu-admission" value={form.admission_no} onChange={e => setForm({ ...form, admission_no: e.target.value })}
                    placeholder={editingId ? '' : 'Made for you if left empty'}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
                  {editingId && <p className="text-[11px] text-muted mt-1">The student signs in with this number.</p>}
                </div>
                <div>
                  <label htmlFor="stu-status" className="block text-xs font-semibold text-muted mb-1">Status</label>
                  <select id="stu-status" value={form.student_status} onChange={e => setForm({ ...form, student_status: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand bg-surface capitalize">
                    {STATUSES.map(st => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Gender</label>
                  <select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand bg-surface">
                    <option value="">Select</option><option>Female</option><option>Male</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Date of birth</label>
                  <input type="date" value={form.date_of_birth} onChange={e => setForm({ ...form, date_of_birth: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">{centre ? 'Batch' : 'Class'}</label>
                  <select value={form.class_group} onChange={e => setForm({ ...form, class_group: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand bg-surface">
                    <option value="">Select {group}</option>
                    {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">State of origin</label>
                  <select value={form.state_of_origin} onChange={e => setForm({ ...form, state_of_origin: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand bg-surface">
                    <option value="">Select state</option>
                    {states.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">LGA of origin</label>
                  <select value={form.lga_of_origin} onChange={e => setForm({ ...form, lga_of_origin: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand bg-surface">
                    <option value="">Select LGA</option>
                    {lgas.map(l => <option key={l.id} value={l.name}>{l.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="border-t border-line pt-3.5">
                <p className="text-xs font-semibold text-muted mb-3">{centre ? 'Parent or guardian (optional)' : 'Guardian Information'}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-muted mb-1">Name</label>
                    <input value={form.guardian_name} onChange={e => setForm({ ...form, guardian_name: e.target.value })}
                      className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-muted mb-1">Phone</label>
                    <input value={form.guardian_phone} onChange={e => setForm({ ...form, guardian_phone: e.target.value })}
                      className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
                  </div>
                </div>
                <div className="mt-3">
                  <label className="block text-xs font-semibold text-muted mb-1">Guardian email</label>
                  <input type="email" value={form.guardian_email} onChange={e => setForm({ ...form, guardian_email: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="text-sm px-4 py-2 rounded border border-line bg-surface hover:bg-surface-2">Cancel</button>
                <button type="submit" disabled={saving} className="text-sm px-4 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">
                  {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Add Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
