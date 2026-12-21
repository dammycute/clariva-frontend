import toast from 'react-hot-toast';
import { clearAllAttempts } from '@/lib/exam-store';
import { activity } from '@/lib/activity';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
/** Clarriva's address as a hub types it when pairing (the API address without /api). */
export const CLOUD_ADDRESS = API_BASE.replace(/\/api\/?$/, '');

/** "Please wait about 2 minutes" from a Retry-After header (seconds), or a general wait. */
export function waitMessage(retryAfter: string | null): string {
  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    const minutes = Math.ceil(seconds / 60);
    return `Too many tries. Please wait about ${minutes} minute${minutes === 1 ? '' : 's'}, then try again.`;
  }
  return 'Too many tries. Please wait a few minutes, then try again.';
}

export class ApiError extends Error {
  status: number;
  fields: Record<string, string[]>;
  /** The server's short name for the problem, such as `unusual_gap`. */
  code?: string;
  constructor(message: string, status: number, fields: Record<string, string[]> = {}, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
    this.code = code;
  }
}

const FIELD_LABELS: Record<string, string> = {
  username: 'Username',
  email: 'Email',
  user_email: 'Email',
  user_phone: 'Phone',
  phone: 'Phone',
  first_name: 'First name',
  last_name: 'Last name',
  staff_role: 'Role',
  role: 'Role',
  qualification: 'Qualification',
  date_joined: 'Date joined',
  subjects: 'Subjects',
  school: 'School',
  password: 'Password',
  name: 'Name',
  csv: 'CSV file',
};

