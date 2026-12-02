import { describe, it, expect } from 'vitest';
import { isProductionHost } from '@/lib/seo';

describe('which hosts may be listed in search', () => {
  it('allows only the real site', () => {
    expect(isProductionHost('clarriva.com')).toBe(true);
    expect(isProductionHost('www.clarriva.com')).toBe(true);
  });
  it('closes the test site, school addresses, look-alikes and local runs', () => {
    for (const host of ['test.clarriva.com', 'queens.clarriva.com', 'clarrivaxcom', 'clarriva.com.evil.test', 'localhost:3000', '', null]) {
      expect(isProductionHost(host), String(host)).toBe(false);
    }
  });
});
