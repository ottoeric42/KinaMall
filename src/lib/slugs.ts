import { MARKETPLACE_CATEGORIES } from '../config/themes.ts';
import type { MarketplaceCategory, Product } from '../types/storefront.ts';

export function slugifyText(input: string): string {
  return input
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export interface CategoryMeta {
  id: MarketplaceCategory;
  label: string;
  subtitle: string;
  slug: string;
}

export const CATEGORY_METAS: CategoryMeta[] = MARKETPLACE_CATEGORIES.map((cat) => ({
  id: cat.id,
  label: cat.label,
  subtitle: cat.subtitle,
  slug: slugifyText(cat.label),
}));

const CATEGORY_BY_SLUG = new Map<string, CategoryMeta>();
for (const meta of CATEGORY_METAS) {
  CATEGORY_BY_SLUG.set(meta.slug, meta);
  CATEGORY_BY_SLUG.set(meta.id.toLowerCase(), meta);
}

export function getCategorySlug(categoryId: MarketplaceCategory | string): string {
  const exact = CATEGORY_METAS.find(
    (c) => c.id.toLowerCase() === String(categoryId).trim().toLowerCase()
  );
  if (exact) return exact.slug;
  return slugifyText(String(categoryId));
}

export function resolveCategoryBySlug(rawSlug: string): CategoryMeta | null {
  if (!rawSlug || typeof rawSlug !== 'string') return null;
  let decoded = rawSlug.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep raw value if malformed URI component
  }
  const lower = decoded.toLowerCase();
  const direct = CATEGORY_BY_SLUG.get(lower);
  if (direct) return direct;
  const normalized = slugifyText(decoded);
  return CATEGORY_BY_SLUG.get(normalized) || null;
}

export function getProductSlug(product: Pick<Product, 'id' | 'title'>): string {
  const titleSlug = slugifyText(product.title || 'item') || 'product';
  const idPart = encodeURIComponent(product.id.trim());
  return `${titleSlug}--${idPart}`;
}

export function resolveProductBySlug(
  products: readonly Product[],
  rawSlug: string
): Product | null {
  if (!rawSlug || typeof rawSlug !== 'string') return null;
  let decoded = rawSlug.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep raw value if malformed URI component
  }
  if (!decoded) return null;

  const lower = decoded.toLowerCase();

  const separatorIdx = decoded.lastIndexOf('--');
  if (separatorIdx !== -1) {
    const candidateId = decoded.slice(separatorIdx + 2).trim();
    if (candidateId) {
      const byEmbeddedId = products.find((p) => p.id.toLowerCase() === candidateId.toLowerCase());
      if (byEmbeddedId) return byEmbeddedId;
    }
  }

  const byId = products.find((p) => p.id.toLowerCase() === lower);
  if (byId) return byId;

  const byCanonical = products.find((p) => getProductSlug(p).toLowerCase() === lower);
  if (byCanonical) return byCanonical;

  const normalizedSlug = slugifyText(decoded);
  const byTitleSlug = products.find((p) => slugifyText(p.title) === normalizedSlug);
  if (byTitleSlug) return byTitleSlug;

  return null;
}
