'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { practice, type Paper } from '@/lib/practice';
import { Button } from '@/components/ui/button';
import { Panel } from '@/components/ui/summary';

const field = 'w-full h-11 px-3 rounded border border-line bg-surface text-sm text-ink outline-none focus:border-brand';

/**
 * Tutorial centres: fill a CBT from the past-questions bank, with each question's explanation.
 * A whole year's paper comes in order; a topic or "any topic" gives a random pick.
 */
export function BankPicker({ examId, jamb, onAdded }: { examId: string; jamb: boolean; onAdded: () => void }) {
  const [papers, setPapers] = useState<Paper[] | null>(null);
  const [paper, setPaper] = useState('');
  const [year, setYear] = useState('');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState('40');
  const [section, setSection] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { practice.catalog().then(setPapers).catch(() => setPapers([])); }, []);

  const chosen = papers?.find(p => `${p.exam}|${p.subject}` === paper);

  async function add() {
    if (!chosen) return;
    setBusy(true);
    try {
      const res = await api.exams.addFromBank(examId, {
        exam: chosen.exam, subject: chosen.subject, count: parseInt(count, 10) || 40,
        ...(year ? { year: parseInt(year, 10) } : topic ? { topic } : {}),
        ...(jamb ? { section: section.trim() || chosen.subject } : {}),
      });
      toast.success(`${res.added} question${res.added === 1 ? '' : 's'} added${res.skipped ? `; ${res.skipped} were already in this exam` : ''}.`);
      onAdded();
    } catch { /* shown */ }
    finally { setBusy(false); }
  }

  if (papers === null) return null;
  return (
    <Panel title="Add past questions">
      <div className="p-4 space-y-3">
        {papers.length === 0 ? <p className="text-sm text-muted">No past questions are available yet.</p> : (
          <>
            <div>
              <label htmlFor="bank-paper" className="block text-sm font-medium text-ink mb-1.5">Subject</label>
              <select id="bank-paper" value={paper} className={field}
                onChange={e => { setPaper(e.target.value); setYear(''); setTopic(''); setSection(e.target.value.split('|')[1] || ''); }}>
                <option value="">Choose a subject</option>
                {papers.map(p => (
                  <option key={`${p.exam}|${p.subject}`} value={`${p.exam}|${p.subject}`}>{p.exam_name} {p.subject} ({p.questions} questions)</option>
                ))}
              </select>
            </div>
            {chosen && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bank-year" className="block text-sm font-medium text-ink mb-1.5">Year</label>
                    <select id="bank-year" value={year} className={field} onChange={e => { setYear(e.target.value); setTopic(''); }}>
                      <option value="">Any year</option>
                      {chosen.years.map(y => <option key={y.year} value={y.year}>{y.year} ({y.questions})</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bank-topic" className="block text-sm font-medium text-ink mb-1.5">Topic</label>
                    <select id="bank-topic" value={topic} className={field} disabled={Boolean(year)} onChange={e => setTopic(e.target.value)}>
                      <option value="">Any topic</option>
                      {chosen.topics.map(t => <option key={t.topic} value={t.topic}>{t.topic} ({t.questions})</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bank-count" className="block text-sm font-medium text-ink mb-1.5">How many</label>
                    <input id="bank-count" type="number" min={1} max={200} value={count} onChange={e => setCount(e.target.value)} className={field} />
                  </div>
                  {jamb && (
                    <div>
                      <label htmlFor="bank-section" className="block text-sm font-medium text-ink mb-1.5">Subject name in the mock</label>
                      <input id="bank-section" value={section} onChange={e => setSection(e.target.value)} className={field} />
                    </div>
                  )}
                </div>
                <p className="text-[13px] text-muted">
                  {year ? 'The questions of that year come in paper order.' : 'Questions are picked at random.'} Each one keeps its explanation.
                </p>
              </>
            )}
            <Button variant="secondary" onClick={add} disabled={!chosen || busy}>{busy ? 'Adding…' : 'Add questions'}</Button>
          </>
        )}
      </div>
    </Panel>
  );
}
