import { cookies, headers } from 'next/headers';
import { KINAMALL_SESSION_COOKIE, verifySessionToken } from '../../../server/auth.ts';
import { findProfileById, isUuid } from '../../../server/profilesDb.ts';
import { getDb } from '../../../server/storeDb.ts';
import type {
  Order,
  OrderStatus,
  Product,
  PublicUser,
  SellerTenant,
} from '../../types/storefront.ts';

export interface PublicSellerChoice {
  id: string;
  slug: string;
  name: string;
  isClaimed: boolean;
}

export interface SellerDashboardPayload {
  tenant: SellerTenant;
  analytics: {
    totalRevenuePgk: number;
    settledPgk: number;
    pendingPgk: number;
    orderCount: number;
    productCount: number;
    lowStockCount: number;
  };
  products: Product[];
  orders: Order[];
  payoutRecords: Array<{
    orderNumber: string;
    customerName: string;
    grossPgk: number;
    commissionPgk: number;
    netPgk: number;
    payoutStatus: 'Pending' | 'Settled';
    orderStatus: OrderStatus;
    createdAt: string;
  }>;
}

export interface StoreSetupProfileDefaults {
  fullName: string;
  email: string;
  phone: string;
  whatsappNumber: string;
  province: string;
  townCity: string;
  address: string;
}

function resolveExpressOrigin(): string {
  return (process.env.KINAMALL_EXPRESS_ORIGIN || 'http://127.0.0.1:3000').replace(/\/+$/, '');
}

export function isTenantOwnedByUser(tenant: SellerTenant, user: PublicUser): boolean {
  if (user.role === 'admin') return true;
  if (tenant.ownerUserId) return tenant.ownerUserId === user.id;
  return user.role === 'seller' && user.sellerSlug === tenant.slug;
}

function reconcileSellerUser(user: PublicUser, tenants: SellerTenant[]): PublicUser {
  if (user.role === 'admin') return user;
  const owned = tenants.filter((t) => t.ownerUserId === user.id);
  if (owned.length === 0) return user;
  const hasSlug = Boolean(user.sellerSlug) && owned.some((t) => t.slug === user.sellerSlug);
  return {
    ...user,
    role: 'seller',
    sellerSlug: hasSlug ? user.sellerSlug : owned[0].slug,
  };
}

