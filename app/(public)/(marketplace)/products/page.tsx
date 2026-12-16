import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, LayoutGrid } from 'lucide-react';
import { formatKina } from '../../../../src/config/themes.ts';
import { getPublicProductsCatalogSsrData } from '../../../../src/lib/server/marketplaceData.ts';
import { getProductSlug, resolveCategoryBySlug } from '../../../../src/lib/slugs.ts';
import type {
  DiscoverySortMode,
  MarketplaceCategory,
  SearchResultTypeFilter,
} from '../../../../src/types/storefront.ts';
import { MarketplaceFooter } from '../MarketplaceFooter.tsx';
import { ProductCatalogClient } from '../ProductCatalogClient.tsx';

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

function parseSearchType(raw: string): SearchResultTypeFilter {
  if (raw === 'products' || raw === 'stores') return raw;
  return 'all';
}

function parseCategory(raw: string): MarketplaceCategory | 'All' {
  if (!raw || raw.toLowerCase() === 'all') return 'All';
  const resolved = resolveCategoryBySlug(raw);
  return resolved ? resolved.id : 'All';
}

function parsePage(raw: string): number {
  const num = Number.parseInt(raw, 10);
  return Number.isFinite(num) && num >= 1 ? num : 1;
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
  const sort = parseSort(readParam(resolved, 'sort'));
  const page = parsePage(readParam(resolved, 'page'));

  let title = 'Shop Verified Products Across PNG';
  let description =
    'Browse verified products, local electronics, groceries, fashion, and handcrafted goods from independent sellers across Papua New Guinea on KinaMall.';

  if (query) {
    title = `Search "${query}" — PNG Marketplace Products`;
    description = `Explore products and verified PNG businesses matching "${query}" on KinaMall with unified PGK checkout and nationwide delivery.`;
  } else if (category !== 'All') {
    title = `${category} Products in Papua New Guinea`;
    description = `Shop ${category} listings from verified local merchants in Papua New Guinea. Compare prices in PGK and order directly on KinaMall.`;
  } else if (location && location !== 'All') {
    title = `Products from ${location} Sellers`;
    description = `Discover approved products and local storefronts in ${location}, Papua New Guinea on KinaMall with trusted PGK checkout.`;
  } else if (page > 1) {
    title = `Shop Products (Page ${page})`;
  }

  const hasFilterQuery = Boolean(
    query || category !== 'All' || (location && location !== 'All') || sort !== 'featured' || page > 1
  );

  return {
    title,
    description,
    alternates: {
      canonical: '/products',
    },
    robots: hasFilterQuery ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: `${title} — KinaMall`,
      description,
      url: '/products',
      type: 'website',
      siteName: 'KinaMall',
      locale: 'en_PG',
      images: [
        {
          url: '/kinamall-symbol.png',
          width: 512,
          height: 512,
          alt: 'KinaMall Product Directory',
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

export default async function ProductsCatalogPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const resolved = await searchParams;
  const query = readParam(resolved, 'q');
  const searchType = parseSearchType(readParam(resolved, 'type'));
  const selectedCategory = parseCategory(readParam(resolved, 'category'));
  const selectedLocation = readParam(resolved, 'location') || 'All';
  const sortBy = parseSort(readParam(resolved, 'sort'));
  const page = parsePage(readParam(resolved, 'page'));

  const data = await getPublicProductsCatalogSsrData({
    q: query,
    type: searchType,
    category: selectedCategory,
    location: selectedLocation,
    sort: sortBy,
    page,
    pageSize: 24,
  });

  const isSearching = Boolean(data.query);
  const storeCount = data.searchResults?.storeTotal ?? 0;

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name:
        data.selectedCategory !== 'All'
          ? `${data.selectedCategory} Products on KinaMall`
          : 'KinaMall Product Catalog',
      description:
        'Verified marketplace listings across Papua New Guinea from independent PNG sellers.',
      url: 'https://kinamall.com/products',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      numberOfItems: data.products.length,
      itemListElement: data.products.slice(0, 12).map((product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `https://kinamall.com/product/${getProductSlug(product)}`,
        name: `${product.title} (${formatKina(product.price)})`,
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
          name: 'Products',
          item: 'https://kinamall.com/products',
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
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-xs text-slate-500">
          <Link href="/" className="hover:text-[#B91C2B] hover:underline">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-medium text-slate-800">Products</span>
        </nav>

        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
          <div>
            <h1
              className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              {isSearching
                ? `Search results for "${data.query}"`
                : data.selectedCategory === 'All'
                  ? 'Find Products'
                  : data.selectedCategory}
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              {isSearching
                ? 'Explore matching independent stores and products across Papua New Guinea.'
                : 'Discover verified products from independent businesses across Papua New Guinea.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/categories"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#B91C2B]" aria-hidden="true" />
              <span>All 25 Categories</span>
            </Link>
            <p className="text-xs font-medium text-slate-500 whitespace-nowrap tabular-nums">
              {isSearching
                ? `${storeCount} ${storeCount === 1 ? 'store' : 'stores'} · ${data.totalProducts} ${data.totalProducts === 1 ? 'product' : 'products'}`
                : `${data.totalProducts} ${data.totalProducts === 1 ? 'verified listing' : 'verified listings'}`}
            </p>
          </div>
        </div>

        <ProductCatalogClient
          basePath="/products"
          query={data.query}
          searchType={data.searchType}
          selectedCategory={data.selectedCategory}
          selectedLocation={data.selectedLocation}
          sortBy={data.sortBy}
          page={data.page}
          pageSize={data.pageSize}
          totalProducts={data.totalProducts}
          totalPages={data.totalPages}
          products={data.products}
          searchResults={data.searchResults}
        />
      </div>

      <MarketplaceFooter />
    </div>
  );
}
