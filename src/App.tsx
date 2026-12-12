import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Globe, Paintbrush } from 'lucide-react';
import { AdminConsoleView } from './components/AdminConsoleView.tsx';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer.tsx';
import { CustomerAccountView } from './components/CustomerAccountView.tsx';
import { MarketplaceHeader, type MarketplaceSectionTab } from './components/MarketplaceHeader.tsx';
import { MarketplaceHome } from './components/MarketplaceHome.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { SellerDashboardView } from './components/SellerDashboardView.tsx';
import { SellerOnboardingModal } from './components/SellerOnboardingModal.tsx';
import { StorefrontRenderer } from './components/StorefrontRenderer.tsx';
import { ThemeCustomizerStudio } from './components/ThemeCustomizerStudio.tsx';
import {
  getBrowserSupabaseClient,
  getRememberMePreference,
  saveRememberedUser,
} from './lib/supabase.ts';
import type {
  CartItem,
  DiscoverySortMode,
  MarketplaceCategory,
  Order,
  PlatformConfig,
  Product,
  PublicUser,
  SellerTenant,
  TenantResolutionResponse,
} from './types/storefront.ts';

type AppViewContext = 'marketplace' | 'storefront';

const CART_STORAGE_KEY = 'kinamall_shared_cart_v1';

const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  commissionRatePct: 5,
  freeDeliveryThresholdPgk: 300,
  allowNewSellerRegistration: true,
  featuredHeadline: 'E-commerce for All',
};

const VALID_TABS = new Set<MarketplaceSectionTab>([
  'home',
  'search',
  'stores',
  'account',
  'seller',
  'builder',
  'admin',
]);

const VALID_SORTS = new Set<DiscoverySortMode>([
  'featured',
  'trending',
  'newest',
  'bestsellers',
]);

interface ParsedLocationRoute {
  tab: MarketplaceSectionTab;
  authMode?: 'login' | 'register';
  sellerSlug?: string;
  searchQuery?: string;
  category?: MarketplaceCategory | 'All';
  location?: string;
  sort?: DiscoverySortMode;
  storefrontSlug?: string;
  storefrontPageSlug?: string | null;
}

function parseLocationRoute(pathname: string, search: string): ParsedLocationRoute {
  const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const params = new URLSearchParams(search);
  const storeParam = params.get('store')?.trim().toLowerCase();
  const pageParam = params.get('page')?.trim() || null;

  const storePageMatch = cleanPath.match(/^\/s\/([a-z0-9-]+)\/page\/([^/]+)$/i);
  if (storePageMatch) {
    return {
      tab: 'home',
      storefrontSlug: storePageMatch[1].toLowerCase(),
      storefrontPageSlug: decodeURIComponent(storePageMatch[2]),
    };
  }

  const storeMatch = cleanPath.match(/^\/s\/([a-z0-9-]+)$/i);
  if (storeMatch) {
    return {
      tab: 'home',
      storefrontSlug: storeMatch[1].toLowerCase(),
      storefrontPageSlug: pageParam,
    };
  }

  const hostPageMatch = cleanPath.match(/^\/page\/([^/]+)$/i);
  if (hostPageMatch) {
    return {
      tab: 'home',
      storefrontSlug: storeParam || undefined,
      storefrontPageSlug: decodeURIComponent(hostPageMatch[1]),
    };
  }

  if (storeParam) {
    return {
      tab: 'home',
      storefrontSlug: storeParam,
      storefrontPageSlug: pageParam,
    };
  }

  const segments = cleanPath.split('/').filter(Boolean);
  const head = (segments[0] || '').toLowerCase();
  const sub = segments[1] ? decodeURIComponent(segments[1]).toLowerCase() : undefined;

  if (head === 'search' || head === 'products') {
    const rawSort = params.get('sort') as DiscoverySortMode | null;
    const rawCategory = params.get('category');
    const rawLocation = params.get('location');
    return {
      tab: 'search',
      searchQuery: params.get('q') ?? '',
      category: rawCategory ? (rawCategory as MarketplaceCategory | 'All') : 'All',
      location: rawLocation ? rawLocation.trim() : 'All',
      sort: rawSort && VALID_SORTS.has(rawSort) ? rawSort : 'featured',
    };
  }

  if (head === 'stores') {
    return { tab: 'stores' };
  }

  if (head === 'login') {
    return { tab: 'account', authMode: 'login' };
  }

  if (head === 'register' || head === 'signup') {
    return { tab: 'account', authMode: 'register' };
  }

  if (head === 'account') {
    const modeParam = params.get('mode');
    return {
      tab: 'account',
      authMode: modeParam === 'register' ? 'register' : 'login',
    };
  }

  if (head === 'seller') {
    return { tab: 'seller', sellerSlug: sub };
  }

  if (head === 'builder') {
    return { tab: 'builder', sellerSlug: sub };
  }

  if (head === 'admin') {
    return { tab: 'admin' };
  }

  const queryTab = params.get('tab') as MarketplaceSectionTab | null;
  if (queryTab && VALID_TABS.has(queryTab)) {
    return {
      tab: queryTab,
      sellerSlug: params.get('seller') || undefined,
    };
  }

  return { tab: 'home' };
}

