import { queryPublicDiscoverStores, queryPublicGlobalSearch } from '../../../server/publicDiscovery.ts';
import {
  getDb,
  getFallbackReason,
  getPersistenceMode,
  isStrictProductionPersistence,
} from '../../../server/storeDb.ts';
import { getServerSupabaseDbClient, getSupabaseEnvStatus } from '../../../server/supabase.ts';
import {
  MARKETPLACE_CATEGORIES,
  matchesSellerLocation,
  normalizeMarketplaceCategory,
} from '../../config/themes.ts';
import type {
  DiscoverySortMode,
  GlobalSearchResponse,
  MarketplaceCategory,
  PlatformConfig,
  Product,
  PublicDiscoverStore,
  SearchResultTypeFilter,
  SellerTenant,
  StorefrontConfig,
} from '../../types/storefront.ts';
import {
  buildDiscoverySections,
  computeProductSalesMap,
  getActiveTenantIdSet,
  isProductDiscoverable,
  sortProductsByMode,
} from '../discovery.ts';
import { CATEGORY_METAS, resolveCategoryBySlug, resolveProductBySlug } from '../slugs.ts';
import { normalizePublicAssetUrl } from '../storeVisuals.ts';

export interface MarketplaceHomeSsrData {
  persistenceMode: 'supabase' | 'fallback_unmigrated' | 'unavailable';
  fallbackReason: string | null;
  supabaseConfigured: boolean;
  platformConfig: PlatformConfig;
  activeTenants: SellerTenant[];
  publicStores: PublicDiscoverStore[];
  featuredProducts: Product[];
  trendingProducts: Product[];
  newArrivalsProducts: Product[];
  bestSellersProducts: Product[];
  catalogProducts: Product[];
  totalApprovedProducts: number;
  renderedAtIso: string;
}

export interface StorefrontSsrData {
  tenant: SellerTenant;
  products: Product[];
  freeDeliveryThresholdPgk: number;
  renderedAtIso: string;
}

export interface PublicProductSellerSummary {
  id: string;
  slug: string;
  name: string;
  category: MarketplaceCategory;
  location: string;
  verified: boolean;
  description: string;
  logoImageUrl: string;
  brandMarkText: string;
  accentColor: string;
  hours: string;
  address: string;
  fulfillmentNote: string;
  shippingPolicy?: string;
  returnsPolicy?: string;
  warrantyPolicy?: string;
}

export interface PublicProductsCatalogSsrData {
  query: string;
  searchType: SearchResultTypeFilter;
  selectedCategory: MarketplaceCategory | 'All';
  selectedLocation: string;
  sortBy: DiscoverySortMode;
  page: number;
  pageSize: number;
  totalProducts: number;
  totalPages: number;
  products: Product[];
  searchResults: GlobalSearchResponse | null;
  renderedAtIso: string;
}

export interface PublicCategoryCardSummary {
  id: MarketplaceCategory;
  label: string;
  subtitle: string;
  slug: string;
  productCount: number;
  storeCount: number;
}

export interface PublicCategoriesSsrData {
  categories: PublicCategoryCardSummary[];
  totalProducts: number;
  totalStores: number;
  renderedAtIso: string;
}

export interface PublicCategoryDetailSsrData {
  category: {
    id: MarketplaceCategory;
    label: string;
    subtitle: string;
    slug: string;
  };
  query: string;
  selectedLocation: string;
  sortBy: DiscoverySortMode;
  page: number;
  pageSize: number;
  totalProducts: number;
  totalPages: number;
  products: Product[];
  stores: PublicDiscoverStore[];
  renderedAtIso: string;
}

export interface PublicProductDetailSsrData {
  product: Product;
  seller: PublicProductSellerSummary;
  relatedProducts: Product[];
  renderedAtIso: string;
}

function toPublicSellerSummary(tenant: SellerTenant): PublicProductSellerSummary {
  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    category: tenant.category,
    location: tenant.location,
    verified: Boolean(tenant.verified),
    description: tenant.description,
    logoImageUrl: normalizePublicAssetUrl(tenant.publishedConfig?.logoImageUrl),
    brandMarkText: (tenant.publishedConfig?.brandMarkText || '').trim(),
    accentColor: tenant.publishedConfig?.colors?.accent || '#B91C2B',
    hours: tenant.businessInfo?.hours || '',
    address: tenant.businessInfo?.address || '',
    fulfillmentNote: tenant.businessInfo?.fulfillmentNote || '',
    shippingPolicy: tenant.businessInfo?.shippingPolicy,
    returnsPolicy: tenant.businessInfo?.returnsPolicy,
    warrantyPolicy: tenant.businessInfo?.warrantyPolicy,
  };
}

