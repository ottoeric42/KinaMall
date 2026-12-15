import { NextResponse, type NextRequest } from 'next/server';

const DASHBOARD_PREFIXES = ['/seller', '/admin', '/account', '/builder'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isDashboard = DASHBOARD_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-kinamall-route-scope', isDashboard ? 'dashboard' : 'public');

  const rawHost = (request.headers.get('x-forwarded-host') || request.headers.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase()
    .split(':')[0];

  if (rawHost) {
    requestHeaders.set('x-kinamall-tenant-host', rawHost);
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.png|kinamall-symbol.png|apple-touch-icon.png|pwa-.*\\.png|manifest\\.webmanifest).*)',
  ],
};
