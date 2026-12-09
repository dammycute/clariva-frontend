'use client';

import { useIsCentre, useWords } from '@/lib/centre';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Shown in place of a page that opens only after the school pays. */
export function LockedPage({ canPay }: { canPay: boolean }) {
  const words = useWords();
  const centre = useIsCentre();
  const router = useRouter();
  return (
    <div className="max-w-md mx-auto text-center py-16">
      <Lock size={24} className="mx-auto mb-3 text-muted" aria-hidden="true" />
      <h1 className="text-lg font-semibold text-ink mb-1">This opens after payment</h1>
      <p className="text-sm text-muted mb-5">
        {centre ? 'Your centre can look around and change its settings now. Tutors, students and practice open once the first month is paid.' : words('Your school can look around and change its settings now. Staff, students, marks, attendance and fees open once the term is paid.')}
      </p>
      <div className="flex flex-col gap-2">
        {canPay && <Button onClick={() => router.push('/dashboard/pay')}>{centre ? 'Pay for the first month' : 'Pay for this term'}</Button>}
        <Button variant="secondary" onClick={() => router.push('/dashboard')}>Back to the dashboard</Button>
      </div>
    </div>
  );
}