function sanitizePublishedConfig(rawConfig: StorefrontConfig): StorefrontConfig {
  const cloned = structuredClone(rawConfig);
  cloned.logoImageUrl = normalizePublicAssetUrl(cloned.logoImageUrl);
  if (cloned.hero) {
    cloned.hero.bannerImageUrl = normalizePublicAssetUrl(cloned.hero.bannerImageUrl);
  }
  if (Array.isArray(cloned.contentPages)) {
    cloned.contentPages = cloned.contentPages.filter((p) => p.visible !== false);
  }
  return cloned;
}

function toPublicStorefrontTenant(tenant: SellerTenant): SellerTenant {
  const safePublished = sanitizePublishedConfig(tenant.publishedConfig);
  const publicCustomDomain = {
    domain: tenant.customDomain?.status === 'verified' ? tenant.customDomain.domain : '',
    status: tenant.customDomain?.status === 'verified' ? ('verified' as const) : ('unconfigured' as const),
    cnameTarget: `${tenant.slug}.kinamall.com`,
    ...(tenant.customDomain?.verifiedAt ? { verifiedAt: tenant.customDomain.verifiedAt } : {}),
  };

  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    category: normalizeMarketplaceCategory(tenant.category, 'Home & Living'),
    location: tenant.location,
    plan: tenant.plan,
    status: tenant.status,
    verified: Boolean(tenant.verified),
    description: tenant.description,
    businessInfo: { ...tenant.businessInfo },
    publishedConfig: safePublished,
    hasUnpublishedChanges: false,
    customDomain: publicCustomDomain as SellerTenant['customDomain'],
    createdAt: tenant.createdAt,
    updatedAt: tenant.updatedAt,
  } as SellerTenant;
}

function sanitizePublicProduct(product: Product): Product {
  return {
    ...product,
    imageUrl: product.imageUrl ? normalizePublicAssetUrl(product.imageUrl) : undefined,
  };
}

function isMissingSupabaseSchemaError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST205' ||
    err.code === '42P01' ||
    Boolean(err.message && /could not find the table|does not exist/i.test(err.message))
  );
}

export async function getMarketplaceHomeSsrData(): Promise<MarketplaceHomeSsrData> {
  const [db, publicStoresResult] = await Promise.all([getDb(), queryPublicDiscoverStores()]);
  const supabaseEnv = getSupabaseEnvStatus();

  const activeTenants = db.tenants.filter(
    (t) => t.status === 'active' && t.publishedConfig?.isPublished !== false
  );
  const discovery = buildDiscoverySections({
    products: db.products,
    tenants: db.tenants,
    orders: db.orders,
    limit: 8,
  });

  const activeTenantIds = new Set(activeTenants.map((t) => t.id));
  const catalogProducts = db.products.filter(
    (p) => p.moderationStatus === 'approved' && activeTenantIds.has(p.sellerId)
  );

  return {
    persistenceMode: getPersistenceMode(),
    fallbackReason: getFallbackReason(),
    supabaseConfigured: Boolean(supabaseEnv.hasUrl && supabaseEnv.hasKey),
    platformConfig: db.platformConfig,
    activeTenants,
    publicStores: publicStoresResult.stores,
    featuredProducts: discovery.featured,
    trendingProducts: discovery.trending,
    newArrivalsProducts: discovery.newArrivals,
    bestSellersProducts: discovery.bestSellers,
    catalogProducts,
    totalApprovedProducts: discovery.eligibleCount,
    renderedAtIso: new Date().toISOString(),
  };
}

