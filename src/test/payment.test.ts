import { beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.fn();
vi.mock('@/lib/api', () => ({ request: (...args: unknown[]) => request(...args) }));

import { rememberPaymentError, startPayment, takePaymentError } from '@/lib/billing';

beforeEach(() => {
  request.mockReset();
  sessionStorage.clear();
});

describe('starting a payment', () => {
  it('asks the server for the price and returns the Paystack address', async () => {
    request.mockResolvedValue({ authorization_url: 'https://checkout.paystack.com/abc', reference: 'CLV-1' });

    const result = await startPayment('new');

    expect(result).toEqual({ ok: true, url: 'https://checkout.paystack.com/abc' });
    expect(request).toHaveBeenCalledWith('POST', '/billing/payments/initialize/', {
      kind: 'new',
      callback_url: `${window.location.origin}/dashboard/billing`,
    });
  });

  it('sends the student count only for an upgrade', async () => {
    request.mockResolvedValue({ authorization_url: 'https://checkout.paystack.com/abc' });
    await startPayment('renewal');
    expect(request).toHaveBeenLastCalledWith('POST', '/billing/payments/initialize/', {
      kind: 'renewal',
      callback_url: `${window.location.origin}/dashboard/billing`,
    });

    await startPayment('upgrade', 120);
    expect(request).toHaveBeenLastCalledWith('POST', '/billing/payments/initialize/', {
      kind: 'upgrade',
      callback_url: `${window.location.origin}/dashboard/billing`,
      students: 120,
    });
  });

  it('says so when Paystack gives no payment link', async () => {
    request.mockResolvedValue({ authorization_url: null });
    expect(await startPayment('new')).toEqual({
      ok: false,
      message: 'Paystack did not return a payment link. Try again.',
    });
  });

  it('keeps the server reason when the payment cannot start', async () => {
    request.mockRejectedValue(new Error('Paystack could not be reached.'));
    expect(await startPayment('renewal')).toEqual({
      ok: false,
      message: 'Paystack could not be reached.',
    });
  });
});

describe('carrying a payment failure to Billing', () => {
  it('reads the reason once', () => {
    rememberPaymentError('Your state\u2019s term dates are not published yet.');
    expect(takePaymentError()).toBe('Your state\u2019s term dates are not published yet.');
    expect(takePaymentError()).toBe('');
  });
});
