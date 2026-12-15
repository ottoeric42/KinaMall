'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CartCheckoutDrawer } from '../../../../src/components/CartCheckoutDrawer.tsx';
import { OfflineIndicator } from '../../../../src/components/OfflineIndicator.tsx';
import { ThemeCustomizerStudio } from '../../../../src/components/ThemeCustomizerStudio.tsx';
import {
  adaptiveAuthStorage,
  getRememberMePreference,
  saveRememberedUser,
} from '../../../../src/lib/supabase.ts';
import type { CartItem, Product, PublicUser, SellerTenant } from '../../../../src/types/storefront.ts';
import { SellerWorkspaceBar } from '../../seller/_components/SellerWorkspaceBar.tsx';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';
const CART_STORAGE_KEY = 'kinamall_shared_cart_v1';

interface StoreBuilderClientBridgeProps {
  user: PublicUser;
  ownedTenants: SellerTenant[];
  targetTenant: SellerTenant;
  sellerProducts: Product[];
  freeDeliveryThresholdPgk: number;
}

export const StoreBuilderClientBridge: React.FC<StoreBuilderClientBridgeProps> = ({
  user,
  ownedTenants,
  targetTenant,
  sellerProducts,
  freeDeliveryThresholdPgk,
}) => {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<PublicUser>(user);
  const [tenants, setTenants] = useState<SellerTenant[]>(ownedTenants);
  const [activeTenant, setActiveTenant] = useState<SellerTenant>(targetTenant);
  const [products, setProducts] = useState<Product[]>(sellerProducts);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    setCurrentUser(user);
    setTenants(ownedTenants);
    setActiveTenant(targetTenant);
    setProducts(sellerProducts);
  }, [user, ownedTenants, targetTenant, sellerProducts]);

  useEffect(() => {
    const savedToken = adaptiveAuthStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (savedToken) {
      setAuthToken(savedToken);
    }
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage write errors
    }
  }, [cart]);

  const handleAuthSuccess = (token: string, nextUser: PublicUser, createdTenant?: SellerTenant) => {
    setAuthToken(token);
    setCurrentUser(nextUser);
    adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    if (getRememberMePreference()) {
      saveRememberedUser(nextUser);
    }
    if (createdTenant) {
      setTenants((prev) => {
        const exists = prev.some((t) => t.id === createdTenant.id);
        return exists
          ? prev.map((t) => (t.id === createdTenant.id ? createdTenant : t))
          : [createdTenant, ...prev];
      });
      setActiveTenant(createdTenant);
    }
    router.refresh();
  };

  const handleTenantUpdated = (updated: SellerTenant) => {
    setActiveTenant(updated);
    setTenants((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    router.refresh();
  };

  const handleProductCreated = (product: Product) => {
    setProducts((prev) => [product, ...prev]);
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

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div>
      <SellerWorkspaceBar
        user={currentUser}
        activeSection="builder"
        activeSlug={activeTenant.slug}
      />

      <ThemeCustomizerStudio
        tenants={tenants}
        tenant={activeTenant}
        products={products}
        currentUser={currentUser}
        authToken={authToken}
        sessionAuthenticated={true}
        onSelectSellerSlug={(slug) => router.push(`/builder/${encodeURIComponent(slug)}`)}
        onAuthSuccess={handleAuthSuccess}
        onTenantUpdated={handleTenantUpdated}
        onProductCreated={handleProductCreated}
        onOpenStorefront={(slug) => router.push(`/store/${encodeURIComponent(slug)}`)}
        onOpenSellerDashboard={(slug) => router.push(`/seller/${encodeURIComponent(slug)}`)}
        onOpenOnboarding={() => router.push('/seller/store-setup?new=1')}
        onAddToCart={handleAddToCart}
        onOpenCart={() => setCartOpen(true)}
        cartCount={cartCount}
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
        onRemoveItem={(productId) =>
          setCart((prev) => prev.filter((i) => i.productId !== productId))
        }
        onClearCart={() => setCart([])}
        onOrderPlaced={() => router.refresh()}
      />

      <OfflineIndicator />
    </div>
  );
};
