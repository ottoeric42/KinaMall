'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  MapPin,
  Search,
  Store,
  X,
} from 'lucide-react';
import { BrandShowcaseCard } from '../../../src/components/BrandShowcaseCard.tsx';
import { MarketplaceProductCard } from '../../../src/components/MarketplaceProductCard.tsx';
import { CATEGORY_ICON_MAP } from '../../../src/config/categoryIcons.ts';
import { MARKETPLACE_CATEGORIES, PNG_MAIN_LOCATIONS } from '../../../src/config/themes.ts';
import { CATEGORY_METAS, getCategorySlug, getProductSlug } from '../../../src/lib/slugs.ts';
import type {
  DiscoverySortMode,
  GlobalSearchResponse,
  MarketplaceCategory,
  Product,
  PublicDiscoverStore,
  SearchResultTypeFilter,
} from '../../../src/types/storefront.ts';
import { useMarketplaceShell } from './MarketplaceContext.tsx';

interface ProductCatalogClientProps {
  basePath: string;
  query: string;
  searchType?: SearchResultTypeFilter;
  selectedCategory: MarketplaceCategory | 'All';
  lockedCategory?: {
    id: MarketplaceCategory;
    label: string;
    subtitle: string;
    slug: string;
  };
  selectedLocation: string;
  sortBy: DiscoverySortMode;
  page: number;
  pageSize: number;
  totalProducts: number;
  totalPages: number;
  products: Product[];
  searchResults?: GlobalSearchResponse | null;
  categoryStores?: PublicDiscoverStore[];
}

