'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MarketplaceSectionTab } from '../../../src/components/MarketplaceHeader.tsx';
import {
  adaptiveAuthStorage,
  getBrowserSupabaseClient,
  getRememberMePreference,
  saveRememberedUser,
} from '../../../src/lib/supabase.ts';
import type {
  CartItem,
  DiscoverySortMode,
  MarketplaceCategory,
  Order,
  Product,
  PublicUser,
  SearchResultTypeFilter,
  SellerTenant,
} from '../../../src/types/storefront.ts';

const CART_STORAGE_KEY = 'kinamall_shared_cart_v1';
const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface NavigateOverrides {
  authMode?: 'login' | 'register';
  sellerSlug?: string;
  searchQuery?: string;
  searchType?: SearchResultTypeFilter;
  category?: MarketplaceCategory | 'All';
  sort?: DiscoverySortMode;
}

interface MarketplaceShellContextValue {
  tenants: SellerTenant[];
  products: Product[];
  cart: CartItem[];
  cartCount: number;
  cartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  currentUser: PublicUser | null;
  authToken: string | null;
  savedProductIds: string[];
  focusedProduct: Product | null;
  selectedSellerProfile: SellerTenant | null;
  openProductDetail: (product: Product) => void;
  closeProductDetail: () => void;
  openSellerProfile: (product: Product) => void;
  closeSellerProfile: () => void;
  addToCart: (product: Product) => void;
  addQuantityToCart: (product: Product, quantity: number) => void;
  updateCartQty: (productId: string, delta: number) => void;
  removeCartItem: (productId: string) => void;
  clearCart: () => void;
  handleOrderPlaced: (order: Order) => void;
  toggleSaveProduct: (productId: string) => Promise<void>;
  trackEngagement: (productId: string, type: 'view' | 'click') => void;
  navigateTab: (tab: MarketplaceSectionTab, overrides?: NavigateOverrides) => void;
  navigateAuth: (mode: 'login' | 'register') => void;
  setupStore: () => void;
  visitStorefront: (slug: string) => void;
}

const MarketplaceShellContext = createContext<MarketplaceShellContextValue | null>(null);

export function useMarketplaceShell(): MarketplaceShellContextValue {
  const ctx = useContext(MarketplaceShellContext);
  if (!ctx) {
    throw new Error('useMarketplaceShell must be used inside MarketplaceShellProvider');
  }
  return ctx;
}

function buildNextRoutePath(options: {
  tab: MarketplaceSectionTab;
  isSignedIn: boolean;
  authMode?: 'login' | 'register';
  sellerSlug?: string;
  searchQuery?: string;
  searchType?: SearchResultTypeFilter;
  category?: MarketplaceCategory | 'All';
  sort?: DiscoverySortMode;
}): string {
  const { tab, isSignedIn, authMode, sellerSlug, searchQuery, searchType, category, sort } =
    options;
  switch (tab) {
    case 'home':
      return '/';
    case 'stores':
      return '/stores';
    case 'search': {
      const qs = new URLSearchParams();
      if (searchQuery && searchQuery.trim()) qs.set('q', searchQuery.trim());
      if (searchType && searchType !== 'all') qs.set('type', searchType);
      if (category && category !== 'All') qs.set('category', category);
      if (sort && sort !== 'featured') qs.set('sort', sort);
      const query = qs.toString();
      return query ? `/products?${query}` : '/products';
    }
    case 'account':
      if (isSignedIn) return '/account';
      return authMode === 'register' ? '/register' : '/login';
    case 'edit-profile':
      return '/account/edit';
    case 'seller':
      return sellerSlug ? `/seller/${encodeURIComponent(sellerSlug)}` : '/seller';
    case 'store-setup':
      return sellerSlug
        ? `/seller/store-setup?slug=${encodeURIComponent(sellerSlug)}`
        : '/seller/store-setup';
    case 'builder':
      return sellerSlug ? `/builder/${encodeURIComponent(sellerSlug)}` : '/builder';
    case 'admin':
      return '/admin';
  }
}

interface MarketplaceShellProviderProps {
  initialTenants: SellerTenant[];
  initialProducts: Product[];
  children: React.ReactNode;
}

