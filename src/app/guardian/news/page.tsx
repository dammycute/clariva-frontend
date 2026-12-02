'use client';

import Link from 'next/link';
import { NewsFeed } from '@/components/news-feed';

export default function GuardianNewsPage() {
  return (
    <main className="max-w-3xl mx-auto px-6 py-8 min-h-dvh bg-page">
      <Link href="/guardian/dashboard" className="text-[13px] text-muted underline underline-offset-2 hover:text-ink">← Back to your children</Link>
      <h1 className="text-2xl font-semibold text-ink tracking-tight mt-3 mb-6">News from the school</h1>
      <NewsFeed />
    </main>
  );
}