function toMessages(val: unknown): string[] {
  if (val == null) return [];
  if (typeof val === 'string') return [val];
  if (Array.isArray(val)) return val.flatMap(v => toMessages(v));
  if (typeof val === 'object') {
    return Object.entries(val as Record<string, unknown>).flatMap(([k, v]) =>
      toMessages(v).map(m => `${k}: ${m}`),
    );
  }
  return [String(val)];
}

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  // Read from cookie only — no localStorage for access tokens
  const match = document.cookie.match(/(?:^|;\s*)access_token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function setCookie(name: string, value: string) {
  // Secure flags: HttpOnly cannot be set from JS, but server should set it.
  // SameSite=Strict prevents CSRF. Secure requires HTTPS in production.
  const isSecure = window.location.protocol === 'https:';
  document.cookie = `${name}=${value}; path=/; max-age=${2 * 60 * 60}; SameSite=Strict${isSecure ? '; Secure' : ''}`;
}
function deleteCookie(name: string) {
  document.cookie = `${name}=; path=/; max-age=0`;
}
function setTokens(access: string, _refresh: string, role?: string) {
  setCookie('access_token', access);
  // Store refresh token in sessionStorage (not localStorage) for tab isolation
  sessionStorage.setItem('refresh_token', _refresh);
  if (role) sessionStorage.setItem('user_role', role);
}
/** A random id for this browser. It lets the server tell "same device signing in again" from "another device". */
function getDeviceId(): string {
  try {
    let id = localStorage.getItem('device-id');
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`).slice(0, 64);
      localStorage.setItem('device-id', id);
    }
    return id;
  } catch { return ''; }
}

const REPLACED_MESSAGE = 'You were signed out because your account was opened on another device.';

async function isSessionReplaced(res: Response): Promise<boolean> {
  try { return (await res.clone().json()).code === 'session_replaced'; } catch { return false; }
}

/** This student signed in somewhere else. Drop this device's sign-in and say why on the login page. */
function sessionReplaced() {
  const role = sessionStorage.getItem('user_role');
  clearTokens();
  if (typeof window !== 'undefined') {
    const login = role === 'super_admin' ? '/admin/login' : '/login';
    window.location.assign(`${login}?reason=session_replaced`);
  }
}

function clearTokens() {
  sessionStorage.removeItem('refresh_token');
  sessionStorage.removeItem('user_role');
  deleteCookie('access_token');
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = _refreshToken();
  try { return await refreshPromise; } finally { refreshPromise = null; }
}

async function _refreshToken(): Promise<string | null> {
  const refresh = sessionStorage.getItem('refresh_token');
  if (!refresh) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) {
      if (res.status === 401 && await isSessionReplaced(res)) sessionReplaced();
      else clearTokens();
      return null;
    }
    const data = await res.json();
    setCookie('access_token', data.access);
    sessionStorage.setItem('refresh_token', data.refresh);
    return data.access;
  } catch {
    // No connection is not the same as a bad token. Keep the session so a student who drops
    // offline in the middle of an exam is not logged out.
    return null;
  }
}

async function hasCode(res: Response, code: string): Promise<boolean> {
  try { return (await res.clone().json()).code === code; } catch { return false; }
}

/** The server allows nothing else until a generated password has been replaced. */
function goToPasswordChange() {
  if (typeof window === 'undefined') return;
  const target = sessionStorage.getItem('user_role') === 'super_admin' ? '/admin/account' : '/change-password';
  if (window.location.pathname !== target) window.location.assign(target);
}

/**
 * Roles that can open the billing page. Everyone else gets the plain lapsed page. The principal
 * is not listed: the route guard keeps principals out of /dashboard, which would loop.
 */
export const BILLING_ROLES = ['school_admin', 'admin_officer'];

/**
 * 402 means the school has to pay before it can go on. Admins are sent to the billing page;
 * teachers and students to a plain page that tells them to speak to their administrator.
 * Never redirects from inside the billing calls themselves, or the page could not show why.
 */
function handleBillingBlock(path: string) {
  if (typeof window === 'undefined') return;
  if (path.includes('/billing/')) return;
  // The school chose "Skip for now": locked pages explain themselves, so never jump away (no loop).
  if (sessionStorage.getItem('pay_skipped') === '1') return;
  const role = sessionStorage.getItem('user_role') || '';
  const target = BILLING_ROLES.includes(role) ? '/dashboard/billing' : '/lapsed';
  if (window.location.pathname.startsWith(target)) return;
  window.location.assign(target);
}

/** Sends one request: renews an expired sign-in, shows the error and throws when it fails. */
/** Sent on `window` after a change to staff or to one's own account, so the sidebar can show the new name. */
export const PROFILE_CHANGED = 'clarriva:profile-changed';

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const end = activity.begin(method, path);      // the shared working box counts this request
  try {
    const res = await sendNow(method, path, body);
    // A change to a person (staff, or one's own account) may be the name shown in the sidebar.
    if (method !== 'GET' && /^\/(staff|auth\/me)\//.test(path) && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(PROFILE_CHANGED));
    }
    return res;
  } finally { end(); }
}

async function sendNow(method: string, path: string, body?: unknown): Promise<Response> {
  const isFormData = body instanceof FormData;
  const headers: Record<string, string> = {};
  if (!isFormData) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const fetchOpts: RequestInit = { method, headers };
  if (body !== undefined) {
    fetchOpts.body = isFormData ? body : JSON.stringify(body);
  }

  let res = await fetch(`${API_BASE}${path}`, fetchOpts);

  if (res.status === 401) {
    if (await isSessionReplaced(res)) {
      sessionReplaced();
      throw new ApiError(REPLACED_MESSAGE, 401);
    }
    const newToken = await refreshToken();
    if (newToken) {
      headers['Authorization'] = `Bearer ${newToken}`;
      res = await fetch(`${API_BASE}${path}`, { ...fetchOpts, headers });
    }
  }

  if (res.status === 402) handleBillingBlock(path);
  const mustChange = res.status === 403 && await hasCode(res, 'password_change_required');
  if (mustChange) goToPasswordChange();

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    const fields: Record<string, string[]> = {};
    let fallback = '';
    let code: string | undefined;
    for (const [key, val] of Object.entries(err as Record<string, unknown>)) {
      const msgs = toMessages(val);
      if (key === 'detail' || key === 'error') {
        fallback = msgs.join(' ');
        continue;
      }
      if (key === 'code') {          // a name for the program, not a message for the person
        code = msgs[0];
        continue;
      }
      if (key === 'non_field_errors') {
        fallback = fallback || msgs.join(' ');
        continue;
      }
      if (msgs.length) fields[key] = msgs;
    }
    const shown = Object.entries(fields)
      .slice(0, 3)
      .map(([k, v]) => `${FIELD_LABELS[k] || k}: ${v[0]}`);
    const extra = Object.keys(fields).length - shown.length;
    let msg = shown.join(' · ');
    if (extra > 0) msg += ` (+${extra} more)`;
    if (!msg) msg = fallback || 'Request failed';
    // The server's own wording for a rate limit is technical ("throttled"). Say it plainly.
    if (res.status === 429) msg = waitMessage(res.headers.get('Retry-After'));
    // A 402 or a forced password change is already redirecting; a toast on top of that is noise.
    if (res.status !== 402 && !mustChange) toast.error(msg);
    throw new ApiError(msg, res.status, fields, code);
  }
  return res;
}

async function request<T = unknown>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await send(method, path, body);
  if (res.status === 204) return undefined as T;
  return res.json();
}

export { request, setTokens };

export const auth = {
  async login(email: string, password: string, school?: string) {
    const data = await request<{ access: string; refresh: string; role?: string }>('POST', '/auth/login/', {
      email, password, device_id: getDeviceId(), ...(school ? { school } : {}),
    });
    setTokens(data.access, data.refresh, data.role);
    return data;
  },
  async studentLogin(studentId: string, password: string, school?: string) {
    const data = await request<{ access: string; refresh: string; role?: string }>('POST', '/auth/student-login/', { student_id: studentId, password, device_id: getDeviceId(), ...(school ? { school } : {}) });
    setTokens(data.access, data.refresh, data.role);
    return data;
  },
  async onboard(payload: Record<string, unknown>) {
    const data = await request<{ user: Record<string, unknown>; access: string; refresh: string }>('POST', '/auth/onboard/', payload);
    setTokens(data.access, data.refresh, 'school_admin');
    return data;
  },
  async adminCreateUser(payload: Record<string, unknown>) {
    return request<Record<string, unknown>>('POST', '/auth/admin/create-user/', payload);
  },
  async me() {
    return request<{
      id: number; email: string; first_name: string; last_name: string; phone: string | null;
      role: string; school_id: number | null; must_change_password?: boolean; walkthrough_done?: boolean | null; is_centre?: boolean;
    }>('GET', '/auth/me/');
  },
  async finishWalkthrough() {
    return request('PATCH', '/auth/me/', { walkthrough_done: true });
  },
  async changePassword(currentPassword: string, newPassword: string) {
    return request<{ detail: string }>('POST', '/auth/change-password/', {
      current_password: currentPassword,
      new_password: newPassword,
    });
  },
  /** Super admin makes another admin from an email. The details are emailed, and come back once. */
  async generateAdminLogin(payload: { email: string; first_name?: string; last_name?: string }) {
    return request<{ email: string; emailed: boolean; link?: string; user: Record<string, unknown> }>(
      'POST', '/auth/admin/generate-login/', payload,
    );
  },
  /** Staff sign in with a code sent to a confirmed phone. The answer is the same for every number. */
  phoneLoginSend: (phone: string) => request<{ detail: string }>('POST', '/auth/phone-login/send-code/', { phone }),
  async phoneLoginVerify(phone: string, code: string) {
    const data = await request<{ access: string; refresh: string; role?: string }>(
      'POST', '/auth/phone-login/verify/', { phone, code, device_id: getDeviceId() },
    );
    setTokens(data.access, data.refresh, data.role);
    return data;
  },
  /** Forgotten password: a code goes to the email (if it is a staff email), then a new password. */
  resetRequest: (email: string) => request<{ detail: string }>('POST', '/auth/password-reset/request/', { email }),
  resetConfirm: (email: string, code: string, password: string) =>
    request<{ detail: string }>('POST', '/auth/password-reset/confirm/', { email, code, password }),
  /** A single-use link from an invitation email. */
  setPasswordCheck: (token: string) =>
    request<{ valid: boolean; first_name: string; email: string }>('POST', '/auth/set-password/check/', { token }),
  setPassword: (token: string, password: string) =>
    request<{ detail: string; email: string }>('POST', '/auth/set-password/', { token, password }),
  /** Confirm the phone number or the email on your own account. */
  phoneSendCode: (phone: string) => request<{ detail: string }>('POST', '/auth/phone/send-code/', { phone }),
  phoneVerify: (phone: string, code: string) =>
    request<{ verified: boolean; phone: string }>('POST', '/auth/phone/verify/', { phone, code }),
  /** A student or parent adds, changes or removes their own email ('' removes it). */
  emailSet: (email: string) => request<{ email: string }>('POST', '/auth/email/set/', { email }),
  emailSendCode: () => request<{ detail: string }>('POST', '/auth/email/send-code/', {}),
  emailVerify: (code: string) => request<{ verified: boolean }>('POST', '/auth/email/verify/', { code }),
  /** Stop one kind of optional email, from the link inside it. */
  unsubscribe: (token: string) => request<{ detail?: string }>('POST', '/messaging/unsubscribe/', { token }),
  logout() {
    const refresh = typeof window !== 'undefined' ? sessionStorage.getItem('refresh_token') : null;
    // Best-effort server-side revoke; local state is cleared regardless.
    if (refresh) void request('POST', '/auth/logout/', { refresh }).catch(() => undefined);
    // This device stops getting the signed-out person's alerts (the address is read now, before the sign-in goes).
    let device: string | null = null;
    try { device = localStorage.getItem('push-endpoint'); } catch { /* nothing saved */ }
    if (device) void portal.pushUnsubscribe(device).catch(() => undefined);
    clearTokens();
    try { sessionStorage.removeItem('pay_skipped'); } catch { /* nothing to clear */ }
    clearAllAttempts();   // do not leave a student's exam copy on a shared computer
    try { localStorage.removeItem('portal-last-user'); } catch { /* nothing to clear */ }
  },
  getToken,
  getRole: () => typeof window !== 'undefined' ? sessionStorage.getItem('user_role') : null,
};

function unwrap<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && 'results' in (data as Record<string, unknown>)) {
    return (data as { results: T[] }).results;
  }
  return [];
}

/** A level (year group) a school teaches. `name` is what classes, subjects and fees store. */
export interface Level {
  id: string; name: string; order: number; is_active: boolean; in_use: boolean;
  section: 'early_years' | 'primary' | 'junior_secondary' | 'senior_secondary';
  next_level: string | null; next_level_name: string | null;
}

/** A named set of subjects for a year group, such as Science in SS1. */
export interface SubjectGroup { id: string; name: string; year_group: string; subjects: string[]; }

/** The marks and grade letters used for one section or year group. */
export interface GradingScale {
  section: Level['section'] | null;
  is_custom: boolean;
  components: { key: string; label: string; max: number; enabled: boolean }[];
  grade_boundaries: { name: string; min_pct: number }[];
  total_possible: number;
}

function createApi<T = unknown>(basePath: string) {
  const id = (p: string) => `${basePath}${p}/`.replace('//', '/');
  return {
    // The server sends results in pages. Read every page so lists are never cut off at the first one.
    list: async (params?: Record<string, string>) => {
      const get = (page: number) => request<unknown>(
        'GET', `${basePath}?${new URLSearchParams({ page_size: '500', ...params, page: String(page) })}`);
      const nextOf = (data: unknown) => (data && typeof data === 'object' ? (data as { next?: string | null }).next : null);
      const first = await get(1);
      const all: T[] = unwrap<T>(first);
      if (!nextOf(first)) return all;
      // The first page says how many rows there are, so the other pages are asked for together, not one after another.
      const count = (first as { count?: number }).count;
      const pages = typeof count === 'number' && all.length > 0 ? Math.min(100, Math.ceil(count / all.length)) : 0;
      if (pages > 1) {
        const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => get(i + 2)));
        for (const data of rest) all.push(...unwrap<T>(data));
        return all;
      }
      for (let page = 2; page <= 100; page++) {          // no count: follow the pages one by one
        const data = await get(page);
        all.push(...unwrap<T>(data));
        if (!nextOf(data)) break;
      }
      return all;
    },
    /** Only the first rows, one request. For a "recent" list, not the whole collection. */
    firstPage: async (size: number, params?: Record<string, string>) =>
      unwrap<T>(await request<unknown>('GET', `${basePath}?${new URLSearchParams({ ...params, page_size: String(size), page: '1' })}`)),
    /** How many rows match, without loading them. */
    count: async (params?: Record<string, string>) => {
      const data = await request<unknown>('GET', `${basePath}?${new URLSearchParams({ ...params, page_size: '1', page: '1' })}`);
      const count = data && typeof data === 'object' ? (data as { count?: number }).count : undefined;
      return typeof count === 'number' ? count : unwrap<T>(data).length;
    },
    get: (pk: number | string) => request<T>('GET', id(`${pk}`)),
    create: (data: Partial<T>) => request<T>('POST', basePath, data),
    update: (pk: number | string, data: Partial<T>) => request<T>('PATCH', id(`${pk}`), data),
    patch: (pk: number | string, data: Partial<T>) => request<T>('PATCH', id(`${pk}`), data),
    delete: (pk: number | string) => request<void>('DELETE', id(`${pk}`)),
  };
}

export interface PortalCard {
  id: string; term: string; academic_year: string;
  grades: { subject: string; scores: Record<string, number | null>; total: number | null; grade: string | null }[];
  total_score: number | null; total_possible: number | null; average: number | null; class_rank: number | null;
  grading_key: { grade?: string; min?: number; label?: string }[] | unknown[]; released_at: string | null;
}
export interface PortalReportCards {
  student: { id: string; full_name: string; admission_no: string | null; class_name: string | null };
  school: string; cards: PortalCard[];
}
export interface PortalPayment {
  id: string; kind: 'payment' | 'reversal'; amount: number; method: string; reference: string | null; date: string; reversed: boolean;
}
export interface PortalInvoice {
  id: string; items: { name: string; amount_due: number }[]; amount_due: number; amount_paid: number; balance: number;
  status: string; due_date: string | null; payments: PortalPayment[];
}
export interface PortalPayments {
  student: { id: string; full_name: string; admission_no: string | null }; school: string; invoices: PortalInvoice[];
}

export interface NewsItem { id: string; title: string; body: string; published_at: string; by: string; read: boolean }
export interface News { unread: number; items: NewsItem[] }

/** One line in the bell: a notice made for this person, or an announcement meant for them. */
export interface InboxItem {
  id: string; kind: 'notification' | 'announcement'; type: string; title: string; message: string;
  link: string; read: boolean; at: string;
}
export interface Inbox { unread: number; items: InboxItem[] }

export const portal = {
  children: () => request<Array<{
    id: string; full_name: string; admission_no: string; class_name: string | null;
    status: string; gender: string | null;
    fee_summary: { total_due: number; total_paid: number; balance: number };
    latest_report_card: { term: string; academic_year: string; average: number } | null;
    attendance_rate: number | null;
  }>>('GET', '/portal/children/'),
  /** Released report cards only. A parent names the child; a student gets their own. */
  reportCards: (child?: string) =>
    request<PortalReportCards>('GET', `/portal/report-cards/${child ? `?child=${encodeURIComponent(child)}` : ''}`),
  /** Announcements meant for this person, with unread marks. Every role reads them here, parents included. */
  news: () => request<News>('GET', '/portal/announcements/'),
  readNews: (id: string) => request<{ read: boolean }>('POST', `/portal/announcements/${id}/read/`),
  readAllNews: () => request<{ read: number }>('POST', '/portal/announcements/read_all/'),
  /** The bell: own notices and announcements together, with a true unread count. */
  inbox: () => request<Inbox>('GET', '/portal/inbox/'),
  readInboxItem: (kind: InboxItem['kind'], id: string) => request<{ read: boolean }>('POST', '/portal/inbox/read/', { kind, id }),
  readAllInbox: () => request<{ read: number }>('POST', '/portal/inbox/read_all/'),
  /** Phone and computer alerts: the public key, and this device's address. */
  pushKey: () => request<{ enabled: boolean; key: string }>('GET', '/portal/push/key/'),
  pushSubscribe: (body: { endpoint: string; p256dh: string; auth: string }) => request<void>('POST', '/portal/push/subscribe/', body),
  pushUnsubscribe: (endpoint: string) => request<void>('POST', '/portal/push/unsubscribe/', { endpoint }),
  /** A parent's view of one child's bills and payments. */
  payments: (child: string) =>
    request<PortalPayments>('GET', `/portal/payments/?child=${encodeURIComponent(child)}`),
};

const examsBase = createApi('/exams/exams/');

/** What the server says after an answer save. `closed` means the attempt already ended. */
export interface ExamChoice { subject: string; name: string; year_group: string | null; classes: { id: string; name: string }[] }
export interface PublishCheck {
  title: string; status: string; subject: string | null; classes: string[]; students: number;
  questions: number; total_marks: number; duration_mins: number; start_time: string | null; end_time: string | null;
  component: string | null; counts_as: string | null; scores: string;
  blocking: string[]; warnings: string[]; can_publish: boolean;
}
export type ExamSaveReply = {
  closed: boolean;
  time_remaining?: number | null;
  saved?: number;
  /** Time is up. The attempt is still open for a short wait so the device can hand in with Submit. */
  expired?: boolean;
} & Partial<ExamResult>;

/** What a student is told after submitting. While results are held there is no score. */
export type ExamResult = {
  submitted: boolean;
  held: boolean;
  message?: string;
  late_submission: boolean;
  auto_submitted: boolean;
  score?: number;
  total_marks?: number;
  passed?: boolean;
  percentage?: number;
  /** The exam lets students go through their answers and the explanations. */
  review?: boolean;
  /** JAMB mock: each subject out of 100, and the total (out of 400 for four subjects). */
  sections?: { section: string; right: number; total: number; score: number }[];
  jamb_score?: number;
  jamb_out_of?: number;
};

/** A student's own finished attempt with the right answers and explanations. */
export interface ExamReview {
  exam: string;
  questions: {
    id: string; body: string; options: string[] | null; image_url: string | null; section: string;
    your_answer: string | null; correct: boolean; answer: string; explanation: string;
  }[];
}

/** Which school owns an address, so a subdomain can carry its own sign-in page. */
export const schoolsByDomain = (host: string) =>
  request<{
    found: boolean; subdomain: string | null; base_domain: string;
    school: {
      id: string; name: string; subdomain: string;
      logo_url: string | null; accent_color: string; portal_url: string;
      /** A tutorial centre: the sign-in page uses centre words and has no parent tab. */
      is_centre?: boolean;
    } | null;
  }>('GET', `/schools/by-domain/?host=${encodeURIComponent(host)}`);

/** The address a school's portal lives at, built from the domain this site runs on. */
export const portalAddress = (schoolId?: string) =>
  request<{
    base_domain: string; current_host: string; subdomain: string;
    url: string; wildcard_record: string; ready: boolean;
  }>('GET', `/schools/portal-address/${schoolId ? `?school=${schoolId}` : ''}`);

export interface HomeData {
  role: string; term: string; academic_year: string;
  waiting?: { class_id: string | null; class_name: string; subject_id: string; subject_name: string; students: number; sent: string | null }[];
  cards_to_release?: number;
  attention?: { students_without_class: number; classes_without_form_teacher: number };
  classes?: { id: string; name: string; attendance_taken: boolean; marks_not_sent: number }[];
  sent_back?: { subject: string; class_name: string | null; note: string }[];
  tests_published?: number;
  fees?: { students_owing: number; outstanding: number; received_today: number };
  exams_due?: { id: string; title: string; subject: string | null; open: boolean; ends: string | null }[];
}

/** A school laptop that runs CBT offline (Hub Lite). The pairing code comes back only when it is made. */
export interface ExamHub {
  id: string; name: string; status: 'waiting' | 'paired' | 'expired' | 'revoked';
  created_at: string; pairing_expires_at: string | null; paired_at: string | null;
  last_seen_at: string | null; revoked_at: string | null; pairing_code?: string;
}

export interface OfflineBatch { id: string; term: string; academic_year: string; component: string; created_at: string }

export interface ExamSlips {
  exam: string; starts: string | null; school_code: string;
  slips: { name: string; admission_no: string; class: string; pin: string }[];
}

/** Hub only: what goes on the room sign. firewall_allowed is null when it cannot be told. */
export interface HubPairInfo { paired: boolean; school: string; cloud_url: string; on_this_laptop: boolean }
export interface HubAddresses { addresses: string[]; wifi: string; firewall_allowed: boolean | null }
/** A warning about an exam sat on a hub. Warnings never change results. */
export interface HubInstaller { version: string; size: number; sha256: string; filename: string; url: string; expires_in: number }
export interface HubFlag { kind: string; text: string; can_reopen?: boolean }
export interface ExamOfficer { offline: boolean; officer: { id: string; name: string } | null; principals: string[] }
export interface HubExam {
  exam_id: string; title: string; start_time: string | null; end_time: string | null; duration_mins: number;
  open: boolean; has_codes: boolean; principal: string; teacher: string;
}
export interface HubFileResult {
  hub: string; made_at: string | null; attempts: number; saved: number; already_there: number;
  refused: { student: string; exam: string; reason: string }[];
}
export interface HubSyncSummary {
  sent: number; already_there: number; still_writing: number;
  refused: { student: string; exam: string; reason: string }[];
  downloaded: string[]; unchanged: string[]; kept: string[]; removed: string[]; problems: string[];
  /** Set instead of the names when the request does not come from the hub laptop itself. */
  refused_count?: number;
}
/** A finished result Clarriva keeps refusing. Names come only to the hub laptop. */
export interface HubAttention { session_id: string; student: string; exam: string; reason: string }
export interface HubSync {
  paired: boolean; school: string; hub_time: string; last_try_at: string | null; last_ok_at: string | null;
  last_error: string; last_summary: Partial<HubSyncSummary>; clock_skew_seconds: number | null; clock_off: boolean;
  clock_checked_at?: string | null;
  results_waiting: number; still_writing: number; exams_on_hub: number; syncing: boolean; auto_every_seconds: number;
  auto_on: boolean;
  needs_attention_count: number; needs_attention: HubAttention[];
}
export type RoomState = 'writing' | 'signed_in' | 'waiting' | 'submitted';
export interface HubRoom {
  exam_id: string; title: string; start_time: string | null; end_time: string | null; duration_mins: number;
  principal: string; teacher: string; now: string; counts: Record<RoomState, number>; closed: boolean;
  students: {
    student_id: string; name: string; admission_no: string; class: string; state: RoomState; device: string;
    answered: number; total: number; seconds_left: number | null; left_window: number; late: boolean;
    auto_submitted: boolean; last_saved_at: string | null;
  }[];
}
export interface HubHealthItem {
  key: string; label: string; level: 'green' | 'amber' | 'red'; value: string; advice: string;
}
export interface HubHealth { level: 'green' | 'amber' | 'red'; items: HubHealthItem[]; checked_at: string }
export interface UnlockCode { exam_id: string; title: string; start_time: string | null; as: string; code: string }

export const api = {
  hubs: {
    ...createApi<ExamHub>('/hub/hubs/'),
    newCode: (id: string) => request<ExamHub>('POST', `/hub/hubs/${id}/new_code/`),
    revoke: (id: string) => request<ExamHub>('POST', `/hub/hubs/${id}/revoke/`),
    /** Takes the laptop off the hub (its calls are refused) and gives a new pairing code. */
    unpair: (id: string) => request<ExamHub>('POST', `/hub/hubs/${id}/unpair/`),
    /** Exam batches (term, year, part) sat on the hub instead of online. */
    batches: createApi<OfflineBatch>('/hub/batches/'),
    slipsStatus: (examId: string) =>
      request<{ offline: boolean; students: number; with_pin: number; open_on_hub?: boolean }>('GET', `/hub/exams/${examId}/slips/`),
    /** New exam PINs, shown once. `replace` gives everyone a new PIN and the old slips stop working. */
    makeSlips: (examId: string, replace = false) =>
      request<ExamSlips>('POST', `/hub/exams/${examId}/slips/`, { replace }),
    /** The teacher holding an offline exam's second unlock code (the principal holds the first). */
    officer: (examId: string) => request<ExamOfficer>('GET', `/hub/exams/${examId}/officer/`),
    flags: (examId: string) => request<{ flags: HubFlag[] }>('GET', `/hub/exams/${examId}/flags/`),
    /** The hub app's version, size, SHA-256 and a link that works for a few minutes (admins only). */
    installer: () => request<HubInstaller>('GET', '/hub/installer/'),
    /** Ask for an exam closed on a hub to be opened again; the hub does it at its next sync. */
    reopen: (examId: string) => request<{ reopen_requested: boolean }>('POST', `/hub/exams/${examId}/reopen/`),
    setOfficer: (examId: string, officer: string) =>
      request<ExamOfficer>('PUT', `/hub/exams/${examId}/officer/`, { officer }),
    /** The unlock codes this person holds. */
    myCodes: () => request<{ codes: UnlockCode[] }>('GET', '/hub/my-codes/'),
    /** A school admin uploads a results file saved on one of the school's hubs. */
    uploadResultsFile: (file: string) => request<HubFileResult>('POST', '/hub/results-file/', { file }),
    /** On the hub laptop only: the exam teacher's screens. The pass goes in the body, never the address. */
    local: {
      exams: () => request<{ exams: HubExam[] }>('GET', '/hub/local/exams/'),
      syncStatus: () => request<HubSync>('GET', '/hub/local/sync/'),
      addresses: () => request<HubAddresses>('GET', '/hub/local/addresses/'),
      pairInfo: () => request<HubPairInfo>('GET', '/hub/local/pair/'),
      pair: (code: string, cloud: string) =>
        request<{ school: string; hub_name: string }>('POST', '/hub/local/pair/', { code, cloud }),
      resultsFile: () => request<{ filename: string; content: string; attempts: number }>('POST', '/hub/local/results-file/'),
      /** Forget the school so the laptop can pair again. `anyway` once the user has accepted that results are waiting. */
      unpair: (anyway = false) => request<{ unpaired: boolean }>('POST', '/hub/local/unpair/', anyway ? { anyway: true } : {}),
      /** The exam teacher says a refused result was dealt with outside Clarriva; it stops being sent again. */
      handled: (sessionId: string) => request<{ handled: boolean }>('POST', '/hub/local/results/handled/', { session_id: sessionId }),
      syncNow: () => request<HubSync & { summary: HubSyncSummary }>('POST', '/hub/local/sync/'),
      unlock: (examId: string, principal: string, teacher: string, clockOk = false) =>
        request<{ pass: string; exam_id: string; title: string }>('POST', `/hub/local/exams/${examId}/unlock/`,
          { principal, teacher, ...(clockOk ? { clock_ok: true } : {}) }),
      room: (examId: string, pass: string) => request<HubRoom>('POST', `/hub/local/exams/${examId}/room/`, { pass }),
      free: (examId: string, pass: string, student: string) =>
        request<{ freed: boolean }>('POST', `/hub/local/exams/${examId}/free/`, { pass, student }),
      newPin: (examId: string, pass: string, student: string) =>
        request<{ pin: string }>('POST', `/hub/local/exams/${examId}/new-pin/`, { pass, student }),
      /** More time for the whole room, or for one student who is writing now. 1 to 15 minutes, with a reason. */
      extend: (examId: string, pass: string, minutes: number, reason: string, student?: string) =>
        request<{ extended: boolean; minutes: number; whole_room: boolean; students: number }>(
          'POST', `/hub/local/exams/${examId}/extend/`, { pass, minutes, reason, ...(student ? { student } : {}) }),
      /** Close the exam: every open attempt is submitted and nobody can start or reopen it. */
      close: (examId: string, pass: string) =>
        request<{ closed: boolean; submitted: number }>('POST', `/hub/local/exams/${examId}/close/`, { pass }),
      /** The hub's health, for the laptop only. */
      health: () => request<HubHealth>('GET', '/hub/local/health/'),
    },
  },
  /** What this person needs to see first, worked out from the school's real records. */
  home: { get: () => request<HomeData>('GET', '/home/') },
  schools: createApi('/schools/'),
  gradingConfig: {
    /** The marks split that applies to one subject: its own, if its teacher set one, else the school's. */
    forSubject: (subjectId: string) => request<Partial<GradingScale>>('GET', `/exams/subject-grading/${subjectId}/`),
    get: (schoolId: number | string) => request<Record<string, unknown>>('GET', `/schools/${schoolId}/grading/`),
    update: (schoolId: number | string, data: Record<string, unknown>) => request<Record<string, unknown>>('PUT', `/schools/${schoolId}/grading/`, data),
    /** The scale a year group is marked with (its section's scale, else the school default). */
    forYearGroup: (schoolId: number | string, yearGroup: string) =>
      request<GradingScale>('GET', `/schools/${schoolId}/grading/?year_group=${encodeURIComponent(yearGroup)}`),
    /** One section's scale. Saving it overrides the starting scale; `reset` goes back to it. */
    section: {
      get: (schoolId: number | string, section: Level['section']) =>
        request<GradingScale>('GET', `/schools/${schoolId}/grading/?section=${section}`),
      save: (schoolId: number | string, section: Level['section'], data: Pick<GradingScale, 'components' | 'grade_boundaries'>) =>
        request<GradingScale>('PUT', `/schools/${schoolId}/grading/?section=${section}`, data),
      reset: (schoolId: number | string, section: Level['section']) =>
        request<GradingScale>('DELETE', `/schools/${schoolId}/grading/?section=${section}`),
    },
  },
  locations: {
    states: createApi<{ id: number; name: string; code: string }>('/locations/states/'),
    lgas: createApi<{ id: number; name: string; state: number }>('/locations/lgas/'),
  },
  classes: createApi<{ id: string; name: string; year_group: string | null; arm: string | null; academic_year: string | null }>('/classes/'),
  levels: {
    ...createApi<Level>('/classes/levels/'),
    /** Switch every level of one section (such as all of Primary) on or off. */
    setSection: (section: Level['section'], active: boolean) =>
      request<Level[]>('POST', '/classes/levels/set_section/', { section, active }),
  },
  subjectGroups: {
    ...createApi<SubjectGroup>('/classes/subject-groups/'),
    /** Tick the group's subjects for some students, or for a whole class. */
    apply: (id: string, body: { class_id?: string; students?: string[]; academic_year: string }) =>
      request<{ students: number; subjects_added: number }>('POST', `/classes/subject-groups/${id}/apply/`, body),
  },
  staff: createApi('/staff/'),
  feeItems: {
    ...createApi('/fees/items/'),
    /** How many invoices bill this fee, and how many of them already have a payment. */
    deleteImpact: (id: string | number) =>
      request<{ invoices: number; with_payments: number }>('GET', `/fees/items/${id}/delete_impact/`),
    /** Delete a fee. `invoices` says what happens to the invoices made from it. */
    remove: (id: string | number, invoices?: 'delete' | 'keep') =>
      request<void>('DELETE', `/fees/items/${id}/${invoices === 'delete' ? '?with_invoices=true' : invoices === 'keep' ? '?keep_invoices=true' : ''}`),
  },
  attendance: createApi('/attendance/'),
  grades: createApi('/grades/'),
  subjects: createApi('/exams/subjects/'),
  studentSubjects: createApi('/exams/student-subjects/'),
  timetables: createApi('/timetable/timetables/'),
  reportCards: createApi('/results/report-cards/'),
  exams: {
    ...examsBase,
    uploadQuestions: (examId: string | number, file: File, replace: boolean): Promise<{ created: number; warnings: string[]; errors: string[]; replaced: boolean }> => {
      const fd = new FormData();
      fd.append('questions_file', file);
      if (replace) fd.append('replace', 'true');
      return request('POST', `/exams/exams/${examId}/upload_questions/`, fd);
    },
    downloadTemplate: () => send('GET', '/exams/exams/question_template/'),
    startExam: (examId: string | number) =>
      request<{
        session_id: string; time_remaining: number | null; questions: unknown[];
        saved_answers: Record<string, string>;
      }>('POST', `/exams/exams/${examId}/start/`),
    /** Save answers as the student types. The reply also carries the server's time left. */
    saveAnswers: (sessionId: string | number, answers: Record<string, string>) =>
      request<ExamSaveReply>('POST', `/exams/sessions/${sessionId}/save/`, { answers }),
    submitExam: (sessionId: string | number, answers: Record<string, string>, tab_switches: number = 0, finished_in_time?: boolean) =>
      request<ExamResult>('POST', `/exams/sessions/${sessionId}/submit/`, { answers, tab_switches, finished_in_time }),
    /** A copy as a draft. With `classes` it is made for those classes instead (they must take the subject). */
    duplicate: (examId: string | number, classes?: string[]) =>
      request('POST', `/exams/exams/${examId}/duplicate/`, classes ? { classes } : undefined),
    /** Step 1: the subjects this person may set an exam for, each with the classes that take it. */
    choices: () => request<ExamChoice[]>('GET', '/exams/exams/choices/'),
    /** The page before publishing: what students will see, what blocks it and what is worth knowing. */
    publishCheck: (examId: string | number) =>
      request<PublishCheck>('GET', `/exams/exams/${examId}/publish_check/`),
    close: (examId: string | number) =>
      request<{ status: string; attempts_submitted: number }>('POST', `/exams/exams/${examId}/close/`),
    release: (examId: string | number) =>
      request<{ results_released: boolean; grades_posted: number }>('POST', `/exams/exams/${examId}/release/`),
    copyQuestions: (examId: string | number, sourceExamId: string | number) =>
      request<{ created: number }>('POST', `/exams/exams/${examId}/copy_questions/`, { source_exam: sourceExamId }),
    /** Tutorial centres: copy past questions (with explanations) from the practice bank. */
    addFromBank: (examId: string | number, body: { exam: string; subject: string; year?: number; topic?: string; count?: number; section?: string }) =>
      request<{ added: number; skipped: number }>('POST', `/exams/exams/${examId}/add_from_bank/`, body),
  },
  questions: createApi('/exams/questions/'),
  examSessions: {
    review: (sessionId: string) => request<ExamReview>('GET', `/exams/sessions/${sessionId}/review/`),
    ...createApi('/exams/sessions/'),
    reset: (sessionId: string | number) =>
      request<{ reset: boolean }>('POST', `/exams/sessions/${sessionId}/reset/`),
  },
  announcements: {
    ...createApi('/comms/'),
    publish: (id: string) => request('POST', `/comms/${id}/publish/`),
    unpublish: (id: string) => request('POST', `/comms/${id}/unpublish/`),
  },
  notifications: createApi('/comms/notifications/'),
  analytics: {
    get: (schoolId: number | string) => request<{
      school_name: string; current_term: string; current_academic_year: string;
      students: number; total_students: number; staff: number; classes: number; subjects: number;
      fees: { total_due: number; total_paid: number; outstanding: number };
      attendance: { total: number; present: number; rate: number };
      exams: { total_sessions: number; submitted: number; avg_score: number };
    }>('GET', `/schools/${schoolId}/analytics/`),
  },
  students: {
    ...createApi('/students/') as ReturnType<typeof createApi> & { timeline: (id: string) => Promise<unknown[]> },
    timeline: (id: string) => request<Array<{ type: string; date: string; title: string; description: string }>>('GET', `/students/${id}/timeline/`),
  },
  feeInvoices: {
    ...createApi('/fees/invoices/') as ReturnType<typeof createApi> & { bursarySummary: () => Promise<unknown> },
    bursarySummary: () => request<{
      total_students: number; total_due: number; total_paid: number; outstanding: number;
      collection_rate: number; paid_invoices: number; pending_invoices: number;
      item_breakdown: { name: string; total_due: number; total_paid: number; outstanding: number }[];
    }>('GET', '/fees/bursary-summary/'),
  },
  audit: createApi('/audit/'),
};
