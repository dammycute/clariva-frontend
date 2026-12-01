import { request } from '@/lib/api';

export interface GenerateResult {
  generated: number;
  skipped_details?: { student: string; reason: string }[];
}

export interface ClassPeriod {
  class_id: string;
  term: string;
  academic_year: string;
}

export const reportCards = {
  generate: (period: ClassPeriod) =>
    request<GenerateResult>('POST', '/results/report-cards/generate/', { ...period }),
  setReleased: (id: string, released: boolean) =>
    request('POST', `/results/report-cards/${id}/${released ? 'release' : 'unrelease'}/`),
  /** All of the class or none, so the count shown is what really happened. */
  releaseClass: (period: ClassPeriod) =>
    request<{ released: number }>('POST', '/results/report-cards/release_class/', { ...period }),
};

const cards = (n: number) => `${n} report card${n === 1 ? '' : 's'}`;

/** What happened, including why anyone was left out (grouped by reason). */
export function generateSummary(result: GenerateResult): string {
  const reasons = new Map<string, string[]>();
  for (const { student, reason } of result.skipped_details || []) {
    reasons.set(reason, [...(reasons.get(reason) || []), student]);
  }
  const left = [...reasons].map(([reason, names]) => {
    const shown = names.slice(0, 5).join(', ');
    const more = names.length > 5 ? ` and ${names.length - 5} more` : '';
    return `${reason} ${shown}${more}.`;
  });
  return [`Generated ${cards(result.generated)}.`, ...(left.length ? ['Left out:', ...left] : [])].join(' ');
}

export const releasedSummary = (n: number) =>
  n === 0 ? 'Nothing new to release.' : `Released ${cards(n)}. Families can see them now.`;
