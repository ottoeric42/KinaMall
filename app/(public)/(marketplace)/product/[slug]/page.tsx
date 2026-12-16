import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  MapPin,
  Package,
  ShieldCheck,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import { formatKina } from '../../../../../src/config/themes.ts';
import { getPublicProductDetailSsrData } from '../../../../../src/lib/server/marketplaceData.ts';
import { getCategorySlug, getProductSlug } from '../../../../../src/lib/slugs.ts';
import { getStoreInitials } from '../../../../../src/lib/storeVisuals.ts';
import { MarketplaceFooter } from '../../MarketplaceFooter.tsx';
import {
  ProductDetailActions,
  ProductVisualBridge,
  RelatedProductsGrid,
} from './ProductDetailClient.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicProductDetailSsrData(slug);

  if (!data) {
    return {
      title: 'Product Not Found',
      description:
        'The requested marketplace listing could not be found or is no longer available on KinaMall.',
      robots: { index: false, follow: false },
    };
  }

  const { product, seller } = data;
  const canonicalPath = `/product/${getProductSlug(product)}`;
  const rawDescription = `Buy ${product.title} for ${formatKina(product.price)} from ${seller.name} (${seller.location}) on KinaMall. ${product.description}`;
  const description =
    rawDescription.length > 160 ? `${rawDescription.slice(0, 157).trim()}...` : rawDescription;
  const imageUrl = product.imageUrl?.trim() || '/kinamall-symbol.png';

  return {
    title: `${product.title} — ${seller.name}`,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    robots: {
      index: true,
      follow: true,
    },
    openGraph: {
      title: `${product.title} — ${formatKina(product.price)} | KinaMall`,
      description,
      url: canonicalPath,
      type: 'website',
      siteName: 'KinaMall',
      locale: 'en_PG',
      images: [
        {
          url: imageUrl,
          alt: product.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${product.title} — ${formatKina(product.price)}`,
      description,
      images: [imageUrl],
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublicProductDetailSsrData(slug);

  if (!data) {
    notFound();
  }

  const { product, seller, relatedProducts } = data;
  const categorySlug = getCategorySlug(product.marketplaceCategory);
  const canonicalProductUrl = `https://kinamall.com/product/${getProductSlug(product)}`;
  const storeInitials = getStoreInitials(seller.name, seller.brandMarkText);

  const productSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    sku: product.sku,
    category: product.marketplaceCategory,
    brand: {
      '@type': 'Brand',
      name: seller.name,
    },
    offers: {
      '@type': 'Offer',
      url: canonicalProductUrl,
      priceCurrency: 'PGK',
      price: product.price.toFixed(2),
      availability:
        product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: seller.name,
        url: `https://kinamall.com/store/${encodeURIComponent(seller.slug)}`,
      },
    },
  };

  if (product.imageUrl?.trim()) {
    productSchema.image = [product.imageUrl.trim()];
  }

  if (product.reviewCount > 0) {
    productSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.rating.toFixed(1),
      reviewCount: product.reviewCount,
    };
  }

  const breadcrumbSchema = {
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
      {
        '@type': 'ListItem',
        position: 3,
        name: product.marketplaceCategory,
        item: `https://kinamall.com/category/${categorySlug}`,
      },
      {
        '@type': 'ListItem',
        position: 4,
        name: product.title,
        item: canonicalProductUrl,
      },
    ],
  };

  return (
    <div className="min-h-screen bg-white pb-20 text-slate-900 md:pb-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([productSchema, breadcrumbSchema]) }}
      />

      <div className="mx-auto max-w-7xl px-4 py-5 md:px-6 md:py-7">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
        >
          <Link href="/" className="hover:text-[#B91C2B] hover:underline">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <Link href="/products" className="hover:text-[#B91C2B] hover:underline">
            Products
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <Link
            href={`/category/${categorySlug}`}
            className="hover:text-[#B91C2B] hover:underline"
          >
            {product.marketplaceCategory}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span className="truncate font-medium text-slate-800">{product.title}</span>
        </nav>

        {/* Primary Product Showcase */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Visual Column */}
          <div className="lg:col-span-6">
            <div className="group overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
              <ProductVisualBridge
                product={product}
                className="aspect-[4/3] w-full min-h-[300px] sm:min-h-[420px]"
              />
            </div>
          </div>

          {/* Right Info & Purchase Column */}
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <Link
                  href={`/category/${categorySlug}`}
                  className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-200"
                >
                  {product.marketplaceCategory}
                </Link>
                {product.featured && (
                  <span className="inline-flex items-center rounded-md bg-rose-50 px-2.5 py-1 font-semibold text-[#B91C2B]">
                    Featured Listing
                  </span>
                )}
                <span className="font-mono text-[11px] text-slate-500">SKU: {product.sku}</span>
              </div>

              <h1
                className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                {product.title}
              </h1>

              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                  <span>{product.rating.toFixed(1)}</span>
                  <span className="font-normal text-slate-500">
                    ({product.reviewCount}{' '}
                    {product.reviewCount === 1 ? 'review' : 'reviews'})
                  </span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    product.stock > 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  <Package className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {product.stock > 0 ? `${product.stock} available in stock` : 'Out of stock'}
                  </span>
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-2">
                <p className="tabular-nums text-3xl font-bold tracking-tight text-slate-900">
                  {formatKina(product.price)}
                </p>
                {product.unitLabel && (
                  <span className="text-xs font-medium text-slate-500">/ {product.unitLabel}</span>
                )}
              </div>

              <p className="mt-4 text-sm leading-relaxed text-slate-700">{product.description}</p>

              {/* Interactive Quantity, Save, Add to Cart & Visit Seller Actions */}
              <div className="mt-6 border-t border-slate-200 pt-5">
                <ProductDetailActions product={product} />
              </div>

              {/* Technical Specs */}
              {product.specs.length > 0 && (
                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Product Specifications
                  </h2>
                  <dl className="mt-3 divide-y divide-slate-200/80 text-xs">
                    {product.specs.map((spec) => (
                      <div
                        key={spec.label}
                        className="flex items-center justify-between gap-4 py-2 first:pt-0 last:pb-0"
                      >
                        <dt className="text-slate-500">{spec.label}</dt>
                        <dd className="text-right font-semibold text-slate-900">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </div>

            {/* Public Seller Summary Card */}
            <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {seller.logoImageUrl ? (
                    <img
                      src={seller.logoImageUrl}
                      alt={`${seller.name} logo`}
                      width={44}
                      height={44}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded-xl border border-slate-200 object-cover"
                    />
                  ) : (
                    <span
                      style={{ backgroundColor: seller.accentColor }}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                    >
                      {storeInitials}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Link
                        href={`/store/${encodeURIComponent(seller.slug)}`}
                        className="truncate text-sm font-bold text-slate-900 hover:text-[#B91C2B] hover:underline"
                      >
                        {seller.name}
                      </Link>
                      {seller.verified && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          <span>Verified</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-slate-500">
                      {seller.slug}.kinamall.com
                    </p>
                  </div>
                </div>

                <Link
                  href={`/store/${encodeURIComponent(seller.slug)}`}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline"
                >
                  <Store className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Storefront</span>
                </Link>
              </div>

              <div className="mt-3.5 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#B91C2B]" aria-hidden="true" />
                  <span>{seller.location}</span>
                </div>
                {seller.hours && (
                  <div className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{seller.hours}</span>
                  </div>
                )}
                {(seller.shippingPolicy || seller.fulfillmentNote) && (
                  <div className="flex items-start gap-2">
                    <Truck
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <span>{seller.shippingPolicy || seller.fulfillmentNote}</span>
                  </div>
                )}
                {seller.returnsPolicy && (
                  <div className="flex items-start gap-2">
                    <ShieldCheck
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <span>{seller.returnsPolicy}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Related Products Section */}
        {relatedProducts.length > 0 && (
          <section className="mt-12 border-t border-slate-200 pt-8">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2
                  className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  More in {product.marketplaceCategory}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Related verified listings from PNG sellers on KinaMall
                </p>
              </div>
              <Link
                href={`/category/${categorySlug}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0"
              >
                <span>View Category</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <RelatedProductsGrid products={relatedProducts} />
          </section>
        )}
      </div>

      <MarketplaceFooter />
    </div>
  );
}
