'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MapPin, Search, Store, X } from 'lucide-react';
import { BrandShowcaseCard } from '../../../../src/components/BrandShowcaseCard.tsx';
import { CATEGORY_ICON_MAP } from '../../../../src/config/categoryIcons.ts';
import { MARKETPLACE_CATEGORIES, PNG_MAIN_LOCATIONS } from '../../../../src/config/themes.ts';
import type { MarketplaceCategory, PublicDiscoverStore } from '../../../../src/types/storefront.ts';
import { useMarketplaceShell } from '../MarketplaceContext.tsx';

interface StoresDirectoryClientProps {
  stores: PublicDiscoverStore[];
  initialQuery: string;
  initialCategory: MarketplaceCategory | 'All';
  initialLocation: string;
}

export const StoresDirectoryClient: React.FC<StoresDirectoryClientProps> = ({
  stores,
  initialQuery,
  initialCategory,
  initialLocation,
}) => {
  const router = useRouter();
  const { visitStorefront } = useMarketplaceShell();

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<MarketplaceCategory | 'All'>(
    initialCategory
  );
  const [selectedLocation, setSelectedLocation] = useState<string>(initialLocation || 'All');

  const navigateWithFilters = (next: {
    q?: string;
    category?: MarketplaceCategory | 'All';
    location?: string;
  }) => {
    const q = (next.q ?? queryInput).trim();
    const cat = next.category ?? selectedCategory;
    const loc = (next.location ?? selectedLocation).trim();

    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (cat && cat !== 'All') params.set('category', cat);
    if (loc && loc !== 'All') params.set('location', loc);

    const qs = params.toString();
    router.push(qs ? `/stores?${qs}` : '/stores');
  };

  const hasActiveFilters = Boolean(
    queryInput.trim() || selectedCategory !== 'All' || (selectedLocation && selectedLocation !== 'All')
  );

  const visibleStores = useMemo(() => {
    const q = queryInput.trim().toLowerCase();
    return stores.filter((store) => {
      if (
        selectedCategory !== 'All' &&
        store.category.toLowerCase() !== selectedCategory.toLowerCase()
      ) {
        return false;
      }
      if (
        selectedLocation !== 'All' &&
        !store.location.toLowerCase().includes(selectedLocation.toLowerCase())
      ) {
        return false;
      }
      if (q) {
        const hay = `${store.name} ${store.slug} ${store.category} ${store.location} ${store.description} ${store.tagline}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stores, queryInput, selectedCategory, selectedLocation]);

  return (
    <div className="mt-6">
      {/* Compact filter bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigateWithFilters({ q: queryInput });
        }}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:p-4"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Filter stores by brand, specialty, or city..."
            aria-label="Filter stores"
            className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#B91C2B] focus:outline-none sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter stores by category"
            value={selectedCategory}
            onChange={(e) => {
              const value = (e.target.value || 'All') as MarketplaceCategory | 'All';
              setSelectedCategory(value);
              navigateWithFilters({ category: value });
            }}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-[#B91C2B] focus:outline-none"
          >
            <option value="All">All Categories</option>
            {MARKETPLACE_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>

          <div className="relative flex items-center">
            <MapPin
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            <select
              aria-label="Filter stores by location"
              value={selectedLocation}
              onChange={(e) => {
                const value = e.target.value || 'All';
                setSelectedLocation(value);
                navigateWithFilters({ location: value });
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs font-medium text-slate-800 focus:border-[#B91C2B] focus:outline-none"
            >
              <option value="All">All PNG Locations</option>
              {PNG_MAIN_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setQueryInput('');
                setSelectedCategory('All');
                setSelectedLocation('All');
                router.push('/stores');
              }}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </form>

      {visibleStores.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
          <Store className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            No matching active stores found
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try clearing your filters or launch your own independent storefront on KinaMall.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setQueryInput('');
                  setSelectedCategory('All');
                  setSelectedLocation('All');
                  router.push('/stores');
                }}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                Show All Stores
              </button>
            )}
            <Link
              href="/seller/store-setup"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#B91C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991522]"
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              <span>Register Your Store</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {visibleStores.map((store) => (
            <BrandShowcaseCard
              key={store.id}
              store={store}
              categoryIcon={CATEGORY_ICON_MAP[store.category] || Store}
              storeHref={`/store/${encodeURIComponent(store.slug)}`}
              onVisitStorefront={visitStorefront}
            />
          ))}
        </div>
      )}
    </div>
  );
};
