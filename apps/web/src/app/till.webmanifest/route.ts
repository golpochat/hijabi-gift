import { tillManifest } from '@/lib/pwa-manifest';

export function GET() {
  return Response.json(tillManifest(), {
    headers: {
      'Content-Type': 'application/manifest+json',
      'Cache-Control': 'no-cache',
    },
  });
}
