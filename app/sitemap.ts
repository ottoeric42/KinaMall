import type { MetadataRoute } from 'next';
import { getDb } from '../server/storeDb.ts';
import { getActiveTenantIdSet } from '../src/lib/discovery.ts';
import { CATEGORY_METAS, getProductSlug } from '../src/lib/slugs.ts';

export const dynamic = 'force-dynamic';

const CANONICAL_ORIGIN = 'https://kinamall.com';

function toValidDate(raw: string | undefined): Date {
  if (!raw) return new Date();
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await getDb();
  const now = new Date();

  const activeTenants = db.tenants.filter(
    (t) =>
      t.status === 'active' &&
      t.publishedConfig?.isPublished !== false &&
      /^[a-z0-9-]+$/i.test(t.slug)
  );
  const activeTenantIds = getActiveTenantIdSet(activeTenants);

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${CANONICAL_ORIGIN}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${CANONICAL_ORIGIN}/products`,
      lastModified: now,
      changeFrequency: 'hourly',
      priority: 0.9,
    },
    {
      url: `${CANONICAL_ORIGIN}/categories`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${CANONICAL_ORIGIN}/stores`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.85,
    },
  ];

  // Category detail pages
  for (const cat of CATEGORY_METAS) {
    entries.push({
      url: `${CANONICAL_ORIGIN}/category/${cat.slug}`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.75,
    });
  }

  // Published active seller storefronts
  const seenStores = new Set<string>();
  for (const tenant of activeTenants) {
    const slug = tenant.slug.trim().toLowerCase();
    if (!slug || seenStores.has(slug)) continue;
    seenStores.add(slug);
    entries.push({
      url: `${CANONICAL_ORIGIN}/store/${encodeURIComponent(slug)}`,
      lastModified: toValidDate(tenant.updatedAt || tenant.createdAt),
      changeFrequency: 'daily',
      priority: 0.85,
    });
  }

  // Approved products belonging to active published storefronts
  const seenProducts = new Set<string>();
  for (const product of db.products) {
    if (product.moderationStatus !== 'approved') continue;
    if (!activeTenantIds.has(product.sellerId)) continue;
    const slug = getProductSlug(product);
    if (!slug || seenProducts.has(slug)) continue;
    seenProducts.add(slug);

    entries.push({
      url: `${CANONICAL_ORIGIN}/product/${slug}`,
      lastModified: toValidDate(product.lastEngagedAt || product.createdAt),
      changeFrequency: 'daily',
      priority: product.featured ? 0.8 : 0.7,
    });
  }

  return entries;
}
