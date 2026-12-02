'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import ConfirmDialog from '@/components/confirm-dialog';
import { useLevels, levelCategories } from '@/lib/use-levels';
import { useSchoolTerm } from '@/lib/use-school-term';
import { useCanEditFees } from './use-can-edit-fees';
import { Pencil, Trash2, X, ChevronDown, ChevronRight } from 'lucide-react';

const ARMS = ['A', 'B', 'C'];

interface FeeItem { id: string; name: string; amount: number; class_group: string | null; year_group: string | null; arm: string | null; pricing_tiers: Record<string, number | Record<string, number>> | null; term: string | null; academic_year: string | null; is_mandatory: boolean; class_name?: string; }
interface Class { id: string; name: string; year_group: string | null; arm: string | null; }

const TERMS = ['1st Term', '2nd Term', '3rd Term'];

function feeClassLabel(item: FeeItem, classes: Class[]): string {
  if (item.year_group && item.arm) return `${item.year_group} ${item.arm} Arms (All Classes)`;
  if (item.arm) return `Arm ${item.arm} (All Year Groups)`;
  if (item.year_group) {
    if (item.pricing_tiers && Object.keys(item.pricing_tiers).some(k => k.startsWith(item.year_group!))) return `${item.year_group} (Tiered)`;
    const label = (item.year_group.length <= 3) ? 'All Classes' : 'All Arms';
    return `${item.year_group} (${label})`;
  }
  if (item.class_group) return classes.find(c => c.id === item.class_group)?.name || '-';
  if (item.pricing_tiers && Object.keys(item.pricing_tiers).length > 0) return 'Tiered (All Classes)';
  return 'All Classes';
}

