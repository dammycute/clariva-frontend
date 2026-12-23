'use client';

import { useEffect, useState } from 'react';
import { api, auth } from '@/lib/api';
import { HubsSettings } from '@/components/hubs-settings';

export default function ExamHubsPage() {
  const [year, setYear] = useState('');

  // Only fills in the year on the offline-exams form, so a failure leaves it for the person to type.
  useEffect(() => {
    (async () => {
      const me = await auth.me();
      if (!me?.school_id) return;
      const school = await api.schools.get(me.school_id) as { current_academic_year?: string };
      setYear(school.current_academic_year || '');
    })().catch(() => undefined);
  }, []);

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-semibold text-ink mb-6">Exam hubs</h1>
      <HubsSettings defaultYear={year} />
    </div>
  );
}
