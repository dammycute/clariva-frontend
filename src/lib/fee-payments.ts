import { request } from '@/lib/api';

export interface FeePayment {
  id: string;
  kind: 'payment' | 'reversal';
  amount: string;
  method: string;
  reference: string | null;
  reason: string;
  reversed: boolean;
  recorded_by_name: string | null;
  created_at: string;
}

/**
 * One id per payment the person means to make. Sending the same id again never records the
 * money twice, so a retry after a dropped connection is safe.
 */
export function newRequestKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-a${hex(3)}-${hex(12)}`;
}

export const feePayments = {
  record: (invoiceId: string, body: { amount: string; method: string; reference: string; request_key: string }) =>
    request<FeePayment>('POST', `/fees/invoices/${invoiceId}/record_payment/`, body),
  reverse: (invoiceId: string, body: { payment: string; reason: string; request_key: string }) =>
    request<FeePayment>('POST', `/fees/invoices/${invoiceId}/reverse_payment/`, body),
  history: (invoiceId: string) => request<FeePayment[]>('GET', `/fees/invoices/${invoiceId}/payments/`),
};
