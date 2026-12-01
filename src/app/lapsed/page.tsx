'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { auth } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { GUIDES } from '@/components/walkthrough';

const ADMIN_ROLES = ['school_admin', 'admin_officer'];   // principals cannot open /dashboard

/**
 * What a teacher, student or parent sees while the school's payment is outstanding.
 * They cannot open the billing page, so they are told who can.
 */
export default function LapsedPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState(false);
  const [roleName, setRoleName] = useState('');

  useEffect(() => {
    const role = auth.getRole();
    if (role && ADMIN_ROLES.includes(role)) { router.replace('/dashboard/billing'); return; }
    setAdmin(Boolean(role));
    setRoleName(role || '');
  }, [router]);

  return (
    <main className="min-h-dvh flex items-center justify-center bg-page px-4">
      <div className="w-full max-w-[420px] bg-surface border border-line rounded p-6">
        <h1 className="text-xl font-semibold text-ink">Your school&apos;s access is waiting for payment</h1>
        <p className="text-sm text-muted mt-2">
          Clarriva opens again once your school pays for the term. Tell your school
          administrator. Your account and your school&apos;s records are kept.
        </p>
        {GUIDES[roleName] && GUIDES[roleName].length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-medium text-ink mb-1">What you will do once it opens</p>
            <ol className="list-decimal pl-5 space-y-1 text-sm text-muted">
              {GUIDES[roleName].map((step, i) => <li key={i}><span className="text-ink">{step.title}</span>: {step.text}</li>)}
            </ol>
          </div>
        )}
        {admin && (
          <Button className="w-full mt-5" onClick={() => router.push('/dashboard/billing')}>
            Go to billing
          </Button>
        )}
        <Button
          variant="ghost"
          className="w-full mt-2"
          onClick={() => { auth.logout(); router.push('/login'); }}
        >
          Sign out
        </Button>
      </div>
    </main>
  );
}
