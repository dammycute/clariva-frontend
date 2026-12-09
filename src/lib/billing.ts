import { request } from '@/lib/api';

/**
 * Billing rules, shared by the portal and the console.
 *
 * Deliberately separate from `lib/pricing.ts`: the landing page still quotes
 * "purely per 50" and is not part of this change.
 *
 * The 10 free places belong to the school once, not to every block: one block
 * covers 60 students, two cover 110, six cover 310. Past 10 students each block
 * is a full 50.
 */
export const PRICE_PER_BLOCK = 30000;
export const BLOCK_SIZE = 50;
export const BUFFER_STUDENTS = 10;
export const GRACE_DAYS = 21;

export function blocksForStudents(students: number): number {
  if (!Number.isFinite(students) || students < 1) return 0;
  return Math.max(1, Math.ceil(Math.max(students - BUFFER_STUDENTS, 1) / BLOCK_SIZE));
}

export const priceForStudents = (students: number) => blocksForStudents(students) * PRICE_PER_BLOCK;
export const placesForBlocks = (blocks: number) => blocks * BLOCK_SIZE + BUFFER_STUDENTS;

/**
 * Tutorial centres pay by the month for a plan, not by school term blocks. These are PLACEHOLDER prices and
 * must match CENTRE_PLANS in backend/apps/billing/services.py (the server prices every payment itself).
 */
export type CentrePlan = { plan: number; name: string; students: number; price: number };
export const CENTRE_PLANS: CentrePlan[] = [
  { plan: 1, name: 'Starter', students: 50, price: 10000 },
  { plan: 2, name: 'Growth', students: 150, price: 25000 },
  { plan: 3, name: 'Large', students: 400, price: 50000 },
];

/** The smallest plan that covers this many students, or null when it is over the largest. */
export function centrePlanFor(students: number): CentrePlan | null {
  if (!Number.isFinite(students) || students < 1) return null;
  return CENTRE_PLANS.find(p => students <= p.students) ?? null;
}

export const naira = (koboOrNaira: number, kobo = false): string => {
  const value = kobo ? koboOrNaira / 100 : koboOrNaira;
  return `₦${Math.round(value).toLocaleString('en-NG')}`;
};

export const shortDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export type BillingState = 'pending' | 'active' | 'grace' | 'lapsed' | 'suspended';

export type BillingTerm = {
  academic_year: string;
  term: string;
  resumes_on: string;
  provisional: boolean;
  next_academic_year: string;
  next_term: string;
  next_resumes_on: string;
  access_until: string;
};

export type BillingStatus = {
  school: {
    id: string; name: string; state: string | null; status: string;
    current_term: string; current_academic_year: string;
  };
  enforce: boolean;
  /** A tutorial centre: paid by the month for a plan, with no term dates. */
  centre?: boolean;
  plan?: number;
  plans?: CentrePlan[];
  state: BillingState;
  access_until: string | null;
  students: number;
  declared_students: number;
  quote_students: number;
  paid_blocks: number;
  blocks_needed: number;
  limit: number;
  remaining: number;
  price_per_block: number;
  price_per_term: number;
  days_left: number | null;
  upgrade: { blocks: number; extra_blocks: number; amount: number } | null;
  next_term: BillingTerm | null;
  payment_opens_on: string | null;
  can_pay: boolean;
  blocked_reason: string | null;
  dates_provisional: boolean;
};

export type Payment = {
  id: string;
  school?: string;
  school_name?: string;
  reference: string;
  provider: 'paystack' | 'manual';
  kind: 'new' | 'renewal' | 'upgrade' | 'grant';
  status: 'pending' | 'paid' | 'failed' | 'abandoned';
  amount: number;
  blocks_after: number;
  students_at_payment: number;
  academic_year: string;
  term: string;
  covers_from: string;
  access_until: string;
  channel: string;
  paid_at: string | null;
  note: string;
  created_at: string;
};

export type StartedPayment = {
  reference: string;
  authorization_url: string | null;
  access_code: string | null;
  amount: number;
  blocks: number;
  students: number;
  kind: string;
  term: string;
  academic_year: string;
  covers_from: string;
  access_until: string;
};

async function list<T>(path: string): Promise<T[]> {
  const data = await request<{ results?: T[] } | T[]>('GET', path);
  return Array.isArray(data) ? data : data.results ?? [];
}

/** Sent on `window` once a payment is confirmed, so the tour can move on without a reload. */
export const BILLING_CHANGED = 'clarriva:billing-changed';

/** Why a school cannot pay right now, in words. */
export function blockedReason(status: BillingStatus): string {
  const reasons: Record<string, string> = {
    missing_calendar: "Your state's term dates are not published yet. We will contact you — you cannot pay for this term until they are.",
    window_closed: status.payment_opens_on
      ? `Payment for ${status.next_term?.term ?? 'the next term'} opens on ${shortDate(status.payment_opens_on)}.`
      : 'Payment is not open for this term yet.',
    no_students: 'Add your students first, so we know what to bill for.',
    suspended: 'This school account is suspended. Contact support.',
    too_large: 'A centre of this size needs a custom plan. Please contact us.',
  };
  return reasons[status.blocked_reason || ''] || '';
}

export const billing = {
  status: () => request<BillingStatus>('GET', '/billing/status/'),
  payments: () => list<Payment>('/billing/payments/?page_size=100'),
  initialize: (payload: { kind: 'new' | 'renewal' | 'upgrade'; students?: number; callback_url?: string }) =>
    request<StartedPayment>('POST', '/billing/payments/initialize/', payload),
  verify: (reference: string) =>
    request<{ status: string; duplicate: boolean; payment: Payment }>(
      'POST', '/billing/payments/verify/', { reference },
    ),
};

