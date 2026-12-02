/** Plan S16: announcements people can read, with unread marks, and a screen to write them. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const news = vi.fn();
const readNews = vi.fn();
const readAllNews = vi.fn();
const list = vi.fn();
const create = vi.fn();
const update = vi.fn();
const publish = vi.fn();
const unpublish = vi.fn();

vi.mock('@/lib/api', () => ({
  portal: { news: (...a: unknown[]) => news(...a), readNews: (...a: unknown[]) => readNews(...a), readAllNews: (...a: unknown[]) => readAllNews(...a) },
  api: { announcements: {
    list: (...a: unknown[]) => list(...a), create: (...a: unknown[]) => create(...a), update: (...a: unknown[]) => update(...a),
    publish: (...a: unknown[]) => publish(...a), unpublish: (...a: unknown[]) => unpublish(...a),
  } },
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import { NewsFeed } from '@/components/news-feed';
import CommsPage from '@/app/dashboard/comms/page';

const item = (id: string, title: string, read: boolean) => ({ id, title, body: `${title} in full`, published_at: '2026-12-01T09:00:00Z', by: 'Mrs Ade', read });

beforeEach(() => { [news, readNews, readAllNews, list, create, update, publish, unpublish].forEach(f => f.mockReset()); });
afterEach(() => cleanup());

describe('reading announcements', () => {
  it('marks unread ones, and opening one shows it in full and marks it read', async () => {
    news.mockResolvedValue({ unread: 2, items: [item('a', 'Mid-term break', false), item('c', 'Open day', false), item('b', 'Sports day', true)] });
    readNews.mockResolvedValue({ read: true });
    const onChange = vi.fn();
    render(<NewsFeed onChange={onChange} />);
    expect(await screen.findByText('2 unread')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Unread')).toHaveLength(2);
    fireEvent.click(screen.getByText('Mid-term break'));
    expect(await screen.findByText('Mid-term break in full')).toBeInTheDocument();
    await waitFor(() => expect(readNews).toHaveBeenCalledWith('a'));
    expect(await screen.findByText('1 unread')).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  it('does not ask the server again for one already read', async () => {
    news.mockResolvedValue({ unread: 0, items: [item('b', 'Sports day', true)] });
    render(<NewsFeed />);
    fireEvent.click(await screen.findByText('Sports day'));
    expect(readNews).not.toHaveBeenCalled();
    expect(screen.getByText('You have read everything.')).toBeInTheDocument();
  });

  it('marks all as read', async () => {
    news.mockResolvedValueOnce({ unread: 2, items: [item('a', 'One', false), item('b', 'Two', false)] })
      .mockResolvedValueOnce({ unread: 0, items: [item('a', 'One', true), item('b', 'Two', true)] });
    readAllNews.mockResolvedValue({ read: 2 });
    render(<NewsFeed />);
    fireEvent.click(await screen.findByText('Mark all as read'));
    expect(await screen.findByText('You have read everything.')).toBeInTheDocument();
  });

  it('keeps an announcement unread when marking it fails, rather than pretending', async () => {
    news.mockResolvedValue({ unread: 1, items: [item('a', 'One', false)] });
    readNews.mockRejectedValue(new Error('network'));
    render(<NewsFeed />);
    fireEvent.click(await screen.findByText('One'));
    await waitFor(() => expect(readNews).toHaveBeenCalled());
    expect(screen.getByText('1 unread')).toBeInTheDocument();
  });

  it('says so when there is nothing, and offers Try again when it cannot load', async () => {
    news.mockResolvedValueOnce({ unread: 0, items: [] });
    render(<NewsFeed />);
    expect(await screen.findByText('There are no announcements yet.')).toBeInTheDocument();
    cleanup();
    news.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ unread: 0, items: [] });
    render(<NewsFeed />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not load');
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText('There are no announcements yet.')).toBeInTheDocument();
  });
});

const draft = { id: 'd1', title: 'Fees reminder', body: 'Pay by Friday.', audience: 'Parents Only', created_by_name: 'Admin', published_at: null, created_at: '2026-12-01T09:00:00Z' };

describe('writing announcements', () => {
  it('shows drafts and published ones, and who each is for', async () => {
    list.mockResolvedValue([draft, { ...draft, id: 'p1', title: 'Open day', audience: 'All', published_at: '2026-12-01T10:00:00Z' }]);
    render(<CommsPage />);
    expect(await screen.findByText('Fees reminder')).toBeInTheDocument();
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByText('Published')).toBeInTheDocument();
    expect(screen.getByText(/For parents only/)).toBeInTheDocument();
  });

  it('publishes straight away from the form, for the audience chosen', async () => {
    list.mockResolvedValue([]);
    create.mockResolvedValue({ ...draft, id: 'n1' });
    publish.mockResolvedValue({});
    render(<CommsPage />);
    fireEvent.click(await screen.findByText('New announcement'));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Sports day' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Friday at 10.' } });
    fireEvent.click(screen.getByLabelText(/Students only/));
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(create).toHaveBeenCalledWith({ title: 'Sports day', body: 'Friday at 10.', audience: 'Students Only' }));
    await waitFor(() => expect(publish).toHaveBeenCalledWith('n1'));
  });

  it('saves as a draft without publishing', async () => {
    list.mockResolvedValue([]);
    create.mockResolvedValue({ ...draft, id: 'n2' });
    render(<CommsPage />);
    fireEvent.click(await screen.findByText('New announcement'));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Idea' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Later.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save as draft' }));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(publish).not.toHaveBeenCalled();
  });

  it('cannot save an empty title or message', async () => {
    list.mockResolvedValue([]);
    render(<CommsPage />);
    fireEvent.click(await screen.findByText('New announcement'));
    expect(screen.getByRole('button', { name: 'Publish' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save as draft' })).toBeDisabled();
  });

  it('hides a published one and publishes a draft from the list', async () => {
    list.mockResolvedValue([draft, { ...draft, id: 'p1', title: 'Open day', published_at: '2026-12-01T10:00:00Z' }]);
    publish.mockResolvedValue({}); unpublish.mockResolvedValue({});
    render(<CommsPage />);
    await screen.findByText('Fees reminder');
    fireEvent.click(screen.getByText('Publish'));
    await waitFor(() => expect(publish).toHaveBeenCalledWith('d1'));
    fireEvent.click(screen.getByText('Hide'));
    await waitFor(() => expect(unpublish).toHaveBeenCalledWith('p1'));
  });

  it('says it could not load, with Try again', async () => {
    list.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([]);
    render(<CommsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not load');
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText('No announcements yet')).toBeInTheDocument();
  });
});
