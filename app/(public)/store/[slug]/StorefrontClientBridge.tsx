'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Globe } from 'lucide-react';
import { CartCheckoutDrawer } from '../../../../src/components/CartCheckoutDrawer.tsx';
import { OfflineIndicator } from '../../../../src/components/OfflineIndicator.tsx';
import { StorefrontRenderer } from '../../../../src/components/StorefrontRenderer.tsx';
import { getProductSlug } from '../../../../src/lib/slugs.ts';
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

const CART_STORAGE_KEY = 'kinamall_shared_cart_v1';
const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface StorefrontClientBridgeProps {
  tenant: SellerTenant;
  products: Product[];
  freeDeliveryThresholdPgk: number;
  initialPageSlug?: string | null;
}

export const StorefrontClientBridge: React.FC<StorefrontClientBridgeProps> = ({
  tenant,
  products: initialProducts,
  freeDeliveryThresholdPgk,
  initialPageSlug = null,
}) => {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [extraCartProducts, setExtraCartProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [activePageSlug, setActivePageSlug] = useState<string | null>(initialPageSlug);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);

  useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  useEffect(() => {
    setActivePageSlug(initialPageSlug);
  }, [initialPageSlug]);

  // Hydrate shared cart after mount to prevent SSR hydration mismatch
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CartItem[];
        if (Array.isArray(parsed)) {
          setCart(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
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

  // Restore customer session if already signed in on KinaMall (token or HttpOnly session cookie)
  useEffect(() => {
    const storedToken = adaptiveAuthStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (storedToken) {
      headers.Authorization = `Bearer ${storedToken}`;
    }

    fetch('/api/auth/me', {
      headers,
      credentials: 'same-origin',
    })
      .then(async (res) => {
        if (res.ok) {
          const data = (await res.json()) as { user?: PublicUser };
          if (data.user) {
            if (storedToken) {
              setAuthToken(storedToken);
            }
            setCurrentUser(data.user);
          }
        } else if (res.status === 401 && storedToken) {
          adaptiveAuthStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
        }
      })
      .catch(() => {});

    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;
    let mounted = true;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session || !mounted) return;
      try {
        const res = await fetch('/api/auth/supabase-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            Authorization: `Bearer ${session.access_token}`,
          },
          credentials: 'same-origin',
        });
        if (res.ok && mounted) {
          const data = (await res.json()) as { token?: string; user?: PublicUser };
          if (data.token && data.user) {
            setAuthToken(data.token);
            setCurrentUser(data.user);
            adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, data.token);
            if (getRememberMePreference()) {
              saveRememberedUser(data.user);
            }
          }
        }
      } catch {
        // Ignore transient network errors
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  // Lazily resolve cross-store cart items only when drawer opens
  useEffect(() => {
    if (!cartOpen || cart.length === 0) return;
    const knownIds = new Set([
      ...products.map((p) => p.id),
      ...extraCartProducts.map((p) => p.id),
    ]);
    const hasUnknownItem = cart.some((item) => !knownIds.has(item.productId));
    if (!hasUnknownItem) return;

    fetch('/api/products?inStock=true')
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { products?: Product[] };
        if (Array.isArray(data.products)) {
          setExtraCartProducts(data.products);
        }
      })
      .catch(() => {});
  }, [cartOpen, cart, products, extraCartProducts]);

  const drawerProducts = useMemo(() => {
    if (extraCartProducts.length === 0) return products;
    const merged = new Map<string, Product>();
    for (const p of extraCartProducts) merged.set(p.id, p);
    for (const p of products) merged.set(p.id, p);
    return Array.from(merged.values());
  }, [products, extraCartProducts]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const trackEngagement = useCallback((productId: string, type: 'view' | 'click') => {
    fetch(`/api/products/${encodeURIComponent(productId)}/engagement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type }),
    }).catch(() => {});
  }, []);

  const handleAddToCart = useCallback((product: Product) => {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: Math.min(product.stock, item.quantity + 1) }
            : item
        );
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
    setCartOpen(true);
  }, []);

  const handleUpdateQty = useCallback(
    (productId: string, delta: number) => {
      const matched = drawerProducts.find((p) => p.id === productId);
      const maxStock = matched ? matched.stock : 50;
      setCart((prev) =>
        prev
          .map((item) =>
            item.productId === productId
              ? { ...item, quantity: Math.min(maxStock, item.quantity + delta) }
              : item
          )
          .filter((item) => item.quantity > 0)
      );
    },
    [drawerProducts]
  );

  const handleRemoveItem = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const handleOrderPlaced = useCallback((order: Order) => {
    setProducts((prev) =>
      prev.map((p) => {
        const bought = order.items.find((i) => i.productId === p.id);
        return bought ? { ...p, stock: Math.max(0, p.stock - bought.quantity) } : p;
      })
    );
  }, []);

  const handleSelectPage = useCallback(
    (pageSlug: string | null) => {
      setActivePageSlug(pageSlug);
      const nextUrl = pageSlug
        ? `/store/${encodeURIComponent(tenant.slug)}?page=${encodeURIComponent(pageSlug)}`
        : `/store/${encodeURIComponent(tenant.slug)}`;
      router.replace(nextUrl, { scroll: false });
    },
    [router, tenant.slug]
  );

  const activeHostLabel =
    tenant.customDomain.domain && tenant.customDomain.status === 'verified'
      ? tenant.customDomain.domain
      : `${tenant.slug}.kinamall.com`;

  return (
    <div className="min-h-screen bg-white">
      {/* Compact return link back to KinaMall without full marketplace chrome */}
      <div className="border-b border-slate-800 bg-slate-950 px-4 py-2 text-xs text-slate-200 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-medium text-white transition-colors hover:text-red-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to KinaMall</span>
          </Link>
          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-300">
            <Globe className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>{activeHostLabel}</span>
          </div>
        </div>
      </div>

      <StorefrontRenderer
        tenant={tenant}
        config={tenant.publishedConfig}
        products={products}
        cartCount={cartCount}
        activePageSlug={activePageSlug}
        onSelectPage={handleSelectPage}
        getProductHref={(product) => `/product/${getProductSlug(product)}`}
        onNavigateHref={(href) => router.push(href)}
        onTrackEngagement={trackEngagement}
        onAddToCart={handleAddToCart}
        onOpenCart={() => setCartOpen(true)}
      />

      <CartCheckoutDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        products={drawerProducts}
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
