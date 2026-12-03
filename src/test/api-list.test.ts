import { describe, it, expect, vi, afterEach } from 'vitest';
import { api } from '@/lib/api';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

type Page = { count?: number; next: string | null; results: { id: number }[] };

/** A server with `total` rows in pages of `size`, which also records which pages were asked for and when they overlapped. */
function server(total: number, size: number, withCount = true) {
  const asked: number[] = [];
  let running = 0, peak = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const page = Number(new URL(url, 'http://x').searchParams.get('page'));
    asked.push(page);
    running++; peak = Math.max(peak, running);
    await new Promise(r => setTimeout(r, 5));
    running--;
    const from = (page - 1) * size;
    const body: Page = {
      ...(withCount ? { count: total } : {}),
      next: from + size < total ? 'more' : null,
      results: Array.from({ length: Math.max(0, Math.min(size, total - from)) }, (_, i) => ({ id: from + i })),
    };
    return new Response(JSON.stringify(body), { status: 200 });
  }));
  return { asked, peak: () => peak };
}

describe('reading a whole list', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('reads the other pages at the same time and keeps the rows in order', async () => {
    const s = server(2300, 500);
    const rows = await api.students.list();
    expect(rows.map(r => (r as { id: number }).id)).toEqual(Array.from({ length: 2300 }, (_, i) => i));
    expect(s.asked.sort()).toEqual([1, 2, 3, 4, 5]);
    expect(s.peak()).toBeGreaterThan(1);
  });

  it('makes one request when everything fits on one page', async () => {
    const s = server(120, 500);
    expect(await api.students.list()).toHaveLength(120);
    expect(s.asked).toEqual([1]);
  });

  it('still follows the pages one by one when the server sends no count', async () => {
    const s = server(1200, 500, false);
    expect(await api.students.list()).toHaveLength(1200);
    expect(s.asked).toEqual([1, 2, 3]);
    expect(s.peak()).toBe(1);
  });

  it('can ask for only the first few rows, or only how many there are', async () => {
    const s = server(2300, 500);
    expect(await api.students.firstPage(5, { status: 'active' })).toHaveLength(500);   // the fake server ignores page_size
    expect(await api.students.count({ class_id: 'c1' })).toBe(2300);
    expect(s.asked).toEqual([1, 1]);
  });
});
