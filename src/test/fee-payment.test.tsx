// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/api', () => ({ request: mocks.request }));

import { PaymentDialog } from '@/app/dashboard/fees/payment-dialog';
import { newRequestKey } from '@/lib/fee-payments';

const done = vi.fn();
const open = () => render(
  <PaymentDialog invoiceId="i1" studentName="Ada" description="Tuition" balance={1000}
    onClose={() => {}} onDone={done} />,
);
const amount = (value: string) => fireEvent.change(screen.getByLabelText('Amount (₦)'), { target: { value } });
const submit = () => fireEvent.submit(screen.getByLabelText('Amount (₦)').closest('form')!);
const body = (call: number) => mocks.request.mock.calls[call][2];

describe('record payment', () => {
  beforeEach(() => { mocks.request.mockReset().mockResolvedValue({}); done.mockReset(); });
  afterEach(cleanup);

  it('sends only the payment, once, even when pressed twice', async () => {
    open();
    amount('300');
    submit();
    submit();
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(mocks.request.mock.calls[0][1]).toBe('/fees/invoices/i1/record_payment/');
    expect(Object.keys(body(0)).sort()).toEqual(['amount', 'method', 'reference', 'request_key']);
  });

  it('retries with the same key, so a lost reply cannot pay twice', async () => {
    mocks.request.mockRejectedValueOnce(new Error('The connection dropped.'));
    open();
    submit();
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('connection'));
    submit();
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(body(1).request_key).toBe(body(0).request_key);
  });

  it('uses a new key when the payment itself changes', async () => {
    mocks.request.mockRejectedValueOnce(new Error('no'));
    open();
    amount('300');
    submit();
    await waitFor(() => screen.getByRole('alert'));
    amount('400');
    submit();
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(body(1).request_key).not.toBe(body(0).request_key);
  });

  it('refuses more than the balance, and zero', () => {
    open();
    for (const value of ['1000.01', '0', '-5']) {
      amount(value);
      submit();
      expect(screen.getByRole('alert')).toBeTruthy();
    }
    expect(mocks.request).not.toHaveBeenCalled();
  });

  it('makes keys that look like ids and do not repeat', () => {
    const keys = new Set(Array.from({ length: 50 }, newRequestKey));
    expect(keys.size).toBe(50);
    expect([...keys][0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});
