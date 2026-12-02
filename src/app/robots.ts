import { headers } from 'next/headers';
import type { MetadataRoute } from 'next';
import { SITE_URL, PRIVATE_PATHS, isProductionHost } from '@/lib/seo';

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Anywhere but the real site (test.clarriva.com, a school's own address, a local run) is closed to search.
  if (!isProductionHost((await headers()).get('host'))) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return { rules: [{ userAgent: '*', allow: '/', disallow: PRIVATE_PATHS }], sitemap: `${SITE_URL}/sitemap.xml` };
}