export async function getServerAuthenticatedUser(): Promise<PublicUser | null> {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const cookieToken = cookieStore.get(KINAMALL_SESSION_COOKIE)?.value?.trim() || '';
  const authHeader = headerStore.get('authorization')?.trim() || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const token = bearerToken || cookieToken;
  if (!token) return null;

  const claims = verifySessionToken(token);
  if (claims) {
    try {
      const db = await getDb();
      if (isUuid(claims.userId)) {
        const { profile } = await findProfileById(claims.userId);
        if (profile) {
          if (profile.status === 'suspended') return null;
          const base =
            claims.role === 'admin' && profile.role !== 'admin'
              ? { ...profile, role: 'admin' as const }
              : profile;
          return reconcileSellerUser(base, db.tenants);
        }
      }

      if (claims.role === 'admin') {
        return {
          id: claims.userId,
          fullName: 'KinaMall Platform Administrator',
          email: claims.email,
          phone: '+675 300 0000',
          role: 'admin',
          defaultAddress: {
            address: 'KinaMall HQ, Harbourside',
            city: 'Port Moresby',
            province: 'NCD',
            postalCode: '121',
          },
          savedProductIds: [],
          status: 'active',
          createdAt: new Date().toISOString(),
        };
      }

      const legacyUser = db.users.find((u) => u.id === claims.userId);
      if (!legacyUser || legacyUser.status === 'suspended') {
        return null;
      }
      return reconcileSellerUser(
        {
          id: legacyUser.id,
          fullName: legacyUser.fullName,
          email: legacyUser.email,
          phone: legacyUser.phone,
          whatsappNumber: legacyUser.whatsappNumber,
          avatarUrl: legacyUser.avatarUrl,
          preferredContactMethod: legacyUser.preferredContactMethod,
          notifications: legacyUser.notifications,
          role: legacyUser.role,
          sellerSlug: legacyUser.sellerSlug,
          defaultAddress: legacyUser.defaultAddress,
          savedProductIds: legacyUser.savedProductIds,
          status: legacyUser.status,
          createdAt: legacyUser.createdAt,
        },
        db.tenants
      );
    } catch {
      // Fall through to Express auth verification
    }
  }

  // Fallback verification against Express /api/auth/me when Next and Express run in separate processes
  try {
    const res = await fetch(`${resolveExpressOrigin()}/api/auth/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: PublicUser };
    if (!data.user || data.user.status === 'suspended') {
      return null;
    }
    return data.user;
  } catch {
    return null;
  }
}

export async function getPublicSellerChoicesForGate(): Promise<PublicSellerChoice[]> {
  const db = await getDb();
  return db.tenants.map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    isClaimed: Boolean(t.ownerUserId),
  }));
}

export type SellerDashboardSsrResult =
  | {
      status: 'unauthenticated';
      storeChoices: PublicSellerChoice[];
      requestedSlug: string | null;
    }
  | {
      status: 'not_found';
      user: PublicUser;
      ownedTenants: SellerTenant[];
      requestedSlug: string;
    }
  | {
      status: 'forbidden';
      user: PublicUser;
      ownedTenants: SellerTenant[];
      requestedSlug: string;
    }
  | {
      status: 'no_store';
      user: PublicUser;
      ownedTenants: SellerTenant[];
    }
  | {
      status: 'authorized';
      user: PublicUser;
      ownedTenants: SellerTenant[];
      targetTenant: SellerTenant;
      initialDashboard: SellerDashboardPayload;
    };

export async function getProtectedSellerDashboardSsrData(
  requestedSlug?: string
): Promise<SellerDashboardSsrResult> {
  const normalizedSlug = requestedSlug?.trim().toLowerCase() || '';
  const user = await getServerAuthenticatedUser();
  if (!user) {
    const storeChoices = await getPublicSellerChoicesForGate();
    return {
      status: 'unauthenticated',
      storeChoices,
      requestedSlug: normalizedSlug || null,
    };
  }

  const db = await getDb();
  const ownedTenants = db.tenants.filter((t) => isTenantOwnedByUser(t, user));

  let targetTenant: SellerTenant | undefined;
  if (normalizedSlug) {
    const found = db.tenants.find((t) => t.slug.toLowerCase() === normalizedSlug);
    if (!found) {
      return {
        status: 'not_found',
        user,
        ownedTenants,
        requestedSlug: normalizedSlug,
      };
    }
    if (!isTenantOwnedByUser(found, user)) {
      return {
        status: 'forbidden',
        user,
        ownedTenants,
        requestedSlug: normalizedSlug,
      };
    }
    targetTenant = found;
  } else {
    targetTenant =
      ownedTenants.find((t) => t.slug === user.sellerSlug) || ownedTenants[0] || undefined;
    if (!targetTenant) {
      return {
        status: 'no_store',
        user,
        ownedTenants: [],
      };
    }
  }

  const sellerProducts = db.products.filter((p) => p.sellerId === targetTenant.id);
  const sellerOrders = db.orders.filter((o) => o.items.some((i) => i.sellerId === targetTenant.id));

  let totalRevenuePgk = 0;
  let settledPgk = 0;
  let pendingPgk = 0;
  const payoutRecords: SellerDashboardPayload['payoutRecords'] = [];

  for (const order of sellerOrders) {
    const sub = order.sellerSubtotals.find((s) => s.sellerId === targetTenant.id);
    if (sub) {
      totalRevenuePgk += sub.subtotal;
      const commission =
        Math.round(sub.subtotal * (db.platformConfig.commissionRatePct / 100) * 100) / 100;
      const net = Math.round((sub.subtotal - commission) * 100) / 100;
      if (sub.payoutStatus === 'Settled') settledPgk += net;
      else pendingPgk += net;

      payoutRecords.push({
        orderNumber: order.orderNumber,
        customerName: order.customer.fullName,
        grossPgk: sub.subtotal,
        commissionPgk: commission,
        netPgk: net,
        payoutStatus: sub.payoutStatus,
        orderStatus: order.status,
        createdAt: order.createdAt,
      });
    }
  }

  return {
    status: 'authorized',
    user,
    ownedTenants,
    targetTenant,
    initialDashboard: {
      tenant: targetTenant,
      analytics: {
        totalRevenuePgk: Math.round(totalRevenuePgk * 100) / 100,
        settledPgk: Math.round(settledPgk * 100) / 100,
        pendingPgk: Math.round(pendingPgk * 100) / 100,
        orderCount: sellerOrders.length,
        productCount: sellerProducts.length,
        lowStockCount: sellerProducts.filter((p) => p.stock <= 10).length,
      },
      products: sellerProducts,
      orders: sellerOrders,
      payoutRecords,
    },
  };
}

export type StoreBuilderSsrResult =
  | {
      status: 'unauthenticated';
      storeChoices: PublicSellerChoice[];
      requestedSlug: string | null;
    }
  | {
      status: 'not_found';
      user: PublicUser;
      ownedTenants: SellerTenant[];
      requestedSlug: string;
    }
  | {
      status: 'forbidden';
      user: PublicUser;
      ownedTenants: SellerTenant[];
      requestedSlug: string;
    }
  | {
      status: 'no_store';
      user: PublicUser;
      ownedTenants: SellerTenant[];
    }
  | {
      status: 'authorized';
      user: PublicUser;
      ownedTenants: SellerTenant[];
      targetTenant: SellerTenant;
      sellerProducts: Product[];
      freeDeliveryThresholdPgk: number;
    };

export async function getProtectedStoreBuilderSsrData(
  requestedSlug?: string
): Promise<StoreBuilderSsrResult> {
  const normalizedSlug = requestedSlug?.trim().toLowerCase() || '';
  const user = await getServerAuthenticatedUser();
  if (!user) {
    const storeChoices = await getPublicSellerChoicesForGate();
    return {
      status: 'unauthenticated',
      storeChoices,
      requestedSlug: normalizedSlug || null,
    };
  }

  const db = await getDb();
  const ownedTenants = db.tenants.filter((t) => isTenantOwnedByUser(t, user));

  let targetTenant: SellerTenant | undefined;
  if (normalizedSlug) {
    const found = db.tenants.find((t) => t.slug.toLowerCase() === normalizedSlug);
    if (!found) {
      return {
        status: 'not_found',
        user,
        ownedTenants,
        requestedSlug: normalizedSlug,
      };
    }
    if (!isTenantOwnedByUser(found, user)) {
      return {
        status: 'forbidden',
        user,
        ownedTenants,
        requestedSlug: normalizedSlug,
      };
    }
    targetTenant = found;
  } else {
    targetTenant =
      ownedTenants.find((t) => t.slug === user.sellerSlug) || ownedTenants[0] || undefined;
    if (!targetTenant) {
      return {
        status: 'no_store',
        user,
        ownedTenants: [],
      };
    }
  }

  const sellerProducts = db.products.filter((p) => p.sellerId === targetTenant.id);

  return {
    status: 'authorized',
    user,
    ownedTenants,
    targetTenant,
    sellerProducts,
    freeDeliveryThresholdPgk: db.platformConfig.freeDeliveryThresholdPgk,
  };
}

export type StoreSetupSsrResult =
  | {
      status: 'unauthenticated';
    }
  | {
      status: 'not_found';
      user: PublicUser;
      ownedStores: SellerTenant[];
      requestedSlug: string;
    }
  | {
      status: 'forbidden';
      user: PublicUser;
      ownedStores: SellerTenant[];
      requestedSlug: string;
    }
  | {
      status: 'authorized';
      user: PublicUser;
      ownedStores: SellerTenant[];
      activeStore: SellerTenant | null;
      profileDefaults: StoreSetupProfileDefaults;
      startNewMode: boolean;
    };

export async function getProtectedStoreSetupSsrData(options?: {
  requestedSlug?: string;
  newMode?: boolean;
}): Promise<StoreSetupSsrResult> {
  const user = await getServerAuthenticatedUser();
  if (!user) {
    return { status: 'unauthenticated' };
  }

  const db = await getDb();
  const ownedStores = db.tenants.filter((t) => isTenantOwnedByUser(t, user));
  const requestedSlug = options?.requestedSlug?.trim().toLowerCase() || '';
  const startNewMode = Boolean(options?.newMode);

  let activeStore: SellerTenant | null = null;
  if (requestedSlug) {
    const match = db.tenants.find((t) => t.slug.toLowerCase() === requestedSlug);
    if (!match) {
      return {
        status: 'not_found',
        user,
        ownedStores,
        requestedSlug,
      };
    }
    if (!isTenantOwnedByUser(match, user)) {
      return {
        status: 'forbidden',
        user,
        ownedStores,
        requestedSlug,
      };
    }
    activeStore = match;
  } else if (!startNewMode) {
    activeStore = ownedStores.find((t) => t.slug === user.sellerSlug) || ownedStores[0] || null;
  }

  const profileDefaults: StoreSetupProfileDefaults = {
    fullName: user.fullName || '',
    email: user.email || '',
    phone: user.phone || '',
    whatsappNumber: user.whatsappNumber || user.phone || '',
    province: user.defaultAddress?.province || 'National Capital District',
    townCity: user.defaultAddress?.city || 'Port Moresby',
    address: user.defaultAddress?.address || '',
  };

  return {
    status: 'authorized',
    user,
    ownedStores,
    activeStore,
    profileDefaults,
    startNewMode,
  };
}
