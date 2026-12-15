import { MARKETPLACE_CATEGORIES } from '../../config/themes.ts';
import { listProfilesForAdmin } from '../../../server/profilesDb.ts';
import { getDb } from '../../../server/storeDb.ts';
import type {
  MarketplaceCategory,
  Order,
  PlatformConfig,
  Product,
  PublicUser,
  SellerTenant,
} from '../../types/storefront.ts';
import { getServerAuthenticatedUser } from './sellerAuth.ts';

export interface AdminOverviewPayload {
  metrics: {
    gmvPgk: number;
    sellerCount: number;
    activeSellerCount: number;
    customerCount: number;
    productCount: number;
    orderCount: number;
    flaggedProductCount: number;
  };
  categoryStats: Array<{
    category: MarketplaceCategory;
    productCount: number;
    sellerCount: number;
  }>;
  sellers: SellerTenant[];
  customers: PublicUser[];
  products: Product[];
  orders: Order[];
  platformConfig: PlatformConfig;
}

export type ProtectedAdminSsrResult =
  | {
      status: 'unauthenticated';
      needsBootstrap: boolean;
    }
  | {
      status: 'forbidden';
      user: PublicUser;
    }
  | {
      status: 'authorized';
      user: PublicUser;
      initialOverview: AdminOverviewPayload;
    };

function minimizeAdminUserRecord(u: PublicUser): PublicUser {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: '',
    whatsappNumber: '',
    avatarUrl: null,
    role: u.role,
    sellerSlug: u.sellerSlug,
    defaultAddress: {
      address: '',
      city: u.defaultAddress?.city || '',
      province: u.defaultAddress?.province || '',
      postalCode: '',
    },
    savedProductIds: [],
    status: u.status,
    createdAt: u.createdAt,
  };
}

function minimizeAdminTenantRecord(t: SellerTenant): SellerTenant {
  return {
    ...t,
    customDomain: {
      ...t.customDomain,
      verificationRecord: '',
    },
  };
}

function minimizeAdminOrderRecord(o: Order): Order {
  return {
    ...o,
    customer: {
      fullName: o.customer.fullName,
      email: '',
      phone: '',
      address: '',
      city: o.customer.city,
      postalCode: '',
      paymentMethod: o.customer.paymentMethod,
    },
  };
}

export async function getProtectedAdminSsrData(): Promise<ProtectedAdminSsrResult> {
  const db = await getDb();
  const envPasscode = (process.env.KINAMALL_ADMIN_PASSCODE || '').trim();
  const needsBootstrap = !(Boolean(envPasscode) || Boolean(db.adminCredentialHash));

  const user = await getServerAuthenticatedUser();
  if (!user) {
    return {
      status: 'unauthenticated',
      needsBootstrap,
    };
  }

  if (user.role !== 'admin') {
    return {
      status: 'forbidden',
      user,
    };
  }

  const supabaseProfiles = await listProfilesForAdmin();
  const seenEmails = new Set(supabaseProfiles.map((p) => p.email.toLowerCase()));

  const legacyUsers: PublicUser[] = db.users
    .map((u) => ({
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      role: u.role,
      sellerSlug: u.sellerSlug,
      defaultAddress: u.defaultAddress,
      savedProductIds: u.savedProductIds,
      status: u.status,
      createdAt: u.createdAt,
    }))
    .filter((u) => !seenEmails.has(u.email.toLowerCase()));

  const combinedUsers = [...supabaseProfiles, ...legacyUsers].map(minimizeAdminUserRecord);

  const gmvPgk = db.orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const categoryStats = MARKETPLACE_CATEGORIES.map((cat) => ({
    category: cat.id,
    productCount: db.products.filter((p) => p.marketplaceCategory === cat.id).length,
    sellerCount: db.tenants.filter((t) => t.category === cat.id).length,
  }));

  return {
    status: 'authorized',
    user,
    initialOverview: {
      metrics: {
        gmvPgk: Math.round(gmvPgk * 100) / 100,
        sellerCount: db.tenants.length,
        activeSellerCount: db.tenants.filter((t) => t.status === 'active').length,
        customerCount: combinedUsers.filter((u) => u.role === 'customer').length,
        productCount: db.products.length,
        orderCount: db.orders.length,
        flaggedProductCount: db.products.filter((p) => p.moderationStatus !== 'approved').length,
      },
      categoryStats,
      sellers: db.tenants.map(minimizeAdminTenantRecord),
      customers: combinedUsers,
      products: db.products,
      orders: db.orders.map(minimizeAdminOrderRecord),
      platformConfig: db.platformConfig,
    },
  };
}
