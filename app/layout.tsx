import type { Metadata, Viewport } from 'next';
import { DM_Sans, Plus_Jakarta_Sans } from 'next/font/google';
import React from 'react';
import { PwaServiceWorkerRegister } from '../src/components/PwaServiceWorkerRegister.tsx';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-plus-jakarta',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-dm-sans',
});

function resolveMetadataBase(): URL {
  const candidates = [process.env.NEXT_PUBLIC_SITE_URL];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        if (parsed.hostname.toLowerCase() === 'www.kinamall.com') {
          parsed.hostname = 'kinamall.com';
        }
        return parsed;
      }
    } catch {
      // Fall through to canonical domain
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
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'KinaMall',
  },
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
    <html lang="en" className={`${plusJakartaSans.variable} ${dmSans.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;600;700&family=DM+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Manrope:wght@400;500;600;700&family=Outfit:wght@500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Public+Sans:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="min-h-screen bg-white text-slate-900 antialiased"
        style={{ fontFamily: 'var(--font-dm-sans), "DM Sans", sans-serif' }}
      >
        <PwaServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
