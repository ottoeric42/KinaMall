import { queryPublicDiscoverStores } from '../../../server/publicDiscovery.ts';
import { getDb, getFallbackReason, getPersistenceMode } from '../../../server/storeDb.ts';
import { getSupabaseEnvStatus } from '../../../server/supabase.ts';
import type {
  PlatformConfig,
  Product,
  PublicDiscoverStore,
  SellerTenant,
} from '../../types/storefront.ts';
import { buildDiscoverySections } from '../discovery.ts';

export interface MarketplaceHomeSsrData {
  persistenceMode: 'supabase' | 'fallback_unmigrated';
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
  renderedAtIso: string;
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
  if (!normalizedSlug) return null;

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

  const products = db.products.filter(
    (p) => p.sellerId === tenant.id && p.moderationStatus === 'approved'
  );

  return {
    tenant,
    products,
    renderedAtIso: new Date().toISOString(),
  };
}
