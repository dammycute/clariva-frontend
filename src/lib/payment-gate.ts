/**
 * "Skip for now" (plan 4.0). A school that has not paid is asked once per visit; if it skips,
 * only the pages below open. The server keeps the real list (OPEN_BEFORE_PAYMENT plus billing
 * and the school's own record), so this file only decides what to show, never what is allowed.
 */
export const SKIP_KEY = 'pay_skipped';

export const PAY_PATH = '/dashboard/pay';

/** Pages an unpaid school can use. Everything else says "Opens after payment". */
export const OPEN_BEFORE_PAYMENT = ['/dashboard', '/dashboard/settings', '/dashboard/hubs', '/dashboard/billing', PAY_PATH];

export function isOpenBeforePayment(path: string): boolean {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return OPEN_BEFORE_PAYMENT.includes(clean);
}

export const paymentSkipped = (): boolean =>
  typeof window !== 'undefined' && sessionStorage.getItem(SKIP_KEY) === '1';

export const skipPayment = () => sessionStorage.setItem(SKIP_KEY, '1');
export const forgetSkip = () => { if (typeof window !== 'undefined') sessionStorage.removeItem(SKIP_KEY); };
