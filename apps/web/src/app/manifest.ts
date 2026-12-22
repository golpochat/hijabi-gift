import type { MetadataRoute } from 'next';
import { BRAND } from '@hijabigift/config';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name} Till`,
    short_name: BRAND.name,
    description: 'Hijabi Gift till and admin for Dublin shop floor.',
    start_url: '/staff/pos',
    scope: '/',
    display: 'standalone',
    background_color: '#f6eefb',
    theme_color: '#5e2c8f',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
