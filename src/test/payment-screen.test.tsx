/** Plan S2P: register -> payment screen (pay or skip) -> dashboard, with locked pages explained. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
const replace = vi.fn();
let pathname = '/dashboard';
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => pathname,
}));

const startPayment = vi.fn();
const goToPaystack = vi.fn();
const base = {
  school: { id: 's1', name: 'Test School', state: 'Lagos', status: 'pending', current_term: '1st Term', current_academic_year: '2026/2027' },
  enforce: true, state: 'pending', can_pay: true, blocked_reason: null, days_left: null, limit: 0, remaining: 0,
  students: 40, quote_students: 40, blocks_needed: 1, price_per_term: 30000, paid_blocks: 0,
};
let status: Record<string, unknown> = base;
vi.mock('@/lib/billing', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/billing')>();
  return {
    ...real,
    billing: { status: () => Promise.resolve(status) },
    startPayment: (...a: unknown[]) => startPayment(...a),
    goToPaystack: (u: string) => goToPaystack(u),
    rememberPaymentError: vi.fn(),
  };
});
vi.mock('@/lib/api', async importOriginal => {
  const real = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...real,
    api: { schools: { get: () => Promise.resolve({ subdomain: 'testsch' }) } },
    auth: { me: () => Promise.resolve({ school_id: 's1' }), getRole: () => 'school_admin', logout: vi.fn() },
  };
});
vi.mock('@/components/portal-shell', () => ({ PortalShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/components/billing-banner', () => ({ BillingBanner: () => null }));

import { PaymentScreen } from '@/components/payment-screen';
import DashboardLayout from '@/app/dashboard/layout';
import { isOpenBeforePayment, paymentSkipped, forgetSkip } from '@/lib/payment-gate';

beforeEach(() => { status = base; pathname = '/dashboard'; forgetSkip(); });
afterEach(() => { cleanup(); vi.clearAllMocks(); forgetSkip(); });

describe('payment screen', () => {
  it('shows the server quote without any price of its own, and the portal address', async () => {
    render(<PaymentScreen />);
    expect(await screen.findByText('Test School')).toBeInTheDocument();
    expect(screen.getByText('₦30,000')).toBeInTheDocument();
    expect(screen.getByText(/testsch\./)).toBeInTheDocument();
  });

  it('starts a payment with the one shared start, and nothing sends a price', async () => {
    startPayment.mockResolvedValue({ ok: true, url: 'https://pay.test/x' });
    render(<PaymentScreen />);
    fireEvent.click(await screen.findByText('Pay for this term'));
    await waitFor(() => expect(goToPaystack).toHaveBeenCalledWith('https://pay.test/x'));
    expect(startPayment).toHaveBeenCalledWith('new', undefined);
  });

  it('Skip for now remembers the choice and opens the dashboard', async () => {
    render(<PaymentScreen />);
    fireEvent.click(await screen.findByText('Skip for now'));
    expect(paymentSkipped()).toBe(true);
    expect(push).toHaveBeenCalledWith('/dashboard');
  });

  it('says why when payment is not open, and never leaves a dead Pay button', async () => {
    status = { ...base, can_pay: false, blocked_reason: 'window_closed', payment_opens_on: '2027-01-05' };
    render(<PaymentScreen />);
    expect(await screen.findByText(/Payment for the next term opens on/)).toBeInTheDocument();
    expect(screen.queryByText('window_closed')).toBeNull();                      // never the server's code word
    expect(screen.getByText('Pay for this term').closest('button')).toBeDisabled();
    expect(screen.getByText('Skip for now').closest('button')).not.toBeDisabled();
  });

  it('says in words when the state term dates are missing, so sign-up does not end on a code', async () => {
    status = { ...base, can_pay: false, blocked_reason: 'missing_calendar' };
    render(<PaymentScreen />);
    expect(await screen.findByText(/term dates are not published yet/)).toBeInTheDocument();
    expect(screen.queryByText('missing_calendar')).toBeNull();
    expect(screen.getByText('Skip for now').closest('button')).not.toBeDisabled();
  });

  it('goes straight on when nothing is owed', async () => {
    status = { ...base, state: 'active' };
    render(<PaymentScreen />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard'));
  });
});

describe('dashboard gate', () => {
  it('sends an unpaid school to the payment screen until it skips', async () => {
    render(<DashboardLayout><p>page</p></DashboardLayout>);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/dashboard/pay'));
  });

  it('does not send it back after Skip (no redirect loop)', async () => {
    sessionStorage.setItem('pay_skipped', '1');
    render(<DashboardLayout><p>page</p></DashboardLayout>);
    await screen.findByText('page');
    await new Promise(r => setTimeout(r, 30));
    expect(replace).not.toHaveBeenCalled();
  });

  it('keeps dashboard, settings and billing open, and explains the rest', async () => {
    sessionStorage.setItem('pay_skipped', '1');
    pathname = '/dashboard/settings';
    const open = render(<DashboardLayout><p>settings page</p></DashboardLayout>);
    expect(await screen.findByText('settings page')).toBeInTheDocument();
    open.unmount();

    pathname = '/dashboard/students';
    render(<DashboardLayout><p>students page</p></DashboardLayout>);
    expect(await screen.findByText('This opens after payment')).toBeInTheDocument();
    expect(screen.queryByText('students page')).not.toBeInTheDocument();
  });

  it('does nothing when billing is off', async () => {
    status = { ...base, enforce: false };
    pathname = '/dashboard/students';
    render(<DashboardLayout><p>students page</p></DashboardLayout>);
    expect(await screen.findByText('students page')).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it('has a short named list of open pages', () => {
    expect(isOpenBeforePayment('/dashboard/')).toBe(true);
    expect(isOpenBeforePayment('/dashboard/settings')).toBe(true);
    expect(isOpenBeforePayment('/dashboard/students')).toBe(false);
    expect(isOpenBeforePayment('/dashboard/fees')).toBe(false);
  });
});