export default function FeeItemsTab({ onRefresh }: { onRefresh: () => void }) {
  const levelList = useLevels();
  const YEAR_GROUPS = levelList.names;
  const CATEGORY_GROUPS = levelCategories(YEAR_GROUPS);
  const schoolTerm = useSchoolTerm();
  const canEdit = useCanEditFees();
  const [items, setItems] = useState<FeeItem[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', amount: '', class_group: '', year_group: '', arm: '', pricing_tiers: '' as string, term: '', academic_year: '', is_mandatory: true });
  const [showBulk, setShowBulk] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<{ id: string; invoices: number; withPayments: number } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedTiers, setExpandedTiers] = useState<Set<string>>(new Set());

  useEffect(() => { loadItems(); }, []);

  async function loadItems() {
    setLoading(true);
    const [itRes, clRes] = await Promise.all([api.feeItems.list(), api.classes.list()]);
    setClasses(clRes as Class[]);
    setItems((itRes as FeeItem[]).map(i => ({ ...i, class_name: feeClassLabel(i, clRes as Class[]) })));
    setLoading(false);
  }

  function openAdd() {
    setEditingId(null);
    setForm({ name: '', amount: '', class_group: '', year_group: '', arm: '', pricing_tiers: '', term: '', academic_year: schoolTerm.academicYear, is_mandatory: true });
    setShowModal(true);
  }
  function openEdit(i: FeeItem) {
    setEditingId(i.id);
    setForm({ name: i.name, amount: String(i.amount), class_group: i.class_group || '', year_group: i.year_group || '', arm: i.arm || '', pricing_tiers: i.pricing_tiers ? JSON.stringify(i.pricing_tiers) : '', term: i.term || '', academic_year: i.academic_year || schoolTerm.academicYear, is_mandatory: i.is_mandatory });
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;                       // a second click while the first save runs does nothing
    let pricingTiers = null;
    try { const p = form.pricing_tiers ? JSON.parse(form.pricing_tiers) : null; if (p && typeof p === 'object') pricingTiers = p; } catch {}
    const payload = {
      name: form.name,
      amount: Number(form.amount),
      class_group: form.class_group || null,
      year_group: form.year_group || null,
      arm: form.arm || null,
      pricing_tiers: pricingTiers,
      term: form.term || null,
      academic_year: form.academic_year || null,
      is_mandatory: form.is_mandatory,
    };
    setSaving(true);
    try {
      if (editingId) {
        await api.feeItems.update(editingId, payload);
      } else {
        await api.feeItems.create(payload);
      }
      toast.success(editingId ? 'Fee item saved.' : 'Fee item added. Students it applies to have been billed.');
      setShowModal(false);
      loadItems();
      onRefresh();
    } catch { /* the reason is already shown, and the form stays open so nothing is lost */ }
    finally { setSaving(false); }
  }

  // Ask the server what deleting would touch before showing the confirmation.
  async function askDelete(id: string) {
    try {
      const impact = await api.feeItems.deleteImpact(id);
      setConfirmDelete({ id, invoices: impact.invoices, withPayments: impact.with_payments });
    } catch { /* the reason is already shown */ }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const { id, invoices, withPayments } = confirmDelete;
      // No invoices: plain delete. Unpaid invoices: delete them with the fee. Paid ones: keep them.
      await api.feeItems.remove(id, invoices === 0 ? undefined : withPayments > 0 ? 'keep' : 'delete');
      setConfirmDelete(null);
      loadItems();
      onRefresh();
    } catch { /* the reason is already shown */ }
    finally { setDeleting(false); }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-xs text-muted">{items.length} fee items configured</p>
        {canEdit && <div className="flex gap-2">
          <button onClick={() => setShowBulk(true)} className="text-sm px-3.5 py-2 rounded border border-brand text-brand hover:bg-success/10">Bulk Create</button>
          <button onClick={openAdd} className="text-sm px-3.5 py-2 rounded bg-brand text-brand-ink hover:opacity-90">+ Add Fee Item</button>
        </div>}
      </div>

      <div className="bg-surface border border-line rounded overflow-x-auto">
        {loading ? <div className="p-8 text-center text-sm text-muted">Loading fee items…</div>
        : items.length === 0 ? <div className="p-8 text-center text-sm text-muted">No fee items yet.</div>
        : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-xs font-semibold text-muted bg-page">
                <th className="text-left px-4 py-3 w-8"></th>
                <th className="text-left px-4 py-3">Item</th>
                <th className="text-left px-4 py-3">Amount</th>
                <th className="text-left px-4 py-3">Class</th>
                <th className="text-left px-4 py-3">Term</th>
                <th className="text-left px-4 py-3">Academic Year</th>
                <th className="text-left px-4 py-3">Mandatory</th>
                {canEdit && <th className="text-right px-4 py-3">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {items.map(i => {
                const isExpanded = expandedTiers.has(i.id);
                const hasTiers = i.pricing_tiers && Object.keys(i.pricing_tiers).length > 0;
                return (
                  <>
                    <tr key={i.id} className="hover:bg-page border-t border-line">
                      <td className="px-4 py-3">
                        {hasTiers && (
                          <button onClick={() => setExpandedTiers(prev => { const n = new Set(prev); n.has(i.id) ? n.delete(i.id) : n.add(i.id); return n; })} className="text-muted hover:text-ink text-xs" aria-label={isExpanded ? 'Collapse' : 'Expand'}>
                            {isExpanded ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold">{i.name}</td>
                      <td className="px-4 py-3">₦{Number(i.amount).toLocaleString()}</td>
                      <td className="px-4 py-3 text-muted">{i.class_name}</td>
                      <td className="px-4 py-3">{i.term || '-'}</td>
                      <td className="px-4 py-3">{i.academic_year || '-'}</td>
                      <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded text-xs font-semibold ${i.is_mandatory ? 'bg-warning/10 text-warning' : 'bg-page text-muted'}`}>{i.is_mandatory ? 'Yes' : 'No'}</span></td>
                      {canEdit && <td className="px-4 py-3 text-right">
                        <div className="flex gap-1 justify-end">
                          <button onClick={() => openEdit(i)} className="text-xs px-2 py-1 rounded border border-line bg-surface hover:bg-surface-2" aria-label="Edit"><Pencil size={16} aria-hidden="true" /></button>
                      <button onClick={() => askDelete(i.id)} className="text-xs px-2 py-1 rounded border border-danger-soft bg-surface text-danger hover:bg-danger-soft" aria-label="Delete"><Trash2 size={16} aria-hidden="true" /></button>
                    </div>
                  </td>}
                </tr>
                {isExpanded && hasTiers && (
                  <tr key={`tiers-${i.id}`} className="bg-page">
                    <td colSpan={8} className="px-4 py-3">
                      <div className="text-xs font-semibold text-muted mb-2">Year Group Pricing</div>
                      <div className="flex flex-wrap gap-3">
                        {Object.entries(i.pricing_tiers!).map(([yg, val]) => (
                          <div key={yg} className="bg-surface border border-line rounded px-3 py-2 min-w-[120px]">
                            <div className="text-xs text-muted">{yg}</div>
                            <div className="text-sm font-semibold text-ink">₦{Number(val).toLocaleString()}</div>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </>);
              })}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
          <div className="bg-surface rounded w-[480px] max-w-[95vw]" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 pb-0">
              <h2 className="text-base font-semibold text-ink">{editingId ? 'Edit Fee Item' : 'Add Fee Item'}</h2>
              <button onClick={() => setShowModal(false)} className="text-muted hover:text-ink text-lg" aria-label="Close"><X size={16} aria-hidden="true" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">Fee name</label>
                <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required
                  className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Amount (₦)</label>
                  <input type="number" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required min="0"
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Applies to</label>
                  <select value={form.class_group || form.year_group ? (form.year_group ? `yg:${form.year_group}` : form.class_group) : ''}
                    onChange={e => {
                      const v = e.target.value;
                      if (v.startsWith('yg:')) setForm({ ...form, year_group: v.slice(3), arm: '', class_group: '' });
                      else setForm({ ...form, class_group: v, year_group: '', arm: '' });
                    }}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand bg-surface">
                    <option value="">All Classes</option>
                    <option disabled className="text-muted bg-page">- Categories -</option>
                    {CATEGORY_GROUPS.map(cg => (
                      <option key={cg} value={`yg:${cg}`}>{cg} (All Classes)</option>
                    ))}
                    <option disabled className="text-muted bg-page">- Year Groups -</option>
                    {YEAR_GROUPS.map(yg => (
                      <option key={yg} value={`yg:${yg}`}>{yg} (All Arms)</option>
                    ))}
                    <option disabled className="text-muted bg-page">- Specific Classes -</option>
                    {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  {form.year_group && !form.class_group && (
                    <div className="mt-2">
                      <label className="block text-xs font-semibold text-muted mb-1">Arm (optional)</label>
                      <select value={form.arm} onChange={e => setForm({ ...form, arm: e.target.value })}
                        className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand bg-surface">
                        <option value="">All Arms</option>
                        {ARMS.map(a => <option key={a} value={a}>Arm {a}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="mt-2">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-muted cursor-pointer" onClick={() => setForm({ ...form, pricing_tiers: form.pricing_tiers ? '' : '{}' })}>
                      <span className={`text-xs transition-transform ${form.pricing_tiers ? 'rotate-90' : ''}`}><ChevronRight size={16} aria-hidden="true" /></span>
                      Pricing per Year Group (expandable)
                    </label>
                    {form.pricing_tiers && (
                      <div className="grid grid-cols-3 gap-2 mt-1.5">
                        {YEAR_GROUPS.map(yg => {
                          let cur = '';
                          try { const p = JSON.parse(form.pricing_tiers); cur = p[yg] !== undefined ? String(p[yg]) : ''; } catch {}
                          return (
                            <div key={yg}>
                              <label className="text-xs text-muted block mb-0.5">{yg}</label>
                              <input type="number" min="0" placeholder="₦" value={cur}
                                onChange={e => {
                                  let p: Record<string, number | undefined> = {};
                                  try { p = JSON.parse(form.pricing_tiers) || {}; } catch { p = {}; }
                                  const next = { ...p, [yg]: e.target.value ? Number(e.target.value) : undefined };
                                  if (next[yg] === undefined) delete next[yg];
                                  setForm({ ...form, pricing_tiers: JSON.stringify(next) });
                                }}
                                className="w-full px-2 py-1.5 rounded border border-line text-sm outline-none focus:border-brand" />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Term</label>
                  <select value={form.term} onChange={e => setForm({ ...form, term: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand bg-surface">
                    <option value="">All Terms</option>
                    {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-muted mb-1">Academic year</label>
                  <input value={form.academic_year} onChange={e => setForm({ ...form, academic_year: e.target.value })}
                    className="w-full px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="mandatory" checked={form.is_mandatory} onChange={e => setForm({ ...form, is_mandatory: e.target.checked })}
                  className="w-4 h-4 rounded border-line text-brand focus:ring-brand" />
                <label htmlFor="mandatory" className="text-sm text-ink">Mandatory fee</label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="text-sm px-4 py-2 rounded border border-line bg-surface hover:bg-surface-2">Cancel</button>
                <button type="submit" disabled={saving} className="text-sm px-4 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">
                  {saving ? (editingId ? 'Saving…' : 'Adding and billing students…') : editingId ? 'Save Changes' : 'Add Fee Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete fee item"
        loading={deleting}
        confirmLabel={!confirmDelete || confirmDelete.invoices === 0 ? 'Delete'
          : confirmDelete.withPayments > 0 ? 'Delete fee, keep invoices' : `Delete fee and ${confirmDelete.invoices} invoices`}
        message={!confirmDelete || confirmDelete.invoices === 0
          ? 'Delete this fee item? No student has been billed for it.'
          : confirmDelete.withPayments > 0
            ? `${confirmDelete.invoices} invoices were made from this fee and ${confirmDelete.withPayments} already have a payment, so they cannot be deleted. Only the fee will be deleted. The invoices stay, because they are records of money received.`
            : `${confirmDelete.invoices} invoices were made from this fee. None has a payment. They will be deleted with the fee, and the students' balances will drop by the same amount. This cannot be undone.`}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)} />
      {showBulk && <BulkCreateModal classes={classes} term={schoolTerm.term} year={schoolTerm.academicYear} onClose={() => setShowBulk(false)} onDone={() => { setShowBulk(false); loadItems(); onRefresh(); }} />}
    </div>
  );
}

function BulkCreateModal({ classes, term, year, onClose, onDone }: { classes: Class[]; term: string; year: string; onClose: () => void; onDone: () => void }) {
  const YEAR_GROUPS = useLevels().names;
  const CATEGORY_GROUPS = levelCategories(YEAR_GROUPS);
  const activeYgs = [...new Set(classes.map(c => c.year_group).filter(Boolean) as string[])];
  const extraCols = CATEGORY_GROUPS.filter(cg => activeYgs.some(yg => yg.startsWith(cg)));
  const columns = ['__all__', ...CATEGORY_GROUPS.filter(cg => extraCols.includes(cg)), ...YEAR_GROUPS.filter(yg => activeYgs.includes(yg))];
  const [rows, setRows] = useState<{ name: string; amounts: Record<string, string>; term: string; academic_year: string; is_mandatory: boolean }[]>([
    { name: 'Tuition', amounts: {}, term, academic_year: year, is_mandatory: true },
    { name: 'PTA Levy', amounts: {}, term, academic_year: year, is_mandatory: true },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function addRow() {
    setRows([...rows, { name: '', amounts: {}, term, academic_year: year, is_mandatory: true }]);
  }
  function removeRow(i: number) {
    setRows(rows.filter((_, idx) => idx !== i));
  }
  function setCell(rowIdx: number, colKey: string, val: string) {
    const next = [...rows];
    next[rowIdx] = { ...next[rowIdx], amounts: { ...next[rowIdx].amounts, [colKey]: val } };
    setRows(next);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const toCreate: { name: string; amount: number; year_group: string | null; term: string | null; academic_year: string | null; is_mandatory: boolean }[] = [];
    for (const row of rows) {
      if (!row.name.trim()) continue;
      for (const [colKey, val] of Object.entries(row.amounts)) {
        const amt = Number(val);
        if (!amt || amt <= 0) continue;
        toCreate.push({
          name: row.name.trim(),
          amount: amt,
          year_group: colKey === '__all__' ? null : colKey,
          term: row.term || null,
          academic_year: row.academic_year || null,
          is_mandatory: row.is_mandatory,
        });
      }
    }
    if (toCreate.length === 0) { setError('Fill at least one amount cell.'); return; }
    setSubmitting(true);
    try {
      await Promise.all(toCreate.map(item => api.feeItems.create(item)));
      onDone();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create fees');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
      <div className="bg-surface rounded w-[90vw] max-w-[900px] max-h-[90vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 pb-0">
          <h2 className="text-base font-semibold text-ink">Bulk Create Fees</h2>
          <button onClick={onClose} className="text-muted hover:text-ink text-lg" aria-label="Close"><X size={16} aria-hidden="true" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 flex-1 overflow-auto">
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-page">
                  <th className="sticky left-0 bg-page z-10 text-left px-3 py-2.5 text-xs font-semibold text-muted min-w-[140px]">Fee Name</th>
                  <th className="text-left px-3 py-2.5 text-xs font-semibold text-brand min-w-[100px]">All Classes</th>
                  {columns.filter(c => c !== '__all__').map(col => (
                    <th key={col} className="text-left px-3 py-2.5 text-xs font-semibold text-ink min-w-[100px]">{col}</th>
                  ))}
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, ri) => (
                  <tr key={ri} className="border-t border-line">
                    <td className="sticky left-0 bg-surface z-10 px-3 py-2">
                      <input value={row.name} onChange={e => { const n = [...rows]; n[ri] = { ...n[ri], name: e.target.value }; setRows(n); }}
                        placeholder="Fee name" required
                        className="w-full px-2 py-1.5 rounded border border-line text-sm outline-none focus:border-brand" />
                    </td>
                    {columns.map(colKey => (
                      <td key={colKey} className="px-3 py-2">
                        <input type="number" min="0" placeholder="₦" value={row.amounts[colKey] || ''}
                          onChange={e => setCell(ri, colKey, e.target.value)}
                          className="w-full px-2 py-1.5 rounded border border-line text-sm outline-none focus:border-brand" />
                      </td>
                    ))}
                    <td className="px-2 py-2">
                      {rows.length > 1 && (
                        <button type="button" onClick={() => removeRow(ri)} aria-label="Remove row" className="text-danger text-sm hover:text-danger"><X size={16} aria-hidden="true" /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" onClick={addRow} className="text-sm text-brand hover:underline">+ Add another fee type</button>
          <div className="flex items-center gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Term</label>
              <select value={rows[0]?.term || term} onChange={e => setRows(rows.map(r => ({ ...r, term: e.target.value })))}
                className="px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand bg-surface">
                {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Academic year</label>
              <input value={rows[0]?.academic_year || year} onChange={e => setRows(rows.map(r => ({ ...r, academic_year: e.target.value })))}
                className="px-3 py-2 rounded border border-line text-sm outline-none focus:border-brand" />
            </div>
            <div className="flex items-center gap-2 pt-4">
              <input type="checkbox" id="bulk-mandatory" checked={rows[0]?.is_mandatory ?? true}
                onChange={e => setRows(rows.map(r => ({ ...r, is_mandatory: e.target.checked })))}
                className="w-4 h-4 rounded border-line text-brand focus:ring-brand" />
              <label htmlFor="bulk-mandatory" className="text-sm text-ink">Mandatory</label>
            </div>
          </div>
          {error && <p className="text-xs text-danger">{error}</p>}
          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <button type="button" onClick={onClose} className="text-sm px-4 py-2 rounded border border-line bg-surface hover:bg-surface-2">Cancel</button>
            <button type="submit" disabled={submitting} className="text-sm px-4 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">
              {submitting ? 'Creating…' : `Create ${rows.reduce((sum, r) => sum + Object.values(r.amounts).filter(v => Number(v) > 0).length, 0)} Fees`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
