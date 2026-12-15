import type { Metadata, Viewport } from 'next';
import React from 'react';
import './globals.css';

function resolveMetadataBase(): URL {
  const candidates = [process.env.NEXT_PUBLIC_SITE_URL, process.env.APP_URL];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed;
      }
    } catch {
      // Ignore placeholder or non-URL values such as MY_APP_URL
    }
  }
  return new URL('https://kinamall.com');
}

const DEFAULT_DESCRIPTION =
  'KinaMall multi-vendor ecommerce marketplace and independent seller storefront platform for Papua New Guinea.';

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: 'KinaMall — E-commerce for All',
    template: '%s — KinaMall',
  },
  description: DEFAULT_DESCRIPTION,
  openGraph: {
    title: 'KinaMall — E-commerce for All',
    description:
      'Buy, sell, and support Papua New Guinea businesses on KinaMall and independent seller storefronts.',
    type: 'website',
    siteName: 'KinaMall',
    locale: 'en_PG',
    url: '/',
    images: [
      {
        url: '/kinamall-symbol.png',
        width: 512,
        height: 512,
        alt: 'KinaMall — E-commerce for All',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KinaMall — E-commerce for All',
    description: DEFAULT_DESCRIPTION,
    images: ['/kinamall-symbol.png'],
  },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/favicon.png',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#B91C2B',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700&family=DM+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Manrope:wght@400;500;600;700&family=Outfit:wght@500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Public+Sans:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
