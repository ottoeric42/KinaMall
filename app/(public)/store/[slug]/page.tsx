import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  getMarketplaceHomeSsrData,
  getStorefrontSsrData,
} from '../../../../src/lib/server/marketplaceData.ts';
import { StorefrontClientBridge } from './StorefrontClientBridge.tsx';

export const dynamic = 'force-dynamic';

interface StorePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: StorePageProps): Promise<Metadata> {
  const { slug } = await params;
  const ssrData = await getStorefrontSsrData(slug);

  if (!ssrData) {
    return {
      title: 'Storefront Not Found',
      robots: { index: false, follow: false },
    };
  }

  const { tenant } = ssrData;
  const description =
    tenant.description ||
    tenant.publishedConfig.tagline ||
    `Shop directly from ${tenant.name} (${tenant.location}) on KinaMall.`;

  return {
    title: `${tenant.name} — ${tenant.slug}.kinamall.com`,
    description,
    openGraph: {
      title: `${tenant.name} — KinaMall Independent Store`,
      description,
      type: 'website',
    },
  };
}

export default async function PublicStorefrontPage({ params }: StorePageProps) {
  const { slug } = await params;
  const [storeData, homeData] = await Promise.all([
    getStorefrontSsrData(slug),
    getMarketplaceHomeSsrData(),
  ]);

  if (!storeData) {
    notFound();
  }

  return (
    <StorefrontClientBridge
      tenant={storeData.tenant}
      products={storeData.products}
      freeDeliveryThresholdPgk={homeData.platformConfig.freeDeliveryThresholdPgk}
    />
  );
}
