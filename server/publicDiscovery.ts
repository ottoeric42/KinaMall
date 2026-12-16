import type { SupabaseClient } from '@supabase/supabase-js';
import {
  MARKETPLACE_CATEGORIES,
  matchesSellerLocation,
  normalizeMarketplaceCategory,
} from '../src/config/themes.ts';
import {
  computeProductSalesMap,
  sortProductsByMode,
  type ProductSalesStats,
} from '../src/lib/discovery.ts';
import type {
  DiscoverySortMode,
  GlobalSearchResponse,
  MarketplaceCategory,
  Product,
  PublicDiscoverStore,
  SearchResultTypeFilter,
  SellerTenant,
  StorefrontConfig,
} from '../src/types/storefront.ts';
import {
  getDb,
  isStrictProductionPersistence,
  PersistenceUnavailableError,
} from './storeDb.ts';
import { getServerSupabaseDbClient } from './supabase.ts';

interface PublicTenantRow {
  id: string;
  slug: string;
  name: string;
  category: string;
  location: string;
  plan: SellerTenant['plan'];
  status: SellerTenant['status'];
  verified?: boolean;
  description: string;
  published_config: StorefrontConfig | null;
  created_at: string;
  updated_at: string;
}

interface PublicProductRow {
  id: string;
  seller_id: string;
  seller_slug: string;
  seller_name: string;
  title: string;
  category: string;
  marketplace_category: string;
  price: number | string;
  unit_label: string | null;
  stock: number;
  sku: string;
  featured: boolean;
  moderation_status: Product['moderationStatus'];
  rating: number | string;
  review_count: number;
  view_count?: number;
  click_count?: number;
  last_engaged_at?: string | null;
  created_at?: string;
  image_url: string | null;
  visual_variant: Product['visualVariant'];
  accent_hex: string;
  description: string;
  specs: Product['specs'];
}

function isMissingSchemaError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    Boolean(error.message && /could not find the table|does not exist/i.test(error.message))
  );
}

function hasPublishedStorefrontConfig(config: unknown): config is StorefrontConfig {
  if (!config || typeof config !== 'object') return false;
  const candidate = config as Partial<StorefrontConfig>;
  return (
    candidate.isPublished !== false &&
    typeof candidate.themeId === 'string' &&
    candidate.themeId.trim().length > 0
  );
}

function sanitizeSearchQuery(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 100);
}

function sanitizePostgrestPattern(token: string): string {
  const safeToken = token.replace(/[,()*"]/g, ' ').trim();
  const escaped = safeToken.replace(/[\\%_]/g, '\\$&');
  return `%${escaped}%`;
}

function tokenizeQuery(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 6);
}

function mapProductRow(r: PublicProductRow): Product {
  return {
    id: r.id,
    sellerId: r.seller_id,
    sellerSlug: r.seller_slug,
    sellerName: r.seller_name,
    title: r.title,
    category: r.category,
    marketplaceCategory: normalizeMarketplaceCategory(r.marketplace_category, 'Home & Living'),
    price: Number(r.price),
    unitLabel: r.unit_label || undefined,
    stock: Number(r.stock),
    sku: r.sku,
    featured: Boolean(r.featured),
    moderationStatus: r.moderation_status,
    rating: Number(r.rating),
    reviewCount: Number(r.review_count),
    viewCount: Number(r.view_count ?? 0),
    clickCount: Number(r.click_count ?? 0),
    lastEngagedAt: r.last_engaged_at || undefined,
    createdAt: r.created_at || undefined,
    imageUrl: r.image_url || undefined,
    visualVariant: r.visual_variant,
    accentHex: r.accent_hex,
    description: r.description,
    specs: Array.isArray(r.specs) ? r.specs : [],
  };
}

export function toPublicDiscoverStore(
  tenant: {
    id: string;
    slug: string;
    name: string;
    category: string;
    location: string;
    plan: SellerTenant['plan'];
    status: SellerTenant['status'];
    verified?: boolean;
    description: string;
    publishedConfig: StorefrontConfig;
    createdAt: string;
    updatedAt: string;
  },
  activeProductCount: number
): PublicDiscoverStore {
  const tagline = (tenant.publishedConfig?.tagline || '').trim();
  const description = (tenant.description || tagline).trim();
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    category: normalizeMarketplaceCategory(tenant.category, 'Home & Living'),
    location: tenant.location || '',
    plan: tenant.plan,
    verified: Boolean(tenant.verified),
    description: description || tagline,
    tagline: tagline || description,
    logoImageUrl: (tenant.publishedConfig?.logoImageUrl || '').trim(),
    bannerImageUrl: (tenant.publishedConfig?.hero?.bannerImageUrl || '').trim(),
    brandMarkText: (tenant.publishedConfig?.brandMarkText || '').trim(),
    accentColor: tenant.publishedConfig?.colors?.accent || '#B91C2B',
    activeProductCount,
    createdAt: tenant.createdAt,
    updatedAt: tenant.updatedAt,
  };
}

