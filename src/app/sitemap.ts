import { headers } from 'next/headers';
import type { MetadataRoute } from 'next';
import { SITE_URL, isProductionHost } from '@/lib/seo';

// Only public pages of the real site. Sign-in and every signed-in area stay out, and so does every other host.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isProductionHost((await headers()).get('host'))) return [];
  return ['', '/schools', '/centres', '/register', '/terms'].map(path => ({
    url: `${SITE_URL}${path}`, changeFrequency: 'monthly', priority: path === '' ? 1 : 0.5,
  }));
}
