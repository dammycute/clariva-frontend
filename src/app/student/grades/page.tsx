'use client';

import { useState, useEffect } from 'react';
import { api, portal, type PortalReportCards } from '@/lib/api';
import { ReportCardView } from '@/components/report-card-view';

interface Grade {
  subject_name?: string;
  ca1: number | null; ca2: number | null; assignment: number | null; exam: number | null;
  total: number | null; grade: string | null;
  term: string; academic_year: string;
}

const COLUMNS: { key: keyof Grade; label: string }[] = [
  { key: 'ca1', label: 'CA 1' },
  { key: 'ca2', label: 'CA 2' },
  { key: 'assignment', label: 'Assignment' },
  { key: 'exam', label: 'Exam' },
];

const show = (value: number | null | undefined) => (value == null ? '-' : value);

export default function StudentGradesPage() {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cards, setCards] = useState<PortalReportCards | null>(null);
  const [cardsFailed, setCardsFailed] = useState(false);

  useEffect(() => {
    api.grades.list()
      .then(d => setGrades(Array.isArray(d) ? d as Grade[] : []))
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load your grades.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { portal.reportCards().then(setCards).catch(() => setCardsFailed(true)); }, []);

  if (loading) return <div className="text-sm text-muted p-8">Loading grades…</div>;

  return (
    <div>
      <h1 className="text-xl font-semibold text-ink mb-1">My Grades</h1>
      <p className="text-xs text-muted mb-5">Your performance across all subjects</p>

      <h2 className="text-base font-semibold text-ink mb-2">Report cards</h2>
      <div className="mb-8">
        {cardsFailed ? <p role="alert" className="text-sm text-danger">We could not load your report cards. Refresh the page to try again.</p>
          : cards ? <ReportCardView data={cards} /> : <p role="status" className="text-sm text-muted">Loading report cards…</p>}
      </div>

      <h2 className="text-base font-semibold text-ink mb-2">Marks so far</h2>

      {error ? (
        <div className="bg-danger-soft border border-danger/30 text-danger rounded p-6 text-center text-sm">{error}</div>
      ) : grades.length === 0 ? (
        <div className="bg-surface border border-line rounded p-8 text-center text-sm text-muted">No grades recorded yet.</div>
      ) : (
        <div className="bg-surface border border-line rounded overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-xs font-semibold text-muted bg-page">
                <th className="text-left px-4 py-3">Subject</th>
                {COLUMNS.map(col => (
                  <th key={col.key} className="text-center px-4 py-3">{col.label}</th>
                ))}
                <th className="text-center px-4 py-3">Total</th>
                <th className="text-center px-4 py-3">Grade</th>
                <th className="text-center px-4 py-3">Term</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g, i) => (
                <tr key={i} className="hover:bg-page border-t border-line">
                  <td className="px-4 py-3 font-semibold">{g.subject_name || '-'}</td>
                  {COLUMNS.map(col => (
                    <td key={col.key} className="px-4 py-3 text-center">{show(g[col.key] as number | null)}</td>
                  ))}
                  <td className="px-4 py-3 text-center font-semibold">{show(g.total)}</td>
                  <td className="px-4 py-3 text-center">{g.grade || '-'}</td>
                  <td className="px-4 py-3 text-center text-muted">{g.term || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
