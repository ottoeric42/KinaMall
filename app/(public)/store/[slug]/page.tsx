import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getStorefrontSsrData } from '../../../../src/lib/server/marketplaceData.ts';
import { getProductSlug } from '../../../../src/lib/slugs.ts';
import { normalizePublicAssetUrl } from '../../../../src/lib/storeVisuals.ts';
import { StorefrontClientBridge } from './StorefrontClientBridge.tsx';

export const dynamic = 'force-dynamic';

type RawSearchParams = Record<string, string | string[] | undefined>;

interface StorePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
}

function readParam(params: RawSearchParams, key: string): string {
  const val = params[key];
  if (Array.isArray(val)) return (val[0] || '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

function trimDescription(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 160) return cleaned;
  return `${cleaned.slice(0, 157).trim()}...`;
}

export async function generateMetadata({
  params,
  searchParams,
}: StorePageProps): Promise<Metadata> {
  const [{ slug }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const ssrData = await getStorefrontSsrData(slug);

  if (!ssrData) {
    return {
      title: 'Storefront Not Found',
      description:
        'The requested seller storefront could not be found or is currently unpublished on KinaMall.',
      robots: { index: false, follow: false },
    };
  }

  const { tenant, products } = ssrData;
  const pageSlug = readParam(resolvedSearchParams, 'page');
  const activePage = pageSlug
    ? tenant.publishedConfig.contentPages.find((p) => p.slug === pageSlug && p.visible) || null
    : null;

  const canonicalPath = `/store/${tenant.slug}`;
  const rawDescription = activePage
    ? `${activePage.title} — ${activePage.subtitle || tenant.description || tenant.publishedConfig.tagline}`
    : tenant.description ||
      tenant.publishedConfig.tagline ||
      `Shop ${products.length} products from ${tenant.name} in ${tenant.location} on KinaMall.`;
  const description = trimDescription(rawDescription);

  const previewImage =
    normalizePublicAssetUrl(tenant.publishedConfig.hero?.bannerImageUrl) ||
    normalizePublicAssetUrl(tenant.publishedConfig.logoImageUrl) ||
    '/kinamall-symbol.png';

  const pageTitle = activePage
    ? `${activePage.title} | ${tenant.name}`
    : `${tenant.name} — ${tenant.category} Store`;

  return {
    title: pageTitle,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    robots: activePage ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: `${pageTitle} — KinaMall`,
      description,
      url: canonicalPath,
      type: 'website',
      siteName: tenant.name,
      locale: 'en_PG',
      images: [
        {
          url: previewImage,
          alt: `${tenant.name} storefront banner`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${pageTitle} — KinaMall`,
      description,
      images: [previewImage],
    },
  };
}

export default async function PublicStorefrontPage({ params, searchParams }: StorePageProps) {
  const [{ slug }, resolvedSearchParams] = await Promise.all([params, searchParams]);
  const storeData = await getStorefrontSsrData(slug);

  if (!storeData) {
    notFound();
  }

  const { tenant, products, freeDeliveryThresholdPgk } = storeData;
  const requestedPage = readParam(resolvedSearchParams, 'page');
  const validPage = requestedPage
    ? tenant.publishedConfig.contentPages.find((p) => p.slug === requestedPage && p.visible)
        ?.slug || null
    : null;

  const canonicalStoreUrl = `https://kinamall.com/store/${encodeURIComponent(tenant.slug)}`;
  const storeImage =
    normalizePublicAssetUrl(tenant.publishedConfig.logoImageUrl) ||
    normalizePublicAssetUrl(tenant.publishedConfig.hero?.bannerImageUrl);

  const storeSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: tenant.name,
    description: tenant.description || tenant.publishedConfig.tagline,
    url: canonicalStoreUrl,
  };

  if (storeImage) {
    storeSchema.image = storeImage.startsWith('http')
      ? storeImage
      : `https://kinamall.com${storeImage}`;
  }
  if (tenant.businessInfo.address || tenant.location) {
    storeSchema.address = {
      '@type': 'PostalAddress',
      streetAddress: tenant.businessInfo.address || tenant.location,
      addressLocality: tenant.location,
      addressCountry: 'PG',
    };
  }
  if (tenant.businessInfo.phone) {
    storeSchema.telephone = tenant.businessInfo.phone;
  }
  if (tenant.businessInfo.email) {
    storeSchema.email = tenant.businessInfo.email;
  }

  const structuredData: Array<Record<string, unknown>> = [
    storeSchema,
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
          name: tenant.name,
          item: canonicalStoreUrl,
        },
      ],
    },
  ];

  if (products.length > 0) {
    structuredData.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      numberOfItems: products.length,
      itemListElement: products.slice(0, 12).map((product, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: product.title,
        url: `https://kinamall.com/product/${getProductSlug(product)}`,
      })),
    });
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <StorefrontClientBridge
        tenant={tenant}
        products={products}
        freeDeliveryThresholdPgk={freeDeliveryThresholdPgk}
        initialPageSlug={validPage}
      />
    </>
  );
}