export const MarketplaceShellProvider: React.FC<MarketplaceShellProviderProps> = ({
  initialTenants,
  initialProducts,
  children,
}) => {
  const router = useRouter();
  const [tenants] = useState<SellerTenant[]>(initialTenants);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [focusedProduct, setFocusedProduct] = useState<Product | null>(null);
  const [selectedSellerProfile, setSelectedSellerProfile] = useState<SellerTenant | null>(null);

  // Hydrate shared cart from localStorage after mount to avoid SSR hydration mismatches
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
      // Ignore invalid localStorage payload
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

  // Restore existing KinaMall auth session via localStorage token or HttpOnly session cookie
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
      .catch(() => {
        // Keep stored token across transient network outages
      });
  }, []);

  // Preserve existing Supabase browser session sync
  useEffect(() => {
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
        // Ignore transient network failure
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      if (
        (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') &&
        session
      ) {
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
          // Ignore transient token refresh failure
        }
      } else if (event === 'SIGNED_OUT') {
        adaptiveAuthStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
        setAuthToken(null);
        setCurrentUser(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const trackEngagement = useCallback((productId: string, type: 'view' | 'click') => {
    const nowIso = new Date().toISOString();
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        return {
          ...p,
          viewCount: type === 'view' ? (p.viewCount ?? 0) + 1 : p.viewCount ?? 0,
          clickCount: type === 'click' ? (p.clickCount ?? 0) + 1 : p.clickCount ?? 0,
          lastEngagedAt: nowIso,
        };
      })
    );
    fetch(`/api/products/${encodeURIComponent(productId)}/engagement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type }),
    }).catch(() => {
      // Non-blocking background metric update
    });
  }, []);

  const openProductDetail = useCallback(
    (product: Product) => {
      trackEngagement(product.id, 'view');
      setProducts((prev) => (prev.some((p) => p.id === product.id) ? prev : [product, ...prev]));
      setFocusedProduct(product);
    },
    [trackEngagement]
  );

  const closeProductDetail = useCallback(() => {
    setFocusedProduct(null);
  }, []);

  const visitStorefront = useCallback(
    (slug: string) => {
      router.push(`/store/${encodeURIComponent(slug)}`);
    },
    [router]
  );

  const openSellerProfile = useCallback(
    (product: Product) => {
      const found = tenants.find((t) => t.slug === product.sellerSlug);
      if (found) {
        setSelectedSellerProfile(found);
      } else {
        visitStorefront(product.sellerSlug);
      }
    },
    [tenants, visitStorefront]
  );

  const closeSellerProfile = useCallback(() => {
    setSelectedSellerProfile(null);
  }, []);

  const addQuantityToCart = useCallback(
    (product: Product, quantity: number) => {
      if (product.stock <= 0) return;
      const safeQty = Math.max(1, Math.min(product.stock, Math.floor(quantity || 1)));
      trackEngagement(product.id, 'click');
      setProducts((prev) => (prev.some((p) => p.id === product.id) ? prev : [product, ...prev]));
      setCart((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          return prev.map((i) =>
            i.productId === product.id
              ? { ...i, quantity: Math.min(product.stock, i.quantity + safeQty) }
              : i
          );
        }
        return [...prev, { productId: product.id, quantity: safeQty }];
      });
      setCartOpen(true);
    },
    [trackEngagement]
  );

  const addToCart = useCallback(
    (product: Product) => {
      addQuantityToCart(product, 1);
    },
    [addQuantityToCart]
  );

  const updateCartQty = useCallback(
    (productId: string, delta: number) => {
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
    },
    [products]
  );

  const removeCartItem = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const handleOrderPlaced = useCallback((order: Order) => {
    const nowIso = new Date().toISOString();
    setProducts((prev) =>
      prev.map((p) => {
        const bought = order.items.find((i) => i.productId === p.id);
        return bought
          ? {
              ...p,
              stock: Math.max(0, p.stock - bought.quantity),
              clickCount: (p.clickCount ?? 0) + 1,
              lastEngagedAt: nowIso,
            }
          : p;
      })
    );
  }, []);

  const navigateTab = useCallback(
    (tab: MarketplaceSectionTab, overrides?: NavigateOverrides) => {
      const targetPath = buildNextRoutePath({
        tab,
        isSignedIn: Boolean(currentUser),
        authMode: overrides?.authMode,
        sellerSlug: overrides?.sellerSlug,
        searchQuery: overrides?.searchQuery,
        searchType: overrides?.searchType,
        category: overrides?.category,
        sort: overrides?.sort,
      });
      router.push(targetPath);
    },
    [currentUser, router]
  );

  const navigateAuth = useCallback(
    (mode: 'login' | 'register') => {
      navigateTab('account', { authMode: mode });
    },
    [navigateTab]
  );

  const setupStore = useCallback(() => {
    if (!currentUser) {
      navigateTab('store-setup');
      return;
    }
    const owned = tenants.find(
      (t) =>
        t.ownerUserId === currentUser.id ||
        (currentUser.role === 'seller' && !t.ownerUserId && currentUser.sellerSlug === t.slug)
    );
    navigateTab('store-setup', { sellerSlug: owned?.slug });
  }, [currentUser, tenants, navigateTab]);

  const toggleSaveProduct = useCallback(
    async (productId: string) => {
      if (!currentUser) {
        navigateTab('account', { authMode: 'login' });
        return;
      }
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
          }
        }
      } catch {
        // Ignore transient failure
      }
    },
    [authToken, currentUser, navigateTab]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const value = useMemo<MarketplaceShellContextValue>(
    () => ({
      tenants,
      products,
      cart,
      cartCount,
      cartOpen,
      openCart: () => setCartOpen(true),
      closeCart: () => setCartOpen(false),
      currentUser,
      authToken,
      savedProductIds: currentUser?.savedProductIds ?? [],
      focusedProduct,
      selectedSellerProfile,
      openProductDetail,
      closeProductDetail,
      openSellerProfile,
      closeSellerProfile,
      addToCart,
      addQuantityToCart,
      updateCartQty,
      removeCartItem,
      clearCart,
      handleOrderPlaced,
      toggleSaveProduct,
      trackEngagement,
      navigateTab,
      navigateAuth,
      setupStore,
      visitStorefront,
    }),
    [
      tenants,
      products,
      cart,
      cartCount,
      cartOpen,
      currentUser,
      authToken,
      focusedProduct,
      selectedSellerProfile,
      openProductDetail,
      closeProductDetail,
      openSellerProfile,
      closeSellerProfile,
      addToCart,
      addQuantityToCart,
      updateCartQty,
      removeCartItem,
      clearCart,
      handleOrderPlaced,
      toggleSaveProduct,
      trackEngagement,
      navigateTab,
      navigateAuth,
      setupStore,
      visitStorefront,
    ]
  );

  return (
    <MarketplaceShellContext.Provider value={value}>
      {children}
    </MarketplaceShellContext.Provider>
  );
};
