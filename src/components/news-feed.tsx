'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { portal, type News } from '@/lib/api';
import { LoadError } from '@/components/load-error';
import { Button } from '@/components/ui/button';

const when = (iso: string) => new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });

/** What the school has announced to this person. Unread ones are marked; opening one marks it read. */
export function NewsFeed({ onChange }: { onChange?: (unread: number) => void }) {
  const [news, setNews] = useState<News | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const wanted = useRef<string | null>(null);          // the one the bell sent us to (?open=...), opened once it has loaded
  useEffect(() => { wanted.current = new URLSearchParams(window.location.search).get('open'); }, []);

  const load = useCallback(() => {
    setFailed(false);
    portal.news().then(n => { setNews(n); onChange?.(n.unread); }).catch(() => setFailed(true));
  }, [onChange]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const id = wanted.current;
    const item = id && news?.items.find(i => i.id === id);
    if (!item) return;
    wanted.current = null;
    toggle(item.id, item.read);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [news]);

  async function toggle(id: string, wasRead: boolean) {
    const opening = open !== id;
    setOpen(opening ? id : null);
    if (opening && !wasRead) {
      try {
        await portal.readNews(id);
        window.dispatchEvent(new Event('inbox-changed'));            // the bell counts again
        setNews(n => {
          if (!n) return n;
          const items = n.items.map(i => (i.id === id ? { ...i, read: true } : i));
          const next = { unread: items.filter(i => !i.read).length, items };
          onChange?.(next.unread);
          return next;
        });
      } catch { /* it stays unread; opening it again tries again */ }
    }
  }

  async function readAll() {
    try { await portal.readAllNews(); window.dispatchEvent(new Event('inbox-changed')); load(); } catch { /* the list stays as it was */ }
  }

  if (failed) return <LoadError what="the announcements" onRetry={load} />;
  if (!news) return <p role="status" className="text-sm text-muted">Loading…</p>;
  if (news.items.length === 0) return <p className="text-sm text-muted border-t border-line pt-5">There are no announcements yet.</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-[13px] text-muted">{news.unread > 0 ? `${news.unread} unread` : 'You have read everything.'}</p>
        {news.unread > 0 && <Button variant="secondary" className="h-10 px-3" onClick={readAll}>Mark all as read</Button>}
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {news.items.map(item => (
          <li key={item.id}>
            <button type="button" onClick={() => toggle(item.id, item.read)} aria-expanded={open === item.id}
              className="w-full text-left py-3 cursor-pointer">
              <span className="flex items-center gap-2">
                {!item.read && <span className="inline-block w-2 h-2 rounded-full bg-brand shrink-0" aria-label="Unread" />}
                <span className={`text-sm ${item.read ? 'text-ink' : 'text-ink font-semibold'}`}>{item.title}</span>
              </span>
              <span className="block text-xs text-muted mt-0.5 tabular-nums">{when(item.published_at)}{item.by ? ` · ${item.by}` : ''}</span>
              {open === item.id && <span className="block text-sm text-ink mt-2 whitespace-pre-line">{item.body}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