export async function getStorefrontSsrData(slug: string): Promise<StorefrontSsrData | null> {
  const normalizedSlug = slug.trim().toLowerCase();
  if (!normalizedSlug || !/^[a-z0-9-]+$/.test(normalizedSlug)) return null;

  const { client, usingServiceRole } = getServerSupabaseDbClient();
  if (client && (!isStrictProductionPersistence() || usingServiceRole)) {
    try {
      const { data: row, error: tenantErr } = await client
        .from('seller_tenants')
        .select(
          'id, slug, name, category, location, plan, status, verified, description, business_info, published_config, custom_domain, created_at, updated_at'
        )
        .eq('slug', normalizedSlug)
        .eq('status', 'active')
        .maybeSingle();

      if (tenantErr) {
        if (!isMissingSupabaseSchemaError(tenantErr)) {
          throw new Error(`Storefront lookup failed: ${tenantErr.message}`);
        }
      } else {
        if (!row) return null;
        const pubCfg = row.published_config as StorefrontConfig | null;
        if (!pubCfg || pubCfg.isPublished === false) {
          return null;
        }

        const [prodsRes, cfgRes] = await Promise.all([
          client
            .from('products')
            .select(
              'id, seller_id, seller_slug, seller_name, title, category, marketplace_category, price, unit_label, stock, sku, featured, moderation_status, rating, review_count, view_count, click_count, last_engaged_at, created_at, image_url, visual_variant, accent_hex, description, specs'
            )
            .eq('seller_id', row.id)
            .eq('moderation_status', 'approved')
            .order('featured', { ascending: false })
            .order('created_at', { ascending: false }),
          client
            .from('platform_config')
            .select('free_delivery_threshold_pgk')
            .eq('id', 1)
            .maybeSingle(),
        ]);

        if (prodsRes.error) {
          if (!isMissingSupabaseSchemaError(prodsRes.error)) {
            throw new Error(`Storefront products lookup failed: ${prodsRes.error.message}`);
          }
        } else {
          const safeTenant = toPublicStorefrontTenant({
            id: row.id,
            slug: row.slug,
            name: row.name,
            category: normalizeMarketplaceCategory(row.category, 'Home & Living'),
            location: row.location,
            plan: row.plan,
            status: row.status,
            verified: Boolean(row.verified),
            description: row.description,
            businessInfo: row.business_info,
            publishedConfig: pubCfg,
            draftConfig: pubCfg,
            hasUnpublishedChanges: false,
            customDomain: row.custom_domain,
            createdAt: row.created_at,
            updatedAt: row.updated_at,
          });

          const safeProducts = ((prodsRes.data || []) as Array<Record<string, unknown>>).map(
            (r) =>
              sanitizePublicProduct({
                id: String(r.id),
                sellerId: String(r.seller_id),
                sellerSlug: String(r.seller_slug),
                sellerName: String(r.seller_name),
                title: String(r.title),
                category: String(r.category),
                marketplaceCategory: normalizeMarketplaceCategory(
                  String(r.marketplace_category || ''),
                  'Home & Living'
                ),
                price: Number(r.price),
                unitLabel: r.unit_label ? String(r.unit_label) : undefined,
                stock: Number(r.stock),
                sku: String(r.sku),
                featured: Boolean(r.featured),
                moderationStatus: 'approved',
                rating: Number(r.rating),
                reviewCount: Number(r.review_count),
                viewCount: Number(r.view_count ?? 0),
                clickCount: Number(r.click_count ?? 0),
                lastEngagedAt: r.last_engaged_at ? String(r.last_engaged_at) : undefined,
                createdAt: r.created_at ? String(r.created_at) : undefined,
                imageUrl: r.image_url ? String(r.image_url) : undefined,
                visualVariant: r.visual_variant as Product['visualVariant'],
                accentHex: String(r.accent_hex || '#B91C2B'),
                description: String(r.description || ''),
                specs: Array.isArray(r.specs) ? (r.specs as Product['specs']) : [],
              })
          );

          const freeThreshold = Number(
            (cfgRes.data as { free_delivery_threshold_pgk?: number | string } | null)
              ?.free_delivery_threshold_pgk ?? 300
          );

          return {
            tenant: safeTenant,
            products: safeProducts,
            freeDeliveryThresholdPgk: Number.isFinite(freeThreshold) ? freeThreshold : 300,
            renderedAtIso: new Date().toISOString(),
          };
        }
      }
    } catch (err) {
      if (!(err instanceof Error && err.message.includes('SUPABASE_TABLES_MISSING'))) {
        // Re-throw real errors; allow missing schema to fall through to getDb() fallback
        throw err;
      }
    }
  }

  const db = await getDb();
  const tenant = db.tenants.find(
    (t) =>
      t.slug.toLowerCase() === normalizedSlug &&
      t.status === 'active' &&
      t.publishedConfig?.isPublished !== false
  );

  if (!tenant) {
    return null;
  }

  const products = db.products
    .filter((p) => p.sellerId === tenant.id && p.moderationStatus === 'approved')
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .map(sanitizePublicProduct);

  return {
    tenant: toPublicStorefrontTenant(tenant),
    products,
    freeDeliveryThresholdPgk: db.platformConfig.freeDeliveryThresholdPgk,
    renderedAtIso: new Date().toISOString(),
  };
}

