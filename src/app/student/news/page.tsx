'use client';

import { NewsFeed } from '@/components/news-feed';

export default function NewsPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold text-ink mb-1">Announcements</h1>
      <p className="text-xs text-muted mb-5">What your school has told you</p>
      <NewsFeed />
    </div>
  );
}
