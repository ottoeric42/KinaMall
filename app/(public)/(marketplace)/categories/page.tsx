import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ChevronRight, ShoppingBag } from 'lucide-react';
import { CATEGORY_ICON_MAP } from '../../../../src/config/categoryIcons.ts';
import { getPublicCategoriesSsrData } from '../../../../src/lib/server/marketplaceData.ts';
import { MarketplaceFooter } from '../MarketplaceFooter.tsx';

export const dynamic = 'force-dynamic';

const CATEGORIES_TITLE = 'Shop All 25 Marketplace Categories';
const CATEGORIES_DESCRIPTION =
  'Browse all 25 Papua New Guinea shopping categories on KinaMall, from electronics and groceries to fashion, agriculture, marine gear, and local crafts.';

export const metadata: Metadata = {
  title: CATEGORIES_TITLE,
  description: CATEGORIES_DESCRIPTION,
  alternates: {
    canonical: '/categories',
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: `${CATEGORIES_TITLE} — KinaMall`,
    description: CATEGORIES_DESCRIPTION,
    url: '/categories',
    type: 'website',
    siteName: 'KinaMall',
    locale: 'en_PG',
    images: [
      {
        url: '/kinamall-symbol.png',
        width: 512,
        height: 512,
        alt: 'KinaMall Marketplace Categories',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${CATEGORIES_TITLE} — KinaMall`,
    description: CATEGORIES_DESCRIPTION,
    images: ['/kinamall-symbol.png'],
  },
};

export default async function CategoriesDirectoryPage() {
  const data = await getPublicCategoriesSsrData();

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: CATEGORIES_TITLE,
      description: CATEGORIES_DESCRIPTION,
      url: 'https://kinamall.com/categories',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      numberOfItems: data.categories.length,
      itemListElement: data.categories.map((cat, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: cat.label,
        url: `https://kinamall.com/category/${cat.slug}`,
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
          name: 'Categories',
          item: 'https://kinamall.com/categories',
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

      <div className="mx-auto max-w-7xl px-4 py-5 md:px-6 md:py-7">
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-xs text-slate-500">
          <Link href="/" className="hover:text-[#B91C2B] hover:underline">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="font-medium text-slate-800">Categories</span>
        </nav>

        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
          <div>
            <h1
              className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              Shop by Category
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-slate-600 sm:text-sm">
              Explore all {data.categories.length} verified marketplace categories spanning{' '}
              {data.totalProducts} active products across {data.totalStores} Papua New Guinea stores.
            </p>
          </div>
          <Link
            href="/products"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#B91C2B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#991522] whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Browse All Products</span>
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {data.categories.map((cat) => {
            const Icon = CATEGORY_ICON_MAP[cat.id];
            return (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B91C2B]/40 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-red-100 bg-red-50 text-[#B91C2B] transition-colors group-hover:bg-[#B91C2B] group-hover:text-white">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[#B91C2B]"
                      aria-hidden="true"
                    />
                  </div>
                  <h2
                    className="mt-3.5 text-sm font-bold tracking-tight text-slate-900 group-hover:text-[#B91C2B]"
                    style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                  >
                    {cat.label}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{cat.subtitle}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500 tabular-nums">
                  <span>
                    {cat.productCount} {cat.productCount === 1 ? 'product' : 'products'}
                  </span>
                  <span>
                    {cat.storeCount} {cat.storeCount === 1 ? 'store' : 'stores'}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <MarketplaceFooter />
    </div>
  );
}
