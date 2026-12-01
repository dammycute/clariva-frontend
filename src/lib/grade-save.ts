import { request } from '@/lib/api';

export interface GradeSaveRow { student: string; [mark: string]: string | number | null }

export type GradeSaveResult =
  | { ok: true; message: string }
  /** Nothing was saved. `rows` is the server's reason for each refused student. */
  | { ok: false; message: string; rows: Record<string, string> };

/** The server's error object arrives as "studentId: reason" lines. */
function refusedRows(error: unknown): Record<string, string> {
  const lines = (error as { fields?: Record<string, string[]> })?.fields?.rows ?? [];
  return Object.fromEntries(lines.map(line => {
    const at = line.indexOf(': ');
    return [line.slice(0, at), line.slice(at + 2)];
  }));
}

/** One request for the whole class. The server saves every row or none. */
export async function saveClassGrades(
  subject: string, term: string, academicYear: string, rows: GradeSaveRow[],
): Promise<GradeSaveResult> {
  if (rows.length === 0) return { ok: true, message: 'No marks were typed, so nothing was saved.' };
  try {
    const done = await request<{ created: number; updated: number }>('POST', '/grades/save_class/', {
      subject, term, academic_year: academicYear, rows,
    });
    const saved = done.created + done.updated;
    return { ok: true, message: saved === 0 ? 'No changes to save.' : `Saved ${saved} grade${saved !== 1 ? 's' : ''}.` };
  } catch (error) {
    const rowsRefused = refusedRows(error);
    const why = Object.keys(rowsRefused).length > 0 ? '' : ` ${error instanceof Error ? error.message : ''}`;
    return {
      ok: false,
      message: `Nothing was saved. Your marks are still on the screen.${why}`,
      rows: rowsRefused,
    };
  }
}
