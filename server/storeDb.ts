import fs from 'fs';
import path from 'path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSeedDatabase, type KinaMallDatabase, type StoredUserRecord } from './seedData.ts';
import { getServerSupabaseDbClient } from './supabase.ts';
import { normalizeMarketplaceCategory } from '../src/config/themes.ts';
import type {
  MarketplaceCategory,
  Order,
  PlatformConfig,
  Product,
  SellerTenant,
} from '../src/types/storefront.ts';

export class PersistenceUnavailableError extends Error {
  readonly statusCode = 503;
  readonly code = 'PERSISTENCE_UNAVAILABLE';

  constructor(message: string) {
    super(message);
    this.name = 'PersistenceUnavailableError';
  }
}

export function isStrictProductionPersistence(): boolean {
  if (process.env.VERCEL) return true;
  if (process.env.NODE_ENV === 'production') {
    return process.env.KINAMALL_ALLOW_LOCAL_FALLBACK !== 'true';
  }
  return false;
}

function resolveFallbackDbFile(): string {
  return path.resolve(process.cwd(), 'data', 'kinamall-db.json');
}

let fallbackDb: KinaMallDatabase | null = null;
let fallbackDbMtimeMs = -1;
let lastPersistenceMode: 'supabase' | 'fallback_unmigrated' | 'unavailable' = 'supabase';
let lastFallbackReason: string | null = null;

export function getPersistenceMode(): 'supabase' | 'fallback_unmigrated' | 'unavailable' {
  return lastPersistenceMode;
}

export function getFallbackReason(): string | null {
  return lastFallbackReason;
}

// ============================================================================
// ROW MAPPERS (PostgreSQL snake_case <-> TypeScript camelCase)
// ============================================================================

interface PlatformConfigRow {
  id: number;
  commission_rate_pct: number | string;
  free_delivery_threshold_pgk: number | string;
  allow_new_seller_registration: boolean;
  featured_headline: string;
  admin_credential_hash: string;
}

interface UserRow {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  role: StoredUserRecord['role'];
  seller_slug: string | null;
  default_address: StoredUserRecord['defaultAddress'];
  saved_product_ids: string[];
  status: StoredUserRecord['status'];
  created_at: string;
}

