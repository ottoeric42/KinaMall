import type { NextConfig } from 'next';

const expressBackendOrigin = (
  process.env.KINAMALL_EXPRESS_ORIGIN || 'http://127.0.0.1:3000'
).replace(/\/+$/, '');

const nextConfig: NextConfig = {
  // Server rendering (SSR/ISR) enabled — never use static export ('export').
  typescript: {
    tsconfigPath: './tsconfig.next.json',
  },
  images: {
    // Preserve external seller image URLs and uploaded data URLs identically to Vite SPA.
    unoptimized: true,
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
