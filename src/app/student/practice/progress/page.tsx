'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ApiError } from '@/lib/api';
import { practice, type Progress } from '@/lib/practice';
import { ProgressView } from '@/components/practice/progress-view';

export default function PracticeProgressPage() {
  const [data, setData] = useState<Progress | null>(null);
  const [failed, setFailed] = useState('');

  useEffect(() => {
    practice.progress().then(setData)
      .catch(err => setFailed(err instanceof ApiError ? err.message : 'We could not load your progress. Refresh to try again.'));
  }, []);

  return (
    <div className="max-w-[900px]">
      <header className="mb-6">
        <Link href="/student/practice" className="text-[13px] text-muted hover:text-ink">← Past questions</Link>
        <h1 className="text-[22px] font-semibold text-ink leading-tight mt-1">My progress</h1>
        <p className="text-[13px] text-muted mt-1">Your score in each subject and topic. Timed mocks count once they are finished.</p>
      </header>

      {failed ? <p role="alert" className="text-sm text-danger">{failed}</p>
        : !data ? <div role="status" className="h-48 rounded bg-line animate-pulse" />
        : <ProgressView data={data} own />}
    </div>
  );
}