function storeMatchesTokens(store: PublicDiscoverStore, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const haystack = [
    store.name,
    store.slug,
    store.description,
    store.tagline,
    store.category,
    store.location,
  ]
    .join(' ')
    .toLowerCase();
  return tokens.every((tok) => haystack.includes(tok));
}

function productMatchesTokens(
  product: Product,
  store: PublicDiscoverStore | undefined,
  tokens: string[]
): boolean {
  if (tokens.length === 0) return true;
  const specsText = Array.isArray(product.specs)
    ? product.specs.map((s) => `${s.label} ${s.value}`).join(' ')
    : '';
  const haystack = [
    product.title,
    product.description,
    product.category,
    product.marketplaceCategory,
    product.sellerName,
    store?.name || '',
    store?.location || '',
    specsText,
  ]
    .join(' ')
    .toLowerCase();
  return tokens.every((tok) => haystack.includes(tok));
}

function buildSearchSuggestions(params: {
  query: string;
  stores: PublicDiscoverStore[];
  products: Product[];
}): string[] {
  const { query, stores, products } = params;
  const lower = query.trim().toLowerCase();
  const seen = new Set<string>();
  const suggestions: string[] = [];

  const push = (val: string) => {
    const cleaned = val.trim();
    const key = cleaned.toLowerCase();
    if (!cleaned || seen.has(key) || key === lower) return;
    seen.add(key);
    suggestions.push(cleaned);
  };

  if (lower) {
    for (const cat of MARKETPLACE_CATEGORIES) {
      if (cat.label.toLowerCase().includes(lower)) {
        push(cat.label);
      }
      if (suggestions.length >= 2) break;
    }
  }

  for (const s of stores.slice(0, 3)) {
    push(s.name);
  }
  for (const p of products.slice(0, 5)) {
    push(p.title);
    if (suggestions.length >= 6) break;
  }

  return suggestions.slice(0, 6);
}

async function fetchActiveTenantsFromSupabase(
  client: SupabaseClient
): Promise<
  Array<{
    id: string;
    slug: string;
    name: string;
    category: string;
    location: string;
    plan: SellerTenant['plan'];
    status: SellerTenant['status'];
    verified: boolean;
    description: string;
    publishedConfig: StorefrontConfig;
    createdAt: string;
    updatedAt: string;
  }>
> {
  const { data, error } = await client
    .from('seller_tenants')
    .select(
      'id, slug, name, category, location, plan, status, verified, description, published_config, created_at, updated_at'
    )
    .eq('status', 'active')
    .order('updated_at', { ascending: false });

  if (error) {
    if (isMissingSchemaError(error)) {
      throw new Error('SUPABASE_TABLES_MISSING');
    }
    throw new Error(`Supabase store discovery query failed: ${error.message}`);
  }

  const rows = (data || []) as PublicTenantRow[];
  return rows
    .filter((r) => r.status === 'active' && hasPublishedStorefrontConfig(r.published_config))
    .map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      category: r.category,
      location: r.location,
      plan: r.plan,
      status: r.status,
      verified: Boolean(r.verified),
      description: r.description,
      publishedConfig: r.published_config as StorefrontConfig,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
}

