import type { InboxItem } from '@/lib/api';

/** Where each role reads its announcements. */
export function newsPath(role: string | null | undefined): string {
  switch (role) {
    case 'student': return '/student/news';
    case 'teacher': return '/teacher/news';
    case 'parent': return '/guardian/news';
    case 'bursary': return '/bursary/news';
    case 'principal': return '/principal/comms';
    default: return '/dashboard/comms';          // school admin and admin officer
  }
}

/** The page a click on this item opens, or '' when it has nowhere to go. An announcement opens itself in the list. */
export function inboxHref(item: InboxItem, role: string | null | undefined): string {
  if (item.kind === 'announcement') return `${newsPath(role)}?open=${encodeURIComponent(item.id)}`;
  return item.link || '';
}
