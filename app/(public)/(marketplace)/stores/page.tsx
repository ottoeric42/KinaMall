import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Store } from 'lucide-react';
import { queryPublicDiscoverStores } from '../../../../server/publicDiscovery.ts';
import { resolveCategoryBySlug } from '../../../../src/lib/slugs.ts';
import type { MarketplaceCategory } from '../../../../src/types/storefront.ts';
import { MarketplaceFooter } from '../MarketplaceFooter.tsx';
import { StoresDirectoryClient } from './StoresDirectoryClient.tsx';

export const dynamic = 'force-dynamic';

type RawSearchParams = Record<string, string | string[] | undefined>;

function readParam(params: RawSearchParams, key: string): string {
  const val = params[key];
  if (Array.isArray(val)) return (val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function parseCategory(raw: string): MarketplaceCategory | 'All' {
  if (!raw || raw.toLowerCase() === 'all') return 'All';
  const resolved = resolveCategoryBySlug(raw);
  return resolved ? resolved.id : 'All';
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const resolved = await searchParams;
  const query = readParam(resolved, 'q');
  const category = parseCategory(readParam(resolved, 'category'));
  const location = readParam(resolved, 'location');

  let title = 'Discover PNG Stores & Independent Brands';
  let description =
    'Explore verified Papua New Guinea storefronts, local retailers, and independent sellers across KinaMall.';

  if (query) {
    title = `Stores matching "${query}"`;
  } else if (category !== 'All') {
    title = `${category} Stores in Papua New Guinea`;
    description = `Discover verified ${category} shops and independent merchants selling on KinaMall.`;
  } else if (location && location !== 'All') {
    title = `Stores in ${location}, PNG`;
  }

  const hasFilters = Boolean(query || category !== 'All' || (location && location !== 'All'));

  return {
    title,
    description,
    alternates: {
      canonical: '/stores',
    },
    robots: hasFilters ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: `${title} — KinaMall`,
      description,
      url: '/stores',
      type: 'website',
      siteName: 'KinaMall',
      locale: 'en_PG',
      images: [
        {
          url: '/kinamall-symbol.png',
          width: 512,
          height: 512,
          alt: 'Discover Stores on KinaMall',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} — KinaMall`,
      description,
      images: ['/kinamall-symbol.png'],
    },
  };
}

export default async function DiscoverStoresPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const resolved = await searchParams;
  const query = readParam(resolved, 'q');
  const category = parseCategory(readParam(resolved, 'category'));
  const location = readParam(resolved, 'location') || 'All';

  const { stores } = await queryPublicDiscoverStores({
    q: query || undefined,
    category: category !== 'All' ? category : undefined,
    location: location !== 'All' ? location : undefined,
    limit: 100,
  });

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Discover Stores on KinaMall',
      description:
        'Explore independent Papua New Guinea storefronts and local businesses on KinaMall.',
      url: 'https://kinamall.com/stores',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      numberOfItems: stores.length,
      itemListElement: stores.slice(0, 20).map((store, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `https://kinamall.com/store/${encodeURIComponent(store.slug)}`,
        name: store.name,
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: 'https://kinamall.com/',
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Stores',
          item: 'https://kinamall.com/stores',
        },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-white pb-20 text-slate-900 md:pb-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <section className="mx-auto max-w-7xl px-4 py-5 md:px-6 md:py-7">
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-xs text-slate-500">
          <Link href="/" className="hover:text-[#B91C2B] hover:underline">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-medium text-slate-800">Stores</span>
        </nav>

        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
          <div>
            <h1
              className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              Discover Stores
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs text-slate-600 sm:text-sm">
              Explore brands, shop independent businesses and find something you love on KinaMall.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
              {stores.length} {stores.length === 1 ? 'published store' : 'published stores'}
            </span>
            <Link
              href="/seller/store-setup"
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#B91C2B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#991522] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C2B] whitespace-nowrap"
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              <span>Register Your Store</span>
            </Link>
          </div>
        </div>

        <StoresDirectoryClient
          stores={stores}
          initialQuery={query}
          initialCategory={category}
          initialLocation={location}
        />
      </section>

      <MarketplaceFooter />
    </div>
  );
}
