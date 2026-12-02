import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

// Only public pages. Sign-in and every signed-in area stay out.
export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/onboard', '/terms'].map(path => ({
    url: `${SITE_URL}${path}`, changeFrequency: 'monthly', priority: path === '' ? 1 : 0.5,
  }));
}
