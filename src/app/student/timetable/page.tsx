'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { downloadTimetablePdf } from '@/lib/timetable-pdf';

interface Slot { id: string; day: string; period: number; start_time: string; end_time: string; subject_name?: string; teacher_name?: string; room: string | null; }
interface TT { id: string; class_name?: string; term: string; academic_year: string; is_published: boolean; slots: Slot[]; }

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8];

export default function StudentTimetablePage() {
  const [tt, setTt] = useState<TT | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [stu] = await Promise.all([api.students.list()]);
        const students = Array.isArray(stu) ? stu as Array<{ class_group?: string }> : [];
        const classId = students[0]?.class_group;
        if (classId) {
          const data = await api.timetables.list({ class_id: classId });
          const list = Array.isArray(data) ? data as TT[] : [];
          setTt(list[0] || null);
        }
      } catch { /* */ }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <div className="text-sm text-muted p-8">Loading timetable…</div>;

  return (
    <div>
      <h1 className="text-xl font-semibold text-ink mb-1">My Timetable</h1>
      <p className="text-xs text-muted mb-3">{tt ? `${tt.class_name || ''} · ${tt.term} ${tt.academic_year}` : ''}</p>
      {tt && (
        <button className="text-sm px-3 py-2 mb-4 rounded border border-line bg-surface text-ink hover:bg-surface-2"
          onClick={() => downloadTimetablePdf({
            title: `Timetable${tt.class_name ? `: ${tt.class_name}` : ''}`, subtitle: `${tt.term} ${tt.academic_year}`, days: DAYS,
            periods: PERIODS.map(p => {
              const any = tt.slots.find(s => s.period === p);
              return { label: String(p), time: any ? `${any.start_time.slice(0, 5)}\u2013${any.end_time.slice(0, 5)}` : undefined };
            }),
            cell: (d, p) => {
              const s = tt.slots.find(x => x.day === DAYS[d] && x.period === p);
              return s ? { subject: s.subject_name || '', teacher: s.teacher_name || undefined, room: s.room || undefined } : undefined;
            },
            filename: `my-timetable-${tt.term}-${tt.academic_year}.pdf`.replace(/[\s/]+/g, '-'),
          })}>
          Download PDF
        </button>
      )}

      {!tt ? (
        <div className="bg-surface border border-line rounded p-8 text-center text-sm text-muted">No timetable published for your class.</div>
      ) : (
        <div className="bg-surface border border-line rounded overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-page">
                <th className="px-3 py-2.5 text-xs font-semibold text-muted text-left w-20">Period</th>
                {DAYS.map(d => <th key={d} className="px-3 py-2.5 text-xs font-semibold text-muted text-center">{d}</th>)}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map(p => (
                <tr key={p} className="border-t border-line">
                  <td className="px-3 py-2.5 font-semibold text-ink">{p}</td>
                  {DAYS.map(d => {
                    const slot = tt.slots.find(s => s.day === d && s.period === p);
                    return (
                      <td key={d} className={`px-3 py-2.5 text-center ${slot ? 'bg-brand-soft' : 'bg-page'}`}>
                        {slot ? (
                          <div>
                            <div className="font-semibold text-ink">{slot.subject_name || '-'}</div>
                            <div className="text-xs text-muted">{slot.teacher_name || ''}{slot.room ? ` · ${slot.room}` : ''}</div>
                          </div>
                        ) : (
                          <span className="text-line">-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
