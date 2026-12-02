'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ApiError, portal, type PortalReportCards } from '@/lib/api';
import { LoadError } from '@/components/load-error';
import { ReportCardView } from '@/components/report-card-view';

function Results() {
  const router = useRouter();
  const child = useSearchParams().get('child') || undefined;
  const [data, setData] = useState<PortalReportCards | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailed(false);
    portal.reportCards(child).then(setData).catch(err => {
      if (err instanceof ApiError && err.status === 401) router.push('/guardian');
      else setFailed(true);
    });
  }, [child, router, attempt]);

  return (
    <main className="max-w-3xl mx-auto px-6 py-8 min-h-dvh bg-page">
      <Link href="/guardian/dashboard" className="text-[13px] text-muted underline underline-offset-2 hover:text-ink">← Back to your children</Link>
      <h1 className="text-2xl font-semibold text-ink tracking-tight mt-3">{data ? `${data.student.full_name}: report cards` : 'Report cards'}</h1>
      <div className="mt-6">
        {failed ? <LoadError what="the report cards" onRetry={() => setAttempt(a => a + 1)} />
          : !data ? <p role="status" className="text-sm text-muted">Loading…</p>
          : <ReportCardView data={data} />}
      </div>
    </main>
  );
}

export default function GuardianResultsPage() {
  return <Suspense fallback={null}><Results /></Suspense>;
}
