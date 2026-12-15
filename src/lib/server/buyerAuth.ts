import { isUuid, listAddressesForUser } from '../../../server/profilesDb.ts';
import { getDb } from '../../../server/storeDb.ts';
import type { DeliveryAddressEntry } from '../../types/profile.ts';
import type { Order, Product, PublicUser, SellerTenant } from '../../types/storefront.ts';
import { getServerAuthenticatedUser, isTenantOwnedByUser } from './sellerAuth.ts';

export type BuyerAccountSsrResult =
  | {
      status: 'unauthenticated';
    }
  | {
      status: 'authorized';
      user: PublicUser;
      ownedTenants: SellerTenant[];
      orders: Order[];
      catalogProducts: Product[];
      freeDeliveryThresholdPgk: number;
    };

export type BuyerEditProfileSsrResult =
  | {
      status: 'unauthenticated';
    }
  | {
      status: 'authorized';
      user: PublicUser;
      addresses: DeliveryAddressEntry[];
      addressesTableMissing: boolean;
    };

function isPublicCatalogProduct(
  product: Product,
  activeTenantIds: Set<string>
): boolean {
  return (
    activeTenantIds.has(product.sellerId) &&
    (product.moderationStatus ?? 'approved') === 'approved'
  );
}

export async function getProtectedBuyerAccountSsrData(): Promise<BuyerAccountSsrResult> {
  const user = await getServerAuthenticatedUser();
  if (!user) {
    return { status: 'unauthenticated' };
  }

  const db = await getDb();
  const normalizedEmail = user.email.trim().toLowerCase();

  const orders = db.orders.filter(
    (o) =>
      o.customerId === user.id ||
      o.customer.email.trim().toLowerCase() === normalizedEmail
  );

  const ownedTenants = db.tenants.filter((t) => isTenantOwnedByUser(t, user));
  const activeTenantIds = new Set(
    db.tenants
      .filter((t) => t.status === 'active' && t.publishedConfig?.isPublished !== false)
      .map((t) => t.id)
  );
  const catalogProducts = db.products.filter((p) =>
    isPublicCatalogProduct(p, activeTenantIds)
  );

  return {
    status: 'authorized',
    user,
    ownedTenants,
    orders,
    catalogProducts,
    freeDeliveryThresholdPgk: db.platformConfig.freeDeliveryThresholdPgk,
  };
}

export async function getProtectedBuyerEditProfileSsrData(): Promise<BuyerEditProfileSsrResult> {
  const user = await getServerAuthenticatedUser();
  if (!user) {
    return { status: 'unauthenticated' };
  }

  let addresses: DeliveryAddressEntry[] = [];
  let addressesTableMissing = false;

  if (isUuid(user.id)) {
    const result = await listAddressesForUser(user.id);
    addresses = result.addresses;
    addressesTableMissing = result.tableMissing;
  } else {
    const db = await getDb();
    const fallbackUser = db.users.find((u) => u.id === user.id);
    addresses = fallbackUser?.deliveryAddresses || [];
  }

  return {
    status: 'authorized',
    user,
    addresses,
    addressesTableMissing,
  };
}