function buildMarketplacePath(options: {
  tab: MarketplaceSectionTab;
  authMode?: 'login' | 'register';
  isSignedIn?: boolean;
  sellerSlug?: string;
  searchQuery?: string;
  category?: MarketplaceCategory | 'All';
  location?: string;
  sort?: DiscoverySortMode;
}): string {
  const { tab, authMode, isSignedIn, sellerSlug, searchQuery, category, location, sort } = options;
  switch (tab) {
    case 'home':
      return '/';
    case 'stores':
      return '/stores';
    case 'search': {
      const qs = new URLSearchParams();
      if (searchQuery && searchQuery.trim()) qs.set('q', searchQuery.trim());
      if (category && category !== 'All') qs.set('category', category);
      if (location && location !== 'All') qs.set('location', location);
      if (sort && sort !== 'featured') qs.set('sort', sort);
      const query = qs.toString();
      return query ? `/search?${query}` : '/search';
    }
    case 'account':
      if (isSignedIn) return '/account';
      return authMode === 'register' ? '/register' : '/login';
    case 'seller':
      return sellerSlug ? `/seller/${encodeURIComponent(sellerSlug)}` : '/seller';
    case 'builder':
      return sellerSlug ? `/builder/${encodeURIComponent(sellerSlug)}` : '/builder';
    case 'admin':
      return '/admin';
  }
}

function syncBrowserHistory(targetPath: string, replace = false): void {
  const current = `${window.location.pathname}${window.location.search}`;
  if (current === targetPath) return;
  if (replace) {
    window.history.replaceState({}, '', targetPath);
  } else {
    window.history.pushState({}, '', targetPath);
  }
}

