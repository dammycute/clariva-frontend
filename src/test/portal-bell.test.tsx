// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  props: null as null | Record<string, unknown>,
  role: 'student',
  inbox: vi.fn(),
  readItem: vi.fn(),
  readAll: vi.fn(),
  news: vi.fn(),
  readNews: vi.fn(),
}));
vi.mock('@/components/portal-shell', () => ({
  PortalShell: (props: Record<string, unknown>) => { mocks.props = props; return null; },
}));
vi.mock('@/lib/api', () => ({
  auth: { getRole: () => mocks.role },
  portal: {
    inbox: mocks.inbox, readInboxItem: mocks.readItem, readAllInbox: mocks.readAll,
    news: mocks.news, readNews: mocks.readNews, readAllNews: vi.fn(),
  },
}));

import NotificationBell from '@/components/notification-bell';
import { NewsFeed } from '@/components/news-feed';
import PrincipalLayout from '@/app/principal/layout';
import StudentLayout from '@/app/student/layout';
import TeacherLayout from '@/app/teacher/layout';
import { inboxHref, newsPath } from '@/lib/inbox';

const item = (over: Record<string, unknown>) => ({
  id: 'n1', kind: 'notification', type: 'attendance', title: 'Attendance Recorded', message: 'Marked present.',
  link: '/student/attendance', read: false, at: '2026-12-04T09:00:00Z', ...over,
});

describe('the bell is on for every role that has a top bar', () => {
  afterEach(() => { cleanup(); mocks.props = null; });
  it.each([['student', StudentLayout], ['teacher', TeacherLayout], ['principal', PrincipalLayout]] as const)('%s', (_role, Layout) => {
    render(<Layout>x</Layout>);
    expect(mocks.props?.bell).toBe(true);
  });
});

describe('where an item leads', () => {
  it('opens an announcement in the list of the role, and a notice on its own page', () => {
    expect(inboxHref(item({ kind: 'announcement', id: 'a 1' }) as never, 'teacher')).toBe('/teacher/news?open=a%201');
    expect(inboxHref(item({}) as never, 'student')).toBe('/student/attendance');
    expect(inboxHref(item({ link: '' }) as never, 'student')).toBe('');
    expect(['student', 'teacher', 'parent', 'bursary', 'principal', 'school_admin'].map(newsPath)).toEqual([
      '/student/news', '/teacher/news', '/guardian/news', '/bursary/news', '/principal/comms', '/dashboard/comms']);
  });
});

describe('the bell', () => {
  const assign = vi.fn();
  beforeEach(() => {
    mocks.role = 'student';
    mocks.inbox.mockReset().mockResolvedValue({
      unread: 2,
      items: [
        item({}),
        item({ id: 'a1', kind: 'announcement', type: 'announcement', title: 'Sports day', message: 'On Friday.', link: '' }),
        item({ id: 'n2', title: 'Old one', read: true }),
      ],
    });
    mocks.readItem.mockReset().mockResolvedValue({ read: true });
    mocks.readAll.mockReset().mockResolvedValue({ read: 2 });
    assign.mockReset();
    Object.defineProperty(window, 'location', { value: { ...window.location, assign, search: '' }, writable: true });
  });
  afterEach(cleanup);

  it('counts only what is unread, and says nothing when there is nothing', async () => {
    render(<NotificationBell />);
    expect(await screen.findByLabelText('Notifications (2 unread)')).toBeTruthy();
    cleanup();
    mocks.inbox.mockResolvedValue({ unread: 0, items: [item({ read: true })] });
    render(<NotificationBell />);
    await waitFor(() => expect(mocks.inbox).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText('Notifications')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
  });

  it('marks a notice read, lowers the number and opens its page', async () => {
    render(<NotificationBell />);
    fireEvent.click(await screen.findByLabelText('Notifications (2 unread)'));
    fireEvent.click(screen.getByText('Attendance Recorded'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/student/attendance'));
    expect(mocks.readItem).toHaveBeenCalledWith('notification', 'n1');
  });

  it('opens an announcement in the announcements page and marks it read', async () => {
    render(<NotificationBell />);
    fireEvent.click(await screen.findByLabelText('Notifications (2 unread)'));
    fireEvent.click(screen.getByText('Sports day'));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/student/news?open=a1'));
    expect(mocks.readItem).toHaveBeenCalledWith('announcement', 'a1');
  });

  it('does not tell the server again about something already read', async () => {
    render(<NotificationBell />);
    fireEvent.click(await screen.findByLabelText('Notifications (2 unread)'));
    fireEvent.click(screen.getByText('Old one'));
    await waitFor(() => expect(assign).toHaveBeenCalled());
    expect(mocks.readItem).not.toHaveBeenCalled();
  });

  it('marks everything read in one go', async () => {
    render(<NotificationBell />);
    fireEvent.click(await screen.findByLabelText('Notifications (2 unread)'));
    mocks.readAll.mockImplementation(async () => { mocks.inbox.mockResolvedValue({ unread: 0, items: [item({ read: true })] }); return { read: 2 }; });
    fireEvent.click(screen.getByText('Mark all as read'));
    await waitFor(() => expect(mocks.readAll).toHaveBeenCalled());
    expect(await screen.findByLabelText('Notifications')).toBeTruthy();
    expect(screen.queryByText('Mark all as read')).toBeNull();
  });

  it('counts again when an announcement is read on the page', async () => {
    render(<NotificationBell />);
    await screen.findByLabelText('Notifications (2 unread)');
    mocks.inbox.mockResolvedValue({ unread: 1, items: [] });
    window.dispatchEvent(new Event('inbox-changed'));
    expect(await screen.findByLabelText('Notifications (1 unread)')).toBeTruthy();
  });
});

describe('the announcements page opened from the bell', () => {
  beforeEach(() => {
    mocks.news.mockReset().mockResolvedValue({
      unread: 1,
      items: [
        { id: 'a1', title: 'Sports day', body: 'Friday at ten.', published_at: '2026-12-01T09:00:00Z', by: 'Admin', read: false },
        { id: 'a2', title: 'Other', body: 'Something else.', published_at: '2026-12-02T09:00:00Z', by: 'Admin', read: true },
      ],
    });
    mocks.readNews.mockReset().mockResolvedValue({ read: true });
  });
  afterEach(cleanup);

  it('opens the announcement it was sent for and marks it read', async () => {
    Object.defineProperty(window, 'location', { value: { ...window.location, search: '?open=a1' }, writable: true });
    render(<NewsFeed />);
    expect(await screen.findByText('Friday at ten.')).toBeTruthy();
    await waitFor(() => expect(mocks.readNews).toHaveBeenCalledWith('a1'));
    expect(screen.queryByText('Something else.')).toBeNull();
  });

  it('opens nothing by itself when it was not sent for one', async () => {
    Object.defineProperty(window, 'location', { value: { ...window.location, search: '' }, writable: true });
    render(<NewsFeed />);
    await screen.findByText('Sports day');
    expect(screen.queryByText('Friday at ten.')).toBeNull();
    expect(mocks.readNews).not.toHaveBeenCalled();
  });
});
