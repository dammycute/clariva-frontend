'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { api, auth } from '@/lib/api';
import { billing, blockedReason, naira, placesForBlocks, rememberPaymentError, type BillingStatus } from '@/lib/billing';
import { skipPayment, forgetSkip } from '@/lib/payment-gate';
import { useStartPayment } from '@/lib/use-start-payment';
import { Button } from '@/components/ui/button';
import { SetupGuide } from '@/components/setup-guide';

const DOMAIN = process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || 'clarriva.com';

/**
 * The step between registering and the dashboard. Pay, or skip for now. It never changes a
 * price: it shows the server's own quote, and the server decides who has paid.
 */
export function PaymentScreen() {
  const router = useRouter();
  const { busy, start } = useStartPayment();
  const [status, setStatus] = useState<BillingStatus | null>(null);
  const [subdomain, setSubdomain] = useState('');
  const [failed, setFailed] = useState(false);
  const [problem, setProblem] = useState('');
  const [guide, setGuide] = useState(false);

  async function load() {
    setFailed(false);
    try {
      const s = await billing.status();
      setStatus(s);
      const me = await auth.me();
      if (me?.school_id) {
        const school = await api.schools.get(me.school_id) as { subdomain?: string };
        setSubdomain(school.subdomain || '');
      }
    } catch { setFailed(true); }
  }
  useEffect(() => { void load(); }, []);

  // Nothing to pay: go straight on.
  useEffect(() => {
    if (status && status.state !== 'pending') router.replace('/dashboard');
  }, [status, router]);

  const portal = subdomain ? `https://${subdomain}.${DOMAIN}` : '';

  function skip() {
    skipPayment();
    router.push('/dashboard');
  }

  async function pay() {
    if (!status) return;
    setProblem('');
    const result = await start('new');
    if (result && !result.ok) {
      rememberPaymentError(result.message);
      setProblem(result.message);
    }
  }

  function signOut() {
    forgetSkip();
    auth.logout();
    router.push('/login');
  }

  if (failed) {
    return (
      <Frame>
        <p role="alert" className="text-sm text-danger mb-3">We could not load your payment details. Check your internet.</p>
        <Button onClick={load} variant="secondary" className="w-full">Try again</Button>
      </Frame>
    );
  }
  if (!status) return <Frame><p className="text-sm text-muted">Loading…</p></Frame>;

  const centre = Boolean(status.centre);
  const plan = (status.plans ?? []).find(p => p.plan === status.blocks_needed);
  const rows: [string, string][] = centre ? [
    ['Plan', plan ? `${plan.name} (up to ${plan.students} students)` : 'Custom'],
    ['Students in your quote', String(status.quote_students)],
    ['Total for the first month', naira(status.price_per_term)],
  ] : [
    ['Term', `${status.school.current_term} ${status.school.current_academic_year}`],
    ['Students in your quote', String(status.quote_students)],
    ['Blocks', `${status.blocks_needed} (covers ${placesForBlocks(status.blocks_needed)} students)`],
    ['Total for the term', naira(status.price_per_term)],
  ];

  return (
    <Frame>
      <h1 className="text-2xl font-semibold text-ink tracking-tight text-balance">{status.school.name}</h1>
      <p className="text-sm text-muted mt-1 mb-5">{centre ? 'One last step: pay for the first month to open everything, or set up first and pay later.' : 'One last step: pay for this term to open everything, or set up first and pay later.'}</p>

      {portal && (
        <div className="border-y border-line py-3 mb-5 flex items-center justify-between gap-3">
          <p className="font-mono text-sm text-ink break-all">{portal}</p>
          <button type="button" className="text-sm text-brand underline shrink-0"
            onClick={() => { void navigator.clipboard?.writeText(portal); toast.success('Address copied.'); }}>Copy</button>
        </div>
      )}

      <dl className="mb-5 space-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 text-sm">
            <dt className="text-muted">{label}</dt><dd className="text-ink font-medium text-right">{value}</dd>
          </div>
        ))}
      </dl>

      {!status.can_pay && (
        <p role="status" className="text-sm text-warning bg-warning/10 border border-warning/30 rounded px-3 py-2 mb-4">
          {blockedReason(status) || 'Payment is not open yet. Please try again later.'}
        </p>
      )}
      {problem && <p role="alert" className="text-sm text-danger mb-4">{problem}</p>}

      <div className="space-y-3">
        <Button onClick={pay} disabled={busy || !status.can_pay} className="w-full">
          {busy ? 'Opening Paystack…' : centre ? 'Pay for the first month' : 'Pay for this term'}
        </Button>
        <Button variant="secondary" onClick={skip} className="w-full">Skip for now</Button>
        <button type="button" onClick={() => setGuide(true)} className="block w-full text-center text-sm text-brand underline">See how setup works</button>
        <p className="text-xs text-muted text-center">
          {centre ? 'Without paying you can look around, change your centre settings and read how setup works. Tutors, students and practice open after payment.' : 'Without paying you can look around, change your school settings and read how setup works. Staff, students, marks and fees open after payment.'}
        </p>
        <button type="button" onClick={signOut} className="block w-full text-center text-sm text-muted hover:text-ink underline">Sign out</button>
      </div>
      {guide && <SetupGuide unpaid canPay={status.can_pay} payBlockedReason={blockedReason(status)} onPay={() => { setGuide(false); void pay(); }} onClose={() => setGuide(false)} />}
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh flex items-center justify-center bg-page px-4 py-8">
      <div className="w-full max-w-[460px] bg-surface border border-line rounded p-6">{children}</div>
    </main>
  );
}
