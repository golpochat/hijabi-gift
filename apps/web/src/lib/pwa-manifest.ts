import type { MetadataRoute } from 'next';
import { BRAND } from '@hijabigift/config';

export const PWA_ICONS: MetadataRoute.Manifest['icons'] = [
  { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

export const TILL_MANIFEST_PATH = '/till.webmanifest';

export function shopManifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: BRAND.name,
    short_name: BRAND.name,
    description: 'Shop hijabs, abayas, jilbabs, and prayer sets from Hijabi Gift, Dublin.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f6eefb',
    theme_color: '#5e2c8f',
    lang: 'en-IE',
    icons: PWA_ICONS,
  };
}

export function tillManifest(): MetadataRoute.Manifest {
  return {
    id: '/till',
    name: `${BRAND.name} Till`,
    short_name: 'HG Till',
    description: 'Hijabi Gift till and shop floor for Dublin.',
    start_url: '/staff/pos',
    scope: '/',
    display: 'standalone',
    background_color: '#f6eefb',
    theme_color: '#5e2c8f',
    lang: 'en-IE',
    icons: PWA_ICONS,
  };
}
