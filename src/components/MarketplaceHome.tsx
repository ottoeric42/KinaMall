import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Armchair,
  ArrowRight,
  Baby,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Factory,
  Gift,
  Hammer,
  HardHat,
  HeartPulse,
  Home,
  LayoutGrid,
  Loader2,
  MapPin,
  Music,
  Palette,
  PawPrint,
  Plane,
  Plus,
  Search,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Sprout,
  Star,
  Store,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  formatKina,
  MARKETPLACE_CATEGORIES,
  matchesSellerLocation,
  PNG_MAIN_LOCATIONS,
} from '../config/themes.ts';
import {
  buildDiscoverySections,
  computeProductSalesMap,
  getActiveTenantIdSet,
  sortProductsByMode,
} from '../lib/discovery.ts';
import { getStoreInitials } from '../lib/storeVisuals.ts';
import type {
  DiscoverySortMode,
  GlobalSearchResponse,
  MarketplaceCategory,
  Order,
  Product,
  PublicDiscoverStore,
  SearchResultTypeFilter,
  SellerTenant,
} from '../types/storefront.ts';
import { CategoryCarouselRow } from './CategoryCarouselRow.tsx';
import { DiscoverStoreCard } from './DiscoverStoreCard.tsx';
import { HowBuyingWorksSection } from './HowBuyingWorksSection.tsx';
import { PaymentDeliveryStrip } from './PaymentDeliveryStrip.tsx';
import { ProductCarouselRow } from './ProductCarouselRow.tsx';
import { ProductVisual } from './ProductVisual.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { StoreCarouselRow } from './StoreCarouselRow.tsx';
import type { MarketplaceSectionTab } from './MarketplaceHeader.tsx';

interface MarketplaceHomeProps {
  mode: 'home' | 'search' | 'stores';
  tenants: SellerTenant[];
  publicStores: PublicDiscoverStore[];
  publicStoresLoading?: boolean;
  publicStoresError?: string | null;
  onRetryLoadStores?: () => void;
  products: Product[];
  orders: Order[];
  searchQuery: string;
  searchType: SearchResultTypeFilter;
  selectedCategory: MarketplaceCategory | 'All';
  selectedLocation: string;
  sortBy: DiscoverySortMode;
  savedProductIds: string[];
  focusedProduct?: Product | null;
  onClearFocusedProduct?: () => void;
  onSelectCategory: (cat: MarketplaceCategory | 'All') => void;
  onSelectLocation: (location: string) => void;
  onSearchChange: (q: string) => void;
  onSearchTypeChange: (type: SearchResultTypeFilter) => void;
  onSortChange: (sort: DiscoverySortMode) => void;
  onNavigateTab: (tab: MarketplaceSectionTab) => void;
  onVisitStorefront: (slug: string) => void;
  onOpenStudio?: (slug: string) => void;
  onOpenOnboarding: () => void;
  onAddToCart: (product: Product) => void;
  onToggleSaveProduct: (productId: string) => void;
  onTrackEngagement: (productId: string, type: 'view' | 'click') => void;
  onResolveHost?: (hostInput: string) => Promise<string | null>;
}

const CATEGORY_ICON_MAP: Record<MarketplaceCategory, React.FC<{ className?: string }>> = {
  'Fashion & Clothing': Shirt,
  'Electronics & Technology': Smartphone,
  'Home & Living': Home,
  'Groceries & Food': ShoppingBasket,
  'Vehicles & Automotive': Car,
  'Agriculture & Farming': Sprout,
  'Beauty & Personal Care': Sparkles,
  'Health & Wellness': HeartPulse,
  'Sports & Outdoors': Dumbbell,
  'Baby, Kids & Toys': Baby,
  'Books, Education & Stationery': BookOpen,
  'Building & Construction': HardHat,
  'Industrial & Mining': Factory,
  'Hardware & Tools': Hammer,
  'Furniture & Office Supplies': Armchair,
  'Marine & Fishing': Anchor,
  'Arts, Crafts & Culture': Palette,
  'Pets & Animals': PawPrint,
  'Travel & Tourism': Plane,
  'Property & Real Estate': Building2,
  'Business & Commercial Supplies': Briefcase,
  'Energy & Renewable Solutions': Zap,
  'Entertainment & Music': Music,
  'Gifts & Special Occasions': Gift,
  Services: Wrench,
};

interface BrandShowcaseCardProps {
  store: PublicDiscoverStore;
  categoryIcon: React.FC<{ className?: string }>;
  onVisitStorefront: (slug: string) => void;
}

