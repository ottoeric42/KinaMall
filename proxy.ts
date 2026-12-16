import { NextResponse, type NextRequest } from 'next/server';

const DASHBOARD_PREFIXES = ['/seller', '/admin', '/account', '/builder'];
const AUTH_AND_UTILITY_NOINDEX_PREFIXES = ['/login', '/register', '/signup', '/offline'];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const rawHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .split(':')[0];

  // Enforce canonical apex domain kinamall.com (prevent duplicate www indexing)
  if (rawHost === 'www.kinamall.com') {
    const target = new URL(`${pathname}${search}`, 'https://kinamall.com');
    return NextResponse.redirect(target, 308);
  }

  const isDashboard = DASHBOARD_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isAuthNoindex = AUTH_AND_UTILITY_NOINDEX_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  const isSearchPage = pathname === '/search' || pathname.startsWith('/search/');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-kinamall-route-scope', isDashboard ? 'dashboard' : 'public');

  if (rawHost) {
    requestHeaders.set('x-kinamall-tenant-host', rawHost);
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (isDashboard || isAuthNoindex) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    response.headers.set('Cache-Control', 'private, no-store');
  } else if (isSearchPage) {
    response.headers.set('X-Robots-Tag', 'noindex, follow');
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.png|kinamall-symbol.png|apple-touch-icon.png|pwa-.*\\.png|manifest\\.webmanifest|sitemap\\.xml|robots\\.txt|sw\\.js).*)',
  ],
};
