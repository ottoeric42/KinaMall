import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Car,
  Globe,
  Home,
  LayoutGrid,
  MapPin,
  Paintbrush,
  Plus,
  Search,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sprout,
  Star,
  Store,
  Wrench,
  X,
} from 'lucide-react';
import { formatKina, MARKETPLACE_CATEGORIES, PLAN_ENTITLEMENTS, THEME_PRESETS } from '../config/themes.ts';
import type { MarketplaceCategory, Product, SellerTenant } from '../types/storefront.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import type { MarketplaceSectionTab } from './MarketplaceHeader.tsx';

interface MarketplaceHomeProps {
  mode: 'home' | 'search' | 'stores';
  tenants: SellerTenant[];
  products: Product[];
  searchQuery: string;
  selectedCategory: MarketplaceCategory | 'All';
  savedProductIds: string[];
  onSelectCategory: (cat: MarketplaceCategory | 'All') => void;
  onSearchChange: (q: string) => void;
  onNavigateTab: (tab: MarketplaceSectionTab) => void;
  onVisitStorefront: (slug: string) => void;
  onOpenStudio: (slug: string) => void;
  onOpenOnboarding: () => void;
  onAddToCart: (product: Product) => void;
  onToggleSaveProduct: (productId: string) => void;
  onResolveHost: (hostInput: string) => Promise<string | null>;
}

const CATEGORY_ICON_MAP: Record<MarketplaceCategory, React.FC<{ className?: string }>> = {
  Fashion: Shirt,
  Electronics: Smartphone,
  Home: Home,
  Groceries: ShoppingBasket,
  Vehicles: Car,
  Agriculture: Sprout,
  Services: Wrench,
  More: LayoutGrid,
};