const BrandShowcaseCard: React.FC<BrandShowcaseCardProps> = ({
  store,
  categoryIcon: CategoryIcon,
  onVisitStorefront,
}) => {
  const uploadedCover = store.bannerImageUrl?.trim() || '';
  const uploadedLogo = store.logoImageUrl?.trim() || '';
  const [coverFailed, setCoverFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [uploadedCover]);

  useEffect(() => {
    setLogoFailed(false);
  }, [uploadedLogo]);

  const accentColor = store.accentColor || '#B91C2B';
  const description = (store.description || store.tagline || '').trim();
  const initials = getStoreInitials(store.name, store.brandMarkText);
  const isVerified = store.verified === true;
  const hasUploadedCover = Boolean(uploadedCover && !coverFailed);

  return (
    <article className="group relative flex flex-col justify-end overflow-hidden rounded-2xl border border-slate-200 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl min-h-[380px] sm:min-h-[410px]">
      {/* Full Background Cover Image */}
      <div className="absolute inset-0 h-full w-full overflow-hidden bg-slate-900">
        {hasUploadedCover ? (
          <img
            src={uploadedCover}
            alt={`${store.name} store banner`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setCoverFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div
            style={{
              background: `linear-gradient(135deg, ${accentColor} 0%, #0F172A 100%)`,
            }}
            className="flex h-full w-full items-center justify-center text-white"
          >
            <Store className="h-12 w-12 opacity-80" aria-hidden="true" />
          </div>
        )}
      </div>

      {/* Subtle Dark Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/25 transition-opacity duration-300 group-hover:opacity-95" />

      {/* Overlay Store Information & Visit Store Button */}
      <div className="relative z-10 flex flex-col justify-end p-5 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/20 bg-white/10 backdrop-blur-md shadow-md">
            {uploadedLogo && !logoFailed ? (
              <img
                src={uploadedLogo}
                alt={`${store.name} logo`}
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span
                style={{ backgroundColor: accentColor }}
                className="flex h-full w-full items-center justify-center text-xs font-bold tracking-wide text-white"
              >
                {initials}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="truncate text-base font-bold tracking-tight text-white drop-shadow-sm">
                {store.name}
              </h2>
              {isVerified && (
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/30 backdrop-blur-xs"
                  title="Verified KinaMall Seller"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span>Verified</span>
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs font-medium text-slate-300 tabular-nums drop-shadow-xs">
              {store.slug}.kinamall.com · {store.activeProductCount}{' '}
              {store.activeProductCount === 1 ? 'active product' : 'active products'}
            </p>
          </div>
        </div>

        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-200/90 drop-shadow-xs">
          {description}
        </p>

        <div className="mt-3.5 flex items-center gap-1.5 border-t border-white/15 pt-3 text-[11px] font-medium text-slate-300 min-w-0 drop-shadow-xs">
          <CategoryIcon className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
          <span className="truncate">{store.category}</span>
          {store.location?.trim() && (
            <>
              <span aria-hidden="true" className="text-white/40">
                |
              </span>
              <MapPin className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
              <span className="truncate">{store.location}</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onVisitStorefront(store.slug)}
          className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#B91C2B] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-all hover:bg-[#991522] hover:shadow-red-900/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
        >
          <span>Visit Storefront</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};

export const MarketplaceHome: React.FC<MarketplaceHomeProps> = ({
  mode,
  tenants,
  publicStores,
  publicStoresLoading = false,
  publicStoresError = null,
  onRetryLoadStores,
  products,
  orders,
  searchQuery,
  searchType,
  selectedCategory,
  selectedLocation,
  sortBy,
  savedProductIds,
  focusedProduct = null,
  onClearFocusedProduct,
  onSelectCategory,
  onSelectLocation,
  onSearchChange,
  onSearchTypeChange,
  onSortChange,
  onNavigateTab,
  onVisitStorefront,
  onOpenOnboarding,
  onAddToCart,
  onToggleSaveProduct,
  onTrackEngagement,
}) => {
  const [showAllHomeCategories, setShowAllHomeCategories] = useState(false);
  const [showAllSearchCategories, setShowAllSearchCategories] = useState(false);
  const [locationMenuOpen, setLocationMenuOpen] = useState(false);
  const [locationSearch, setLocationSearch] = useState('');
  const locationDropdownRef = useRef<HTMLDivElement | null>(null);
  const locationSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSellerProfile, setSelectedSellerProfile] = useState<SellerTenant | null>(null);
  const [searchResults, setSearchResults] = useState<GlobalSearchResponse | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchReloadNonce, setSearchReloadNonce] = useState(0);

  useEffect(() => {
    if (focusedProduct) {
      setSelectedProduct(focusedProduct);
    }
  }, [focusedProduct]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (mode !== 'search' || !trimmed) {
      setSearchResults(null);
      setSearchLoading(false);
      setSearchError(null);
      return;
    }

    const controller = new AbortController();
    setSearchLoading(true);
    setSearchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          q: trimmed,
          type: 'all',
          category: selectedCategory,
          location: selectedLocation,
          sort: sortBy,
          limitProducts: '24',
          limitStores: '12',
        });
        const res = await fetch(`/api/public/search?${params.toString()}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error('Failed to load search results');
        }
        const payload = (await res.json()) as GlobalSearchResponse;
        if (!controller.signal.aborted) {
          setSearchResults(payload);
          setSearchLoading(false);
        }
      } catch (err) {
        if (controller.signal.aborted || (err as Error).name === 'AbortError') {
          return;
        }
        setSearchError('Unable to load search results right now. Please try again.');
        setSearchLoading(false);
      }
    }, 200);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [mode, searchQuery, selectedCategory, selectedLocation, sortBy, searchReloadNonce]);

  useEffect(() => {
    if (!locationMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        locationDropdownRef.current &&
        !locationDropdownRef.current.contains(event.target as Node)
      ) {
        setLocationMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLocationMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => {
      locationSearchInputRef.current?.focus();
    }, 0);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [locationMenuOpen]);

  const homeCategoryRow1 = useMemo(() => MARKETPLACE_CATEGORIES.slice(0, 13), []);
  const homeCategoryRow2 = useMemo(() => MARKETPLACE_CATEGORIES.slice(13), []);

  const searchBarCategories = useMemo(() => {
    const initial = MARKETPLACE_CATEGORIES.slice(0, 8);
    if (
      selectedCategory !== 'All' &&
      !initial.some((cat) => cat.id === selectedCategory)
    ) {
      const activeMeta = MARKETPLACE_CATEGORIES.find((cat) => cat.id === selectedCategory);
      if (activeMeta) {
        return [activeMeta, ...initial.slice(0, 7)];
      }
    }
    return initial;
  }, [selectedCategory]);

  const filteredLocations = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    if (!q) return PNG_MAIN_LOCATIONS;
    return PNG_MAIN_LOCATIONS.filter((loc) => loc.toLowerCase().includes(q));
  }, [locationSearch]);

  const activeTenants = useMemo(
    () => tenants.filter((t) => t.status === 'active'),
    [tenants]
  );

  const activeTenantIds = useMemo(() => getActiveTenantIdSet(tenants), [tenants]);

  const tenantLocationMap = useMemo(
    () => new Map(tenants.map((t) => [t.id, t.location])),
    [tenants]
  );

  const salesMap = useMemo(() => computeProductSalesMap(orders), [orders]);

  const discoverySections = useMemo(
    () =>
      buildDiscoverySections({
        products,
        tenants,
        orders,
        limit: 8,
      }),
    [products, tenants, orders]
  );

  const featuredSplitIndex = Math.ceil(discoverySections.featured.length / 2);
  const featuredRow1 = useMemo(
    () => discoverySections.featured.slice(0, featuredSplitIndex),
    [discoverySections.featured, featuredSplitIndex]
  );
  const featuredRow2 = useMemo(
    () => discoverySections.featured.slice(featuredSplitIndex),
    [discoverySections.featured, featuredSplitIndex]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (p.moderationStatus !== 'approved') return false;
      if (!activeTenantIds.has(p.sellerId)) return false;
      if (p.stock <= 0) return false;
      const catMatch = selectedCategory === 'All' || p.marketplaceCategory === selectedCategory;
      const locationMatch = matchesSellerLocation(
        tenantLocationMap.get(p.sellerId),
        selectedLocation
      );
      const qMatch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q) ||
        p.marketplaceCategory.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return catMatch && locationMatch && qMatch;
    });

    return sortProductsByMode(list, sortBy, salesMap);
  }, [
    products,
    activeTenantIds,
    tenantLocationMap,
    selectedCategory,
    selectedLocation,
    searchQuery,
    sortBy,
    salesMap,
  ]);

  const openProductDetail = (product: Product) => {
    onTrackEngagement(product.id, 'view');
    setSelectedProduct(product);
  };

  const closeProductDetail = () => {
    setSelectedProduct(null);
    onClearFocusedProduct?.();
  };

  const navigateWithDiscoverySort = (sort: DiscoverySortMode) => {
    onSelectCategory('All');
    onSortChange(sort);
    onNavigateTab('search');
  };

  const renderProductCard = (product: Product) => {
    const isSaved = savedProductIds.includes(product.id);
    return (
      <article
        key={product.id}
        className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-transform duration-200 hover:-translate-y-0.5"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-50">
          <button
            type="button"
            onClick={() => openProductDetail(product)}
            className="h-full w-full text-left cursor-pointer"
          >
            <ProductVisual product={product} className="h-full w-full" />
          </button>
          <button
            type="button"
            onClick={() => onToggleSaveProduct(product.id)}
            aria-label={isSaved ? `Unsave ${product.title}` : `Save ${product.title}`}
            className={`absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border bg-white/95 shadow-xs transition-colors cursor-pointer ${
              isSaved
                ? 'border-[#B91C2B] text-[#B91C2B]'
                : 'border-slate-200 text-slate-500 hover:text-[#B91C2B]'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
          <div>
            <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
              <button
                type="button"
                onClick={() => {
                  const found = tenants.find((t) => t.slug === product.sellerSlug);
                  if (found) {
                    setSelectedSellerProfile(found);
                  } else {
                    onVisitStorefront(product.sellerSlug);
                  }
                }}
                className="truncate font-medium text-[#B91C2B] hover:underline cursor-pointer"
              >
                {product.sellerName}
              </button>
              <span className="shrink-0">{product.marketplaceCategory}</span>
            </div>

            <button
              type="button"
              onClick={() => openProductDetail(product)}
              className="mt-1 line-clamp-2 text-left text-xs font-semibold leading-snug text-slate-900 hover:underline sm:text-sm cursor-pointer"
            >
              {product.title}
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
            <span className="tabular-nums text-sm font-bold text-slate-900 sm:text-base">
              {formatKina(product.price)}
            </span>
            <button
              type="button"
              disabled={product.stock === 0}
              onClick={() => onAddToCart(product)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#B91C2B] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#991522] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-white pb-20 text-slate-900 md:pb-8">
      {/* =================================================================== */}
      {/* VIEW 1: PUBLIC MARKETPLACE HOMEPAGE                                 */}
      {/* =================================================================== */}
      {mode === 'home' && (
        <>
          {/* Quick Access & Discovery Section */}
          <section
            aria-label="Quick access and marketplace discovery"
            className="border-b border-slate-100 bg-white"
          >
            <div className="mx-auto max-w-7xl px-4 py-3.5 md:px-6 md:py-4">
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateTab('search')}
                  className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-center shadow-xs transition-colors hover:border-[#B91C2B]/40 hover:bg-red-50/30 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-3 sm:text-left cursor-pointer"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-100 bg-red-50 text-[#B91C2B] transition-colors group-hover:bg-[#B91C2B] group-hover:text-white">
                    <ShoppingBag className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span
                      className="block text-xs font-bold tracking-tight text-slate-900 sm:text-sm"
                      style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                    >
                      Shop
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] leading-tight text-slate-500 sm:text-xs">
                      Discover Products
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('stores')}
                  className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-center shadow-xs transition-colors hover:border-[#B91C2B]/40 hover:bg-red-50/30 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-3 sm:text-left cursor-pointer"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-900 transition-colors group-hover:border-[#B91C2B] group-hover:bg-[#B91C2B] group-hover:text-white">
                    <Store className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span
                      className="block text-xs font-bold tracking-tight text-slate-900 sm:text-sm"
                      style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                    >
                      Stores
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] leading-tight text-slate-500 sm:text-xs">
                      Explore Sellers
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenOnboarding}
                  className="group flex flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 py-2.5 text-center shadow-xs transition-colors hover:border-[#B91C2B]/40 hover:bg-red-50/30 sm:flex-row sm:justify-start sm:gap-3 sm:px-4 sm:py-3 sm:text-left cursor-pointer"
                >
                  <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-100 bg-red-50 text-[#B91C2B] transition-colors group-hover:bg-[#B91C2B] group-hover:text-white">
                    <Store className="h-4.5 w-4.5" aria-hidden="true" />
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border border-red-200 bg-white text-[#B91C2B] shadow-2xs">
                      <Plus className="h-2.5 w-2.5 stroke-[2.5]" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span
                      className="block text-xs font-bold tracking-tight text-slate-900 sm:text-sm"
                      style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                    >
                      Sell
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] leading-tight text-slate-500 sm:text-xs">
                      Open Your Store
                    </span>
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('search')}
                className="group mt-2.5 flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left shadow-xs transition-colors hover:border-slate-300 hover:bg-white sm:px-4 cursor-pointer"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white transition-colors group-hover:bg-[#B91C2B]">
                    <MapPin className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p
                      className="truncate text-xs font-bold text-slate-900 sm:text-sm"
                      style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                    >
                      Shop Across Papua New Guinea
                    </p>
                    <p className="truncate text-[11px] text-slate-600 sm:text-xs">
                      Discover local businesses and products nationwide.
                    </p>
                  </div>
                </div>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-[#B91C2B] transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </button>
            </div>
          </section>

          {/* Shop by Category — Dynamic Two-Row Carousel with View All Categories toggle */}
          <section className="mx-auto max-w-7xl px-4 py-8 md:px-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2
                className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                Shop by Category
              </h2>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setShowAllHomeCategories((prev) => !prev)}
                  aria-expanded={showAllHomeCategories}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 hover:text-[#B91C2B] cursor-pointer"
                >
                  <span>
                    {showAllHomeCategories
                      ? 'Show Category Carousel'
                      : `View All Categories (${MARKETPLACE_CATEGORIES.length})`}
                  </span>
                  {showAllHomeCategories ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory('All');
                    onNavigateTab('search');
                  }}
                  className="text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                >
                  View All Products
                </button>
              </div>
            </div>

            {showAllHomeCategories ? (
              <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
                {MARKETPLACE_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICON_MAP[cat.id];
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        onNavigateTab('search');
                      }}
                      className={`flex h-full min-h-[92px] flex-col items-center justify-start rounded-xl border px-1.5 py-2.5 text-center transition-colors sm:p-3 cursor-pointer ${
                        isSelected
                          ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                          isSelected ? 'bg-[#B91C2B] text-white' : 'bg-white text-[#B91C2B] border border-slate-200'
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="mt-2 line-clamp-2 text-[10px] font-semibold leading-tight sm:text-xs">
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 sm:space-y-3">
                <CategoryCarouselRow
                  categories={homeCategoryRow1}
                  direction="left"
                  speedPxPerSec={36}
                  selectedCategory={selectedCategory}
                  categoryIconMap={CATEGORY_ICON_MAP}
                  onSelectCategory={(cat) => {
                    onSelectCategory(cat);
                    onNavigateTab('search');
                  }}
                  ariaLabel="Shop by category row 1"
                />
                <CategoryCarouselRow
                  categories={homeCategoryRow2}
                  direction="right"
                  speedPxPerSec={36}
                  selectedCategory={selectedCategory}
                  categoryIconMap={CATEGORY_ICON_MAP}
                  onSelectCategory={(cat) => {
                    onSelectCategory(cat);
                    onNavigateTab('search');
                  }}
                  ariaLabel="Shop by category row 2"
                />
              </div>
            )}
          </section>

          {/* 1. Featured Products (Existing Admin-Controlled Selection) */}
          <section className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-6">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2
                  className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  Featured Products
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Direct from verified Papua New Guinea stores · Prices in PNG Kina (PGK)
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateWithDiscoverySort('featured')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3 md:space-y-5">
              <ProductCarouselRow
                products={featuredRow1}
                direction="left"
                speedPxPerSec={30}
                renderCard={renderProductCard}
                ariaLabel="Featured products row 1"
              />
              {featuredRow2.length > 0 && (
                <ProductCarouselRow
                  products={featuredRow2}
                  direction="right"
                  speedPxPerSec={30}
                  renderCard={renderProductCard}
                  ariaLabel="Featured products row 2"
                />
              )}
            </div>
          </section>

          {/* 2. Trending Now (Engagement & Recent Purchase Momentum) */}
          <section className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-6">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2
                  className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  Trending Now
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Rising shopper views, clicks, and recent marketplace demand across PNG
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateWithDiscoverySort('trending')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4">
              <ProductCarouselRow
                products={discoverySections.trending}
                direction="left"
                speedPxPerSec={30}
                renderCard={renderProductCard}
                ariaLabel="Trending now products"
              />
            </div>
          </section>

          {/* 3. New Arrivals (Newest Active Approved Listings) */}
          <section className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-6">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2
                  className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  New Arrivals
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Latest approved listings published by independent KinaMall sellers
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateWithDiscoverySort('newest')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4">
              <ProductCarouselRow
                products={discoverySections.newArrivals}
                direction="right"
                speedPxPerSec={30}
                renderCard={renderProductCard}
                ariaLabel="New arrivals products"
              />
            </div>
          </section>

          {/* 4. Best Sellers (Ranked by Actual Completed Sales Volume) */}
          <section className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-6">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2
                  className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  Best Sellers
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Highest sales volume from verified customer orders
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateWithDiscoverySort('bestsellers')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {discoverySections.bestSellers.length === 0 ? (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-600">
                Best seller rankings update automatically as verified customer orders are completed.
              </div>
            ) : (
              <div className="mt-4">
                <ProductCarouselRow
                  products={discoverySections.bestSellers}
                  direction="left"
                  speedPxPerSec={30}
                  renderCard={renderProductCard}
                  ariaLabel="Best sellers products"
                />
              </div>
            )}
          </section>

          {/* Discover Stores */}
          <section className="mx-auto max-w-7xl px-4 py-8 md:px-6">
            <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-5 md:p-7">
              <div className="flex items-start justify-between gap-3 sm:items-end">
                <div className="min-w-0">
                  <h2
                    className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                    style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                  >
                    Discover Stores
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 md:text-sm">
                    Explore independent PNG businesses and shop directly from their online stores.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('stores')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0 cursor-pointer md:text-sm"
                >
                  <span>Browse All Stores</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {activeTenants.length === 0 ? (
                <div className="mt-5 rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                  No active seller storefronts are published right now.
                </div>
              ) : (
                <div className="mt-4">
                  <StoreCarouselRow
                    stores={activeTenants}
                    direction="right"
                    speedPxPerSec={56}
                    ariaLabel="Discover stores"
                    renderStoreCard={(tenant) => (
                      <DiscoverStoreCard
                        key={tenant.id}
                        tenant={tenant}
                        categoryIcon={CATEGORY_ICON_MAP[tenant.category] || Store}
                        onVisitStorefront={onVisitStorefront}
                      />
                    )}
                  />
                </div>
              )}
            </div>
          </section>

          {/* How Buying on KinaMall Works */}
          <HowBuyingWorksSection />

          {/* Payment & Delivery Options Strip */}
          <PaymentDeliveryStrip />
        </>
      )}

      {/* =================================================================== */}
      {/* VIEW 2: PRODUCT DISCOVERY, CATEGORIES & UNIFIED SEARCH RESULTS      */}
      {/* =================================================================== */}
      {mode === 'search' && (() => {
        const trimmedSearch = searchQuery.trim();
        const isSearching = trimmedSearch.length > 0;
        const activeStoresList = searchResults?.stores ?? [];
        const activeProductsList = searchResults?.products ?? [];
        const storeTotalCount = searchResults?.storeTotal ?? 0;
        const productTotalCount = searchResults?.productTotal ?? 0;
        const totalSearchResults = storeTotalCount + productTotalCount;

        return (
          <section className="mx-auto max-w-7xl px-4 py-5 md:px-6 md:py-6">
            {/* Compact Discovery / Search Header */}
            <div className="flex flex-col justify-between gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
              <div>
                <h1
                  className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]"
                  style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                >
                  {isSearching
                    ? `Search results for "${trimmedSearch}"`
                    : selectedCategory === 'All'
                      ? 'Find Products'
                      : selectedCategory}
                </h1>
                <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                  {isSearching
                    ? 'Explore matching independent stores and products across Papua New Guinea.'
                    : 'Discover products from businesses across Papua New Guinea.'}
                </p>
              </div>
              <p className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                {isSearching
                  ? searchLoading && !searchResults
                    ? 'Searching…'
                    : `${storeTotalCount} ${storeTotalCount === 1 ? 'store' : 'stores'} · ${productTotalCount} ${productTotalCount === 1 ? 'product' : 'products'}`
                  : `${filteredProducts.length} ${filteredProducts.length === 1 ? 'verified listing' : 'verified listings'}`}
              </p>
            </div>

            {/* Interactive Result-Type Switcher when searching */}
            {isSearching && (
              <div
                role="tablist"
                aria-label="Filter search results by type"
                className="mt-3.5 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
              >
                {(
                  [
                    {
                      id: 'all' as SearchResultTypeFilter,
                      label: 'All Results',
                      count: searchResults ? totalSearchResults : null,
                    },
                    {
                      id: 'products' as SearchResultTypeFilter,
                      label: 'Products',
                      count: searchResults ? productTotalCount : null,
                    },
                    {
                      id: 'stores' as SearchResultTypeFilter,
                      label: 'Stores',
                      count: searchResults ? storeTotalCount : null,
                    },
                  ] as const
                ).map((tab) => {
                  const isActive = searchType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onSearchTypeChange(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-white text-[#B91C2B] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.count !== null && (
                        <span
                          className={`tabular-nums text-[11px] ${
                            isActive ? 'text-[#B91C2B]' : 'text-slate-500'
                          }`}
                        >
                          ({tab.count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

          {/* Compact Single-Row Category Navigation + View All Categories */}
          <div className="mt-3.5 flex items-center gap-2">
            <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => onSelectCategory('All')}
                className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedCategory === 'All'
                    ? 'bg-[#B91C2B] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                All Categories
              </button>
              {searchBarCategories.map((cat) => {
                const Icon = CATEGORY_ICON_MAP[cat.id];
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#B91C2B] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowAllSearchCategories((prev) => !prev)}
              aria-expanded={showAllSearchCategories}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                showAllSearchCategories
                  ? 'border-[#B91C2B] bg-rose-50 text-[#B91C2B]'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>View All Categories</span>
            </button>
          </div>

          {/* Expandable All-25 Categories Panel */}
          {showAllSearchCategories && (
            <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800">
                  All {MARKETPLACE_CATEGORIES.length} Marketplace Categories
                </p>
                <button
                  type="button"
                  onClick={() => setShowAllSearchCategories(false)}
                  aria-label="Close categories panel"
                  className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Close</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory('All');
                    setShowAllSearchCategories(false);
                  }}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                    selectedCategory === 'All'
                      ? 'border-[#B91C2B] bg-[#B91C2B] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">All Categories</span>
                </button>
                {MARKETPLACE_CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICON_MAP[cat.id];
                  const isActive = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        setShowAllSearchCategories(false);
                      }}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#B91C2B] bg-[#B91C2B] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Filter Horizontal Row: All Categories | All Locations | Sort */}
          <div ref={locationDropdownRef} className="relative mt-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <select
                aria-label="Filter by category"
                value={selectedCategory}
                onChange={(e) => onSelectCategory(e.target.value as MarketplaceCategory | 'All')}
                className="h-9 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-[#B91C2B] focus:outline-none"
              >
                <option value="All">All Categories</option>
                {MARKETPLACE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>

              <div
                className={`inline-flex h-9 shrink-0 items-center rounded-lg border bg-white text-xs font-medium transition-colors ${
                  selectedLocation !== 'All'
                    ? 'border-[#B91C2B] bg-rose-50/40 text-[#B91C2B]'
                    : 'border-slate-300 text-slate-800 hover:border-slate-400'
                }`}
              >
                <button
                  type="button"
                  aria-label="Filter by PNG location"
                  aria-expanded={locationMenuOpen}
                  aria-haspopup="listbox"
                  onClick={() => setLocationMenuOpen((prev) => !prev)}
                  className="inline-flex h-full items-center gap-1.5 px-3 whitespace-nowrap cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{selectedLocation === 'All' ? 'All Locations' : selectedLocation}</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                </button>
                {selectedLocation !== 'All' && (
                  <button
                    type="button"
                    aria-label="Clear location filter"
                    onClick={() => {
                      onSelectLocation('All');
                      setLocationSearch('');
                    }}
                    className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-[#B91C2B] hover:bg-rose-100 cursor-pointer"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>

              <select
                aria-label="Sort products"
                value={
                  sortBy === 'trending' || sortBy === 'newest' || sortBy === 'bestsellers'
                    ? sortBy
                    : 'featured'
                }
                onChange={(e) => onSortChange(e.target.value as DiscoverySortMode)}
                className="h-9 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-[#B91C2B] focus:outline-none"
              >
                <option value="featured">Sort: Featured</option>
                <option value="trending">Sort: Trending Now</option>
                <option value="newest">Sort: New Arrivals</option>
                <option value="bestsellers">Sort: Best Sellers</option>
              </select>
            </div>

            {locationMenuOpen && (
              <div
                role="dialog"
                aria-label="Select PNG location"
                className="absolute left-0 top-full z-40 mt-1.5 w-full max-w-[300px] rounded-xl border border-slate-200 bg-white p-2 shadow-lg sm:left-36"
              >
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={locationSearchInputRef}
                    type="text"
                    value={locationSearch}
                    onChange={(e) => setLocationSearch(e.target.value)}
                    placeholder="Search PNG town or city..."
                    aria-label="Search PNG location"
                    className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#B91C2B] focus:bg-white focus:outline-none"
                  />
                  {locationSearch && (
                    <button
                      type="button"
                      aria-label="Clear location search"
                      onClick={() => setLocationSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div
                  role="listbox"
                  aria-label="Papua New Guinea locations"
                  className="mt-1.5 max-h-60 overflow-y-auto divide-y divide-slate-100"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedLocation === 'All'}
                    onClick={() => {
                      onSelectLocation('All');
                      setLocationSearch('');
                      setLocationMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs font-medium cursor-pointer ${
                      selectedLocation === 'All'
                        ? 'bg-rose-50 text-[#B91C2B]'
                        : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span>All Locations</span>
                    {selectedLocation === 'All' && (
                      <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  {filteredLocations.length === 0 ? (
                    <p className="px-2.5 py-3 text-center text-xs text-slate-500">
                      No PNG towns match &ldquo;{locationSearch.trim()}&rdquo;.
                    </p>
                  ) : (
                    filteredLocations.map((loc) => {
                      const isSelected = selectedLocation === loc;
                      return (
                        <button
                          key={loc}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => {
                            onSelectLocation(loc);
                            setLocationSearch('');
                            setLocationMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between px-2.5 py-2 text-left text-xs cursor-pointer ${
                            isSelected
                              ? 'bg-rose-50 font-semibold text-[#B91C2B]'
                              : 'font-normal text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{loc}</span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {isSearching ? (
            searchLoading && !searchResults ? (
              <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
                <Loader2 className="h-7 w-7 animate-spin text-[#B91C2B]" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Searching KinaMall stores and products…
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Looking across verified PNG storefronts and active listings.
                </p>
              </div>
            ) : searchError ? (
              <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">{searchError}</p>
                <button
                  type="button"
                  onClick={() => setSearchReloadNonce((n) => n + 1)}
                  className="mt-3 inline-flex min-h-[38px] items-center rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
                >
                  Retry Search
                </button>
              </div>
            ) : (
              (() => {
                const showStoresSection =
                  (searchType === 'all' || searchType === 'stores') && activeStoresList.length > 0;
                const showProductsSection =
                  (searchType === 'all' || searchType === 'products') &&
                  activeProductsList.length > 0;

                if (!showStoresSection && !showProductsSection) {
                  return (
                    <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
                      <Search className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
                      <p className="mt-3 text-sm font-semibold text-slate-900">
                        {searchType === 'stores'
                          ? `No matching stores found for "${trimmedSearch}"`
                          : searchType === 'products'
                            ? `No matching products found for "${trimmedSearch}"`
                            : `No matching stores or products found for "${trimmedSearch}"`}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try another keyword, or clear your category and location filters.
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        {searchType === 'products' && storeTotalCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onSearchTypeChange('stores')}
                            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                          >
                            View {storeTotalCount} matching {storeTotalCount === 1 ? 'store' : 'stores'}
                          </button>
                        )}
                        {searchType === 'stores' && productTotalCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onSearchTypeChange('products')}
                            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                          >
                            View {productTotalCount} matching{' '}
                            {productTotalCount === 1 ? 'product' : 'products'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCategory('All');
                            onSelectLocation('All');
                            onSearchChange('');
                            onSearchTypeChange('all');
                          }}
                          className="rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#991522] cursor-pointer"
                        >
                          Reset Search &amp; Filters
                        </button>
                      </div>
                      {searchResults?.suggestions && searchResults.suggestions.length > 0 && (
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
                          <span className="text-[11px] font-medium text-slate-500">
                            Try searching:
                          </span>
                          {searchResults.suggestions.map((suggestion) => (
                            <button
                              key={suggestion}
                              type="button"
                              onClick={() => onSearchChange(suggestion)}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#B91C2B] hover:text-[#B91C2B] cursor-pointer"
                            >
                              {suggestion}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div className="mt-6 space-y-8">
                    {showStoresSection && (
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                            Stores ({storeTotalCount})
                          </h2>
                          {searchType === 'all' && storeTotalCount > activeStoresList.length && (
                            <button
                              type="button"
                              onClick={() => onSearchTypeChange('stores')}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                            >
                              <span>View matching stores</span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <div className="mt-3.5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                          {activeStoresList.map((store) => (
                            <BrandShowcaseCard
                              key={store.id}
                              store={store}
                              categoryIcon={CATEGORY_ICON_MAP[store.category] || Store}
                              onVisitStorefront={onVisitStorefront}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {showProductsSection && (
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                            Products ({productTotalCount})
                          </h2>
                        </div>
                        <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
                          {activeProductsList.map(renderProductCard)}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            )
          ) : filteredProducts.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
              <Search className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-900">No matching products found</p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your category, location, or search filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('All');
                  onSelectLocation('All');
                  onSearchChange('');
                }}
                className="mt-4 rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
              {filteredProducts.map(renderProductCard)}
            </div>
          )}
        </section>
        );
      })()}

      {/* =================================================================== */}
      {/* VIEW 3: DISCOVER STORES (BRAND-FOCUSED STOREFRONT SHOWCASE)         */}
      {/* =================================================================== */}
      {mode === 'stores' && (
        <section className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
            <div>
              <h1
                className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                Discover Stores
              </h1>
              <p className="mt-1.5 max-w-2xl text-xs text-slate-600 sm:text-sm">
                Explore brands, shop independent businesses and find something you love on KinaMall.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#B91C2B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#991522] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C2B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              <span>Register Your Store</span>
            </button>
          </div>

          {publicStoresLoading && publicStores.length === 0 ? (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 animate-pulse"
                >
                  <div className="aspect-[16/9] w-full rounded-xl bg-slate-100" />
                  <div className="mt-4 flex items-center gap-3">
                    <div className="h-12 w-12 rounded-xl bg-slate-100" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-2/3 rounded bg-slate-100" />
                      <div className="h-3 w-1/2 rounded bg-slate-100" />
                    </div>
                  </div>
                  <div className="mt-4 h-8 rounded-lg bg-slate-100" />
                </div>
              ))}
            </div>
          ) : publicStoresError && publicStores.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center">
              <p className="text-sm font-semibold text-slate-900">{publicStoresError}</p>
              {onRetryLoadStores && (
                <button
                  type="button"
                  onClick={onRetryLoadStores}
                  className="mt-3 inline-flex min-h-[38px] items-center rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
                >
                  Retry Loading Stores
                </button>
              )}
            </div>
          ) : publicStores.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
              <Store className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-900">
                No active stores available right now
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Check back soon or launch your own independent storefront on KinaMall.
              </p>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#B91C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
              >
                Register Your Store
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {publicStores.map((store) => (
                <BrandShowcaseCard
                  key={store.id}
                  store={store}
                  categoryIcon={CATEGORY_ICON_MAP[store.category] || Store}
                  onVisitStorefront={onVisitStorefront}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* PRODUCT DETAILS MODAL (CONTIGUOUS PURCHASE MODULE)                  */}
      {/* =================================================================== */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="marketplace-pdp-title"
        >
          <div className="grid max-h-[90vh] w-full max-w-3xl grid-cols-1 overflow-y-auto rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl md:grid-cols-12">
            <div className="bg-slate-50 md:col-span-6">
              <ProductVisual
                product={selectedProduct}
                className="h-64 w-full md:h-full md:min-h-[360px]"
              />
            </div>
            <div className="flex flex-col justify-between p-6 md:col-span-6">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const slug = selectedProduct.sellerSlug;
                      closeProductDetail();
                      onVisitStorefront(slug);
                    }}
                    className="text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                  >
                    {selectedProduct.sellerName} ({selectedProduct.sellerSlug}.kinamall.com)
                  </button>
                  <button
                    type="button"
                    onClick={closeProductDetail}
                    aria-label="Close product details"
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <h2 id="marketplace-pdp-title" className="mt-2 text-xl font-bold text-slate-900">
                  {selectedProduct.title}
                </h2>

                <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                    {selectedProduct.rating.toFixed(1)} ({selectedProduct.reviewCount})
                  </span>
                  <span>·</span>
                  <span>{selectedProduct.marketplaceCategory}</span>
                  <span>·</span>
                  <span>{selectedProduct.sku}</span>
                </div>

                <p className="mt-4 tabular-nums text-2xl font-bold text-slate-900">
                  {formatKina(selectedProduct.price)}
                </p>

                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {selectedProduct.description}
                </p>

                <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-xs">
                  {selectedProduct.specs.map((spec) => (
                    <div key={spec.label} className="flex items-center justify-between">
                      <span className="text-slate-500">{spec.label}</span>
                      <span className="font-medium text-slate-900">{spec.value}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Availability</span>
                    <span className="font-medium text-emerald-700">
                      {selectedProduct.stock > 0 ? `${selectedProduct.stock} in stock` : 'Out of stock'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onToggleSaveProduct(selectedProduct.id)}
                  className={`inline-flex min-h-[42px] items-center justify-center rounded-lg border px-3.5 text-xs font-medium cursor-pointer ${
                    savedProductIds.includes(selectedProduct.id)
                      ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Bookmark
                    className={`h-4 w-4 ${
                      savedProductIds.includes(selectedProduct.id) ? 'fill-current' : ''
                    }`}
                  />
                </button>
                <button
                  type="button"
                  disabled={selectedProduct.stock === 0}
                  onClick={() => {
                    onAddToCart(selectedProduct);
                    closeProductDetail();
                  }}
                  className="flex-1 min-h-[42px] rounded-lg bg-[#B91C2B] px-4 text-sm font-semibold text-white hover:bg-[#991522] disabled:opacity-40 cursor-pointer"
                >
                  Add to Cart — {formatKina(selectedProduct.price)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SELLER PROFILE MODAL                                                */}
      {/* =================================================================== */}
      {selectedSellerProfile && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="seller-profile-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  style={{ backgroundColor: selectedSellerProfile.publishedConfig.colors.accent }}
                  className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-bold text-white"
                >
                  {selectedSellerProfile.publishedConfig.brandMarkText}
                </span>
                <div>
                  <h2 id="seller-profile-title" className="text-lg font-bold">
                    {selectedSellerProfile.name}
                  </h2>
                  <p className="font-mono text-xs text-slate-500">
                    {selectedSellerProfile.slug}.kinamall.com
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSellerProfile(null)}
                aria-label="Close seller profile"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-sm text-slate-600">{selectedSellerProfile.description}</p>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
              <p>
                <strong>Location:</strong> {selectedSellerProfile.location}
              </p>
              <p>
                <strong>Address:</strong> {selectedSellerProfile.businessInfo.address}
              </p>
              <p>
                <strong>Hours:</strong> {selectedSellerProfile.businessInfo.hours}
              </p>
              <p>
                <strong>Phone:</strong> {selectedSellerProfile.businessInfo.phone}
              </p>
              <p>
                <strong>Fulfillment:</strong> {selectedSellerProfile.businessInfo.fulfillmentNote}
              </p>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const slug = selectedSellerProfile.slug;
                  setSelectedSellerProfile(null);
                  onVisitStorefront(slug);
                }}
                className="flex-1 rounded-lg bg-[#B91C2B] py-2.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
              >
                Open Independent Storefront
              </button>
              <button
                type="button"
                onClick={() => setSelectedSellerProfile(null)}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="mt-10 border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-8 md:flex-row md:items-center md:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/133f538b-e12b-4b2c-92de-dc3bdbe7d20c_d52d9f98.png"
              alt="KinaMall official logo"
              className="h-10 w-10 shrink-0 rounded-lg object-contain"
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                KinaMall <span className="font-normal text-slate-500">· E-commerce for All</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Multi-vendor PNG marketplace &amp; independent seller storefront platform.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-slate-600">
              Powered by <strong className="font-semibold text-slate-900">BANKBUGSfx</strong>
            </span>
            <PWAInstallButton storefrontName="KinaMall" />
          </div>
        </div>
      </footer>
    </div>
  );
};
