import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MapPin, Plus, ShoppingBag, Store } from 'lucide-react';
import { PaymentDeliveryStrip } from '../../../src/components/PaymentDeliveryStrip.tsx';
import { getMarketplaceHomeSsrData } from '../../../src/lib/server/marketplaceData.ts';
import {
  HomeBuyingWorksBridge,
  HomeCategoriesSection,
  HomeDiscoverStoresSection,
  HomeProductCarouselBand,
  HomePwaInstallBridge,
} from './HomeSectionIslands.tsx';

export const dynamic = 'force-dynamic';

const HOMEPAGE_TITLE = 'KinaMall — PNG Multi-Vendor Marketplace & Online Stores';
const HOMEPAGE_DESCRIPTION =
  'Shop electronics, apparel, food, crafts, and local essentials directly from verified Papua New Guinea businesses and independent storefronts on KinaMall.';

export const metadata: Metadata = {
  title: {
    absolute: HOMEPAGE_TITLE,
  },
  description: HOMEPAGE_DESCRIPTION,
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: HOMEPAGE_TITLE,
    description: HOMEPAGE_DESCRIPTION,
    url: '/',
    type: 'website',
    siteName: 'KinaMall',
    locale: 'en_PG',
    images: [
      {
        url: '/kinamall-symbol.png',
        width: 512,
        height: 512,
        alt: 'KinaMall — PNG Multi-Vendor Marketplace',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: HOMEPAGE_TITLE,
    description: HOMEPAGE_DESCRIPTION,
    images: ['/kinamall-symbol.png'],
  },
};

export default async function MarketplaceHomePage() {
  const data = await getMarketplaceHomeSsrData();

  const featuredSplitIndex = Math.ceil(data.featuredProducts.length / 2);
  const featuredRow1 = data.featuredProducts.slice(0, featuredSplitIndex);
  const featuredRow2 = data.featuredProducts.slice(featuredSplitIndex);

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'KinaMall',
      description: HOMEPAGE_DESCRIPTION,
      url: 'https://kinamall.com',
      logo: 'https://kinamall.com/kinamall-symbol.png',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'KinaMall',
      url: 'https://kinamall.com',
      potentialAction: {
        '@type': 'SearchAction',
        target: 'https://kinamall.com/search?q={search_term_string}',
        'query-input': 'required name=search_term_string',
      },
    },
  ];

  return (
    <div className="min-h-screen bg-white pb-20 text-slate-900 md:pb-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* Quick Access & Discovery Section */}
      <section
        aria-label="Quick access and marketplace discovery"
        className="border-b border-slate-100 bg-white"
      >
        <div className="mx-auto max-w-7xl px-4 py-3.5 md:px-6 md:py-4">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Link
              href="/search"
              className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-center shadow-xs transition-colors hover:border-[#B91C2B]/40 hover:bg-red-50/30 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-3 sm:text-left"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-100 bg-red-50 text-[#B91C2B] transition-colors group-hover:bg-[#B91C2B] group-hover:text-white">
                <ShoppingBag className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span
                  className="block text-xs font-bold tracking-tight text-slate-900 sm:text-sm"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  Shop
                </span>
                <span className="mt-0.5 block truncate text-[10px] leading-tight text-slate-500 sm:text-xs">
                  Discover Products
                </span>
              </span>
            </Link>

            <Link
              href="/stores"
              className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-center shadow-xs transition-colors hover:border-[#B91C2B]/40 hover:bg-red-50/30 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-3 sm:text-left"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-900 transition-colors group-hover:border-[#B91C2B] group-hover:bg-[#B91C2B] group-hover:text-white">
                <Store className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span
                  className="block text-xs font-bold tracking-tight text-slate-900 sm:text-sm"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  Stores
                </span>
                <span className="mt-0.5 block truncate text-[10px] leading-tight text-slate-500 sm:text-xs">
                  Explore Sellers
                </span>
              </span>
            </Link>

            <Link
              href="/seller/store-setup"
              className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-center shadow-xs transition-colors hover:border-[#B91C2B]/40 hover:bg-red-50/30 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-3 sm:text-left"
            >
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-100 bg-red-50 text-[#B91C2B] transition-colors group-hover:bg-[#B91C2B] group-hover:text-white">
                <Store className="h-4.5 w-4.5" aria-hidden="true" />
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-red-200 bg-white text-[#B91C2B] shadow-2xs">
                  <Plus className="h-2.5 w-2.5 stroke-[2.5]" aria-hidden="true" />
                </span>
              </span>
              <span className="min-w-0">
                <span
                  className="block text-xs font-bold tracking-tight text-slate-900 sm:text-sm"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  Sell
                </span>
                <span className="mt-0.5 block truncate text-[10px] leading-tight text-slate-500 sm:text-xs">
                  Open Your Store
                </span>
              </span>
            </Link>
          </div>

          <Link
            href="/search"
            className="group mt-2.5 flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left shadow-xs transition-colors hover:border-slate-300 hover:bg-white sm:px-4"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white transition-colors group-hover:bg-[#B91C2B]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1
                  className="truncate text-xs font-bold text-slate-900 sm:text-sm"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  Shop Across Papua New Guinea
                </h1>
                <p className="truncate text-[11px] text-slate-600 sm:text-xs">
                  Discover local businesses and products nationwide.
                </p>
              </div>
            </div>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[#B91C2B] transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>

      {/* Shop by Category — Dynamic Two-Row Carousel with View All Categories toggle */}
      <HomeCategoriesSection />

      {/* 1. Featured Products */}
      <section className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-6">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2
              className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              Featured Products
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Direct from verified Papua New Guinea stores · Prices in PNG Kina (PGK)
            </p>
          </div>
          <Link
            href="/search?sort=featured"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-4 space-y-3 md:space-y-5">
          <HomeProductCarouselBand
            products={featuredRow1}
            direction="left"
            speedPxPerSec={30}
            ariaLabel="Featured products row 1"
          />
          {featuredRow2.length > 0 && (
            <HomeProductCarouselBand
              products={featuredRow2}
              direction="right"
              speedPxPerSec={30}
              ariaLabel="Featured products row 2"
            />
          )}
        </div>
      </section>

      {/* 2. Trending Now */}
      <section className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-6">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2
              className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              Trending Now
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Rising shopper views, clicks, and recent marketplace demand across PNG
            </p>
          </div>
          <Link
            href="/search?sort=trending"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-4">
          <HomeProductCarouselBand
            products={data.trendingProducts}
            direction="left"
            speedPxPerSec={30}
            ariaLabel="Trending now products"
          />
        </div>
      </section>

      {/* 3. New Arrivals */}
      <section className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-6">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2
              className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              New Arrivals
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Latest approved listings published by independent KinaMall sellers
            </p>
          </div>
          <Link
            href="/search?sort=newest"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-4">
          <HomeProductCarouselBand
            products={data.newArrivalsProducts}
            direction="right"
            speedPxPerSec={30}
            ariaLabel="New arrivals products"
          />
        </div>
      </section>

      {/* 4. Best Sellers */}
      <section className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-6">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2
              className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              Best Sellers
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Highest sales volume from verified customer orders
            </p>
          </div>
          <Link
            href="/search?sort=bestsellers"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {data.bestSellersProducts.length === 0 ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
            Best seller rankings update automatically as verified customer orders are completed.
          </div>
        ) : (
          <div className="mt-4">
            <HomeProductCarouselBand
              products={data.bestSellersProducts}
              direction="left"
              speedPxPerSec={30}
              ariaLabel="Best sellers products"
            />
          </div>
        )}
      </section>

      {/* Discover Stores */}
      <section className="mx-auto max-w-7xl px-4 py-8 md:px-6">
        <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-5 md:p-7">
          <div className="flex items-start justify-between gap-3 sm:items-end">
            <div className="min-w-0">
              <h2
                className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                Discover Stores
              </h2>
              <p className="mt-1 text-xs text-slate-600 md:text-sm">
                Explore independent PNG businesses and shop directly from their online stores.
              </p>
            </div>
            <Link
              href="/stores"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0 md:text-sm"
            >
              <span>Browse All Stores</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <HomeDiscoverStoresSection tenants={data.activeTenants} />
        </div>
      </section>

      {/* How Buying on KinaMall Works */}
      <HomeBuyingWorksBridge />

      {/* Payment & Delivery Options Strip */}
      <PaymentDeliveryStrip />

      {/* Footer */}
      <footer className="mt-10 border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-8 md:flex-row md:items-center md:px-6">
          <div className="flex items-center gap-3">
            <Image
              src="/assets/aistudio/133f538b-e12b-4b2c-92de-dc3bdbe7d20c_d52d9f98.png"
              alt="KinaMall official logo"
              width={40}
              height={40}
              referrerPolicy="no-referrer"
              className="h-10 w-10 shrink-0 rounded-lg object-contain"
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                KinaMall <span className="font-normal text-slate-500">· E-commerce for All</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Multi-vendor PNG marketplace &amp; independent seller storefront platform.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-600">
              Powered by <strong className="font-semibold text-slate-900">BANKBUGSfx</strong>
            </span>
            <HomePwaInstallBridge />
          </div>
        </div>
      </footer>
    </div>
  );
}