interface SellerTenantRow {
  id: string;
  slug: string;
  name: string;
  category: MarketplaceCategory;
  location: string;
  plan: SellerTenant['plan'];
  status: SellerTenant['status'];
  verified?: boolean;
  owner_user_id: string | null;
  owner_profile_id?: string | null;
  description: string;
  business_info: SellerTenant['businessInfo'];
  published_config: SellerTenant['publishedConfig'];
  draft_config: SellerTenant['draftConfig'];
  has_unpublished_changes: boolean;
  custom_domain: SellerTenant['customDomain'];
  created_at: string;
  updated_at: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuidString(value: string | undefined | null): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

interface ProductRow {
  id: string;
  seller_id: string;
  seller_slug: string;
  seller_name: string;
  title: string;
  category: string;
  marketplace_category: MarketplaceCategory;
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

interface OrderRow {
  id: string;
  order_number: string;
  customer_id: string | null;
  profile_id?: string | null;
  customer: Order['customer'];
  items: Order['items'];
  seller_subtotals: Order['sellerSubtotals'];
  total_amount: number | string;
  status: Order['status'];
  tracking_history: Order['trackingHistory'];
  created_at: string;
}

function toUserModel(r: UserRow): StoredUserRecord {
  return {
    id: r.id,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    passwordHash: r.password_hash,
    role: r.role,
    sellerSlug: r.seller_slug || undefined,
    defaultAddress: r.default_address,
    savedProductIds: Array.isArray(r.saved_product_ids) ? r.saved_product_ids : [],
    status: r.status,
    createdAt: r.created_at,
  };
}

function toUserRow(u: StoredUserRecord): UserRow {
  return {
    id: u.id,
    full_name: u.fullName,
    email: u.email,
    phone: u.phone,
    password_hash: u.passwordHash,
    role: u.role,
    seller_slug: u.sellerSlug || null,
    default_address: u.defaultAddress,
    saved_product_ids: u.savedProductIds,
    status: u.status,
    created_at: u.createdAt,
  };
}

function toTenantModel(r: SellerTenantRow): SellerTenant {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    category: mapLegacyCategory(r.category),
    location: r.location,
    plan: r.plan,
    status: r.status,
    verified: Boolean(r.verified ?? false),
    ownerUserId: r.owner_profile_id || r.owner_user_id || undefined,
    description: r.description,
    businessInfo: r.business_info,
    publishedConfig: r.published_config,
    draftConfig: r.draft_config,
    hasUnpublishedChanges: Boolean(r.has_unpublished_changes),
    customDomain: r.custom_domain,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toTenantRow(
  t: SellerTenant,
  includeVerified = true,
  includeOwnerProfileId = true
): SellerTenantRow {
  const ownerIsUuid = isUuidString(t.ownerUserId);
  const row: SellerTenantRow = {
    id: t.id,
    slug: t.slug,
    name: t.name,
    category: t.category,
    location: t.location,
    plan: t.plan,
    status: t.status,
    owner_user_id: ownerIsUuid ? null : t.ownerUserId || null,
    description: t.description,
    business_info: t.businessInfo,
    published_config: t.publishedConfig,
    draft_config: t.draftConfig,
    has_unpublished_changes: t.hasUnpublishedChanges,
    custom_domain: t.customDomain,
    created_at: t.createdAt,
    updated_at: t.updatedAt,
  };
  if (includeVerified) {
    row.verified = Boolean(t.verified);
  }
  if (includeOwnerProfileId) {
    row.owner_profile_id = ownerIsUuid ? t.ownerUserId || null : null;
  }
  return row;
}

function toProductModel(r: ProductRow): Product {
  return {
    id: r.id,
    sellerId: r.seller_id,
    sellerSlug: r.seller_slug,
    sellerName: r.seller_name,
    title: r.title,
    category: r.category,
    marketplaceCategory: mapLegacyProductCategory(r.marketplace_category, r.id),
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

function toProductRow(p: Product, includeEngagementCols = true): ProductRow {
  const base: ProductRow = {
    id: p.id,
    seller_id: p.sellerId,
    seller_slug: p.sellerSlug,
    seller_name: p.sellerName,
    title: p.title,
    category: p.category,
    marketplace_category: p.marketplaceCategory,
    price: p.price,
    unit_label: p.unitLabel || null,
    stock: p.stock,
    sku: p.sku,
    featured: p.featured,
    moderation_status: p.moderationStatus,
    rating: p.rating,
    review_count: p.reviewCount,
    image_url: p.imageUrl || null,
    visual_variant: p.visualVariant,
    accent_hex: p.accentHex,
    description: p.description,
    specs: p.specs,
  };
  if (p.createdAt) {
    base.created_at = p.createdAt;
  }
  if (includeEngagementCols) {
    base.view_count = p.viewCount ?? 0;
    base.click_count = p.clickCount ?? 0;
    base.last_engaged_at = p.lastEngagedAt || null;
  }
  return base;
}

function toOrderModel(r: OrderRow): Order {
  return {
    id: r.id,
    orderNumber: r.order_number,
    customerId: r.customer_id || r.profile_id || undefined,
    customer: r.customer,
    items: Array.isArray(r.items) ? r.items : [],
    sellerSubtotals: Array.isArray(r.seller_subtotals) ? r.seller_subtotals : [],
    totalAmount: Number(r.total_amount),
    status: r.status,
    trackingHistory: Array.isArray(r.tracking_history) ? r.tracking_history : [],
    createdAt: r.created_at,
  };
}

function toOrderRow(o: Order, includeProfileId = true): OrderRow {
  const customerIsUuid = isUuidString(o.customerId);
  const row: OrderRow = {
    id: o.id,
    order_number: o.orderNumber,
    customer_id: customerIsUuid ? null : o.customerId || null,
    customer: o.customer,
    items: o.items,
    seller_subtotals: o.sellerSubtotals,
    total_amount: o.totalAmount,
    status: o.status,
    tracking_history: o.trackingHistory,
    created_at: o.createdAt,
  };
  if (includeProfileId) {
    row.profile_id = customerIsUuid ? o.customerId || null : null;
  }
  return row;
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    error.code === '42P01' ||
    Boolean(error.message && /could not find the table|does not exist/i.test(error.message))
  );
}

// ============================================================================
// SUPABASE SEED & QUERY LAYER
// ============================================================================

async function seedSupabaseIfEmpty(client: SupabaseClient, usingServiceRole: boolean): Promise<void> {
  if (!usingServiceRole) return;

  const { data: existingTenants, error: countErr } = await client
    .from('seller_tenants')
    .select('id')
    .limit(1);

  if (countErr) {
    if (isMissingTableError(countErr)) {
      lastFallbackReason = `${countErr.code || 'MISSING'}: ${countErr.message}`;
      throw new Error('SUPABASE_TABLES_MISSING');
    }
    throw new Error(`Supabase tenant check failed: ${countErr.message}`);
  }

  if ((existingTenants?.length ?? 0) > 0) return;

  // Prefer migrating any existing local data file if available, otherwise fresh PNG seed
  const localFile = path.resolve(process.cwd(), 'data', 'kinamall-db.json');
  let seed = createSeedDatabase();
  try {
    if (fs.existsSync(localFile)) {
      const parsed = JSON.parse(fs.readFileSync(localFile, 'utf-8')) as Partial<KinaMallDatabase>;
      if (Array.isArray(parsed.tenants) && parsed.tenants.length > 0 && Array.isArray(parsed.products)) {
        seed = {
          tenants: parsed.tenants,
          products: parsed.products,
          orders: Array.isArray(parsed.orders) ? parsed.orders : seed.orders,
          users: Array.isArray(parsed.users) ? parsed.users : [],
          adminCredentialHash: typeof parsed.adminCredentialHash === 'string' ? parsed.adminCredentialHash : '',
          platformConfig: parsed.platformConfig || seed.platformConfig,
        };
      }
    }
  } catch {
    // Fallback to clean seed
  }

  const handleWriteError = (label: string, error: { code?: string; message: string } | null) => {
    if (!error) return;
    if (isMissingTableError(error)) {
      lastFallbackReason = `${error.code || 'MISSING'}: ${error.message}`;
      throw new Error('SUPABASE_TABLES_MISSING');
    }
    throw new Error(`Seed ${label} failed: ${error.message}`);
  };

  const cfgRes = await client.from('platform_config').upsert(
    {
      id: 1,
      commission_rate_pct: seed.platformConfig.commissionRatePct,
      free_delivery_threshold_pgk: seed.platformConfig.freeDeliveryThresholdPgk,
      allow_new_seller_registration: seed.platformConfig.allowNewSellerRegistration,
      featured_headline: seed.platformConfig.featuredHeadline,
      admin_credential_hash: seed.adminCredentialHash,
    },
    { onConflict: 'id', ignoreDuplicates: true }
  );
  handleWriteError('platform_config', cfgRes.error);

  if (seed.users.length > 0) {
    const userRes = await client
      .from('users')
      .upsert(seed.users.map(toUserRow), { onConflict: 'id', ignoreDuplicates: true });
    handleWriteError('users', userRes.error);
  }

  let tenantRes = await client
    .from('seller_tenants')
    .upsert(seed.tenants.map((t) => toTenantRow(t, true, true)), {
      onConflict: 'id',
      ignoreDuplicates: true,
    });
  if (tenantRes.error && (tenantRes.error.code === 'PGRST204' || tenantRes.error.code === '42703')) {
    tenantRes = await client
      .from('seller_tenants')
      .upsert(seed.tenants.map((t) => toTenantRow(t, false, false)), {
        onConflict: 'id',
        ignoreDuplicates: true,
      });
  }
  handleWriteError('seller_tenants', tenantRes.error);

  let prodRes = await client
    .from('products')
    .upsert(seed.products.map((p) => toProductRow(p, true)), {
      onConflict: 'id',
      ignoreDuplicates: true,
    });
  if (prodRes.error && prodRes.error.code === 'PGRST204') {
    prodRes = await client
      .from('products')
      .upsert(seed.products.map((p) => toProductRow(p, false)), {
        onConflict: 'id',
        ignoreDuplicates: true,
      });
  }
  handleWriteError('products', prodRes.error);

  if (seed.orders.length > 0) {
    let ordRes = await client
      .from('orders')
      .upsert(seed.orders.map((o) => toOrderRow(o, true)), { onConflict: 'id', ignoreDuplicates: true });
    if (ordRes.error && (ordRes.error.code === 'PGRST204' || ordRes.error.code === '42703')) {
      ordRes = await client
        .from('orders')
        .upsert(seed.orders.map((o) => toOrderRow(o, false)), { onConflict: 'id', ignoreDuplicates: true });
    }
    handleWriteError('orders', ordRes.error);
  }
}

async function loadFromSupabase(
  client: SupabaseClient,
  usingServiceRole: boolean
): Promise<KinaMallDatabase> {
  await seedSupabaseIfEmpty(client, usingServiceRole);

  const [tenantsRes, productsRes, ordersRes, usersRes, configRes] = await Promise.all([
    client.from('seller_tenants').select('*').order('created_at', { ascending: false }),
    client.from('products').select('*').order('created_at', { ascending: false }),
    client.from('orders').select('*').order('created_at', { ascending: false }),
    client.from('users').select('*').order('created_at', { ascending: false }),
    client.from('platform_config').select('*').eq('id', 1).maybeSingle(),
  ]);

  for (const r of [tenantsRes, productsRes, ordersRes, usersRes, configRes]) {
    if (r.error) {
      if (isMissingTableError(r.error)) {
        lastFallbackReason = `${r.error.code || r.status}: ${r.error.message}`;
        throw new Error('SUPABASE_TABLES_MISSING');
      }
      throw new Error(`Supabase query failed: ${r.error.message}`);
    }
  }

  const cfgRow = configRes.data as PlatformConfigRow | null;
  const platformConfig: PlatformConfig = cfgRow
    ? {
        commissionRatePct: Number(cfgRow.commission_rate_pct),
        freeDeliveryThresholdPgk: Number(cfgRow.free_delivery_threshold_pgk),
        allowNewSellerRegistration: Boolean(cfgRow.allow_new_seller_registration),
        featuredHeadline: cfgRow.featured_headline,
      }
    : createSeedDatabase().platformConfig;

  const rawTenants = (tenantsRes.data || []) as SellerTenantRow[];
  const rawProducts = (productsRes.data || []) as ProductRow[];
  const tenants = rawTenants.map(toTenantModel);
  const products = rawProducts.map(toProductModel);

  // Safely migrate any legacy category names persisted in Supabase without deleting or duplicating rows
  if (usingServiceRole) {
    const legacyTenants = tenants.filter((t, i) => rawTenants[i]?.category !== t.category);
    if (legacyTenants.length > 0) {
      await Promise.all(
        legacyTenants.map((t) =>
          client.from('seller_tenants').update({ category: t.category }).eq('id', t.id)
        )
      );
    }
    const legacyProducts = products.filter(
      (p, i) => rawProducts[i]?.marketplace_category !== p.marketplaceCategory
    );
    if (legacyProducts.length > 0) {
      await Promise.all(
        legacyProducts.map((p) =>
          client
            .from('products')
            .update({ marketplace_category: p.marketplaceCategory })
            .eq('id', p.id)
        )
      );
    }
  }

  return {
    tenants,
    products,
    orders: ((ordersRes.data || []) as OrderRow[]).map(toOrderModel),
    users: ((usersRes.data || []) as UserRow[]).map(toUserModel),
    adminCredentialHash: cfgRow?.admin_credential_hash || '',
    platformConfig,
  };
}

async function syncDiffsToSupabase(
  client: SupabaseClient,
  before: KinaMallDatabase,
  after: KinaMallDatabase
): Promise<void> {
  // 1. Platform Config & Admin Hash
  if (
    JSON.stringify(before.platformConfig) !== JSON.stringify(after.platformConfig) ||
    before.adminCredentialHash !== after.adminCredentialHash
  ) {
    const res = await client.from('platform_config').upsert(
      {
        id: 1,
        commission_rate_pct: after.platformConfig.commissionRatePct,
        free_delivery_threshold_pgk: after.platformConfig.freeDeliveryThresholdPgk,
        allow_new_seller_registration: after.platformConfig.allowNewSellerRegistration,
        featured_headline: after.platformConfig.featuredHeadline,
        admin_credential_hash: after.adminCredentialHash,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (res.error) throw new Error(`Failed saving platform_config: ${res.error.message}`);
  }

  // 2. Users (upsert added/modified)
  const beforeUsers = new Map(before.users.map((u) => [u.id, JSON.stringify(u)]));
  const changedUsers = after.users.filter((u) => beforeUsers.get(u.id) !== JSON.stringify(u));
  if (changedUsers.length > 0) {
    const res = await client.from('users').upsert(changedUsers.map(toUserRow), { onConflict: 'id' });
    if (res.error) throw new Error(`Failed saving users: ${res.error.message}`);
  }

  // 3. Seller Tenants (upsert added/modified)
  const beforeTenants = new Map(before.tenants.map((t) => [t.id, JSON.stringify(t)]));
  const changedTenants = after.tenants.filter((t) => beforeTenants.get(t.id) !== JSON.stringify(t));
  if (changedTenants.length > 0) {
    let res = await client
      .from('seller_tenants')
      .upsert(changedTenants.map((t) => toTenantRow(t, true, true)), { onConflict: 'id' });
    if (res.error && (res.error.code === 'PGRST204' || res.error.code === '42703')) {
      res = await client
        .from('seller_tenants')
        .upsert(changedTenants.map((t) => toTenantRow(t, true, false)), { onConflict: 'id' });
      if (res.error && (res.error.code === 'PGRST204' || res.error.code === '42703')) {
        res = await client
          .from('seller_tenants')
          .upsert(changedTenants.map((t) => toTenantRow(t, false, false)), { onConflict: 'id' });
      }
    }
    if (res.error) throw new Error(`Failed saving seller_tenants: ${res.error.message}`);
  }

  // 4. Products (upsert added/modified + delete removed)
  const beforeProducts = new Map(before.products.map((p) => [p.id, JSON.stringify(p)]));
  const changedProducts = after.products.filter((p) => beforeProducts.get(p.id) !== JSON.stringify(p));
  if (changedProducts.length > 0) {
    let res = await client
      .from('products')
      .upsert(changedProducts.map((p) => toProductRow(p, true)), { onConflict: 'id' });
    if (res.error && res.error.code === 'PGRST204') {
      res = await client
        .from('products')
        .upsert(changedProducts.map((p) => toProductRow(p, false)), { onConflict: 'id' });
    }
    if (res.error) throw new Error(`Failed saving products: ${res.error.message}`);
  }
  const afterProductIds = new Set(after.products.map((p) => p.id));
  const deletedProductIds = before.products
    .filter((p) => !afterProductIds.has(p.id))
    .map((p) => p.id);
  if (deletedProductIds.length > 0) {
    const res = await client.from('products').delete().in('id', deletedProductIds);
    if (res.error) throw new Error(`Failed deleting products: ${res.error.message}`);
  }

  // 5. Orders (upsert added/modified)
  const beforeOrders = new Map(before.orders.map((o) => [o.id, JSON.stringify(o)]));
  const changedOrders = after.orders.filter((o) => beforeOrders.get(o.id) !== JSON.stringify(o));
  if (changedOrders.length > 0) {
    let res = await client
      .from('orders')
      .upsert(changedOrders.map((o) => toOrderRow(o, true)), { onConflict: 'id' });
    if (res.error && (res.error.code === 'PGRST204' || res.error.code === '42703')) {
      res = await client
        .from('orders')
        .upsert(changedOrders.map((o) => toOrderRow(o, false)), { onConflict: 'id' });
    }
    if (res.error) throw new Error(`Failed saving orders: ${res.error.message}`);
  }
}

// ============================================================================
// SAFE TRANSITIONAL FALLBACK (ONLY WHEN SUPABASE TABLES NOT YET CREATED)
// ============================================================================

function mapLegacyCategory(cat: string): MarketplaceCategory {
  if (cat === 'More') return 'Home & Living';
  return normalizeMarketplaceCategory(cat, 'Home & Living');
}

function mapLegacyProductCategory(cat: string, productId?: string): MarketplaceCategory {
  if (productId === 'prod-hh-cocoa' && cat === 'More') {
    return 'Groceries & Food';
  }
  if (productId === 'prod-vl-solar' && cat === 'Electronics') {
    return 'Energy & Renewable Solutions';
  }
  return normalizeMarketplaceCategory(cat, 'Gifts & Special Occasions');
}

function loadFallbackDb(): KinaMallDatabase {
  const file = resolveFallbackDbFile();
  let diskMtime = -1;
  try {
    if (fs.existsSync(file)) {
      diskMtime = fs.statSync(file).mtimeMs;
    }
  } catch {
    diskMtime = -1;
  }

  if (fallbackDb && (diskMtime === -1 || diskMtime === fallbackDbMtimeMs)) {
    return fallbackDb;
  }

  try {
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf-8')) as Partial<KinaMallDatabase>;
      const seed = createSeedDatabase();
      let migrated = false;
      const tenants = Array.isArray(parsed.tenants)
        ? parsed.tenants.map((t) => {
            const nextCategory = mapLegacyCategory(t.category);
            if (nextCategory !== t.category) migrated = true;
            return {
              ...t,
              category: nextCategory,
              location: t.location || 'Port Moresby, NCD',
              status: t.status || 'active',
              verified: Boolean(t.verified ?? false),
            };
          })
        : seed.tenants;
      const products = Array.isArray(parsed.products)
        ? parsed.products.map((p) => {
            const nextCategory = mapLegacyProductCategory(p.marketplaceCategory, p.id);
            if (nextCategory !== p.marketplaceCategory) migrated = true;
            return {
              ...p,
              marketplaceCategory: nextCategory,
            };
          })
        : seed.products;
      fallbackDb = {
        tenants,
        products,
        orders: Array.isArray(parsed.orders) ? parsed.orders : seed.orders,
        users: Array.isArray(parsed.users) ? parsed.users : [],
        adminCredentialHash:
          typeof parsed.adminCredentialHash === 'string' ? parsed.adminCredentialHash : '',
        platformConfig: parsed.platformConfig || seed.platformConfig,
      };
      fallbackDbMtimeMs = diskMtime;
      if (migrated) {
        persistFallbackDb(fallbackDb);
      }
      return fallbackDb;
    }
  } catch {
    // Use seed
  }
  fallbackDb = createSeedDatabase();
  persistFallbackDb(fallbackDb);
  return fallbackDb;
}

function persistFallbackDb(db: KinaMallDatabase): void {
  const file = resolveFallbackDbFile();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(db, null, 2), 'utf-8');
    fallbackDbMtimeMs = fs.statSync(file).mtimeMs;
  } catch {
    // Ignore read-only disk environments during transitional fallback
  }
}

// ============================================================================
// PUBLIC DATABASE API
// ============================================================================

export async function getDb(): Promise<KinaMallDatabase> {
  const strictProd = isStrictProductionPersistence();
  const { client, usingServiceRole } = getServerSupabaseDbClient();

  if (client) {
    if (strictProd && !usingServiceRole) {
      lastPersistenceMode = 'unavailable';
      lastFallbackReason =
        'SUPABASE_SERVICE_ROLE_KEY is required in production for Row Level Security queries.';
      throw new PersistenceUnavailableError(
        'Marketplace persistence is unavailable: server database credentials are incomplete.'
      );
    }

    try {
      const data = await loadFromSupabase(client, usingServiceRole);
      lastPersistenceMode = 'supabase';
      lastFallbackReason = null;
      return data;
    } catch (err) {
      if (err instanceof Error && err.message === 'SUPABASE_TABLES_MISSING') {
        if (strictProd) {
          lastPersistenceMode = 'unavailable';
          throw new PersistenceUnavailableError(
            'Marketplace database schema is not initialized in Supabase. Apply migrations 001 through 008 before serving production traffic.'
          );
        }
        lastPersistenceMode = 'fallback_unmigrated';
        return loadFallbackDb();
      }
      throw err;
    }
  }

  if (strictProd) {
    lastPersistenceMode = 'unavailable';
    lastFallbackReason = 'Supabase server credentials are not configured for production.';
    throw new PersistenceUnavailableError(
      'Marketplace persistence is unavailable: Supabase server credentials are not configured.'
    );
  }

  lastPersistenceMode = 'fallback_unmigrated';
  lastFallbackReason = 'Supabase client not configured on server (local development JSON fallback active).';
  return loadFallbackDb();
}

export async function updateDb(
  mutator: (db: KinaMallDatabase) => void | Promise<void>
): Promise<KinaMallDatabase> {
  const strictProd = isStrictProductionPersistence();
  const { client, usingServiceRole } = getServerSupabaseDbClient();

  if (client) {
    if (!usingServiceRole) {
      lastPersistenceMode = strictProd ? 'unavailable' : lastPersistenceMode;
      const msg =
        'SUPABASE_SERVICE_ROLE_KEY must be configured on the server for authenticated database writes under Row Level Security.';
      if (strictProd) {
        lastFallbackReason = msg;
        throw new PersistenceUnavailableError(msg);
      }
      throw new Error(msg);
    }

    try {
      const before = await loadFromSupabase(client, usingServiceRole);
      const after = structuredClone(before);
      await mutator(after);
      await syncDiffsToSupabase(client, before, after);
      lastPersistenceMode = 'supabase';
      lastFallbackReason = null;
      return after;
    } catch (err) {
      if (err instanceof Error && err.message === 'SUPABASE_TABLES_MISSING') {
        if (strictProd) {
          lastPersistenceMode = 'unavailable';
          throw new PersistenceUnavailableError(
            'Marketplace database schema is not initialized in Supabase. Cannot persist writes until migrations 001 through 008 are applied.'
          );
        }
        lastPersistenceMode = 'fallback_unmigrated';
        const db = loadFallbackDb();
        await mutator(db);
        persistFallbackDb(db);
        return db;
      }
      throw err;
    }
  }

  if (strictProd) {
    lastPersistenceMode = 'unavailable';
    lastFallbackReason = 'Supabase server credentials are not configured for production writes.';
    throw new PersistenceUnavailableError(
      'Marketplace persistence is unavailable: production writes require configured Supabase persistence.'
    );
  }

  lastPersistenceMode = 'fallback_unmigrated';
  lastFallbackReason = 'Supabase client not configured on server (local development JSON fallback active).';
  const db = loadFallbackDb();
  await mutator(db);
  persistFallbackDb(db);
  return db;
}
