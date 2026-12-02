import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Clarriva', short_name: 'Clarriva', description: 'School management for Nigerian secondary schools.',
    start_url: '/login', display: 'standalone', background_color: '#FFFFFF', theme_color: '#14145A',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  };
}
