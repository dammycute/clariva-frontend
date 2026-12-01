import { describe, expect, it, vi } from 'vitest';

const request = vi.fn();
vi.mock('@/lib/api', () => ({ request: (...args: unknown[]) => request(...args) }));

import { generateSummary, releasedSummary, reportCards } from '@/lib/report-cards';

describe('report card messages', () => {
  it('says why students were left out, grouped by reason', () => {
    const text = generateSummary({
      generated: 1,
      skipped_details: [
        { student: 'Ada', reason: 'No approved marks yet.' },
        { student: 'Bola', reason: 'No approved marks yet.' },
        { student: 'Chi', reason: 'Already released. Unrelease it first to change it.' },
      ],
    });
    expect(text).toBe('Generated 1 report card. Left out: No approved marks yet. Ada, Bola. '
      + 'Already released. Unrelease it first to change it. Chi.');
  });

  it('shortens a long list of names', () => {
    const skipped_details = Array.from({ length: 8 }, (_, i) => ({ student: `S${i}`, reason: 'No approved marks yet.' }));
    expect(generateSummary({ generated: 0, skipped_details })).toContain('S4 and 3 more.');
  });

  it('never claims a release that did not happen', () => {
    expect(releasedSummary(0)).toBe('Nothing new to release.');
    expect(releasedSummary(2)).toContain('2 report cards');
  });

  it('releases a class in one request', async () => {
    request.mockResolvedValue({ released: 3 });
    await reportCards.releaseClass({ class_id: 'c', term: '1st Term', academic_year: '2025/2026' });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith('POST', '/results/report-cards/release_class/',
      { class_id: 'c', term: '1st Term', academic_year: '2025/2026' });
  });
});