async function fetchActiveProductCountsFromSupabase(
  client: SupabaseClient,
  activeTenantIds: string[]
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (activeTenantIds.length === 0) return counts;

  const { data, error } = await client
    .from('products')
    .select('seller_id')
    .eq('moderation_status', 'approved')
    .gt('stock', 0)
    .in('seller_id', activeTenantIds);

  if (error) {
    if (isMissingSchemaError(error)) {
      throw new Error('SUPABASE_TABLES_MISSING');
    }
    throw new Error(`Supabase product count query failed: ${error.message}`);
  }

  for (const row of (data || []) as Array<{ seller_id: string }>) {
    counts.set(row.seller_id, (counts.get(row.seller_id) ?? 0) + 1);
  }
  return counts;
}

export async function queryPublicDiscoverStores(params?: {
  q?: string;
  category?: string;
  location?: string;
  limit?: number;
  offset?: number;
}): Promise<{ stores: PublicDiscoverStore[]; totalCount: number }> {
  const query = sanitizeSearchQuery(params?.q);
  const tokens = tokenizeQuery(query);
  const categoryFilter = typeof params?.category === 'string' ? params.category.trim() : '';
  const locationFilter = typeof params?.location === 'string' ? params.location.trim() : '';
  const limit =
    typeof params?.limit === 'number' && Number.isFinite(params.limit) && params.limit > 0
      ? Math.min(100, Math.floor(params.limit))
      : 100;
  const offset =
    typeof params?.offset === 'number' && Number.isFinite(params.offset) && params.offset >= 0
      ? Math.floor(params.offset)
      : 0;

  const { client } = getServerSupabaseDbClient();
  const strictProd = isStrictProductionPersistence();
  let publicStores: PublicDiscoverStore[] | null = null;

  if (client) {
    try {
      const tenants = await fetchActiveTenantsFromSupabase(client);
      const countMap = await fetchActiveProductCountsFromSupabase(
        client,
        tenants.map((t) => t.id)
      );
      publicStores = tenants.map((t) =>
        toPublicDiscoverStore(t, countMap.get(t.id) ?? 0)
      );
    } catch (err) {
      if (!(err instanceof Error && err.message === 'SUPABASE_TABLES_MISSING')) {
        throw err;
      }
      if (strictProd) {
        throw new PersistenceUnavailableError(
          'Marketplace database schema is not initialized in Supabase.'
        );
      }
    }
  } else if (strictProd) {
    throw new PersistenceUnavailableError(
      'Marketplace persistence is unavailable: Supabase server credentials are not configured.'
    );
  }

  if (!publicStores) {
    const db = await getDb();
    const activeTenants = db.tenants.filter(
      (t) => t.status === 'active' && hasPublishedStorefrontConfig(t.publishedConfig)
    );
    const counts = new Map<string, number>();
    for (const p of db.products) {
      if (p.moderationStatus === 'approved' && p.stock > 0) {
        counts.set(p.sellerId, (counts.get(p.sellerId) ?? 0) + 1);
      }
    }
    publicStores = activeTenants.map((t) => toPublicDiscoverStore(t, counts.get(t.id) ?? 0));
  }

  let filtered = publicStores;
  if (categoryFilter && categoryFilter !== 'All') {
    filtered = filtered.filter(
      (s) => s.category.toLowerCase() === categoryFilter.toLowerCase()
    );
  }
  if (locationFilter && locationFilter !== 'All') {
    filtered = filtered.filter((s) => matchesSellerLocation(s.location, locationFilter));
  }
  if (tokens.length > 0) {
    filtered = filtered.filter((s) => storeMatchesTokens(s, tokens));
  }

  const totalCount = filtered.length;
  return {
    stores: filtered.slice(offset, offset + limit),
    totalCount,
  };
}

