import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Home,
  Loader2,
  MapPin,
  Search,
  ShoppingCart,
  Store,
  User,
  X,
} from 'lucide-react';
import { formatKina } from '../config/themes.ts';
import { getStoreInitials } from '../lib/storeVisuals.ts';
import type {
  GlobalSearchResponse,
  Product,
  PublicDiscoverStore,
  PublicUser,
  SearchResultTypeFilter,
} from '../types/storefront.ts';
import { ProductVisual } from './ProductVisual.tsx';

export type MarketplaceSectionTab =
  | 'home'
  | 'search'
  | 'stores'
  | 'account'
  | 'edit-profile'
  | 'seller'
  | 'store-setup'
  | 'builder'
  | 'admin';

interface MarketplaceHeaderProps {
  activeTab: MarketplaceSectionTab;
  authMode?: 'login' | 'register';
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (typeFilter?: SearchResultTypeFilter) => void;
  onSelectSearchSuggestion?: (suggestion: string) => void;
  onSelectSearchProduct?: (product: Product) => void;
  onVisitStorefront?: (slug: string) => void;
  cartCount: number;
  onOpenCart: () => void;
  onNavigate: (tab: MarketplaceSectionTab) => void;
  onNavigateAuth?: (mode: 'login' | 'register') => void;
  onSetupStore?: () => void;
  currentUser: PublicUser | null;
}

