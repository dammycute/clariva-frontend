import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const startPayment = vi.fn();
const goToPaystack = vi.fn();
const rememberPaymentError = vi.fn();
const unpaid = {
  enforce: true, state: 'pending', can_pay: true, days_left: null, limit: 0, remaining: 0, students: 40,
};
let status: Record<string, unknown> = unpaid;

vi.mock('@/lib/billing', () => ({
  billing: { status: () => Promise.resolve(status) },
  startPayment: (...args: unknown[]) => startPayment(...args),
  goToPaystack: (url: string) => goToPaystack(url),
  rememberPaymentError: (message: string) => rememberPaymentError(message),
}));

import { BillingBanner } from '@/components/billing-banner';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  status = unpaid;
});

const payButton = () => screen.findByRole('button', { name: /pay now/i });

describe('the billing banner pay button', () => {
  it('starts the payment on one click and opens Paystack', async () => {
    startPayment.mockResolvedValue({ ok: true, url: 'https://checkout.paystack.com/abc' });
    render(<BillingBanner />);

    fireEvent.click(await payButton());

    await waitFor(() => expect(goToPaystack).toHaveBeenCalledWith('https://checkout.paystack.com/abc'));
    expect(startPayment).toHaveBeenCalledWith('new', undefined);
    expect(push).not.toHaveBeenCalled();
  });

  it('ignores a second click while Paystack is being asked', async () => {
    let answered: (value: unknown) => void = () => {};
    startPayment.mockReturnValue(new Promise(resolve => { answered = resolve; }));
    render(<BillingBanner />);

    const button = await payButton();
    fireEvent.click(button);
    fireEvent.click(button);

    expect(startPayment).toHaveBeenCalledTimes(1);
    answered({ ok: true, url: 'https://checkout.paystack.com/abc' });
    await waitFor(() => expect(goToPaystack).toHaveBeenCalledTimes(1));
  });

  it('opens Billing, which gives the reason, when payment is not allowed', async () => {
    status = { ...unpaid, can_pay: false };
    render(<BillingBanner />);

    fireEvent.click(await payButton());

    expect(push).toHaveBeenCalledWith('/dashboard/billing');
    expect(startPayment).not.toHaveBeenCalled();
  });

  it('opens Billing with the reason when the payment cannot start', async () => {
    startPayment.mockResolvedValue({ ok: false, message: 'Paystack could not be reached.' });
    render(<BillingBanner />);

    fireEvent.click(await payButton());

    await waitFor(() => expect(rememberPaymentError).toHaveBeenCalledWith('Paystack could not be reached.'));
    expect(push).toHaveBeenCalledWith('/dashboard/billing');
  });

  it('says nothing while billing is not enforced', async () => {
    status = { ...unpaid, enforce: false };
    const { container } = render(<BillingBanner />);

    await waitFor(() => expect(container.textContent).toBe(''));
  });
});
