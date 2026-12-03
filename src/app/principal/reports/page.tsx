'use client';
import { useLevels } from '@/lib/use-levels';
import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { generateSummary, releasedSummary, reportCards } from '@/lib/report-cards';
import { Check, X } from 'lucide-react';
import { useSchoolTerm } from '@/lib/use-school-term';
import { useAsk } from '@/components/ask';

interface GradeEntry { subject: string; scores: Record<string, number>; total: number | null; grade: string | null; }
interface ReportCard { id: string; student: string; student_name: string; class_name: string; term: string; academic_year: string; grades: GradeEntry[]; total_score: number | null; total_possible: number | null; average: number | null; class_rank: number | null; is_released: boolean; }
interface Cls { id: string; name: string; year_group: string | null; }

const TERMS = ['1st Term', '2nd Term', '3rd Term'];

export default function PrincipalReportsPage() {
  const { confirm } = useAsk();
  const levelList = useLevels();
  const YEAR_GROUPS = levelList.names;
  const [clsList, setClsList] = useState<Cls[]>([]);
  const [cards, setCards] = useState<ReportCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [selectedClass, setSelectedClass] = useState('');
  const { term, academicYear, setTerm, setAcademicYear } = useSchoolTerm();


  useEffect(() => { api.classes.list().then(c => setClsList(c as Cls[])); }, []);

  useEffect(() => {
    if (!term || !academicYear) return;
    setLoading(true);
    const params: Record<string, string> = { term, academic_year: academicYear };
    if (selectedClass) params.class_id = selectedClass;
    api.reportCards.list(params).then((r: unknown) => setCards(r as ReportCard[])).catch(() => {}).finally(() => setLoading(false));
  }, [term, academicYear, selectedClass]);

  const period = () => ({ class_id: selectedClass, term, academic_year: academicYear });
  const reload = async () =>
    setCards(await api.reportCards.list(selectedClass ? period() : { term, academic_year: academicYear }) as ReportCard[]);

  /** Runs one action, then shows the real list again. Errors are shown as the server wrote them. */
  async function act(work: () => Promise<string>) {
    if (generating) return;
    setGenerating(true); setNotice(null);
    try {
      setNotice({ ok: true, text: await work() });
      await reload();
    } catch (err: unknown) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : 'That did not work.' });
    } finally { setGenerating(false); }
  }

  function handleGenerate() {
    if (!selectedClass) { setNotice({ ok: false, text: 'Select a class.' }); return; }
    void act(async () => generateSummary(await reportCards.generate(period())));
  }

  function toggleRelease(card: ReportCard) {
    void act(async () => {
      await reportCards.setReleased(card.id, !card.is_released);
      return card.is_released ? 'Report card hidden from the family again.' : 'Report card released to the family.';
    });
  }

  async function releaseAll() {
    if (!selectedClass) { setNotice({ ok: false, text: 'Select a class first.' }); return; }
    if (!(await confirm({ title: 'Release the report cards?', message: 'Every report card of this class for this term will be released. Families will see them.', confirmLabel: 'Release', tone: 'brand' }))) return;
    void act(async () => releasedSummary((await reportCards.releaseClass(period())).released));
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div><h1 className="text-xl font-semibold text-ink">Report Cards</h1><p className="text-xs text-muted mt-0.5">Generate and release termly report cards</p></div>
      </div>

      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <select value={selectedClass} onChange={e => setSelectedClass(e.target.value)} className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          <option value="">Select class</option>
          {YEAR_GROUPS.map(yg => <optgroup key={yg} label={yg}>{clsList.filter(c => c.year_group === yg).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}
        </select>
        <select value={term} onChange={e => setTerm(e.target.value)} className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none">
          {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
        <input value={academicYear} onChange={e => setAcademicYear(e.target.value)} className="text-sm border border-line rounded px-3 py-2 bg-surface outline-none w-[130px]" />
        {selectedClass && (
          <button onClick={handleGenerate} disabled={generating} className="text-sm px-4 py-2 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">
            {generating ? 'Generating…' : 'Generate'}
          </button>
        )}
      </div>

      {notice && <div role={notice.ok ? 'status' : 'alert'} className={`px-4 py-2 rounded text-xs mb-3 ${notice.ok ? 'bg-success/10 text-success' : 'bg-danger-soft text-danger'}`}>{notice.text}</div>}

      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-muted">{cards.length} card(s) · {cards.filter(c => c.is_released).length} released</p>
        {selectedClass && cards.some(c => !c.is_released) && (
          <button onClick={releaseAll} disabled={generating} className="text-sm px-4 py-1.5 rounded bg-brand text-brand-ink hover:opacity-90 disabled:opacity-50">Release all</button>
        )}
      </div>

      <div className="bg-surface border border-line rounded overflow-x-auto">
        {loading ? <div className="p-8 text-center text-sm text-muted">Loading…</div>
        : cards.length === 0 ? <div className="p-8 text-center text-sm text-muted">{selectedClass ? 'No report cards. Generate above.' : 'Select a class.'}</div>
        : <table className="w-full text-xs">
            <thead><tr className="text-xs font-semibold text-muted bg-page">
              <th className="text-left px-4 py-3">Student</th><th className="text-left px-4 py-3">Class</th><th className="text-right px-4 py-3">Average</th>
              <th className="text-right px-4 py-3">Position in class</th><th className="text-center px-4 py-3">Released</th><th className="text-left px-4 py-3">Actions</th>
            </tr></thead>
            <tbody>{cards.map(c => (
              <tr key={c.id} className="hover:bg-page border-t border-line">
                <td className="px-4 py-3 font-semibold">{c.student_name}</td>
                <td className="px-4 py-3 text-muted">{c.class_name}</td>
                <td className="px-4 py-3 text-right font-semibold">{c.average != null ? `${c.average}%` : '-'}</td>
                <td className="px-4 py-3 text-right">{c.class_rank || '-'}</td>
                <td className="px-4 py-3 text-center">{c.is_released ? <span className="text-brand font-semibold inline-flex" aria-hidden="true"><Check size={16} /></span> : <span className="text-danger inline-flex" aria-hidden="true"><X size={16} /></span>}</td>
                <td className="px-4 py-3">
                  <button onClick={() => toggleRelease(c)} className={`text-xs hover:underline mr-2 ${c.is_released ? 'text-danger' : 'text-brand'}`}>
                    {c.is_released ? 'Hide from families' : 'Release'}
                  </button>
                </td>
              </tr>
            ))}</tbody>
          </table>}
      </div>
    </div>
  );
}