export const MarketplaceHeader: React.FC<MarketplaceHeaderProps> = ({
  activeTab,
  authMode = 'login',
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onSelectSearchSuggestion,
  onSelectSearchProduct,
  onVisitStorefront,
  cartCount,
  onOpenCart,
  onNavigate,
  onNavigateAuth,
  onSetupStore,
  currentUser,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<GlobalSearchResponse | null>(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const desktopSearchRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchRef = useRef<HTMLDivElement | null>(null);

  const trimmedQuery = searchQuery.trim();

  // Outside click and Escape dismissal for global search dropdown
  useEffect(() => {
    if (!dropdownOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      const inDesktop = desktopSearchRef.current?.contains(target) ?? false;
      const inMobile = mobileSearchRef.current?.contains(target) ?? false;
      if (!inDesktop && !inMobile) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

  // Debounced live global search across public products and active stores
  useEffect(() => {
    if (!dropdownOpen || trimmedQuery.length === 0) {
      setIsSearching(false);
      setSearchError(null);
      if (trimmedQuery.length === 0) {
        setSearchResults(null);
      }
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    setSearchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const qs = new URLSearchParams({
          q: trimmedQuery,
          limitProducts: '5',
          limitStores: '4',
        });
        const res = await fetch(`/api/public/search?${qs.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error('Could not search KinaMall.');
        }
        const data = (await res.json()) as GlobalSearchResponse;
        setSearchResults(data);
        setSearchError(null);
      } catch (err) {
        if (controller.signal.aborted) return;
        setSearchError(err instanceof Error ? err.message : 'Search failed.');
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 240);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, dropdownOpen, retryCounter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDropdownOpen(false);
    onSearchSubmit('all');
  };

  const handleAuthNav = (mode: 'login' | 'register') => {
    if (onNavigateAuth) {
      onNavigateAuth(mode);
    } else {
      onNavigate('account');
    }
  };

  const handleSetupStore = () => {
    if (onSetupStore) {
      onSetupStore();
    } else {
      handleAuthNav('register');
    }
  };

  const handlePickStore = (store: PublicDiscoverStore) => {
    setDropdownOpen(false);
    if (onVisitStorefront) {
      onVisitStorefront(store.slug);
    }
  };

  const handlePickProduct = (product: Product) => {
    setDropdownOpen(false);
    if (onSelectSearchProduct) {
      onSelectSearchProduct(product);
    } else {
      onSearchSubmit('products');
    }
  };

  const handlePickSuggestion = (suggestion: string) => {
    onSearchChange(suggestion);
    setDropdownOpen(false);
    if (onSelectSearchSuggestion) {
      onSelectSearchSuggestion(suggestion);
    } else {
      onSearchSubmit('all');
    }
  };

  const renderSearchDropdown = () => {
    if (!dropdownOpen || trimmedQuery.length === 0) return null;

    const stores = searchResults?.stores ?? [];
    const products = searchResults?.products ?? [];
    const suggestions = searchResults?.suggestions ?? [];
    const totalProducts = searchResults?.productTotal ?? 0;
    const totalStores = searchResults?.storeTotal ?? 0;
    const hasAnyResults = stores.length > 0 || products.length > 0;

    return (
      <div
        role="region"
        aria-label="Global marketplace search results"
        className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl"
      >
        {isSearching && (
          <div className="flex items-center gap-2 px-4 py-3 text-xs text-slate-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B91C2B]" aria-hidden="true" />
            <span>Searching products and stores for &ldquo;{trimmedQuery}&rdquo;...</span>
          </div>
        )}

        {!isSearching && searchError && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-xs text-rose-700 bg-rose-50">
            <span>{searchError}</span>
            <button
              type="button"
              onClick={() => setRetryCounter((c) => c + 1)}
              className="font-semibold underline hover:text-rose-900 cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {!isSearching && !searchError && searchResults && (
          <div className="max-h-[70vh] overflow-y-auto divide-y divide-slate-100">
            {/* Search Suggestions */}
            {suggestions.length > 0 && (
              <div className="px-3.5 py-2.5 bg-slate-50/70">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Suggestions
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handlePickSuggestion(suggestion)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#B91C2B] hover:text-[#B91C2B] cursor-pointer"
                    >
                      <Search className="h-3 w-3 text-slate-400" aria-hidden="true" />
                      <span>{suggestion}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Matching Stores */}
            {stores.length > 0 && (
              <div className="py-2">
                <div className="flex items-center justify-between px-3.5 py-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Stores ({totalStores})
                  </span>
                  {totalStores > stores.length && (
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onSearchSubmit('stores');
                      }}
                      className="text-[11px] font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                    >
                      View all stores
                    </button>
                  )}
                </div>
                <div className="divide-y divide-slate-50">
                  {stores.map((store) => (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => handlePickStore(store)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                          {store.logoImageUrl ? (
                            <img
                              src={store.logoImageUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span
                              style={{ backgroundColor: store.accentColor }}
                              className="flex h-full w-full items-center justify-center text-[11px] font-bold text-white"
                            >
                              {getStoreInitials(store.name, store.brandMarkText)}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-slate-900">
                              {store.name}
                            </span>
                            {store.verified && (
                              <CheckCircle2
                                className="h-3.5 w-3.5 shrink-0 text-emerald-600"
                                aria-label="Verified store"
                              />
                            )}
                          </div>
                          <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-slate-500">
                            <span className="truncate">{store.category}</span>
                            {store.location && (
                              <>
                                <span aria-hidden="true">·</span>
                                <MapPin className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                                <span className="truncate">{store.location}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-[#B91C2B] whitespace-nowrap">
                        Visit Store
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Matching Products */}
            {products.length > 0 && (
              <div className="py-2">
                <div className="flex items-center justify-between px-3.5 py-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Products ({totalProducts})
                  </span>
                  {totalProducts > products.length && (
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        onSearchSubmit('products');
                      }}
                      className="text-[11px] font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                    >
                      View all products
                    </button>
                  )}
                </div>
                <div className="divide-y divide-slate-50">
                  {products.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => handlePickProduct(product)}
                      className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                          <ProductVisual product={product} className="h-full w-full" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {product.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {product.sellerName} · {product.marketplaceCategory}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 tabular-nums text-xs font-bold text-[#B91C2B]">
                        {formatKina(product.price)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Empty State */}
            {!hasAnyResults && (
              <div className="px-4 py-5 text-center">
                <p className="text-xs font-semibold text-slate-900">
                  No products or stores found for &ldquo;{trimmedQuery}&rdquo;
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Try another keyword, product category, store name, or PNG town.
                </p>
                <div className="mt-3 flex items-center justify-center gap-3 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange('');
                      setDropdownOpen(false);
                      onNavigate('search');
                    }}
                    className="text-[#B91C2B] hover:underline cursor-pointer"
                  >
                    Browse Products
                  </button>
                  <span aria-hidden="true" className="text-slate-300">
                    |
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onNavigate('stores');
                    }}
                    className="text-[#B91C2B] hover:underline cursor-pointer"
                  >
                    Discover Stores
                  </button>
                </div>
              </div>
            )}

            {/* View All Matching Results CTA */}
            {hasAnyResults && (
              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  onSearchSubmit('all');
                }}
                className="flex w-full items-center justify-between bg-slate-50 px-4 py-2.5 text-xs font-semibold text-[#B91C2B] hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <span className="truncate">
                  View all results for &ldquo;{trimmedQuery}&rdquo; ({totalProducts} products,{' '}
                  {totalStores} stores)
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const accountLabel = currentUser ? currentUser.fullName.split(' ')[0] : 'Log in';
  const isSetupStoreActive =
    activeTab === 'store-setup' ||
    (currentUser?.role === 'seller' && (activeTab === 'seller' || activeTab === 'builder')) ||
    (!currentUser && activeTab === 'account' && authMode === 'register');

  return (
    <header className="sticky top-0 z-40 bg-[#B91C2B] text-white shadow-sm">
      <div className="mx-auto max-w-7xl px-4 py-2.5 md:px-6 md:py-3">
        {/* Top Row: Brand Wordmark + Prominent White Search (desktop/tablet) + Navigation */}
        <div className="flex items-center justify-between gap-2 md:gap-4">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/133f538b-e12b-4b2c-92de-dc3bdbe7d20c_d52d9f98.png"
              alt="KinaMall official logo"
              width={40}
              height={40}
              fetchPriority="high"
              decoding="async"
              className="h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 shrink-0 rounded-lg object-contain"
            />
            <span className="flex flex-col">
              <span
                className="text-lg font-bold tracking-tight text-white sm:text-xl md:text-2xl leading-none"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                KinaMall
              </span>
              <span className="mt-0.5 text-[10px] font-medium tracking-wide text-red-100 md:text-[11px]">
                E-commerce for All
              </span>
            </span>
          </button>

          {/* Prominent White Search Bar inside Red Header (Desktop/Tablet) */}
          <div ref={desktopSearchRef} className="relative hidden flex-1 min-w-[160px] max-w-xl md:block">
            <form onSubmit={handleSubmit}>
              <div className="flex w-full items-center overflow-hidden rounded-lg bg-white text-slate-900 shadow-xs">
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setDropdownOpen(true)}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setDropdownOpen(true);
                  }}
                  placeholder="Search products, stores, or categories across PNG..."
                  aria-label="Search KinaMall marketplace"
                  className="w-full px-4 py-2 text-sm text-slate-900 placeholder:text-slate-500 outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      onSearchChange('');
                      setSearchResults(null);
                    }}
                    className="mr-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Submit search"
                  className="flex h-10 items-center justify-center bg-slate-900 px-4 text-white transition-colors hover:bg-slate-800 cursor-pointer"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
            {renderSearchDropdown()}
          </div>

          {/* PC Top Locked Navigator */}
          <nav aria-label="Desktop primary navigation" className="hidden lg:flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'home'
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">Home</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('search')}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'search'
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">Find Products</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('stores')}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'stores'
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">Visit Stores</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`My Cart with ${cartCount} items`}
              className="relative flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-red-100 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <div className="relative">
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                {cartCount > 0 && (
                  <span className="tabular-nums absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-[#B91C2B]">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium leading-none">My Cart</span>
            </button>

            <button
              type="button"
              onClick={handleSetupStore}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSetupStoreActive
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">Setup My Store</span>
            </button>

            <button
              type="button"
              onClick={() => handleAuthNav('login')}
              aria-label={currentUser ? `Signed in as ${currentUser.fullName}` : 'Log in'}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'account' && (authMode !== 'register' || Boolean(currentUser))
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span className="max-w-[84px] truncate text-[11px] font-medium leading-none">
                {accountLabel}
              </span>
            </button>
          </nav>

          {/* Mobile & Tablet Top Locked Navigator Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5 lg:hidden shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`My Cart with ${cartCount} items`}
              className="relative flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-white transition-colors hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <div className="relative">
                <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                {cartCount > 0 && (
                  <span className="tabular-nums absolute -right-2 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-[#B91C2B]">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium leading-none">My Cart</span>
            </button>

            <button
              type="button"
              onClick={handleSetupStore}
              aria-label="Setup My Store"
              className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isSetupStoreActive
                  ? 'bg-white/20 text-white'
                  : 'text-white hover:bg-white/15'
              }`}
            >
              <Store className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              <span className="text-[10px] font-medium leading-none">Setup My Store</span>
            </button>

            <button
              type="button"
              onClick={() => handleAuthNav('login')}
              aria-label={currentUser ? `Signed in as ${currentUser.fullName}` : 'Log in'}
              className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'edit-profile' ||
                (activeTab === 'account' && (authMode !== 'register' || Boolean(currentUser)))
                  ? 'bg-white/20 text-white'
                  : 'text-white hover:bg-white/15'
              }`}
            >
              <User className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              <span className="max-w-[68px] truncate text-[10px] font-medium leading-none">
                {accountLabel}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Prominent White Search Bar inside Red Header */}
        <div ref={mobileSearchRef} className="relative mt-2 md:hidden">
          <form onSubmit={handleSubmit}>
            <div className="flex w-full items-center overflow-hidden rounded-lg bg-white text-slate-900">
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setDropdownOpen(true);
                }}
                placeholder="Search products or stores across PNG..."
                aria-label="Search KinaMall marketplace"
                className="w-full px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    onSearchChange('');
                    setSearchResults(null);
                  }}
                  className="mr-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Submit search"
                className="flex h-9 items-center justify-center px-3 text-[#B91C2B] cursor-pointer"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
          {renderSearchDropdown()}
        </div>
      </div>
    </header>
  );
};