export async function queryPublicGlobalSearch(params: {
  q?: string;
  type?: SearchResultTypeFilter;
  category?: string;
  location?: string;
  sort?: DiscoverySortMode;
  limitProducts?: number;
  limitStores?: number;
}): Promise<GlobalSearchResponse> {
  const query = sanitizeSearchQuery(params.q);
  const tokens = tokenizeQuery(query);
  const type: SearchResultTypeFilter =
    params.type === 'products' || params.type === 'stores' ? params.type : 'all';
  const categoryFilter = typeof params.category === 'string' ? params.category.trim() : '';
  const locationFilter = typeof params.location === 'string' ? params.location.trim() : '';
  const sort: DiscoverySortMode =
    params.sort === 'trending' || params.sort === 'newest' || params.sort === 'bestsellers'
      ? params.sort
      : 'featured';

  const limitProducts =
    typeof params.limitProducts === 'number' && Number.isFinite(params.limitProducts)
      ? Math.max(1, Math.min(48, Math.floor(params.limitProducts)))
      : 24;
  const limitStores =
    typeof params.limitStores === 'number' && Number.isFinite(params.limitStores)
      ? Math.max(1, Math.min(24, Math.floor(params.limitStores)))
      : 12;

  const { client } = getServerSupabaseDbClient();
  const strictProd = isStrictProductionPersistence();

  let allPublicStores: PublicDiscoverStore[] | null = null;
  let candidateProducts: Product[] | null = null;
  let salesMap = new Map<string, ProductSalesStats>();

  if (client) {
    try {
      const tenants = await fetchActiveTenantsFromSupabase(client);
      const activeIds = tenants.map((t) => t.id);
      const countMap = await fetchActiveProductCountsFromSupabase(client, activeIds);
      allPublicStores = tenants.map((t) =>
        toPublicDiscoverStore(t, countMap.get(t.id) ?? 0)
      );

      if (type !== 'stores' && activeIds.length > 0) {
        let prodQuery = client
          .from('products')
          .select(
            'id, seller_id, seller_slug, seller_name, title, category, marketplace_category, price, unit_label, stock, sku, featured, moderation_status, rating, review_count, view_count, click_count, last_engaged_at, created_at, image_url, visual_variant, accent_hex, description, specs'
          )
          .eq('moderation_status', 'approved')
          .gt('stock', 0)
          .in('seller_id', activeIds);

        if (categoryFilter && categoryFilter !== 'All') {
          prodQuery = prodQuery.eq('marketplace_category', categoryFilter);
        }

        if (tokens.length > 0) {
          const primaryToken = tokens[0];
          const primaryPattern = sanitizePostgrestPattern(primaryToken);
          const matchingStoreIds = allPublicStores
            .filter((s) => storeMatchesTokens(s, [primaryToken]))
            .map((s) => s.id)
            .filter((id) => /^[a-zA-Z0-9_-]+$/.test(id));
          const orClauses: string[] = [];
          if (primaryPattern !== '%%') {
            orClauses.push(
              `title.ilike.${primaryPattern}`,
              `description.ilike.${primaryPattern}`,
              `category.ilike.${primaryPattern}`,
              `marketplace_category.ilike.${primaryPattern}`,
              `seller_name.ilike.${primaryPattern}`
            );
          }
          if (matchingStoreIds.length > 0) {
            orClauses.push(`seller_id.in.(${matchingStoreIds.join(',')})`);
          }
          if (orClauses.length > 0) {
            prodQuery = prodQuery.or(orClauses.join(','));
          }
        }

        const { data: prodRows, error: prodErr } = await prodQuery
          .order('created_at', { ascending: false })
          .limit(200);

        if (prodErr) {
          if (isMissingSchemaError(prodErr)) {
            throw new Error('SUPABASE_TABLES_MISSING');
          }
          throw new Error(`Supabase product search failed: ${prodErr.message}`);
        }

        candidateProducts = ((prodRows || []) as PublicProductRow[]).map(mapProductRow);

        if (sort === 'bestsellers' || sort === 'trending') {
          const { data: orderRows } = await client
            .from('orders')
            .select('status, items, created_at')
            .order('created_at', { ascending: false })
            .limit(300);
          if (Array.isArray(orderRows)) {
            salesMap = computeProductSalesMap(
              orderRows.map((o: any) => ({
                id: '',
                orderNumber: '',
                customer: {
                  fullName: '',
                  email: '',
                  phone: '',
                  address: '',
                  city: '',
                  postalCode: '',
                  paymentMethod: 'card',
                },
                sellerSubtotals: [],
                totalAmount: 0,
                trackingHistory: [],
                status: o.status,
                items: Array.isArray(o.items) ? o.items : [],
                createdAt: o.created_at,
              }))
            );
          }
        }
      } else if (type === 'stores') {
        candidateProducts = [];
      } else {
        candidateProducts = [];
      }
    } catch (err) {
      if (!(err instanceof Error && err.message === 'SUPABASE_TABLES_MISSING')) {
        throw err;
      }
      if (strictProd) {
        throw new PersistenceUnavailableError(
          'Marketplace database schema is not initialized in Supabase.'
        );
      }
      allPublicStores = null;
      candidateProducts = null;
    }
  } else if (strictProd) {
    throw new PersistenceUnavailableError(
      'Marketplace persistence is unavailable: Supabase server credentials are not configured.'
    );
  }

  if (!allPublicStores || !candidateProducts) {
    const db = await getDb();
    const activeTenants = db.tenants.filter(
      (t) => t.status === 'active' && hasPublishedStorefrontConfig(t.publishedConfig)
    );
    const activeIds = new Set(activeTenants.map((t) => t.id));
    const counts = new Map<string, number>();
    for (const p of db.products) {
      if (p.moderationStatus === 'approved' && p.stock > 0 && activeIds.has(p.sellerId)) {
        counts.set(p.sellerId, (counts.get(p.sellerId) ?? 0) + 1);
      }
    }
    allPublicStores = activeTenants.map((t) => toPublicDiscoverStore(t, counts.get(t.id) ?? 0));
    candidateProducts = db.products.filter(
      (p) => p.moderationStatus === 'approved' && p.stock > 0 && activeIds.has(p.sellerId)
    );
    salesMap = computeProductSalesMap(db.orders);
  }

  const storeById = new Map(allPublicStores.map((s) => [s.id, s]));

  // Filter matching Stores
  let matchedStores = type === 'products' ? [] : allPublicStores;
  if (type !== 'products') {
    if (categoryFilter && categoryFilter !== 'All') {
      matchedStores = matchedStores.filter(
        (s) => s.category.toLowerCase() === categoryFilter.toLowerCase()
      );
    }
    if (locationFilter && locationFilter !== 'All') {
      matchedStores = matchedStores.filter((s) =>
        matchesSellerLocation(s.location, locationFilter)
      );
    }
    if (tokens.length > 0) {
      matchedStores = matchedStores.filter((s) => storeMatchesTokens(s, tokens));
    }
  }

  // Filter matching Products
  let matchedProducts = type === 'stores' ? [] : candidateProducts;
  if (type !== 'stores') {
    if (categoryFilter && categoryFilter !== 'All') {
      matchedProducts = matchedProducts.filter(
        (p) =>
          p.marketplaceCategory.toLowerCase() === categoryFilter.toLowerCase() ||
          p.category.toLowerCase() === categoryFilter.toLowerCase()
      );
    }
    if (locationFilter && locationFilter !== 'All') {
      matchedProducts = matchedProducts.filter((p) => {
        const store = storeById.get(p.sellerId);
        return matchesSellerLocation(store?.location, locationFilter);
      });
    }
    if (tokens.length > 0) {
      matchedProducts = matchedProducts.filter((p) =>
        productMatchesTokens(p, storeById.get(p.sellerId), tokens)
      );
    }
    matchedProducts = sortProductsByMode(matchedProducts, sort, salesMap);
  }

  const storeTotal = matchedStores.length;
  const productTotal = matchedProducts.length;
  const slicedStores = matchedStores.slice(0, limitStores);
  const slicedProducts = matchedProducts.slice(0, limitProducts);

  return {
    query,
    products: slicedProducts,
    stores: slicedStores,
    productTotal,
    storeTotal,
    suggestions: buildSearchSuggestions({
      query,
      stores: matchedStores,
      products: matchedProducts,
    }),
  };
}
