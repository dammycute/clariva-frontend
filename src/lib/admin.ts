import { request } from '@/lib/api';
import type { School } from '@/types/school';

/** A school as the console sees it: the shared School type plus its billing fields. */
export type AdminSchool = School & {
  trial_ends_at: string | null;
  single_device_students?: boolean;
  paid_blocks?: number;
  access_until?: string | null;
  declared_students?: number;
};

export const PLANS = ['trial', 'basic', 'standard', 'premium'] as const;
export const TERMS = ['1st Term', '2nd Term', '3rd Term'] as const;

/** Onboarding gives every school 30 days; older rows have no `trial_ends_at`, so we fall back to created_at. */
export const TRIAL_DAYS = 30;

export const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

export const shortDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const dateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

export type Tone = 'success' | 'warning' | 'danger' | 'muted';

export const TONE_CLASS: Record<Tone, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-danger-soft text-danger',
  muted: 'bg-surface-2 text-muted',
};

/** Where a school stands on paying, from the same fields the API returns. */
export function trialState(
  school: Pick<AdminSchool, 'status' | 'created_at' | 'trial_ends_at'> & { access_until?: string | null },
): { label: string; tone: Tone; daysLeft: number | null } {
  if (school.status === 'suspended') return { label: 'Suspended', tone: 'danger', daysLeft: null };
  if (school.status === 'pending') return { label: 'Awaiting payment', tone: 'danger', daysLeft: null };
  if (school.access_until) {
    const daysLeft = Math.ceil((new Date(school.access_until).getTime() - Date.now()) / 86_400_000);
    if (daysLeft < 0) return { label: `Lapsed ${shortDate(school.access_until)}`, tone: 'danger', daysLeft };
    if (daysLeft <= 21) return { label: `${daysLeft} days to pay`, tone: 'warning', daysLeft };
    return { label: `Paid to ${shortDate(school.access_until)}`, tone: 'success', daysLeft };
  }
  const end = school.trial_ends_at
    ? new Date(school.trial_ends_at)
    : new Date(new Date(school.created_at).getTime() + TRIAL_DAYS * 86_400_000);
  const daysLeft = Math.ceil((end.getTime() - Date.now()) / 86_400_000);
  if (daysLeft < 0) return { label: `Trial ended ${shortDate(end.toISOString())}`, tone: 'danger', daysLeft };
  if (daysLeft === 0) return { label: 'Trial ends today', tone: 'warning', daysLeft };
  if (daysLeft <= 7) return { label: `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`, tone: 'warning', daysLeft };
  return { label: `Ends ${shortDate(end.toISOString())}`, tone: 'muted', daysLeft };
}

/** Every page of a list endpoint, so a console table is never cut off at the first page. */
export async function listAll<T>(path: string, maxPages = 20): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const data = await request<{ results?: T[]; next?: string | null } | T[]>(
      'GET',
      `${path}${sep}page_size=500&page=${page}`,
    );
    const rows = Array.isArray(data) ? data : data.results ?? [];
    all.push(...rows);
    if (Array.isArray(data) || !data.next) break;
  }
  return all;
}

/** The server refuses anything shorter. */
export const BACKUP_MIN_PASSPHRASE = 12;

/** How often to ask whether a background backup is ready, and when to stop asking. Tests shorten these. */
export const backupTiming = { pollMs: 2000, giveUpMs: 5 * 60 * 1000 };

function saveAs(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
}

/**
 * Download one school's encrypted backup. The passphrase is sent in the body, never in the
 * URL, and is needed again to open the file. Only the platform admin names a school.
 *
 * The server answers in one of two ways. Either the file itself (small setups with no file
 * storage), or a backup id: the file is then made in the background, so we ask how it is going
 * until a short-lived link is ready, and open that.
 */
export async function downloadBackup(filename: string, passphrase: string, schoolId?: string): Promise<void> {
  const data = await request<Record<string, unknown>>('POST', '/schools/backup/', {
    passphrase,
    ...(schoolId ? { school_id: schoolId } : {}),
  });
  if (typeof data.id !== 'string') {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    saveAs(url, filename);
    URL.revokeObjectURL(url);
    return;
  }
  const query = `id=${encodeURIComponent(data.id)}${schoolId ? `&school_id=${encodeURIComponent(schoolId)}` : ''}`;
  const started = Date.now();
  for (;;) {
    await new Promise(resolve => setTimeout(resolve, backupTiming.pollMs));
    const state = await request<{ status: string; url?: string; reason?: string }>('GET', `/schools/backup-status/?${query}`);
    if (state.status === 'done' && state.url) {
      saveAs(state.url, filename);
      return;
    }
    if (state.status === 'failed') {
      throw new Error('The backup could not be made. Please try again, and tell us if it keeps failing.');
    }
    if (Date.now() - started > backupTiming.giveUpMs) {
      throw new Error('The backup is taking longer than usual. Please try again in a few minutes.');
    }
  }
}