export type PayKind = 'new' | 'renewal' | 'upgrade';

/**
 * Where Paystack sends the payer back: the Billing page, which confirms the payment and shows
 * the new dates. The server only allows our own websites (see `safe_callback`).
 */
export const paymentReturnUrl = () => `${window.location.origin}/dashboard/billing`;

export type PaymentStart = { ok: true; url: string } | { ok: false; message: string };

/**
 * Start a payment and return the address Paystack gave us. The server works out the amount, so
 * nothing here sends a price. The Billing page, the notice bar and the sign-up screen all use
 * this one function, so the three buttons cannot drift apart.
 */
export async function startPayment(kind: PayKind, students?: number): Promise<PaymentStart> {
  try {
    const payload: { kind: PayKind; callback_url: string; students?: number } = {
      kind, callback_url: paymentReturnUrl(),
    };
    if (kind === 'upgrade') payload.students = students;
    const started = await billing.initialize(payload);
    if (!started.authorization_url) {
      return { ok: false, message: 'Paystack did not return a payment link. Try again.' };
    }
    return { ok: true, url: started.authorization_url };
  } catch (err) {
    // `request()` has already put the server's reason on screen; the caller keeps it visible.
    return {
      ok: false,
      message: err instanceof Error && err.message ? err.message : 'Could not start the payment. Try again.',
    };
  }
}

/** Leave this page for Paystack. Kept separate so a test can watch where the browser goes. */
export function goToPaystack(url: string) {
  window.location.assign(url);
}

const PAY_ERROR_KEY = 'clarriva:pay-error';

/** Hold the reason a payment could not start, for the Billing page the person is sent to. */
export function rememberPaymentError(message: string) {
  try { sessionStorage.setItem(PAY_ERROR_KEY, message); } catch { /* the toast still showed it */ }
}

/** Read that reason once, so it is not repeated on the next visit. */
export function takePaymentError(): string {
  try {
    const message = sessionStorage.getItem(PAY_ERROR_KEY) || '';
    if (message) sessionStorage.removeItem(PAY_ERROR_KEY);
    return message;
  } catch { return ''; }
}

export const billingAdmin = {
  payments: (school?: string) =>
    list<Payment>(`/billing/admin/payments/?page_size=100${school ? `&school=${school}` : ''}`),
  school: (id: string) => request<BillingStatus>('GET', `/billing/admin/schools/${id}/`),
  manual: (payload: {
    school: string; academic_year?: string; term?: string;
    students?: number; access_until?: string; note?: string;
  }) => request<Payment>('POST', '/billing/admin/payments/manual/', payload),
  setBlocks: (school: string, blocks: number) =>
    request<{ blocks: number; limit: number }>(
      'POST', `/billing/admin/schools/${school}/blocks/`, { blocks },
    ),
  calendars: (params?: Record<string, string>) => {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    return list<TermCalendarRow>(`/billing/calendars/${qs}`);
  },
  calendarsDue: () => request<CalendarsDue>('GET', '/billing/calendars/due/'),
  saveSessionDates: (payload: { states: string[]; dates: SessionDate[]; confirm_unusual?: boolean }) =>
    request<{ saved: number; extended_schools: number }>('POST', '/billing/calendars/bulk/', payload),
  reminderRecipients: () => request<Recipient[]>('GET', '/billing/calendars/recipients/'),
  saveReminderRecipients: (ids: string[]) =>
    request<Recipient[]>('PUT', '/billing/calendars/recipients/', { ids }),
  createCalendar: (payload: {
    state: string; school?: string | null; academic_year: string;
    term: string; resumes_on: string; provisional?: boolean; source_url?: string; confirm_unusual?: boolean;
  }) => request<TermCalendarRow>('POST', '/billing/calendars/', payload),
  updateCalendar: (id: string, payload: {
    resumes_on?: string; provisional?: boolean; source_url?: string; confirm_unusual?: boolean;
  }) =>
    request<TermCalendarRow>('PATCH', `/billing/calendars/${id}/`, payload),
  deleteCalendar: (id: string) => request<void>('DELETE', `/billing/calendars/${id}/`),
};

export type TermCalendarRow = {
  id: string;
  state: string;
  state_name: string;
  school: string | null;
  school_name: string | null;
  academic_year: string;
  term: string;
  resumes_on: string;
  provisional: boolean;
  source_url: string;
  confirmed_by_name: string | null;
  confirmed_at: string | null;
};

export type DueSlot = { academic_year: string; term: string };
export type CalendarsDue = {
  states: { id: string; name: string; schools: number; missing: DueSlot[]; unconfirmed: DueSlot[] }[];
  schools_without_state: string[];
  email_ready: boolean;
};
export type SessionDate = DueSlot & { resumes_on: string; provisional: boolean; source_url: string };
export type Recipient = { id: string; name: string; email: string; selected: boolean };

/** The one-line status the portal shows in its banner and on the billing page. */
export function stateLabel(state: BillingState): { text: string; tone: 'success' | 'warning' | 'danger' | 'muted' } {
  switch (state) {
    case 'active': return { text: 'Paid for this term', tone: 'success' };
    case 'grace': return { text: 'Payment window open', tone: 'warning' };
    case 'lapsed': return { text: 'Lapsed', tone: 'danger' };
    case 'pending': return { text: 'Awaiting payment', tone: 'danger' };
    case 'suspended': return { text: 'Suspended', tone: 'danger' };
    default: return { text: state, tone: 'muted' };
  }
}
