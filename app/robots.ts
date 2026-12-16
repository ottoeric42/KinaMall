import type { MetadataRoute } from 'next';

export const CANONICAL_SITE_ORIGIN = 'https://kinamall.com';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/'],
        disallow: [
          '/api/',
          '/admin',
          '/admin/',
          '/seller',
          '/seller/',
          '/builder',
          '/builder/',
          '/account',
          '/account/',
          '/login',
          '/register',
          '/signup',
          '/search',
          '/offline',
        ],
      },
    ],
    sitemap: `${CANONICAL_SITE_ORIGIN}/sitemap.xml`,
    host: CANONICAL_SITE_ORIGIN,
  };
}
