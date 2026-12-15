'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronUp, Store } from 'lucide-react';
import { CATEGORY_ICON_MAP } from '../../../src/config/categoryIcons.ts';
import { MARKETPLACE_CATEGORIES } from '../../../src/config/themes.ts';
import { CategoryCarouselRow } from '../../../src/components/CategoryCarouselRow.tsx';
import { DiscoverStoreCard } from '../../../src/components/DiscoverStoreCard.tsx';
import { HowBuyingWorksSection } from '../../../src/components/HowBuyingWorksSection.tsx';
import { MarketplaceProductCard } from '../../../src/components/MarketplaceProductCard.tsx';
import { ProductCarouselRow } from '../../../src/components/ProductCarouselRow.tsx';
import { PWAInstallButton } from '../../../src/components/PWAInstallButton.tsx';
import { StoreCarouselRow } from '../../../src/components/StoreCarouselRow.tsx';
import type { Product, SellerTenant } from '../../../src/types/storefront.ts';
import { useMarketplaceShell } from './MarketplaceContext.tsx';

export const HomeCategoriesSection: React.FC = () => {
  const { navigateTab } = useMarketplaceShell();
  const [showAllHomeCategories, setShowAllHomeCategories] = useState(false);

  const homeCategoryRow1 = useMemo(() => MARKETPLACE_CATEGORIES.slice(0, 13), []);
  const homeCategoryRow2 = useMemo(() => MARKETPLACE_CATEGORIES.slice(13), []);

  return (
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
          <Link
            href="/search"
            className="text-xs font-semibold text-[#B91C2B] hover:underline"
          >
            View All Products
          </Link>
        </div>
      </div>

      {showAllHomeCategories ? (
        <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-8">
          {MARKETPLACE_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICON_MAP[cat.id];
            return (
              <Link
                key={cat.id}
                href={`/search?category=${encodeURIComponent(cat.id)}`}
                className="flex h-full min-h-[92px] flex-col items-center justify-start rounded-xl border border-slate-200 bg-slate-50 px-1.5 py-2.5 text-center text-slate-800 transition-colors hover:border-slate-300 hover:bg-white sm:p-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#B91C2B]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="mt-2 line-clamp-2 text-[10px] font-semibold leading-tight sm:text-xs">
                  {cat.label}
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 space-y-2.5 sm:space-y-3">
          <CategoryCarouselRow
            categories={homeCategoryRow1}
            direction="left"
            speedPxPerSec={36}
            selectedCategory="All"
            categoryIconMap={CATEGORY_ICON_MAP}
            onSelectCategory={(cat) => navigateTab('search', { category: cat })}
            ariaLabel="Shop by category row 1"
          />
          <CategoryCarouselRow
            categories={homeCategoryRow2}
            direction="right"
            speedPxPerSec={36}
            selectedCategory="All"
            categoryIconMap={CATEGORY_ICON_MAP}
            onSelectCategory={(cat) => navigateTab('search', { category: cat })}
            ariaLabel="Shop by category row 2"
          />
        </div>
      )}
    </section>
  );
};

interface HomeProductCarouselBandProps {
  products: Product[];
  direction: 'left' | 'right';
  ariaLabel: string;
  speedPxPerSec?: number;
}

export const HomeProductCarouselBand: React.FC<HomeProductCarouselBandProps> = ({
  products,
  direction,
  ariaLabel,
  speedPxPerSec = 30,
}) => {
  const { savedProductIds, openProductDetail, toggleSaveProduct, openSellerProfile, addToCart } =
    useMarketplaceShell();

  return (
    <ProductCarouselRow
      products={products}
      direction={direction}
      speedPxPerSec={speedPxPerSec}
      ariaLabel={ariaLabel}
      renderCard={(product) => (
        <MarketplaceProductCard
          key={product.id}
          product={product}
          isSaved={savedProductIds.includes(product.id)}
          onOpenDetail={openProductDetail}
          onToggleSave={toggleSaveProduct}
          onOpenSeller={openSellerProfile}
          onAddToCart={addToCart}
        />
      )}
    />
  );
};

interface HomeDiscoverStoresSectionProps {
  tenants: SellerTenant[];
}

export const HomeDiscoverStoresSection: React.FC<HomeDiscoverStoresSectionProps> = ({
  tenants,
}) => {
  const { visitStorefront } = useMarketplaceShell();

  if (tenants.length === 0) {
    return (
      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
        No active seller storefronts are published right now.
      </div>
    );
  }

  return (
    <div className="mt-4">
      <StoreCarouselRow
        stores={tenants}
        direction="right"
        speedPxPerSec={56}
        ariaLabel="Discover stores"
        renderStoreCard={(tenant) => (
          <DiscoverStoreCard
            key={tenant.id}
            tenant={tenant}
            categoryIcon={CATEGORY_ICON_MAP[tenant.category] || Store}
            onVisitStorefront={visitStorefront}
          />
        )}
      />
    </div>
  );
};

export const HomeBuyingWorksBridge: React.FC = () => <HowBuyingWorksSection />;

export const HomePwaInstallBridge: React.FC = () => (
  <PWAInstallButton storefrontName="KinaMall" />
);
