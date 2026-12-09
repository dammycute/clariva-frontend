import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Clarriva',
    short_name: 'Clarriva',
    description: 'Software for Nigerian schools and tutorial centres.',
    // On a school's or centre's own address "/" is its sign-in page; signed-in users go straight to their portal.
    start_url: '/login',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#FFFFFF',
    theme_color: '#14145A',
    categories: ['education', 'productivity'],
    lang: 'en-NG',
    icons: [
      { src: '/pwa-icon/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon/192?maskable=1', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/pwa-icon/512?maskable=1', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  };
}
