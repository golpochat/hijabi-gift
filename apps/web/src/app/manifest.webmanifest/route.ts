import { shopManifest } from '@/lib/pwa-manifest';

export function GET() {
  return Response.json(shopManifest(), {
    headers: {
      'Content-Type': 'application/manifest+json',
      'Cache-Control': 'no-cache',
    },
  });
}
