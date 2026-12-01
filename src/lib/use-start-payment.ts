'use client';

import { useCallback, useRef, useState } from 'react';
import { goToPaystack, startPayment, type PayKind, type PaymentStart } from '@/lib/billing';

/**
 * One payment start for every pay button. A second click while Paystack is being asked does
 * nothing, and the browser only leaves once Paystack has handed back an address.
 * Returns null when the click was ignored.
 */
export function useStartPayment() {
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const start = useCallback(async (kind: PayKind, students?: number): Promise<PaymentStart | null> => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setBusy(true);
    const result = await startPayment(kind, students);
    if (result.ok) {
      goToPaystack(result.url);
      return result;                      // stay busy: this page is being left
    }
    inFlight.current = false;
    setBusy(false);
    return result;
  }, []);

  return { busy, start };
}