export async function getPublicProductsCatalogSsrData(params?: {
  q?: string;
  type?: SearchResultTypeFilter;
  category?: MarketplaceCategory | 'All';
  location?: string;
  sort?: DiscoverySortMode;
  page?: number;
  pageSize?: number;
}): Promise<PublicProductsCatalogSsrData> {
  const query = (params?.q || '').trim();
  const searchType: SearchResultTypeFilter =
    params?.type === 'products' || params?.type === 'stores' ? params.type : 'all';
  const selectedCategory: MarketplaceCategory | 'All' = params?.category || 'All';
  const selectedLocation = (params?.location || 'All').trim() || 'All';
  const sortBy: DiscoverySortMode = params?.sort || 'featured';
  const pageSize = Math.max(1, Math.min(48, params?.pageSize ?? 24));
  const requestedPage = Math.max(1, Math.floor(params?.page ?? 1));

  if (query.length > 0) {
    const searchResults = await queryPublicGlobalSearch({
      q: query,
      type: 'all',
      category: selectedCategory,
      location: selectedLocation,
      sort: sortBy,
      limitProducts: 48,
      limitStores: 12,
    });
    const totalProducts = searchResults.productTotal;
    const totalPages = Math.max(1, Math.ceil(totalProducts / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const start = (page - 1) * pageSize;

    return {
      query,
      searchType,
      selectedCategory,
      selectedLocation,
      sortBy,
      page,
      pageSize,
      totalProducts,
      totalPages,
      products: searchResults.products.slice(start, start + pageSize),
      searchResults,
      renderedAtIso: new Date().toISOString(),
    };
  }

  const db = await getDb();
  const activeTenantIds = getActiveTenantIdSet(db.tenants);
  const tenantLocationMap = new Map(db.tenants.map((t) => [t.id, t.location]));
  const salesMap = computeProductSalesMap(db.orders);

  const filtered = db.products.filter((p) => {
    if (!isProductDiscoverable(p, activeTenantIds)) return false;
    const catMatch =
      selectedCategory === 'All' ||
      p.marketplaceCategory.toLowerCase() === selectedCategory.toLowerCase();
    const locMatch = matchesSellerLocation(
      tenantLocationMap.get(p.sellerId),
      selectedLocation
    );
    return catMatch && locMatch;
  });

  const sorted = sortProductsByMode(filtered, sortBy, salesMap);
  const totalProducts = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalProducts / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * pageSize;

  return {
    query: '',
    searchType,
    selectedCategory,
    selectedLocation,
    sortBy,
    page,
    pageSize,
    totalProducts,
    totalPages,
    products: sorted.slice(start, start + pageSize),
    searchResults: null,
    renderedAtIso: new Date().toISOString(),
  };
}

export async function getPublicCategoriesSsrData(): Promise<PublicCategoriesSsrData> {
  const db = await getDb();
  const activeTenants = db.tenants.filter(
    (t) => t.status === 'active' && t.publishedConfig?.isPublished !== false
  );
  const activeTenantIds = new Set(activeTenants.map((t) => t.id));
  const discoverableProducts = db.products.filter((p) =>
    isProductDiscoverable(p, activeTenantIds)
  );

  const productCounts = new Map<MarketplaceCategory, number>();
  for (const prod of discoverableProducts) {
    productCounts.set(
      prod.marketplaceCategory,
      (productCounts.get(prod.marketplaceCategory) ?? 0) + 1
    );
  }

  const storeCounts = new Map<MarketplaceCategory, number>();
  for (const tenant of activeTenants) {
    storeCounts.set(tenant.category, (storeCounts.get(tenant.category) ?? 0) + 1);
  }

  const categories: PublicCategoryCardSummary[] = CATEGORY_METAS.map((meta) => ({
    id: meta.id,
    label: meta.label,
    subtitle: meta.subtitle,
    slug: meta.slug,
    productCount: productCounts.get(meta.id) ?? 0,
    storeCount: storeCounts.get(meta.id) ?? 0,
  }));

  return {
    categories,
    totalProducts: discoverableProducts.length,
    totalStores: activeTenants.length,
    renderedAtIso: new Date().toISOString(),
  };
}

export async function getPublicCategoryDetailSsrData(
  categorySlug: string,
  params?: {
    q?: string;
    location?: string;
    sort?: DiscoverySortMode;
    page?: number;
    pageSize?: number;
  }
): Promise<PublicCategoryDetailSsrData | null> {
  const resolved = resolveCategoryBySlug(categorySlug);
  if (!resolved) return null;

  const query = (params?.q || '').trim();
  const selectedLocation = (params?.location || 'All').trim() || 'All';
  const sortBy: DiscoverySortMode = params?.sort || 'featured';
  const pageSize = Math.max(1, Math.min(48, params?.pageSize ?? 24));
  const requestedPage = Math.max(1, Math.floor(params?.page ?? 1));

  const [db, publicStoresResult] = await Promise.all([
    getDb(),
    queryPublicDiscoverStores({ category: resolved.id }),
  ]);

  const activeTenantIds = getActiveTenantIdSet(db.tenants);
  const tenantLocationMap = new Map(db.tenants.map((t) => [t.id, t.location]));
  const salesMap = computeProductSalesMap(db.orders);
  const qLower = query.toLowerCase();

  const filtered = db.products.filter((p) => {
    if (!isProductDiscoverable(p, activeTenantIds)) return false;
    if (p.marketplaceCategory !== resolved.id) return false;
    if (!matchesSellerLocation(tenantLocationMap.get(p.sellerId), selectedLocation)) return false;
    if (qLower) {
      const hay = `${p.title} ${p.sellerName} ${p.category} ${p.description}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const sorted = sortProductsByMode(filtered, sortBy, salesMap);
  const totalProducts = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalProducts / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * pageSize;

  return {
    category: {
      id: resolved.id,
      label: resolved.label,
      subtitle: resolved.subtitle,
      slug: resolved.slug,
    },
    query,
    selectedLocation,
    sortBy,
    page,
    pageSize,
    totalProducts,
    totalPages,
    products: sorted.slice(start, start + pageSize),
    stores: publicStoresResult.stores,
    renderedAtIso: new Date().toISOString(),
  };
}

export async function getPublicProductDetailSsrData(
  slug: string
): Promise<PublicProductDetailSsrData | null> {
  const db = await getDb();
  const activeTenants = db.tenants.filter(
    (t) => t.status === 'active' && t.publishedConfig?.isPublished !== false
  );
  const activeTenantMap = new Map(activeTenants.map((t) => [t.id, t]));

  const approvedPublicProducts = db.products.filter(
    (p) => p.moderationStatus === 'approved' && activeTenantMap.has(p.sellerId)
  );

  const product = resolveProductBySlug(approvedPublicProducts, slug);
  if (!product) {
    return null;
  }

  const tenant = activeTenantMap.get(product.sellerId);
  if (!tenant) {
    return null;
  }

  const relatedProducts = approvedPublicProducts
    .filter(
      (candidate) =>
        candidate.id !== product.id &&
        candidate.stock > 0 &&
        (candidate.marketplaceCategory === product.marketplaceCategory ||
          candidate.sellerId === product.sellerId)
    )
    .sort((a, b) => {
      const sameCategoryDiff =
        Number(b.marketplaceCategory === product.marketplaceCategory) -
        Number(a.marketplaceCategory === product.marketplaceCategory);
      if (sameCategoryDiff !== 0) return sameCategoryDiff;
      return Number(b.featured) - Number(a.featured);
    })
    .slice(0, 4);

  return {
    product,
    seller: toPublicSellerSummary(tenant),
    relatedProducts,
    renderedAtIso: new Date().toISOString(),
  };
}

export { MARKETPLACE_CATEGORIES };