export const MarketplaceHome: React.FC<MarketplaceHomeProps> = ({
  mode,
  tenants,
  products,
  searchQuery,
  selectedCategory,
  savedProductIds,
  onSelectCategory,
  onSearchChange,
  onNavigateTab,
  onVisitStorefront,
  onOpenStudio,
  onOpenOnboarding,
  onAddToCart,
  onToggleSaveProduct,
  onResolveHost,
}) => {
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [selectedSellerFilter, setSelectedSellerFilter] = useState<string>('All');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedSellerProfile, setSelectedSellerProfile] = useState<SellerTenant | null>(null);
  const [hostInput, setHostInput] = useState('kora-atelier.kinamall.com');
  const [resolveFeedback, setResolveFeedback] = useState<string | null>(null);

  const activeTenants = useMemo(
    () => tenants.filter((t) => t.status === 'active'),
    [tenants]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (p.moderationStatus !== 'approved') return false;
      const catMatch = selectedCategory === 'All' || p.marketplaceCategory === selectedCategory;
      const sellerMatch =
        selectedSellerFilter === 'All' || p.sellerSlug === selectedSellerFilter;
      const qMatch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.sellerName.toLowerCase().includes(q) ||
        p.marketplaceCategory.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return catMatch && sellerMatch && qMatch;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [products, selectedCategory, selectedSellerFilter, searchQuery, sortBy]);

  const featuredProducts = useMemo(() => {
    const base = filteredProducts.filter((p) => p.featured);
    return base.length >= 4 ? base : filteredProducts;
  }, [filteredProducts]);

  const handleHostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResolveFeedback(null);
    const err = await onResolveHost(hostInput);
    if (err) setResolveFeedback(err);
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
            onClick={() => setSelectedProduct(product)}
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
                  if (found) setSelectedSellerProfile(found);
                }}
                className="truncate font-medium text-[#B91C2B] hover:underline cursor-pointer"
              >
                {product.sellerName}
              </button>
              <span className="shrink-0">{product.marketplaceCategory}</span>
            </div>

            <button
              type="button"
              onClick={() => setSelectedProduct(product)}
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
          {/* Hero Showcase Banner */}
          <section className="border-b border-slate-100 bg-slate-50">
            <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-6 px-4 py-6 md:grid-cols-12 md:px-6 md:py-10">
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 md:col-span-6 md:p-8">
                <div>
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/assets/aistudio/133f538b-e12b-4b2c-92de-dc3bdbe7d20c_d52d9f98.png"
                      alt="KinaMall official logo"
                      className="h-11 w-11 md:h-12 md:w-12 shrink-0 rounded-xl object-contain"
                    />
                    <div>
                      <p className="text-xs font-bold tracking-tight text-slate-900">KinaMall PNG</p>
                      <p className="text-xs font-semibold tracking-wide text-[#B91C2B]">
                        Buy • Sell • Support PNG
                      </p>
                    </div>
                  </div>
                  <h1
                    className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl md:text-4xl"
                    style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                  >
                    Papua New Guinea&apos;s Marketplace &amp; Independent Storefronts
                  </h1>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Shop trusted local merchants in Port Moresby, Lae, Goroka, and nationwide — or launch your own{' '}
                    <span className="font-mono text-slate-900">{'{seller-slug}'}.kinamall.com</span>{' '}
                    storefront in seconds.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('search')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#B91C2B] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#991522] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Shop Marketplace
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenOnboarding}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Store className="h-4 w-4 text-[#B91C2B]" aria-hidden="true" />
                    Open Seller Store
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white md:col-span-6">
                <img
                  src="/src/assets/images/png_marketplace_banner_red_1796658273026.jpg"
                  alt="Papua New Guinea independent merchant products on KinaMall"
                  referrerPolicy="no-referrer"
                  className="h-full min-h-[220px] w-full object-cover md:min-h-[300px]"
                />
              </div>
            </div>
          </section>

          {/* Shop by Category — Exact 8 Initial Categories */}
          <section className="mx-auto max-w-7xl px-4 py-8 md:px-6">
            <div className="flex items-baseline justify-between gap-4">
              <h2
                className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                Shop by Category
              </h2>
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

            <div className="mt-4 grid grid-cols-4 gap-2.5 sm:gap-3 lg:grid-cols-8">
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
                    className={`flex min-h-[84px] flex-col items-center justify-center rounded-xl border p-3 text-center transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-white'
                    }`}
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                        isSelected ? 'bg-[#B91C2B] text-white' : 'bg-white text-[#B91C2B] border border-slate-200'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="mt-2 text-xs font-semibold leading-tight">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Featured Products — Two-Column Grid on Mobile */}
          <section className="mx-auto max-w-7xl px-4 py-4 md:px-6 md:py-8">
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
                onClick={() => onNavigateTab('search')}
                className="text-xs font-semibold text-[#B91C2B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore All ({products.filter((p) => p.moderationStatus === 'approved').length})
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
              {featuredProducts.slice(0, 8).map(renderProductCard)}
            </div>
          </section>

          {/* Independent Seller Storefronts Strip */}
          <section className="mx-auto max-w-7xl px-4 py-8 md:px-6">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 md:p-8">
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <h2
                    className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
                    style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                  >
                    Independent Seller Storefronts
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 md:text-sm">
                    Visit dedicated seller storefronts at{' '}
                    <span className="font-mono text-slate-900">{'{seller-slug}'}.kinamall.com</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('stores')}
                  className="text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                >
                  Browse All {activeTenants.length} Stores
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {activeTenants.slice(0, 4).map((tenant) => (
                  <div
                    key={tenant.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <span
                          style={{ backgroundColor: tenant.publishedConfig.colors.accent }}
                          className="flex h-10 w-10 items-center justify-center rounded-lg text-xs font-bold text-white shrink-0"
                        >
                          {tenant.publishedConfig.brandMarkText}
                        </span>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-slate-900">{tenant.name}</h3>
                          <p className="truncate font-mono text-[11px] text-slate-500">
                            {tenant.slug}.kinamall.com
                          </p>
                        </div>
                      </div>
                      <p className="mt-3 text-xs text-slate-600 line-clamp-2">
                        {tenant.publishedConfig.tagline}
                      </p>
                      <p className="mt-2 text-[11px] text-slate-500">
                        {tenant.category} · {tenant.location}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onVisitStorefront(tenant.slug)}
                      className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
                    >
                      Visit Storefront
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* =================================================================== */}
      {/* VIEW 2: PRODUCT DISCOVERY, CATEGORIES & SEARCH RESULTS              */}
      {/* =================================================================== */}
      {mode === 'search' && (
        <section className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold text-[#B91C2B]">Marketplace Discovery</p>
              <h1
                className="mt-1 text-2xl font-bold tracking-tight text-slate-900"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                {selectedCategory === 'All' ? 'All Products' : selectedCategory}
                {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                {filteredProducts.length} verified listings across KinaMall PNG
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filter by seller store"
                value={selectedSellerFilter}
                onChange={(e) => setSelectedSellerFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
              >
                <option value="All">All Sellers</option>
                {activeTenants.map((t) => (
                  <option key={t.id} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
              >
                <option value="featured">Sort: Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>
          </div>

          {/* 8-Category Filter Bar */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectCategory('All')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                selectedCategory === 'All'
                  ? 'bg-[#B91C2B] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Categories
            </button>
            {MARKETPLACE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-[#B91C2B] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-10 text-center">
              <Search className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-900">No matching products found</p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your category filter or search query.
              </p>
              <button
                type="button"
                onClick={() => {
                  onSelectCategory('All');
                  onSearchChange('');
                  setSelectedSellerFilter('All');
                }}
                className="mt-4 rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-medium text-white cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
              {filteredProducts.map(renderProductCard)}
            </div>
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* VIEW 3: STORES DIRECTORY & SUBDOMAIN ROUTING                        */}
      {/* =================================================================== */}
      {mode === 'stores' && (
        <section className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-8">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold text-[#B91C2B]">PNG Storefront Directory</p>
              <h1
                className="mt-1 text-2xl font-bold tracking-tight text-slate-900"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                Independent Seller Storefronts
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Every merchant operates a dedicated storefront at{' '}
                <span className="font-mono text-slate-900">{'{seller-slug}'}.kinamall.com</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="inline-flex items-center gap-2 rounded-lg bg-[#B91C2B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#991522] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              Register New Storefront
            </button>
          </div>

          {/* Live Subdomain / Custom Domain Resolution Strip */}
          <form
            onSubmit={handleHostSubmit}
            className="mt-5 flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:flex-row md:items-center"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <Globe className="h-4 w-4 text-[#B91C2B] shrink-0" aria-hidden="true" />
              <span>Resolve incoming subdomain or custom domain:</span>
            </div>
            <div className="flex flex-1 gap-2 md:max-w-lg">
              <input
                type="text"
                value={hostInput}
                onChange={(e) => setHostInput(e.target.value)}
                placeholder="kora-atelier.kinamall.com or shop.voltlab.audio"
                aria-label="Subdomain or custom domain"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Resolve &amp; Open
              </button>
            </div>
          </form>
          {resolveFeedback && (
            <p role="alert" className="mt-2 text-xs font-medium text-[#B91C2B]">
              {resolveFeedback}
            </p>
          )}

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {activeTenants.map((tenant) => {
              const theme = THEME_PRESETS[tenant.publishedConfig.themeId];
              const plan = PLAN_ENTITLEMENTS[tenant.plan];
              const storeProducts = products.filter(
                (p) => p.sellerId === tenant.id && p.moderationStatus === 'approved'
              );
              return (
                <article
                  key={tenant.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <span
                          style={{ backgroundColor: tenant.publishedConfig.colors.accent }}
                          className="flex h-11 w-11 items-center justify-center rounded-xl text-xs font-bold text-white shrink-0"
                        >
                          {tenant.publishedConfig.brandMarkText}
                        </span>
                        <div>
                          <h2 className="text-base font-bold text-slate-900">{tenant.name}</h2>
                          <p className="font-mono text-xs text-slate-500">
                            {tenant.slug}.kinamall.com
                            {tenant.customDomain.domain && tenant.customDomain.status === 'verified'
                              ? ` · ${tenant.customDomain.domain}`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <span className="tabular-nums text-xs font-semibold text-slate-700">
                        {storeProducts.length} items
                      </span>
                    </div>

                    <p className="mt-4 text-sm text-slate-600">{tenant.publishedConfig.tagline}</p>

                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {tenant.location}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{tenant.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{theme?.name || 'Standard'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{plan.name}</span>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => onVisitStorefront(tenant.slug)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#991522] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Visit Storefront
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSellerProfile(tenant)}
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Seller Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenStudio(tenant.slug)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
                      Store Builder
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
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
                      setSelectedProduct(null);
                      onVisitStorefront(slug);
                    }}
                    className="text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                  >
                    {selectedProduct.sellerName} ({selectedProduct.sellerSlug}.kinamall.com)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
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
                    setSelectedProduct(null);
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
                KinaMall <span className="font-normal text-slate-500">· Buy • Sell • Support PNG</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Multi-vendor PNG marketplace &amp; independent seller storefront platform.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('seller')}
              className="text-xs font-medium text-slate-700 hover:text-[#B91C2B] cursor-pointer"
            >
              Seller Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('builder')}
              className="text-xs font-medium text-slate-700 hover:text-[#B91C2B] cursor-pointer"
            >
              Store Builder
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('admin')}
              className="text-xs font-medium text-slate-700 hover:text-[#B91C2B] cursor-pointer"
            >
              Platform Admin
            </button>
            <PWAInstallButton storefrontName="KinaMall" />
          </div>
        </div>
      </footer>
    </div>
  );
};