export const ProductCatalogClient: React.FC<ProductCatalogClientProps> = ({
  basePath,
  query,
  searchType = 'all',
  selectedCategory,
  lockedCategory,
  selectedLocation,
  sortBy,
  page,
  pageSize,
  totalProducts,
  totalPages,
  products,
  searchResults = null,
  categoryStores = [],
}) => {
  const router = useRouter();
  const {
    savedProductIds,
    openProductDetail,
    toggleSaveProduct,
    openSellerProfile,
    addToCart,
    visitStorefront,
  } = useMarketplaceShell();

  const [showAllCategories, setShowAllCategories] = useState(false);
  const [locationMenuOpen, setLocationMenuOpen] = useState(false);
  const [locationSearch, setLocationSearch] = useState('');
  const [withinQuery, setWithinQuery] = useState(query);
  const locationDropdownRef = useRef<HTMLDivElement | null>(null);
  const locationSearchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setWithinQuery(query);
  }, [query]);

  useEffect(() => {
    if (!locationMenuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        locationDropdownRef.current &&
        !locationDropdownRef.current.contains(event.target as Node)
      ) {
        setLocationMenuOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLocationMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    const raf = window.requestAnimationFrame(() => locationSearchInputRef.current?.focus());
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.cancelAnimationFrame(raf);
    };
  }, [locationMenuOpen]);

  const filteredLocations = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    if (!q) return PNG_MAIN_LOCATIONS;
    return PNG_MAIN_LOCATIONS.filter((loc) => loc.toLowerCase().includes(q));
  }, [locationSearch]);

  const buildUrl = (
    overrides: Partial<{
      q: string;
      type: SearchResultTypeFilter;
      category: MarketplaceCategory | 'All';
      location: string;
      sort: DiscoverySortMode;
      page: number;
    }>,
    overridePath?: string
  ) => {
    const targetPath = overridePath ?? basePath;
    const nextQ = overrides.q !== undefined ? overrides.q.trim() : query.trim();
    const nextType = overrides.type !== undefined ? overrides.type : searchType;
    const nextCategory =
      overrides.category !== undefined ? overrides.category : selectedCategory;
    const nextLocation =
      overrides.location !== undefined ? overrides.location : selectedLocation;
    const nextSort = overrides.sort !== undefined ? overrides.sort : sortBy;
    const nextPage = overrides.page !== undefined ? overrides.page : page;

    const params = new URLSearchParams();
    if (nextQ) params.set('q', nextQ);
    if (!lockedCategory && nextQ && nextType !== 'all') params.set('type', nextType);
    if (!lockedCategory && !overridePath && nextCategory !== 'All') {
      params.set('category', nextCategory);
    }
    if (nextLocation && nextLocation !== 'All') params.set('location', nextLocation);
    if (nextSort && nextSort !== 'featured') params.set('sort', nextSort);
    if (nextPage > 1) params.set('page', String(nextPage));

    const qs = params.toString();
    return qs ? `${targetPath}?${qs}` : targetPath;
  };

  const navigateWith = (
    overrides: Partial<{
      q: string;
      type: SearchResultTypeFilter;
      category: MarketplaceCategory | 'All';
      location: string;
      sort: DiscoverySortMode;
      page: number;
    }>,
    overridePath?: string
  ) => {
    router.push(buildUrl(overrides, overridePath));
  };

  const trimmedQuery = query.trim();
  const isSearching = !lockedCategory && trimmedQuery.length > 0 && Boolean(searchResults);
  const matchingStores = searchResults?.stores ?? [];
  const storeTotalCount = searchResults?.storeTotal ?? 0;
  const productTotalCount = searchResults?.productTotal ?? totalProducts;
  const totalSearchResults = storeTotalCount + productTotalCount;

  const showStoresSection =
    isSearching &&
    (searchType === 'all' || searchType === 'stores') &&
    matchingStores.length > 0;
  const showProductsSection =
    !isSearching || ((searchType === 'all' || searchType === 'products') && products.length > 0);

  const quickCategories = useMemo(() => MARKETPLACE_CATEGORIES.slice(0, 8), []);

  const rangeStart = totalProducts === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(totalProducts, page * pageSize);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 1) return [] as number[];
    const pages: number[] = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);
    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    return pages;
  }, [page, totalPages]);

  return (
    <div>
      {/* Unified Search Result-Type Switcher (when searching /products) */}
      {isSearching && (
        <div
          role="tablist"
          aria-label="Filter search results by type"
          className="mt-4 inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
        >
          {(
            [
              {
                id: 'all' as SearchResultTypeFilter,
                label: 'All Results',
                count: totalSearchResults,
              },
              {
                id: 'products' as SearchResultTypeFilter,
                label: 'Products',
                count: productTotalCount,
              },
              {
                id: 'stores' as SearchResultTypeFilter,
                label: 'Stores',
                count: storeTotalCount,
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
                onClick={() => navigateWith({ type: tab.id, page: 1 })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#B91C2B] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-nums text-[11px] ${
                    isActive ? 'text-[#B91C2B]' : 'text-slate-500'
                  }`}
                >
                  ({tab.count})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Within-Category Search Bar (on /category/[slug]) */}
      {lockedCategory && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigateWith({ q: withinQuery, page: 1 });
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={withinQuery}
              onChange={(e) => setWithinQuery(e.target.value)}
              placeholder={`Search inside ${lockedCategory.label}...`}
              aria-label={`Search inside ${lockedCategory.label}`}
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#B91C2B] focus:outline-none"
            />
            {withinQuery && (
              <button
                type="button"
                aria-label="Clear category search"
                onClick={() => {
                  setWithinQuery('');
                  if (query) navigateWith({ q: '', page: 1 });
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#B91C2B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#991522] cursor-pointer"
          >
            Search Category
          </button>
        </form>
      )}

      {/* Compact Single-Row Category Strip + View All Categories (on /products) */}
      {!lockedCategory && (
        <>
          <div className="mt-4 flex items-center gap-2">
            <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-1">
              <Link
                href={buildUrl({ category: 'All', page: 1 })}
                className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  selectedCategory === 'All'
                    ? 'bg-[#B91C2B] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                All Categories
              </Link>
              {quickCategories.map((cat) => {
                const Icon = CATEGORY_ICON_MAP[cat.id];
                const isActive = selectedCategory === cat.id;
                return (
                  <Link
                    key={cat.id}
                    href={`/category/${getCategorySlug(cat.id)}`}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#B91C2B] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{cat.label}</span>
                  </Link>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowAllCategories((prev) => !prev)}
              aria-expanded={showAllCategories}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                showAllCategories
                  ? 'border-[#B91C2B] bg-rose-50 text-[#B91C2B]'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>View All Categories</span>
            </button>
          </div>

          {showAllCategories && (
            <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800">
                  All {CATEGORY_METAS.length} Marketplace Categories
                </p>
                <div className="flex items-center gap-2">
                  <Link
                    href="/categories"
                    className="text-xs font-semibold text-[#B91C2B] hover:underline"
                  >
                    Open Categories Directory
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowAllCategories(false)}
                    aria-label="Close categories panel"
                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Close</span>
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                <Link
                  href="/products"
                  onClick={() => setShowAllCategories(false)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                    selectedCategory === 'All'
                      ? 'border-[#B91C2B] bg-[#B91C2B] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">All Categories</span>
                </Link>
                {CATEGORY_METAS.map((cat) => {
                  const Icon = CATEGORY_ICON_MAP[cat.id];
                  const isActive = selectedCategory === cat.id;
                  return (
                    <Link
                      key={cat.id}
                      href={`/category/${cat.slug}`}
                      onClick={() => setShowAllCategories(false)}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                        isActive
                          ? 'border-[#B91C2B] bg-[#B91C2B] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{cat.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* Filter Bar: Category | Location | Sort */}
      <div ref={locationDropdownRef} className="relative mt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {!lockedCategory && (
              <select
                aria-label="Filter by category"
                value={selectedCategory}
                onChange={(e) =>
                  navigateWith({
                    category: e.target.value as MarketplaceCategory | 'All',
                    page: 1,
                  })
                }
                className="h-9 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-[#B91C2B] focus:outline-none"
              >
                <option value="All">All Categories</option>
                {MARKETPLACE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}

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
                    setLocationSearch('');
                    navigateWith({ location: 'All', page: 1 });
                  }}
                  className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-[#B91C2B] hover:bg-rose-100 cursor-pointer"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) =>
                navigateWith({ sort: e.target.value as DiscoverySortMode, page: 1 })
              }
              className="h-9 shrink-0 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 focus:border-[#B91C2B] focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="trending">Sort: Trending Now</option>
              <option value="newest">Sort: New Arrivals</option>
              <option value="bestsellers">Sort: Best Sellers</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>

          {totalProducts > 0 && (
            <p className="text-xs text-slate-500 tabular-nums">
              Showing {rangeStart}–{rangeEnd} of {totalProducts}{' '}
              {totalProducts === 1 ? 'product' : 'products'}
            </p>
          )}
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
              className="mt-1.5 max-h-60 divide-y divide-slate-100 overflow-y-auto"
            >
              <button
                type="button"
                role="option"
                aria-selected={selectedLocation === 'All'}
                onClick={() => {
                  setLocationSearch('');
                  setLocationMenuOpen(false);
                  navigateWith({ location: 'All', page: 1 });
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
                        setLocationSearch('');
                        setLocationMenuOpen(false);
                        navigateWith({ location: loc, page: 1 });
                      }}
                      className={`flex w-full items-center justify-between px-2.5 py-2 text-left text-xs cursor-pointer ${
                        isSelected
                          ? 'bg-rose-50 font-semibold text-[#B91C2B]'
                          : 'font-normal text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{loc}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Category Seller Storefronts Spotlight (when viewing /category/[slug]) */}
      {lockedCategory && categoryStores.length > 0 && (
        <section className="mt-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold tracking-tight text-slate-900 sm:text-base">
              Verified Stores in {lockedCategory.label} ({categoryStores.length})
            </h2>
            <Link
              href="/stores"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline"
            >
              <span>All Stores</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categoryStores.slice(0, 4).map((store) => (
              <BrandShowcaseCard
                key={store.id}
                store={store}
                categoryIcon={CATEGORY_ICON_MAP[store.category] || Store}
                onVisitStorefront={visitStorefront}
                storeHref={`/store/${encodeURIComponent(store.slug)}`}
              />
            ))}
          </div>
        </section>
      )}

      {/* Search Results / Catalog Results */}
      {isSearching ? (
        !showStoresSection && !showProductsSection ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
            <Search className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-900">
              {searchType === 'stores'
                ? `No matching stores found for "${trimmedQuery}"`
                : searchType === 'products'
                  ? `No matching products found for "${trimmedQuery}"`
                  : `No matching stores or products found for "${trimmedQuery}"`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try another keyword, or clear your category and location filters.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {searchType === 'products' && storeTotalCount > 0 && (
                <button
                  type="button"
                  onClick={() => navigateWith({ type: 'stores', page: 1 })}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  View {storeTotalCount} matching {storeTotalCount === 1 ? 'store' : 'stores'}
                </button>
              )}
              {searchType === 'stores' && productTotalCount > 0 && (
                <button
                  type="button"
                  onClick={() => navigateWith({ type: 'products', page: 1 })}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  View {productTotalCount} matching{' '}
                  {productTotalCount === 1 ? 'product' : 'products'}
                </button>
              )}
              <Link
                href="/products"
                className="rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#991522]"
              >
                Reset Search &amp; Filters
              </Link>
            </div>
            {searchResults?.suggestions && searchResults.suggestions.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500">Try searching:</span>
                {searchResults.suggestions.map((suggestion) => (
                  <Link
                    key={suggestion}
                    href={buildUrl({ q: suggestion, type: 'all', page: 1 })}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-[#B91C2B] hover:text-[#B91C2B]"
                  >
                    {suggestion}
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 space-y-8">
            {showStoresSection && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                    Stores ({storeTotalCount})
                  </h2>
                  {searchType === 'all' && storeTotalCount > matchingStores.length && (
                    <button
                      type="button"
                      onClick={() => navigateWith({ type: 'stores', page: 1 })}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                    >
                      <span>View matching stores</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <div className="mt-3.5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {matchingStores.map((store) => (
                    <BrandShowcaseCard
                      key={store.id}
                      store={store}
                      categoryIcon={CATEGORY_ICON_MAP[store.category] || Store}
                      onVisitStorefront={visitStorefront}
                      storeHref={`/store/${encodeURIComponent(store.slug)}`}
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
                  {products.map((product) => (
                    <MarketplaceProductCard
                      key={product.id}
                      product={product}
                      isSaved={savedProductIds.includes(product.id)}
                      onOpenDetail={openProductDetail}
                      onToggleSave={toggleSaveProduct}
                      onOpenSeller={openSellerProfile}
                      onAddToCart={addToCart}
                      productHref={`/product/${getProductSlug(product)}`}
                      sellerHref={`/store/${encodeURIComponent(product.sellerSlug)}`}
                      onNavigateHref={(href) => router.push(href)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      ) : products.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
          <Search className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            No matching products found
            {lockedCategory ? ` in ${lockedCategory.label}` : ''}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your filters or browsing all active products across PNG.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {lockedCategory && (query || selectedLocation !== 'All') && (
              <Link
                href={`/category/${lockedCategory.slug}`}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Reset Category Filters
              </Link>
            )}
            <Link
              href="/products"
              className="rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#991522]"
            >
              Browse All Products
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
          {products.map((product) => (
            <MarketplaceProductCard
              key={product.id}
              product={product}
              isSaved={savedProductIds.includes(product.id)}
              onOpenDetail={openProductDetail}
              onToggleSave={toggleSaveProduct}
              onOpenSeller={openSellerProfile}
              onAddToCart={addToCart}
              productHref={`/product/${getProductSlug(product)}`}
              sellerHref={`/store/${encodeURIComponent(product.sellerSlug)}`}
              onNavigateHref={(href) => router.push(href)}
            />
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && showProductsSection && (
        <nav
          aria-label="Product catalog pagination"
          className="mt-8 flex flex-wrap items-center justify-center gap-1.5 border-t border-slate-200 pt-6"
        >
          {page > 1 ? (
            <Link
              href={buildUrl({ page: page - 1 })}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Previous</span>
            </Link>
          ) : (
            <span className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-400">
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Previous</span>
            </span>
          )}

          {pageNumbers.map((num) => (
            <Link
              key={num}
              href={buildUrl({ page: num })}
              aria-current={num === page ? 'page' : undefined}
              className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg px-3 text-xs font-semibold tabular-nums transition-colors ${
                num === page
                  ? 'bg-[#B91C2B] text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {num}
            </Link>
          ))}

          {page < totalPages ? (
            <Link
              href={buildUrl({ page: page + 1 })}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : (
            <span className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-400">
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          )}
        </nav>
      )}
    </div>
  );
};
