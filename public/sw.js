// KinaMall Next.js Production Service Worker
// Caches immutable public static assets and public offline fallback ONLY.
// Strictly excludes /api/*, authenticated dashboards, and private user routes.

const CACHE_VERSION = 'kinamall-pwa-v1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const PUBLIC_PAGE_CACHE = `${CACHE_VERSION}-pages`;

const PRECACHE_ASSETS = [
  '/offline',
  '/favicon.png',
  '/kinamall-symbol.png',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/manifest.webmanifest',
];

const PRIVATE_ROUTE_PREFIXES = [
  '/api',
  '/account',
  '/seller',
  '/builder',
  '/admin',
  '/login',
  '/register',
  '/signup',
];

function isPrivateOrApiPath(pathname) {
  return PRIVATE_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isImmutableStaticAsset(pathname) {
  return (
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/src/assets/') ||
    /\.(?:png|jpg|jpeg|webp|avif|svg|ico|woff2?)$/i.test(pathname)
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(CACHE_VERSION))
            .map((staleKey) => caches.delete(staleKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Only handle same-origin requests plus Google Fonts stylesheet/woff2
  const isSameOrigin = url.origin === self.location.origin;
  const isGoogleFont =
    url.origin === 'https://fonts.googleapis.com' ||
    url.origin === 'https://fonts.gstatic.com';

  if (!isSameOrigin && !isGoogleFont) return;

  // Never intercept or cache API calls, auth endpoints, or private workspaces
  if (isSameOrigin && isPrivateOrApiPath(url.pathname)) {
    return;
  }

  // Never cache RSC data payloads with potential user-specific headers
  if (isSameOrigin && (url.searchParams.has('_rsc') || request.headers.has('RSC'))) {
    return;
  }

  // HTML page navigations (public pages only): Network-first, fallback to cached page or /offline
  if (request.mode === 'navigate' && isSameOrigin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const cacheControl = response.headers.get('cache-control') || '';
          if (
            response.ok &&
            response.type === 'basic' &&
            !cacheControl.includes('no-store') &&
            !cacheControl.includes('private')
          ) {
            const copy = response.clone();
            caches.open(PUBLIC_PAGE_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const offlinePage = await caches.match('/offline');
          if (offlinePage) return offlinePage;
          return new Response('Offline — please reconnect to KinaMall.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        })
    );
    return;
  }

  // Google Fonts & immutable static image/JS/CSS assets: Stale-while-revalidate / Cache-first
  if (isGoogleFont || isImmutableStaticAsset(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok && (response.type === 'basic' || isGoogleFont)) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
