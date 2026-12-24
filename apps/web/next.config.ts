import type { NextConfig } from 'next';

const apiOrigin = process.env.API_ORIGIN ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@hijabigift/config',
    '@hijabigift/types',
    '@hijabigift/utils',
    '@hijabigift/ui',
  ],
  images: { remotePatterns: [{ protocol: 'https', hostname: 'placehold.co' }] },
  async headers() {
    const base = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ...(process.env.NODE_ENV === 'production'
        ? [{ key: 'Strict-Transport-Security', value: 'max-age=15552000; includeSubDomains' }]
        : []),
    ];
    return [
      {
        source: '/((?!admin|staff).*)',
        headers: [...base, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }],
      },
      {
        source: '/',
        headers: [...base, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }],
      },
      {
        source: '/admin',
        headers: [...base, { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' }],
      },
      {
        source: '/admin/:path*',
        headers: [...base, { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' }],
      },
      {
        source: '/staff',
        headers: [...base, { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' }],
      },
      {
        source: '/staff/:path*',
        headers: [...base, { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' }],
      },
      {
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }, { key: 'Service-Worker-Allowed', value: '/' }],
      },
      {
        source: '/manifest.webmanifest',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
      {
        source: '/till.webmanifest',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ];
  },
  async redirects() {
    const apex = 'https://hijabigift.com';
    const wwwHost = [{ type: 'host' as const, value: 'www.hijabigift.com' }];
    return [
      { source: '/', has: wwwHost, destination: `${apex}/`, permanent: true },
      { source: '/:path*', has: wwwHost, destination: `${apex}/:path*`, permanent: true },
      { source: '/faq', destination: '/delivery', permanent: true },
    ];
  },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${apiOrigin}/api/v1/:path*` }];
  },
};

export default nextConfig;