export default function App() {
  const initialRoute = useMemo(
    () => parseLocationRoute(window.location.pathname, window.location.search),
    []
  );

  const [viewContext, setViewContext] = useState<AppViewContext>(
    initialRoute.storefrontSlug ? 'storefront' : 'marketplace'
  );
  const [activeTab, setActiveTab] = useState<MarketplaceSectionTab>(initialRoute.tab);
  const [activeSlug, setActiveSlug] = useState<string | null>(initialRoute.storefrontSlug || null);
  const [storefrontPageSlug, setStorefrontPageSlug] = useState<string | null>(
    initialRoute.storefrontPageSlug || null
  );
  const [selectedSellerSlug, setSelectedSellerSlug] = useState<string>(
    initialRoute.sellerSlug || 'harbor-goods'
  );
  const [resolvedVia, setResolvedVia] = useState<TenantResolutionResponse['resolvedVia']>('root');

  const [tenants, setTenants] = useState<SellerTenant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);

  const [searchQuery, setSearchQuery] = useState(initialRoute.searchQuery ?? '');
  const [selectedCategory, setSelectedCategory] = useState<MarketplaceCategory | 'All'>(
    initialRoute.category ?? 'All'
  );
  const [selectedLocation, setSelectedLocation] = useState<string>(
    initialRoute.location ?? 'All'
  );
  const [searchSort, setSearchSort] = useState<DiscoverySortMode>(initialRoute.sort ?? 'featured');

  // Session Bearer token and authenticated user stay strictly in React memory
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [preferredAuthMode, setPreferredAuthMode] = useState<'login' | 'register'>(
    initialRoute.authMode ?? 'login'
  );
  const [authModeRequestKey, setAuthModeRequestKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const refreshMarketplaceData = useCallback(async () => {
    const [tenantsRes, productsRes, ordersRes] = await Promise.all([
      fetch('/api/tenants'),
      fetch('/api/products'),
      fetch('/api/orders'),
    ]);

    if (!tenantsRes.ok || !productsRes.ok || !ordersRes.ok) {
      throw new Error('Could not reach KinaMall marketplace API.');
    }

    const tenantsData = (await tenantsRes.json()) as {
      tenants: SellerTenant[];
      platformConfig?: PlatformConfig;
    };
    const productsData = (await productsRes.json()) as { products: Product[] };
    const ordersData = (await ordersRes.json()) as { orders: Order[] };

    setTenants(tenantsData.tenants);
    setProducts(productsData.products);
    setOrders(ordersData.orders);
    if (tenantsData.platformConfig) {
      setPlatformConfig(tenantsData.platformConfig);
    }
    return tenantsData.tenants;
  }, []);

  const loadEcosystemData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams(window.location.search);
      const query = new URLSearchParams();
      if (params.get('store')) query.set('store', params.get('store') || '');
      if (params.get('host')) query.set('host', params.get('host') || '');
      query.set('path', window.location.pathname);

      const [resolveRes, loadedTenants] = await Promise.all([
        fetch(`/api/tenant/resolve?${query.toString()}`),
        refreshMarketplaceData(),
      ]);

      if (!resolveRes.ok) {
        throw new Error('Could not resolve KinaMall tenant route.');
      }

      const resolveData = (await resolveRes.json()) as TenantResolutionResponse;

      const parsedRoute = parseLocationRoute(window.location.pathname, window.location.search);

      if (resolveData.mode === 'storefront' && resolveData.tenant) {
        setActiveSlug(resolveData.tenant.slug);
        setSelectedSellerSlug(resolveData.tenant.slug);
        setStorefrontPageSlug(parsedRoute.storefrontPageSlug || null);
        setResolvedVia(resolveData.resolvedVia);
        setViewContext('storefront');
      } else {
        setViewContext('marketplace');
        setActiveSlug(null);
        setStorefrontPageSlug(null);
        setResolvedVia('root');
        setActiveTab(parsedRoute.tab);
        if (parsedRoute.authMode) {
          setPreferredAuthMode(parsedRoute.authMode);
        }
        if (parsedRoute.tab === 'search') {
          setSearchQuery(parsedRoute.searchQuery ?? '');
          setSelectedCategory(parsedRoute.category ?? 'All');
          setSelectedLocation(parsedRoute.location ?? 'All');
          setSearchSort(parsedRoute.sort ?? 'featured');
        }
        if (loadedTenants.length > 0) {
          setSelectedSellerSlug((prev) => {
            if (
              parsedRoute.sellerSlug &&
              loadedTenants.some((t) => t.slug === parsedRoute.sellerSlug)
            ) {
              return parsedRoute.sellerSlug;
            }
            return loadedTenants.some((t) => t.slug === prev) ? prev : loadedTenants[0].slug;
          });
        }
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to initialize KinaMall.');
    } finally {
      setLoading(false);
    }
  }, [refreshMarketplaceData]);

  useEffect(() => {
    loadEcosystemData();
  }, [loadEcosystemData]);

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseLocationRoute(window.location.pathname, window.location.search);
      if (parsed.storefrontSlug) {
        setActiveSlug(parsed.storefrontSlug);
        setSelectedSellerSlug(parsed.storefrontSlug);
        setStorefrontPageSlug(parsed.storefrontPageSlug || null);
        setViewContext('storefront');
        return;
      }
      setViewContext('marketplace');
      setActiveSlug(null);
      setStorefrontPageSlug(null);
      setResolvedVia('root');
      setActiveTab(parsed.tab);
      if (parsed.authMode) {
        setPreferredAuthMode(parsed.authMode);
      }
      if (parsed.sellerSlug) {
        setSelectedSellerSlug(parsed.sellerSlug);
      }
      if (parsed.tab === 'search') {
        setSearchQuery(parsed.searchQuery ?? '');
        setSelectedCategory(parsed.category ?? 'All');
        setSelectedLocation(parsed.location ?? 'All');
        setSearchSort(parsed.sort ?? 'featured');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Supabase Auth session listener & persistence across page refreshes / browser reopen
  useEffect(() => {
    const supabase = getBrowserSupabaseClient();
    if (!supabase) return;

    let mounted = true;

    // Check active session on mount
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!session || !mounted) return;
      try {
        const res = await fetch('/api/auth/supabase-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        if (res.ok && mounted) {
          const data = await res.json();
          if (data.token && data.user) {
            setAuthToken(data.token);
            setCurrentUser(data.user);
            if (getRememberMePreference()) {
              saveRememberedUser(data.user);
            }
          }
        }
      } catch {
        // Ignore network error during initial session check
      }
    });

    // Listen to sign in, sign out, and token refresh events
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_IN' && session) {
        try {
          const res = await fetch('/api/auth/supabase-session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
          });
          if (res.ok && mounted) {
            const data = await res.json();
            if (data.token && data.user) {
              setAuthToken(data.token);
              setCurrentUser(data.user);
              if (getRememberMePreference()) {
                saveRememberedUser(data.user);
              }
            }
          }
        } catch {
          // Ignore
        }
      } else if (event === 'SIGNED_OUT') {
        setAuthToken(null);
        setCurrentUser(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const activeStoreTenant = useMemo(
    () => tenants.find((t) => t.slug === activeSlug) || null,
    [tenants, activeSlug]
  );

  const activeStudioTenant = useMemo(
    () => tenants.find((t) => t.slug === selectedSellerSlug) || tenants[0] || null,
    [tenants, selectedSellerSlug]
  );

  const activeStoreProducts = useMemo(
    () =>
      activeStoreTenant
        ? products.filter(
            (p) => p.sellerId === activeStoreTenant.id && p.moderationStatus === 'approved'
          )
        : [],
    [products, activeStoreTenant]
  );

  // Dynamically update document title and PWA manifest link per active storefront or marketplace
  useEffect(() => {
    let manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }

    if (viewContext === 'storefront' && activeStoreTenant) {
      document.title = `${activeStoreTenant.name} — ${activeStoreTenant.slug}.kinamall.com`;
      manifestLink.href = `/api/tenants/${activeStoreTenant.slug}/manifest.webmanifest`;
    } else if (activeTab === 'builder' && activeStudioTenant) {
      document.title = `${activeStudioTenant.name} Store Builder — KinaMall`;
      manifestLink.href = `/api/tenants/${activeStudioTenant.slug}/manifest.webmanifest`;
    } else {
      document.title = 'KinaMall — E-commerce for All';
      manifestLink.href = '/manifest.webmanifest';
    }
  }, [viewContext, activeStoreTenant, activeTab, activeStudioTenant]);

  const navigateToStorefront = (
    slug: string,
    via: TenantResolutionResponse['resolvedVia'] = 'path',
    pageSlug: string | null = null
  ) => {
    setActiveSlug(slug);
    setSelectedSellerSlug(slug);
    setStorefrontPageSlug(pageSlug);
    setResolvedVia(via);
    setViewContext('storefront');
    if (via === 'query') {
      const qs = new URLSearchParams({ store: slug });
      if (pageSlug) qs.set('page', pageSlug);
      syncBrowserHistory(`/?${qs.toString()}`);
    } else if (via === 'custom_domain' || via === 'subdomain') {
      const isHostedOnTenantDomain =
        window.location.hostname === `${slug}.kinamall.com` ||
        window.location.hostname === `${slug}.localhost`;
      if (isHostedOnTenantDomain) {
        syncBrowserHistory(pageSlug ? `/page/${encodeURIComponent(pageSlug)}` : '/');
      } else {
        syncBrowserHistory(
          pageSlug ? `/s/${slug}/page/${encodeURIComponent(pageSlug)}` : `/s/${slug}`
        );
      }
    } else {
      syncBrowserHistory(
        pageSlug ? `/s/${slug}/page/${encodeURIComponent(pageSlug)}` : `/s/${slug}`
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToMarketplaceTab = (
    tab: MarketplaceSectionTab,
    overrides?: {
      authMode?: 'login' | 'register';
      sellerSlug?: string;
      searchQuery?: string;
      category?: MarketplaceCategory | 'All';
      sort?: DiscoverySortMode;
    }
  ) => {
    setViewContext('marketplace');
    setActiveTab(tab);
    setActiveSlug(null);
    setStorefrontPageSlug(null);
    setResolvedVia('root');
    const nextPath = buildMarketplacePath({
      tab,
      authMode: overrides?.authMode ?? preferredAuthMode,
      isSignedIn: Boolean(currentUser),
      sellerSlug:
        overrides?.sellerSlug ??
        (tab === 'seller' || tab === 'builder' ? selectedSellerSlug : undefined),
      searchQuery: overrides?.searchQuery ?? searchQuery,
      category: overrides?.category ?? selectedCategory,
      location: selectedLocation,
      sort: overrides?.sort ?? searchSort,
    });
    syncBrowserHistory(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAuthMode = (mode: 'login' | 'register') => {
    setPreferredAuthMode(mode);
    setAuthModeRequestKey((prev) => prev + 1);
    navigateToMarketplaceTab('account', { authMode: mode });
  };

  const navigateToBuilder = (slug: string) => {
    setSelectedSellerSlug(slug);
    navigateToMarketplaceTab('builder', { sellerSlug: slug });
  };

  const navigateToSellerDashboard = (slug: string) => {
    setSelectedSellerSlug(slug);
    navigateToMarketplaceTab('seller', { sellerSlug: slug });
  };

  // Sync URL query params quietly when search filters change on /search
  useEffect(() => {
    if (viewContext !== 'marketplace' || activeTab !== 'search') return;
    const nextPath = buildMarketplacePath({
      tab: 'search',
      searchQuery,
      category: selectedCategory,
      location: selectedLocation,
      sort: searchSort,
    });
    syncBrowserHistory(nextPath, true);
  }, [viewContext, activeTab, searchQuery, selectedCategory, selectedLocation, searchSort]);

  // Sync URL when switching seller store inside Seller Hub or Store Builder
  useEffect(() => {
    if (viewContext !== 'marketplace' || (activeTab !== 'seller' && activeTab !== 'builder')) {
      return;
    }
    const nextPath = buildMarketplacePath({
      tab: activeTab,
      sellerSlug: selectedSellerSlug,
    });
    syncBrowserHistory(nextPath, true);
  }, [viewContext, activeTab, selectedSellerSlug]);

  const handleResolveHost = async (hostInput: string): Promise<string | null> => {
    const cleaned = hostInput.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!cleaned) return 'Enter a subdomain such as kora-atelier.kinamall.com.';
    const res = await fetch(`/api/tenant/resolve?host=${encodeURIComponent(cleaned)}`);
    const data = (await res.json()) as TenantResolutionResponse;
    if (data.mode === 'storefront' && data.tenant) {
      navigateToStorefront(data.tenant.slug, data.resolvedVia);
      return null;
    }
    return `No registered storefront found for "${cleaned}".`;
  };

  const handleTrackEngagement = useCallback((productId: string, type: 'view' | 'click') => {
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

  const handleAddToCart = (product: Product) => {
    handleTrackEngagement(product.id, 'click');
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
    if (!authToken || !currentUser) {
      navigateToMarketplaceTab('account');
      return;
    }
    const isSaved = currentUser.savedProductIds.includes(productId);
    try {
      const res = await fetch(`/api/customer/saved/${encodeURIComponent(productId)}`, {
        method: isSaved ? 'DELETE' : 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { user: PublicUser };
        setCurrentUser(data.user);
      }
    } catch {
      // Ignore transient failure
    }
  };

  const handleAuthSuccess = (
    token: string,
    user: PublicUser,
    createdTenant?: SellerTenant,
    createdProduct?: Product
  ) => {
    setAuthToken(token);
    setCurrentUser(user);
    if (getRememberMePreference()) {
      saveRememberedUser(user);
    }
    if (createdTenant) {
      setTenants((prev) => {
        const exists = prev.some((t) => t.id === createdTenant.id);
        return exists
          ? prev.map((t) => (t.id === createdTenant.id ? createdTenant : t))
          : [createdTenant, ...prev];
      });
      setSelectedSellerSlug(createdTenant.slug);
    } else if (user.sellerSlug) {
      setSelectedSellerSlug(user.sellerSlug);
    }
    if (createdProduct) {
      setProducts((prev) => [createdProduct, ...prev]);
    }
  };

  const handleAdminAuthenticated = async (token: string) => {
    setAuthToken(token);
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { user: PublicUser };
        setCurrentUser(data.user);
      }
    } catch {
      // Fallback kept minimal if /api/auth/me unavailable
    }
  };

  const handleLogout = async () => {
    const supabase = getBrowserSupabaseClient();
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore signout error
      }
    }
    setAuthToken(null);
    setCurrentUser(null);
  };

  const handleTenantUpdated = (updated: SellerTenant) => {
    setTenants((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleSellerCreated = (tenant: SellerTenant, starterProduct: Product) => {
    setTenants((prev) => [tenant, ...prev]);
    setProducts((prev) => [starterProduct, ...prev]);
    navigateToStorefront(tenant.slug, 'subdomain');
  };

  const handleProductCreated = (product: Product) => {
    setProducts((prev) => [product, ...prev]);
  };

  const handleOrderPlaced = (order: Order) => {
    const nowIso = new Date().toISOString();
    setOrders((prev) => [order, ...prev]);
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
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-white px-4 text-slate-700">
        <img
          src="/assets/aistudio/133f538b-e12b-4b2c-92de-dc3bdbe7d20c_d52d9f98.png"
          alt="KinaMall official logo"
          className="h-20 w-20 sm:h-24 sm:w-24 rounded-2xl object-contain shadow-sm"
        />
        <div className="text-xl font-bold tracking-tight text-[#B91C2B]">KinaMall</div>
        <p className="text-xs text-slate-500">Loading PNG Marketplace &amp; Seller Storefronts...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-white p-6 text-center">
        <p className="text-sm font-medium text-rose-700">{loadError}</p>
        <button
          type="button"
          onClick={loadEcosystemData}
          className="rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-medium text-white cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {viewContext === 'storefront' && activeStoreTenant ? (
        <>
          {/* Slim Tenant Context Strip above Independent Storefront */}
          <div className="border-b border-slate-800 bg-slate-900 px-4 py-2 text-xs text-slate-200">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateToMarketplaceTab('home')}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#B91C2B] px-2.5 py-1 font-medium text-white hover:bg-[#991522] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <img
                    src="/kinamall-symbol.png"
                    alt=""
                    aria-hidden="true"
                    className="h-4 w-4 rounded-xs object-contain"
                  />
                  KinaMall Marketplace
                </button>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
                  <Globe className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {activeStoreTenant.slug}.kinamall.com
                  {activeStoreTenant.customDomain.domain &&
                  activeStoreTenant.customDomain.status === 'verified'
                    ? ` · ${activeStoreTenant.customDomain.domain}`
                    : ''}
                  <span className="hidden sm:inline text-slate-500">({resolvedVia})</span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => navigateToBuilder(activeStoreTenant.slug)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 px-2.5 py-1 font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
                Customize in Store Builder
              </button>
            </div>
          </div>

          <StorefrontRenderer
            tenant={activeStoreTenant}
            config={activeStoreTenant.publishedConfig}
            products={activeStoreProducts}
            cartCount={cartCount}
            activePageSlug={storefrontPageSlug}
            onSelectPage={(pageSlug) => {
              setStorefrontPageSlug(pageSlug);
              navigateToStorefront(activeStoreTenant.slug, resolvedVia, pageSlug);
            }}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
            onBackToMarketplace={() => navigateToMarketplaceTab('home')}
            onOpenStudio={() => navigateToBuilder(activeStoreTenant.slug)}
          />
        </>
      ) : (
        <>
          <MarketplaceHeader
            activeTab={activeTab}
            authMode={preferredAuthMode}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSearchSubmit={() => navigateToMarketplaceTab('search')}
            cartCount={cartCount}
            onOpenCart={() => setCartOpen(true)}
            onNavigate={navigateToMarketplaceTab}
            onNavigateAuth={navigateToAuthMode}
            currentUser={currentUser}
          />

          <main>
            {(activeTab === 'home' || activeTab === 'search' || activeTab === 'stores') && (
              <MarketplaceHome
                mode={activeTab}
                tenants={tenants}
                products={products}
                orders={orders}
                searchQuery={searchQuery}
                selectedCategory={selectedCategory}
                selectedLocation={selectedLocation}
                sortBy={searchSort}
                savedProductIds={currentUser?.savedProductIds || []}
                onSelectCategory={setSelectedCategory}
                onSelectLocation={setSelectedLocation}
                onSearchChange={setSearchQuery}
                onSortChange={setSearchSort}
                onNavigateTab={navigateToMarketplaceTab}
                onVisitStorefront={(slug) => navigateToStorefront(slug, 'subdomain')}
                onOpenStudio={navigateToBuilder}
                onOpenOnboarding={() => setOnboardingOpen(true)}
                onAddToCart={handleAddToCart}
                onToggleSaveProduct={handleToggleSaveProduct}
                onTrackEngagement={handleTrackEngagement}
                onResolveHost={handleResolveHost}
              />
            )}

            {activeTab === 'account' && (
              <CustomerAccountView
                currentUser={currentUser}
                authToken={authToken}
                products={products}
                orders={orders}
                initialAuthMode={preferredAuthMode}
                authModeRequestKey={authModeRequestKey}
                onAuthSuccess={handleAuthSuccess}
                onUserUpdated={(updatedUser) => {
                  setCurrentUser(updatedUser);
                  if (getRememberMePreference()) {
                    saveRememberedUser(updatedUser);
                  }
                }}
                onLogout={handleLogout}
                onAddToCart={handleAddToCart}
                onToggleSaveProduct={handleToggleSaveProduct}
                onNavigateTab={navigateToMarketplaceTab}
              />
            )}

            {activeTab === 'seller' && (
              <SellerDashboardView
                tenants={tenants}
                activeSlug={selectedSellerSlug}
                currentUser={currentUser}
                authToken={authToken}
                onSelectSellerSlug={setSelectedSellerSlug}
                onAuthSuccess={handleAuthSuccess}
                onTenantUpdated={handleTenantUpdated}
                onProductsChanged={() => {
                  refreshMarketplaceData().catch(() => {});
                }}
                onOpenStoreBuilder={navigateToBuilder}
                onOpenStorefront={(slug) => navigateToStorefront(slug, 'subdomain')}
                onOpenOnboarding={() => setOnboardingOpen(true)}
              />
            )}

            {activeTab === 'builder' && (
              <ThemeCustomizerStudio
                tenants={tenants}
                tenant={activeStudioTenant}
                products={products}
                currentUser={currentUser}
                authToken={authToken}
                onSelectSellerSlug={setSelectedSellerSlug}
                onAuthSuccess={handleAuthSuccess}
                onTenantUpdated={handleTenantUpdated}
                onProductCreated={handleProductCreated}
                onOpenStorefront={(slug) => navigateToStorefront(slug, 'subdomain')}
                onOpenSellerDashboard={navigateToSellerDashboard}
                onOpenOnboarding={() => setOnboardingOpen(true)}
                onAddToCart={handleAddToCart}
                onOpenCart={() => setCartOpen(true)}
                cartCount={cartCount}
              />
            )}

            {activeTab === 'admin' && (
              <AdminConsoleView
                authToken={authToken}
                currentUser={currentUser}
                onAdminAuthenticated={handleAdminAuthenticated}
                onDataMutated={() => {
                  refreshMarketplaceData().catch(() => {});
                }}
                onOpenStorefront={(slug) => navigateToStorefront(slug, 'subdomain')}
              />
            )}
          </main>

          <MobileBottomNav
            activeTab={activeTab}
            cartCount={cartCount}
            onNavigate={navigateToMarketplaceTab}
            onOpenCart={() => setCartOpen(true)}
          />
        </>
      )}

      <CartCheckoutDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        products={products}
        currentUser={currentUser}
        authToken={authToken}
        freeDeliveryThresholdPgk={platformConfig.freeDeliveryThresholdPgk}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOrderPlaced={handleOrderPlaced}
      />

      <SellerOnboardingModal
        isOpen={onboardingOpen}
        authToken={authToken}
        onClose={() => setOnboardingOpen(false)}
        onSellerCreated={handleSellerCreated}
      />

      <OfflineIndicator />
    </div>
  );
}
