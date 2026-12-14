import type { DiscoverySortMode, Order, Product, SellerTenant } from '../types/storefront.ts';

const EXCLUDED_ORDER_STATUSES = new Set([
  'cancelled',
  'canceled',
  'failed',
  'refunded',
  'void',
  'voided',
]);

export interface ProductSalesStats {
  unitsSold: number;
  recentUnitsSold: number;
  revenue: number;
  lastSoldAt: string | null;
}

export function isQualifyingOrder(order: Pick<Order, 'status'>): boolean {
  const status = (order.status || '').trim().toLowerCase();
  return Boolean(status) && !EXCLUDED_ORDER_STATUSES.has(status);
}

export function computeProductSalesMap(
  orders: Order[],
  nowMs: number = Date.now()
): Map<string, ProductSalesStats> {
  const recentCutoffMs = nowMs - 14 * 24 * 60 * 60 * 1000;
  const map = new Map<string, ProductSalesStats>();

  for (const order of orders) {
    if (!isQualifyingOrder(order)) continue;
    const createdMs = order.createdAt ? Date.parse(order.createdAt) : NaN;
    const isRecent = !Number.isNaN(createdMs) && createdMs >= recentCutoffMs;

    for (const item of order.items || []) {
      const qty = Math.max(0, Number(item.quantity) || 0);
      if (qty <= 0 || !item.productId) continue;

      const existing = map.get(item.productId);
      const itemRevenue = (Number(item.price) || 0) * qty;
      if (existing) {
        existing.unitsSold += qty;
        if (isRecent) existing.recentUnitsSold += qty;
        existing.revenue += itemRevenue;
        if (
          order.createdAt &&
          (!existing.lastSoldAt || order.createdAt > existing.lastSoldAt)
        ) {
          existing.lastSoldAt = order.createdAt;
        }
      } else {
        map.set(item.productId, {
          unitsSold: qty,
          recentUnitsSold: isRecent ? qty : 0,
          revenue: itemRevenue,
          lastSoldAt: order.createdAt || null,
        });
      }
    }
  }

  return map;
}

export function parseTimestampMs(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

export function computeTrendingScore(
  product: Product,
  salesStats?: ProductSalesStats,
  nowMs: number = Date.now()
): number {
  const views = Math.max(0, Number(product.viewCount) || 0);
  const clicks = Math.max(0, Number(product.clickCount) || 0);
  const unitsSold = salesStats?.unitsSold ?? 0;
  const recentUnitsSold = salesStats?.recentUnitsSold ?? 0;

  let score = views * 1 + clicks * 2 + recentUnitsSold * 6 + Math.max(0, unitsSold - recentUnitsSold) * 3;

  // Give a subtle recency bonus only when genuine engagement or sales activity exists
  if (score > 0) {
    const latestActivityMs = Math.max(
      parseTimestampMs(product.lastEngagedAt),
      parseTimestampMs(salesStats?.lastSoldAt)
    );
    if (latestActivityMs > 0) {
      const ageHours = Math.max(0, (nowMs - latestActivityMs) / (1000 * 60 * 60));
      score += Math.max(0, 4 - ageHours / 48);
    }
  }

  return score;
}

export function getActiveTenantIdSet(tenants: SellerTenant[]): Set<string> {
  return new Set(
    tenants
      .filter((t) => t.status === 'active' && t.publishedConfig?.isPublished !== false)
      .map((t) => t.id)
  );
}

export function isProductDiscoverable(product: Product, activeTenantIds: Set<string>): boolean {
  return (
    product.moderationStatus === 'approved' &&
    product.stock > 0 &&
    activeTenantIds.has(product.sellerId)
  );
}

export function sortProductsByMode(
  products: Product[],
  sortBy: DiscoverySortMode,
  salesMap: Map<string, ProductSalesStats>,
  nowMs: number = Date.now()
): Product[] {
  const copy = [...products];

  if (sortBy === 'price-asc') {
    return copy.sort((a, b) => a.price - b.price);
  }
  if (sortBy === 'price-desc') {
    return copy.sort((a, b) => b.price - a.price);
  }
  if (sortBy === 'newest') {
    return copy.sort((a, b) => parseTimestampMs(b.createdAt) - parseTimestampMs(a.createdAt));
  }
  if (sortBy === 'bestsellers') {
    return copy.sort((a, b) => {
      const aStats = salesMap.get(a.id);
      const bStats = salesMap.get(b.id);
      const unitDiff = (bStats?.unitsSold ?? 0) - (aStats?.unitsSold ?? 0);
      if (unitDiff !== 0) return unitDiff;
      const revDiff = (bStats?.revenue ?? 0) - (aStats?.revenue ?? 0);
      if (revDiff !== 0) return revDiff;
      return parseTimestampMs(b.createdAt) - parseTimestampMs(a.createdAt);
    });
  }
  if (sortBy === 'trending') {
    return copy.sort((a, b) => {
      const scoreDiff =
        computeTrendingScore(b, salesMap.get(b.id), nowMs) -
        computeTrendingScore(a, salesMap.get(a.id), nowMs);
      if (Math.abs(scoreDiff) > 0.0001) return scoreDiff;
      return parseTimestampMs(b.createdAt) - parseTimestampMs(a.createdAt);
    });
  }

  // Default: 'featured'
  return copy.sort((a, b) => {
    const featDiff = Number(b.featured) - Number(a.featured);
    if (featDiff !== 0) return featDiff;
    return parseTimestampMs(b.createdAt) - parseTimestampMs(a.createdAt);
  });
}

export function buildDiscoverySections(params: {
  products: Product[];
  tenants: SellerTenant[];
  orders: Order[];
  limit?: number;
  nowMs?: number;
}) {
  const { products, tenants, orders, limit = 8, nowMs = Date.now() } = params;
  const activeTenantIds = getActiveTenantIdSet(tenants);
  const eligible = products.filter((p) => isProductDiscoverable(p, activeTenantIds));
  const salesMap = computeProductSalesMap(orders, nowMs);

  const featuredAll = eligible
    .filter((p) => p.featured)
    .sort((a, b) => parseTimestampMs(b.createdAt) - parseTimestampMs(a.createdAt));
  const featured =
    featuredAll.length > 0 ? featuredAll : eligible.slice(0, Math.max(limit, 12));

  const trending = sortProductsByMode(eligible, 'trending', salesMap, nowMs).slice(0, limit);
  const newArrivals = sortProductsByMode(eligible, 'newest', salesMap, nowMs).slice(0, limit);
  const bestSellersAll = sortProductsByMode(
    eligible.filter((p) => (salesMap.get(p.id)?.unitsSold ?? 0) > 0),
    'bestsellers',
    salesMap,
    nowMs
  );
  const bestSellers = bestSellersAll.slice(0, limit);

  return {
    eligibleCount: eligible.length,
    salesMap,
    featured,
    trending,
    newArrivals,
    bestSellers,
  };
}
