import type { NextConfig } from 'next';

const expressBackendOrigin = (
  process.env.KINAMALL_EXPRESS_ORIGIN || 'http://127.0.0.1:3000'
).replace(/\/+$/, '');

const nextConfig: NextConfig = {
  // Server rendering (SSR) enabled — never use static export ('export').
  poweredByHeader: false,
  compress: true,
  typescript: {
    tsconfigPath: './tsconfig.next.json',
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: '**' },
    ],
  },
  async redirects() {
    return [
      {
        source: '/s/:slug',
        destination: '/store/:slug',
        permanent: true,
      },
      {
        source: '/s/:slug/page/:pageSlug',
        destination: '/store/:slug?page=:pageSlug',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self)',
          },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
        ],
      },
      {
        source: '/api/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store',
          },
        ],
      },
    ];
  },
  async rewrites() {
    return {
      // Fallback rewrites ensure Next-native route handlers (e.g. /api/next-health) run first,
      // while all existing Express API routes remain seamlessly bridged when Next runs standalone.
      fallback: [
        {
          source: '/api/:path*',
          destination: `${expressBackendOrigin}/api/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
