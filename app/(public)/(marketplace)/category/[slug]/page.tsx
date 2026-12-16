import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, LayoutGrid } from 'lucide-react';
import { CATEGORY_ICON_MAP } from '../../../../../src/config/categoryIcons.ts';
import { getPublicCategoryDetailSsrData } from '../../../../../src/lib/server/marketplaceData.ts';
import { CATEGORY_METAS, resolveCategoryBySlug } from '../../../../../src/lib/slugs.ts';
import type { DiscoverySortMode } from '../../../../../src/types/storefront.ts';
import { MarketplaceFooter } from '../../MarketplaceFooter.tsx';
import { ProductCatalogClient } from '../../ProductCatalogClient.tsx';

export const dynamic = 'force-dynamic';

type RawSearchParams = Record<string, string | string[] | undefined>;

function readParam(params: RawSearchParams, key: string): string {
  const val = params[key];
  if (Array.isArray(val)) return (val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function parseSort(raw: string): DiscoverySortMode {
  if (
    raw === 'trending' ||
    raw === 'newest' ||
    raw === 'bestsellers' ||
    raw === 'price-asc' ||
    raw === 'price-desc'
  ) {
    return raw;
  }
  return 'featured';
}

function parsePage(raw: string): number {
  const num = Number.parseInt(raw, 10);
  return Number.isFinite(num) && num >= 1 ? num : 1;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const [{ slug }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const resolved = resolveCategoryBySlug(slug);

  if (!resolved) {
    return {
      title: 'Category Not Found',
      description: 'The requested marketplace category does not exist on KinaMall.',
      robots: { index: false, follow: false },
    };
  }

  const query = readParam(resolvedSearchParams, 'q');
  const location = readParam(resolvedSearchParams, 'location');
  const sort = parseSort(readParam(resolvedSearchParams, 'sort'));
  const page = parsePage(readParam(resolvedSearchParams, 'page'));
  const hasFilterQuery = Boolean(
    query || (location && location !== 'All') || sort !== 'featured' || page > 1
  );

  const title = `${resolved.label} in Papua New Guinea`;
  const description = `Shop ${resolved.label} (${resolved.subtitle.toLowerCase()}) from verified Papua New Guinea sellers on KinaMall. Compare prices in PGK and order online.`;
  const canonicalPath = `/category/${resolved.slug}`;

  return {
    title,
    description:
      description.length > 160 ? `${description.slice(0, 157).trim()}...` : description,
    alternates: {
      canonical: canonicalPath,
    },
    robots: hasFilterQuery
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title: `${title} — KinaMall`,
      description,
      url: canonicalPath,
      type: 'website',
      siteName: 'KinaMall',
      locale: 'en_PG',
      images: [
        {
          url: '/kinamall-symbol.png',
          width: 512,
          height: 512,
          alt: `${resolved.label} on KinaMall`,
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

export default async function CategoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { slug } = await params;
  const resolvedSearchParams = await searchParams;
  const query = readParam(resolvedSearchParams, 'q');
  const location = readParam(resolvedSearchParams, 'location') || 'All';
  const sort = parseSort(readParam(resolvedSearchParams, 'sort'));
  const page = parsePage(readParam(resolvedSearchParams, 'page'));

  const data = await getPublicCategoryDetailSsrData(slug, {
    q: query,
    location,
    sort,
    page,
    pageSize: 24,
  });

  if (!data) {
    notFound();
  }

  const CategoryIcon = CATEGORY_ICON_MAP[data.category.id];
  const canonicalUrl = `https://kinamall.com/category/${data.category.slug}`;

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${data.category.label} in Papua New Guinea`,
      description: `${data.category.subtitle} — verified listings on KinaMall.`,
      url: canonicalUrl,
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
          name: 'Categories',
          item: 'https://kinamall.com/categories',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: data.category.label,
          item: canonicalUrl,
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

      <div className="mx-auto max-w-7xl px-4 py-5 md:px-6 md:py-6">
        <nav
          aria-label="Breadcrumb"
          className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
        >
          <Link href="/" className="hover:text-[#B91C2B] hover:underline">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <Link href="/categories" className="hover:text-[#B91C2B] hover:underline">
            Categories
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-medium text-slate-800">{data.category.label}</span>
        </nav>

        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
          <div className="flex items-start gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-[#B91C2B]">
              <CategoryIcon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h1
                className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                {data.category.label}
              </h1>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                {data.category.subtitle} · Verified PNG storefronts and listings
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/categories"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#B91C2B]" aria-hidden="true" />
              <span>All Categories</span>
            </Link>
            <p className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
              {data.totalProducts} {data.totalProducts === 1 ? 'listing' : 'listings'}
            </p>
          </div>
        </div>

        {/* Horizontal Category Switcher Bar */}
        <div
          aria-label="Browse other categories"
          className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {CATEGORY_METAS.map((meta) => {
            const Icon = CATEGORY_ICON_MAP[meta.id];
            const isCurrent = meta.id === data.category.id;
            return (
              <Link
                key={meta.id}
                href={`/category/${meta.slug}`}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  isCurrent
                    ? 'bg-[#B91C2B] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{meta.label}</span>
              </Link>
            );
          })}
        </div>

        <ProductCatalogClient
          basePath={`/category/${data.category.slug}`}
          query={data.query}
          selectedCategory={data.category.id}
          lockedCategory={data.category}
          selectedLocation={data.selectedLocation}
          sortBy={data.sortBy}
          page={data.page}
          pageSize={data.pageSize}
          totalProducts={data.totalProducts}
          totalPages={data.totalPages}
          products={data.products}
          categoryStores={data.stores}
        />
      </div>

      <MarketplaceFooter />
    </div>
  );
}
