'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCircle2, FileText, Banknote, Megaphone, BarChart3, Settings, Pin } from 'lucide-react';
import { auth, portal, type Inbox, type InboxItem } from '@/lib/api';
import { inboxHref, newsPath } from '@/lib/inbox';
import { pushState, turnOffPush, turnOnPush } from '@/lib/push';

const TYPE_ICONS: Record<string, React.ReactNode> = {
  attendance: <CheckCircle2 size={14} className="text-brand" />,
  exam: <FileText size={14} className="text-ink" />,
  fee: <Banknote size={14} className="text-warning" />,
  announcement: <Megaphone size={14} className="text-brand" />,
  grade: <BarChart3 size={14} className="text-ink" />,
  system: <Settings size={14} className="text-muted" />,
};

const REFRESH_MS = 60_000;

/**
 * The bell for every role. It shows this person's own notices and the announcements meant for them. The number is
 * only what is still unread: clicking an item marks it read and opens the page it is about, so the number goes
 * down and disappears when nothing is left.
 */
export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [inbox, setInbox] = useState<Inbox>({ unread: 0, items: [] });
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const changes = useRef(0);          // counts what the person did here, so a refresh that started before it cannot undo it
  const role = auth.getRole();
  const [alerts, setAlerts] = useState<'on' | 'off' | 'blocked' | 'unavailable'>('unavailable');
  const [alertsBusy, setAlertsBusy] = useState(false);
  useEffect(() => { void pushState().then(setAlerts); }, []);

  async function toggleAlerts() {
    setAlertsBusy(true);
    try {
      if (alerts === 'on') { await turnOffPush(); setAlerts('off'); }
      else setAlerts(await turnOnPush());
    } catch { setAlerts(await pushState()); }
    setAlertsBusy(false);
  }

  const load = useCallback(() => {
    const started = changes.current;
    portal.inbox().then(data => { if (started === changes.current) { setInbox(data); setFailed(false); } }).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => { if (!document.hidden) load(); }, REFRESH_MS);
    window.addEventListener('inbox-changed', load);
    return () => { window.clearInterval(timer); window.removeEventListener('inbox-changed', load); };
  }, [load]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const toggle = () => {
    if (!open) load();
    setOpen(!open);
  };

  async function choose(item: InboxItem) {
    const href = inboxHref(item, role);
    if (!item.read) {
      changes.current += 1;
      // Show it as read at once; the server is told before we leave the page.
      setInbox(s => ({ unread: Math.max(0, s.unread - 1), items: s.items.map(i => (i.kind === item.kind && i.id === item.id ? { ...i, read: true } : i)) }));
      try { await portal.readInboxItem(item.kind, item.id); } catch { /* it stays unread on the server; the next refresh shows that */ }
    }
    setOpen(false);
    if (href) window.location.assign(href);
  }

  async function readAll() {
    changes.current += 1;
    setInbox(s => ({ unread: 0, items: s.items.map(i => ({ ...i, read: true })) }));
    try { await portal.readAllInbox(); } catch { load(); }
  }

  const unread = inbox.unread;
  return (
    <div ref={ref} className="relative">
      <button
        onClick={toggle}
        aria-label={`Notifications${unread > 0 ? ` (${unread} unread)` : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
        className="text-muted hover:text-ink relative w-9 h-9 flex items-center justify-center rounded hover:bg-surface-2 cursor-pointer transition-colors"
      >
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-danger text-brand-ink text-xs font-semibold rounded flex items-center justify-center px-1">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 max-w-[92vw] bg-surface border border-line rounded shadow-lg z-50 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-line flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={readAll} className="text-xs text-brand hover:underline cursor-pointer">Mark all as read</button>
            )}
          </div>
          <div className="max-h-72 overflow-y-auto">
            {failed && inbox.items.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted">Could not load your notifications.</div>
            ) : inbox.items.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted">No notifications</div>
            ) : (
              inbox.items.map(n => (
                <button
                  type="button" key={`${n.kind}-${n.id}`} onClick={() => choose(n)}
                  className={`w-full text-left px-4 py-2.5 hover:bg-page border-b border-line last:border-b-0 cursor-pointer ${!n.read ? 'bg-surface-2' : ''}`}
                >
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 flex-shrink-0" aria-hidden="true">
                      {TYPE_ICONS[n.type] || <Pin size={14} className="text-muted" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs text-ink ${!n.read ? 'font-semibold' : ''}`}>{n.title}</p>
                      <p className="text-xs text-muted mt-0.5 line-clamp-2">{n.message}</p>
                      <p className="text-xs text-muted mt-0.5">
                        {new Date(n.at).toLocaleDateString('en-NG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-brand mt-1 flex-shrink-0" aria-label="Unread" />}
                  </div>
                </button>
              ))
            )}
          </div>
          {(alerts === 'on' || alerts === 'off' || alerts === 'blocked') && (
            <div className="px-4 py-2 border-t border-line flex items-center justify-between gap-2">
              <p className="text-xs text-muted">
                {alerts === 'blocked' ? 'Alerts are blocked in your browser settings.' : alerts === 'on' ? 'Alerts are on for this device.' : 'Get alerts on this device.'}
              </p>
              {alerts !== 'blocked' && (
                <button type="button" onClick={toggleAlerts} disabled={alertsBusy} className="text-xs text-brand hover:underline cursor-pointer disabled:opacity-50 shrink-0">
                  {alerts === 'on' ? 'Turn off' : 'Turn on'}
                </button>
              )}
            </div>
          )}
          <div className="px-4 py-2 border-t border-line text-center">
            <Link href={newsPath(role)} onClick={() => setOpen(false)} className="text-xs text-brand hover:underline">See all announcements</Link>
          </div>
        </div>
      )}
    </div>
  );
}
