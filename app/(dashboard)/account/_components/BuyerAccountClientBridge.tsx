'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CartCheckoutDrawer } from '../../../../src/components/CartCheckoutDrawer.tsx';
import {
  CustomerAccountView,
  type AccountTab,
} from '../../../../src/components/CustomerAccountView.tsx';
import type { MarketplaceSectionTab } from '../../../../src/components/MarketplaceHeader.tsx';
import { OfflineIndicator } from '../../../../src/components/OfflineIndicator.tsx';
import {
  adaptiveAuthStorage,
  getBrowserSupabaseClient,
  getRememberMePreference,
  saveRememberedUser,
} from '../../../../src/lib/supabase.ts';
import type {
  CartItem,
  Order,
  Product,
  PublicUser,
  SellerTenant,
} from '../../../../src/types/storefront.ts';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';
const CART_STORAGE_KEY = 'kinamall_shared_cart_v1';

interface BuyerAccountClientBridgeProps {
  user: PublicUser;
  ownedTenants: SellerTenant[];
  initialOrders: Order[];
  catalogProducts: Product[];
  freeDeliveryThresholdPgk: number;
  initialTab?: AccountTab;
}

export const BuyerAccountClientBridge: React.FC<BuyerAccountClientBridgeProps> = ({
  user,
  ownedTenants,
  initialOrders,
  catalogProducts,
  freeDeliveryThresholdPgk,
  initialTab = 'orders',
}) => {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<PublicUser>(user);
  const [tenants, setTenants] = useState<SellerTenant[]>(ownedTenants);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [products, setProducts] = useState<Product[]>(catalogProducts);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    setCurrentUser(user);
    setTenants(ownedTenants);
    setOrders(initialOrders);
    setProducts(catalogProducts);
  }, [user, ownedTenants, initialOrders, catalogProducts]);

  useEffect(() => {
    const savedToken = adaptiveAuthStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (savedToken) {
      setAuthToken(savedToken);
    }
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) {
          setCart(parsed);
        }
      }
    } catch {
      // Ignore malformed cart storage
    } finally {
      setCartHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart, cartHydrated]);

  const handleNavigateTab = (tab: MarketplaceSectionTab) => {
    switch (tab) {
      case 'home':
        router.push('/');
        return;
      case 'stores':
        router.push('/stores');
        return;
      case 'search':
        router.push('/products');
        return;
      case 'seller':
        router.push('/seller');
        return;
      case 'store-setup':
        router.push('/seller/store-setup');
        return;
      case 'builder':
        router.push('/builder');
        return;
      case 'admin':
        router.push('/admin');
        return;
      case 'edit-profile':
        router.push('/account/edit');
        return;
      case 'account':
      default:
        router.push('/account');
    }
  };

  const handleAuthSuccess = (
    token: string,
    nextUser: PublicUser,
    createdTenant?: SellerTenant,
    createdProduct?: Product
  ) => {
    setAuthToken(token);
    setCurrentUser(nextUser);
    adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    if (getRememberMePreference()) {
      saveRememberedUser(nextUser);
    }
    if (createdTenant) {
      setTenants((prev) =>
        prev.some((t) => t.id === createdTenant.id) ? prev : [createdTenant, ...prev]
      );
    }
    if (createdProduct) {
      setProducts((prev) => [createdProduct, ...prev]);
    }
    router.refresh();
  };

  const handleUserUpdated = (updated: PublicUser) => {
    setCurrentUser(updated);
    if (getRememberMePreference()) {
      saveRememberedUser(updated);
    }
    router.refresh();
  };

  const handleLogout = async () => {
    const supabase = getBrowserSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      credentials: 'same-origin',
    }).catch(() => {});
    adaptiveAuthStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    setAuthToken(null);
    router.refresh();
  };

  const handleAddToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: Math.min(product.stock, i.quantity + 1) }
            : i
        );
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
    setCartOpen(true);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    const prod = products.find((p) => p.id === productId);
    const maxStock = prod ? prod.stock : 50;
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: Math.min(maxStock, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleToggleSaveProduct = async (productId: string) => {
    const isSaved = currentUser.savedProductIds.includes(productId);
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    try {
      const res = await fetch(`/api/customer/saved/${encodeURIComponent(productId)}`, {
        method: isSaved ? 'DELETE' : 'POST',
        headers,
        credentials: 'same-origin',
      });
      if (res.ok) {
        const data = (await res.json()) as { user?: PublicUser };
        if (data.user) {
          setCurrentUser(data.user);
          router.refresh();
        }
      }
    } catch {
      // Ignore transient network failures
    }
  };

  const handleOrderPlaced = (newOrder: Order) => {
    setOrders((prev) => [newOrder, ...prev]);
    router.refresh();
  };

  return (
    <div>
      <CustomerAccountView
        currentUser={currentUser}
        authToken={authToken}
        sessionAuthenticated={true}
        tenants={tenants}
        products={products}
        orders={orders}
        avatarUrl={currentUser.avatarUrl ?? null}
        initialAccountTab={initialTab}
        accountTabRequestKey={1}
        onAuthSuccess={handleAuthSuccess}
        onUserUpdated={handleUserUpdated}
        onLogout={handleLogout}
        onAddToCart={handleAddToCart}
        onToggleSaveProduct={handleToggleSaveProduct}
        onNavigateTab={handleNavigateTab}
        onEditProfile={() => router.push('/account/edit')}
        onSetupStore={(startNew) =>
          router.push(startNew ? '/seller/store-setup?new=1' : '/seller/store-setup')
        }
        onOpenStoreSetup={(slug) =>
          router.push(`/seller/store-setup?slug=${encodeURIComponent(slug)}`)
        }
        onOpenSellerStore={(slug) => router.push(`/seller/${encodeURIComponent(slug)}`)}
        onVisitStorefront={(slug) => router.push(`/store/${encodeURIComponent(slug)}`)}
      />

      <CartCheckoutDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        products={products}
        currentUser={currentUser}
        authToken={authToken}
        freeDeliveryThresholdPgk={freeDeliveryThresholdPgk}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOrderPlaced={handleOrderPlaced}
      />

      <OfflineIndicator />
    </div>
  );
};
