'use client';

import { type PortalReportCards } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { generateReportCardPDF, gradeKeyText } from '@/lib/report-card-pdf';

const COLUMNS = [['ca1', 'CA 1'], ['ca2', 'CA 2'], ['assignment', 'Assignment'], ['exam', 'Exam']] as const;
const show = (value: number | null | undefined) => (value == null ? '-' : value);

/** Released report cards, newest first, each with a PDF to keep. Only what the school has released is ever sent. */
export function ReportCardView({ data }: { data: PortalReportCards }) {
  if (data.cards.length === 0) {
    return <p className="text-sm text-muted border-t border-line pt-5">No report cards have been released yet. The school will release them when they are ready.</p>;
  }
  return (
    <div className="space-y-8">
      {data.cards.map(card => {
        const key = gradeKeyText(card.grading_key);
        return (
          <section key={card.id} aria-label={`${card.term} ${card.academic_year}`}>
            <div className="flex items-end justify-between gap-3 flex-wrap mb-2">
              <h2 className="text-base font-semibold text-ink">{card.term}, {card.academic_year}</h2>
              <Button variant="secondary" className="h-10 px-3" onClick={() => generateReportCardPDF(data.student, data.school, card)}>
                Download PDF
              </Button>
            </div>
            <div className="overflow-x-auto border border-line rounded bg-surface">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs font-semibold text-muted bg-page">
                    <th className="text-left px-3 py-2">Subject</th>
                    {COLUMNS.map(([k, label]) => <th key={k} className="text-center px-3 py-2">{label}</th>)}
                    <th className="text-center px-3 py-2">Total</th>
                    <th className="text-center px-3 py-2">Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {card.grades.map(g => (
                    <tr key={g.subject} className="border-t border-line">
                      <td className="px-3 py-2 font-medium text-ink">{g.subject}</td>
                      {COLUMNS.map(([k]) => <td key={k} className="px-3 py-2 text-center tabular-nums">{show(g.scores?.[k])}</td>)}
                      <td className="px-3 py-2 text-center font-semibold tabular-nums">{show(g.total)}</td>
                      <td className="px-3 py-2 text-center">{g.grade || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[13px] text-muted mt-2">
              Total {show(card.total_score)} of {show(card.total_possible)} · Average {card.average != null ? `${card.average}%` : '-'}
              {card.class_rank != null ? ` · Position ${card.class_rank}` : ''}
            </p>
            {key && <p className="text-xs text-muted mt-0.5">Grade key: {key}</p>}
          </section>
        );
      })}
    </div>
  );
}
