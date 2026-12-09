'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import StudentsTab from './students-tab';
import ClassesTab from './classes-tab';
import HandoutTab from './handout-tab';
import BatchesTab from './batches-tab';
import { useIsCentre } from '@/lib/centre';
import { Users, BookOpen, KeyRound } from 'lucide-react';

function StudentsPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const centre = useIsCentre();
  type Tab = 'students' | 'classes' | 'signin';
  const [tab, setTab] = useState<Tab>('students');
  useEffect(() => {
    const t = searchParams.get('tab');
    setTab(t === 'classes' || t === 'signin' ? t : 'students');
  }, [searchParams]);

  function go(next: Tab) {
    setTab(next);
    router.replace(next === 'students' ? '/dashboard/students' : `/dashboard/students?tab=${next}`, { scroll: false });
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-semibold text-ink">{centre ? 'Students & Batches' : 'Students & Classes'}</h1>
          <p className="text-xs text-muted mt-0.5">{centre ? 'Manage student records and the batches they learn in' : 'Manage student records and class structure'}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-5 bg-surface border border-line rounded p-1 w-fit">
        <button
          onClick={() => go('students')}
          className={`px-4 py-2 text-sm font-semibold rounded transition-colors ${
            tab === 'students' ? 'bg-brand text-brand-ink' : 'text-muted hover:text-ink'
          }`}
        >
          <Users size={16} aria-hidden="true" className="inline align-[-3px] mr-1.5" />Students
        </button>
        <button
          onClick={() => go('classes')}
          className={`px-4 py-2 text-sm font-semibold rounded transition-colors ${
            tab === 'classes' ? 'bg-brand text-brand-ink' : 'text-muted hover:text-ink'
          }`}
        >
          <BookOpen size={16} aria-hidden="true" className="inline align-[-3px] mr-1.5" />{centre ? 'Batches' : 'Classes'}
        </button>
        <button
          onClick={() => go('signin')}
          className={`px-4 py-2 text-sm font-semibold rounded transition-colors ${
            tab === 'signin' ? 'bg-brand text-brand-ink' : 'text-muted hover:text-ink'
          }`}
        >
          <KeyRound size={16} aria-hidden="true" className="inline align-[-3px] mr-1.5" />Sign-in details
        </button>
      </div>

      {tab === 'students' ? <StudentsTab /> : tab === 'classes' ? (centre ? <BatchesTab /> : <ClassesTab />) : <HandoutTab />}
    </div>
  );
}

export default function StudentsPage() {
  return <Suspense><StudentsPageInner /></Suspense>;
}
