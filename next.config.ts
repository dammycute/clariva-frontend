import type { NextConfig } from "next";

import { PRIVATE_PATHS } from './src/lib/seo';

const PAGES = PRIVATE_PATHS.filter(p => p !== '/api/');

const nextConfig: NextConfig = {
  async headers() {
    const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }];
    return [
      // Any host that is not the real site (test.clarriva.com, a school's own address) is never listed.
      { source: '/:path*', has: [{ type: 'host', value: '(?!(www\\.)?clarriva\\.com$).*' }], headers: noindex },
      // Signed-in and token pages are never listed in search.
      ...PAGES.flatMap(p => [{ source: p, headers: noindex }, { source: `${p}/:path*`, headers: noindex }]),
      // The set-password link must never leak as a referrer.
      { source: '/set-password', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
    ];
  },
  async redirects() {
    return [
      // The platform console moved from /super_admin to /admin; keep old links and bookmarks working.
      // The schools and centres pages are one homepage now.
      { source: '/schools', destination: '/', permanent: true },
      { source: '/centres', destination: '/?for=centres', permanent: true },
      { source: '/super_admin', destination: '/admin', permanent: false },
      { source: '/super_admin/:path*', destination: '/admin/:path*', permanent: false },
    ];
  },
};

export default process.env.HUB_EXPORT ? { output: 'export', distDir: '.next-hub', images: { unoptimized: true }, trailingSlash: true, pageExtensions: ['hub.tsx', 'hub.ts'], env: { NEXT_PUBLIC_HUB: '1' } } satisfies NextConfig : nextConfig;
