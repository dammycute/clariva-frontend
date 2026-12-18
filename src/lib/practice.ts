import { request } from '@/lib/api';

/** Past questions practice for tutorial centres (backend apps/practice). */

export type Mode = 'year' | 'topic' | 'mock';

export interface Paper {
  exam: string; exam_name: string; subject: string; questions: number;
  years: { year: number; questions: number }[];
  topics: { topic: string; questions: number }[];
  /** The topics grouped by syllabus section, in syllabus order. */
  sections: { section: string; questions: number; topics: { topic: string; questions: number }[] }[];
  mock: { questions: number; minutes: number };
}

export interface PracticeQuestion {
  id: string; number: number | null; year: number | null; topic: string; text: string;
  /** A reading or gap-fill passage (or a shared instruction) that goes with this question; '' when none. */
  passage?: string;
  options: Record<string, string>; figure: string; your_choice: string | null;
  /** Only there once the server has revealed it (after answering, or after a mock ends). */
  correct?: boolean | null; answer?: string; explanation?: string;
}

export interface Attempt {
  id: string; exam: string; subject: string; mode: Mode; year: number | null; topic: string;
  started_at: string; ends_at: string | null; finished_at: string | null; score: number; total: number;
  questions?: PracticeQuestion[]; answered?: number;
}

export interface ScoreRow { exam: string; subject: string; topic?: string; section?: string; answered: number; right: number; percent: number }

export interface Progress {
  student: { id: string; name: string };
  subjects: ScoreRow[]; topics: ScoreRow[]; weak_topics: ScoreRow[]; recent: Attempt[];
}

export interface BatchSummary { id: string; name: string; students: number; active_this_week: number }

export interface BatchStudent {
  id: string; name: string; admission_no: string | null; answered: number; right: number; percent: number;
  finished: number; last_active: string | null;
}

export interface BatchProgress {
  batch: { id: string; name: string }; students: BatchStudent[]; subjects: ScoreRow[]; weak_topics: ScoreRow[];
}

export const practice = {
  catalog: () => request<Paper[]>('GET', '/practice/catalog/'),
  recent: () => request<Attempt[]>('GET', '/practice/attempts/'),
  start: (body: { exam: string; subject: string; mode: Mode; year?: number; topic?: string; section?: string; count?: number }) =>
    request<Attempt>('POST', '/practice/attempts/', body),
  get: (id: string) => request<Attempt>('GET', `/practice/attempts/${id}/`),
  answer: (id: string, question: string, choice: string) =>
    request<PracticeQuestion | { question: string; your_choice: string }>('POST', `/practice/attempts/${id}/answer/`, { question, choice }),
  finish: (id: string) => request<Attempt>('POST', `/practice/attempts/${id}/finish/`),
  progress: (student?: string) =>
    request<Progress>('GET', `/practice/progress/${student ? `?student=${encodeURIComponent(student)}` : ''}`),
  batches: () => request<BatchSummary[]>('GET', '/practice/batches/'),
  batch: (id: string) => request<BatchProgress>('GET', `/practice/batches/${id}/`),
  report: (question: string, note: string) => request<{ ok: boolean }>('POST', '/practice/reports/', { question, note }),
};

/** A question a centre wrote itself. Only its tutors and admins can read this (it holds the answer). */
export interface OwnQuestion {
  id: string; exam: string; subject: string; year: number | null; number: number | null; topic: string;
  text: string; passage: string; options: Record<string, string>; answer: string; explanation: string;
  status: 'draft' | 'published'; created_at: string; updated_at: string;
}

export type OwnQuestionInput = Omit<OwnQuestion, 'id' | 'created_at' | 'updated_at' | 'number'>;

export const ownQuestions = {
  list: (params: Record<string, string> = {}) =>
    request<{ count: number; results: OwnQuestion[] }>('GET', `/practice/own/?${new URLSearchParams({ page_size: '500', ...params })}`),
  create: (body: OwnQuestionInput) => request<OwnQuestion>('POST', '/practice/own/', body),
  update: (id: string, body: Partial<OwnQuestionInput>) => request<OwnQuestion>('PATCH', `/practice/own/${id}/`, body),
  remove: (id: string) => request<void>('DELETE', `/practice/own/${id}/`),
};

export const MODE_LABELS: Record<Mode, string> = { year: 'By year', topic: 'By topic', mock: 'Timed mock' };

export function attemptTitle(a: Attempt): string {
  const what = a.mode === 'year' ? `${a.year}` : a.mode === 'topic' ? a.topic : 'timed mock';
  return `${a.exam.toUpperCase()} ${a.subject}: ${what}`;
}

/** The shared past-question bank, run by the super admin (backend apps/practice/bank.py). */
export interface BankQuestion {
  id: string; exam: string; subject: string; year: number | null; number: number | null; topic: string;
  text: string; passage: string; options: Record<string, string>; answer: string; explanation: string;
  figure: string; figure_url: string; source: string; status: 'draft' | 'published'; problem: string;
}

export interface BankUploadReport {
  found: number; saved: number; kept_published: number; with_picture: number; pictures_lost: number;
  answer_key: boolean; skipped_no_options: number;
}

export interface BankPaper { exam: string; subject: string; year: number | null; total: number; drafts: number }

export const BANK_SUBJECTS = [
  'Mathematics', 'Further Mathematics', 'English Language', 'Use of English', 'Physics', 'Chemistry', 'Biology',
  'Economics', 'Government', 'Literature in English', 'Geography', 'Commerce', 'Financial Accounting',
  'Christian Religious Studies', 'Islamic Religious Studies', 'Agricultural Science', 'Civic Education',
  'Computer Studies', 'History', 'Yoruba', 'Igbo', 'Hausa', 'French', 'Animal Husbandry', 'Book-keeping',
  'Data Processing', 'Marketing',
];

export const bank = {
  papers: () => request<BankPaper[]>('GET', '/practice/bank/papers/'),
  list: (query: string) => request<{ results: BankQuestion[]; count: number }>('GET', `/practice/bank/?${query}`),
  upload: (form: FormData) => request<BankUploadReport>('POST', '/practice/bank/upload/', form),
  save: (id: string, body: Partial<BankQuestion>) => request<BankQuestion>('PATCH', `/practice/bank/${id}/`, body),
  publish: (id: string) => request<BankQuestion>('POST', `/practice/bank/${id}/publish/`),
  remove: (id: string) => request<null>('DELETE', `/practice/bank/${id}/`),
};
