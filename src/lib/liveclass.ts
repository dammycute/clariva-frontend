import { request } from '@/lib/api';

/** Live video classes for tutorial centres (backend apps/liveclass). The video runs on LiveKit. */

export type LiveStatus = 'scheduled' | 'live' | 'ended' | 'cancelled';

export interface LiveClass {
  id: string; batch: string; batch_name: string; title: string; subject: string;
  tutor: string | null; tutor_name: string; starts_at: string; minutes: number;
  status: LiveStatus; started_at: string | null; ended_at: string | null; has_recording: boolean;
}

export interface JoinPass { url: string; token: string; tutor: boolean; title: string }

export interface AttendanceRow { id: string; name: string; present: boolean; minutes: number; joined_at: string | null; in_class: boolean }

type Page<T> = { results: T[] } | T[];
const rows = <T,>(data: Page<T>) => (Array.isArray(data) ? data : data.results);

const base = '/liveclass/classes';

export const liveClasses = {
  list: async (when?: 'upcoming' | 'past') =>
    rows(await request<Page<LiveClass>>('GET', `${base}/?page_size=200${when ? `&when=${when}` : ''}`)),
  get: (id: string) => request<LiveClass>('GET', `${base}/${id}/`),
  create: (body: { batch: string; title: string; subject?: string; starts_at: string; minutes: number }) =>
    request<LiveClass>('POST', `${base}/`, body),
  remove: (id: string) => request('DELETE', `${base}/${id}/`),
  start: (id: string) => request<LiveClass>('POST', `${base}/${id}/start/`),
  end: (id: string) => request<LiveClass>('POST', `${base}/${id}/end/`),
  join: (id: string) => request<JoinPass>('POST', `${base}/${id}/join/`),
  leave: (id: string) => request('POST', `${base}/${id}/leave/`),
  attendance: (id: string) =>
    request<{ class: LiveClass; students: AttendanceRow[]; present: number }>('GET', `${base}/${id}/attendance/`),
  recording: (id: string) => request<{ url: string }>('GET', `${base}/${id}/recording/`),
};

export const STATUS_LABEL: Record<LiveStatus, string> = {
  scheduled: 'Scheduled', live: 'Live now', ended: 'Ended', cancelled: 'Cancelled',
};

export function when(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
