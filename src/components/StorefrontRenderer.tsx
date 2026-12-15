import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Layers,
  Mail,
  MapPin,
  PackageCheck,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import { FONT_PAIR_OPTIONS, formatKina, THEME_PRESETS } from '../config/themes.ts';
import { normalizePublicAssetUrl } from '../lib/storeVisuals.ts';
import type { ContentPage, Product, SellerTenant, StorefrontConfig } from '../types/storefront.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface StorefrontRendererProps {
  tenant: SellerTenant;
  config: StorefrontConfig;
  products: Product[];
  cartCount: number;
  onAddToCart: (product: Product) => void;
  onOpenCart: () => void;
  onOpenStudio?: () => void;
  activePageSlug?: string | null;
  onSelectPage?: (pageSlug: string | null) => void;
  getProductHref?: (product: Product) => string;
  onNavigateHref?: (href: string) => void;
  onTrackEngagement?: (productId: string, type: 'view' | 'click') => void;
  isPreviewMode?: boolean;
  previewDevice?: 'desktop' | 'mobile';
}

function isColorDark(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45;
}

export const StorefrontRenderer: React.FC<StorefrontRendererProps> = ({
  tenant,
  config,
  products,
  cartCount,
  onAddToCart,
  onOpenCart,
  onOpenStudio,
  activePageSlug,
  onSelectPage,
  getProductHref,
  onNavigateHref,
  onTrackEngagement,
  isPreviewMode = false,
  previewDevice = 'desktop',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activePage, setActivePage] = useState<ContentPage | null>(() => {
    if (!activePageSlug) return null;
    return config.contentPages.find((p) => p.slug === activePageSlug && p.visible) || null;
  });
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  const normalizedLogoUrl = normalizePublicAssetUrl(config.logoImageUrl);
  const normalizedHeroBannerUrl = normalizePublicAssetUrl(config.hero.bannerImageUrl);

  const preset = THEME_PRESETS[config.themeId] || THEME_PRESETS['standard-kinamall'];
  const fontPair = FONT_PAIR_OPTIONS[config.fontPair] || FONT_PAIR_OPTIONS['jakarta-dm'];
  const darkSurface = isColorDark(config.colors.background) || preset.isDark;
  const borderSubtle = darkSurface ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.10)';
  const mutedText = darkSurface ? 'rgba(248,250,252,0.72)' : 'rgba(15,23,42,0.65)';

  useEffect(() => {
    setHeroImgError(false);
  }, [normalizedHeroBannerUrl]);

  useEffect(() => {
    if (activePageSlug === undefined) return;
    if (!activePageSlug) {
      setActivePage(null);
      return;
    }
    const found = config.contentPages.find((p) => p.slug === activePageSlug && p.visible) || null;
    setActivePage(found);
  }, [activePageSlug, config.contentPages]);

  const categories = useMemo(() => {
    const cats = new Set(products.map((p) => p.category || p.marketplaceCategory));
    return ['All', ...Array.from(cats)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const cat = p.category || p.marketplaceCategory;
      if (selectedCategory !== 'All' && cat !== selectedCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          cat.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, selectedCategory, searchQuery]);

  const handleNavClick = (target: string) => {
    if (target.startsWith('/page/')) {
      const slug = target.replace('/page/', '');
      const page = config.contentPages.find((p) => p.slug === slug && p.visible);
      if (page) {
        setActivePage(page);
        if (!isPreviewMode && onSelectPage) {
          onSelectPage(page.slug);
        }
        return;
      }
    }
    setActivePage(null);
    if (!isPreviewMode && onSelectPage) {
      onSelectPage(null);
    }
    if (!isPreviewMode && target.startsWith('#')) {
      const el = document.getElementById(target.slice(1));
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const gridColsClass =
    previewDevice === 'mobile'
      ? 'grid-cols-1'
      : config.productLayout === 'editorial-2'
        ? 'grid-cols-1 md:grid-cols-2'
        : config.productLayout === 'compact-4'
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
          : config.productLayout === 'catalog-list'
            ? 'grid-cols-1'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  const activeHostLabel =
    tenant.customDomain.domain && tenant.customDomain.status === 'verified'
      ? tenant.customDomain.domain
      : `${tenant.slug}.kinamall.com`;

  return (
    <div
      style={{
        backgroundColor: config.colors.background,
        color: config.colors.text,
        fontFamily: fontPair.bodyFont,
      }}
      className="min-h-screen transition-colors duration-200"
    >
      {/* Top Announcement Bar */}
      {config.announcementText && (
        <div
          style={{ backgroundColor: config.colors.accent, color: '#FFFFFF' }}
          className="px-4 py-2 text-center text-xs font-medium tracking-wide"
        >
          {config.announcementText}
        </div>
      )}

      {/* Storefront Header (Dedicated Tenant Identity) */}
      <header
        style={{
          backgroundColor: config.colors.surface,
          borderBottom: `1px solid ${borderSubtle}`,
        }}
        className="sticky top-0 z-30 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => {
              setActivePage(null);
              if (!isPreviewMode && onSelectPage) onSelectPage(null);
            }}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            {normalizedLogoUrl ? (
              <img
                src={normalizedLogoUrl}
                alt={tenant.name}
                width={36}
                height={36}
                decoding="async"
                referrerPolicy="no-referrer"
                className="h-9 w-9 shrink-0 rounded-lg object-cover border"
                style={{ borderColor: borderSubtle }}
              />
            ) : (
              <span
                style={{ backgroundColor: config.colors.accent, color: '#FFFFFF' }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold tracking-wider"
              >
                {config.brandMarkText}
              </span>
            )}
            <div className="min-w-0">
              <span
                className="block truncate text-base font-bold tracking-tight"
                style={{ fontFamily: fontPair.displayFont, color: config.colors.text }}
              >
                {tenant.name}
              </span>
              <span className="block truncate text-xs" style={{ color: mutedText }}>
                {config.tagline}
              </span>
            </div>
          </button>

          {previewDevice !== 'mobile' && (
            <nav aria-label="Storefront navigation" className="hidden md:flex items-center gap-6">
              {config.navigation
                .filter((n) => n.visible)
                .map((nav) => (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => handleNavClick(nav.target)}
                    style={{ color: config.colors.text }}
                    className="text-sm font-medium opacity-80 transition-opacity hover:opacity-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {nav.label}
                  </button>
                ))}
            </nav>
          )}

          <div className="flex items-center gap-2.5 shrink-0">
            {previewDevice !== 'mobile' && (
              <div className="relative hidden sm:block">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${tenant.name}...`}
                  aria-label={`Search ${tenant.name}`}
                  style={{
                    backgroundColor: config.colors.background,
                    border: `1px solid ${borderSubtle}`,
                    color: config.colors.text,
                  }}
                  className="w-44 rounded-lg py-1.5 pl-8 pr-3 text-xs outline-none placeholder:opacity-60 lg:w-52"
                />
              </div>
            )}

            <button
              type="button"
              onClick={onOpenCart}
              style={{
                backgroundColor: config.colors.accent,
                color: '#FFFFFF',
              }}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bag</span>
              <span className="tabular-nums rounded-full bg-white/20 px-1.5 py-0.5 text-[11px] font-bold">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Responsive Mobile Store Navigation */}
        {config.navigation.some((n) => n.visible) && (
          <nav
            aria-label="Mobile storefront navigation"
            className={`mx-auto flex max-w-7xl items-center gap-4 overflow-x-auto px-4 pb-2.5 text-xs ${
              previewDevice === 'mobile' ? '' : 'md:hidden'
            }`}
            style={{ borderTop: `1px solid ${borderSubtle}` }}
          >
            {config.navigation
              .filter((n) => n.visible)
              .map((nav) => (
                <button
                  key={`mob-${nav.id}`}
                  type="button"
                  onClick={() => handleNavClick(nav.target)}
                  style={{ color: config.colors.text }}
                  className="pt-2 font-medium opacity-80 transition-opacity hover:opacity-100 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {nav.label}
                </button>
              ))}
          </nav>
        )}
      </header>

      {/* Active Content Page OR Main Homepage */}
      {activePage ? (
        <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 md:py-14">
          <button
            type="button"
            onClick={() => {
              setActivePage(null);
              if (!isPreviewMode && onSelectPage) onSelectPage(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium opacity-75 hover:opacity-100 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to {tenant.name}</span>
          </button>

          <h1
            className="mt-4 text-3xl font-bold tracking-tight md:text-4xl"
            style={{ fontFamily: fontPair.displayFont }}
          >
            {activePage.title}
          </h1>
          {activePage.subtitle && (
            <p className="mt-2 text-base" style={{ color: mutedText }}>
              {activePage.subtitle}
            </p>
          )}
          <div
            className="mt-6 rounded-2xl p-6 text-sm leading-relaxed md:text-base whitespace-pre-line"
            style={{
              backgroundColor: config.colors.surface,
              border: `1px solid ${borderSubtle}`,
            }}
          >
            {activePage.body}
          </div>
        </main>
      ) : (
        <main>
          {config.sections
            .filter((s) => s.visible)
            .map((section) => {
              if (section.key === 'hero') {
                return (
                  <section key="hero" className="mx-auto max-w-7xl px-4 pt-6 pb-8 sm:px-6 md:pt-8 md:pb-12">
                    {config.hero.layout === 'full-bleed' ? (
                      <div
                        className="relative overflow-hidden rounded-2xl min-h-[340px] md:min-h-[420px]"
                        style={{ border: `1px solid ${borderSubtle}` }}
                      >
                        {!heroImgError && normalizedHeroBannerUrl && (
                          <img
                            src={normalizedHeroBannerUrl}
                            alt={config.hero.headline}
                            loading="eager"
                            fetchPriority="high"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() => setHeroImgError(true)}
                            className="absolute inset-0 h-full w-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/20" />
                        <div className="relative z-10 flex min-h-[340px] md:min-h-[420px] flex-col justify-end p-6 sm:p-10 md:p-12">
                          <p className="text-xs font-medium text-white/80">
                            {tenant.category} · {tenant.location}
                          </p>
                          <h1
                            className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-4xl md:text-5xl md:leading-[1.1]"
                            style={{ fontFamily: fontPair.displayFont }}
                          >
                            {config.hero.headline}
                          </h1>
                          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 md:text-base">
                            {config.hero.subheadline}
                          </p>
                          <div className="mt-6">
                            <button
                              type="button"
                              onClick={() => handleNavClick('#catalogue')}
                              style={{ backgroundColor: config.colors.accent, color: '#FFFFFF' }}
                              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                            >
                              <span>{config.hero.ctaLabel}</span>
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : config.hero.layout === 'minimal' ? (
                      <div
                        className="rounded-2xl p-8 sm:p-12"
                        style={{
                          backgroundColor: config.colors.surface,
                          border: `1px solid ${borderSubtle}`,
                        }}
                      >
                        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: config.colors.accent }}>
                          {tenant.category} · {tenant.location}
                        </p>
                        <h1
                          className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl"
                          style={{ fontFamily: fontPair.displayFont }}
                        >
                          {config.hero.headline}
                        </h1>
                        <p className="mt-3 max-w-2xl text-sm leading-relaxed md:text-base" style={{ color: mutedText }}>
                          {config.hero.subheadline}
                        </p>
                        <div className="mt-6">
                          <button
                            type="button"
                            onClick={() => handleNavClick('#catalogue')}
                            style={{ backgroundColor: config.colors.accent, color: '#FFFFFF' }}
                            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer"
                          >
                            <span>{config.hero.ctaLabel}</span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="grid grid-cols-1 overflow-hidden rounded-2xl lg:grid-cols-12"
                        style={{
                          backgroundColor: config.colors.surface,
                          border: `1px solid ${borderSubtle}`,
                        }}
                      >
                        <div className="flex flex-col justify-between p-6 sm:p-10 lg:col-span-6">
                          <div>
                            <p className="text-xs font-semibold" style={{ color: config.colors.accent }}>
                              {tenant.category} · {tenant.location}
                            </p>
                            <h1
                              className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl lg:leading-[1.12]"
                              style={{ fontFamily: fontPair.displayFont }}
                            >
                              {config.hero.headline}
                            </h1>
                            <p className="mt-3 text-sm leading-relaxed md:text-base" style={{ color: mutedText }}>
                              {config.hero.subheadline}
                            </p>
                          </div>

                          <div className="mt-6 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleNavClick('#catalogue')}
                              style={{ backgroundColor: config.colors.accent, color: '#FFFFFF' }}
                              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                            >
                              <span>{config.hero.ctaLabel}</span>
                              <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <span className="text-xs tabular-nums" style={{ color: mutedText }}>
                              {products.length} {products.length === 1 ? 'product' : 'products'} in store
                            </span>
                          </div>
                        </div>

                        <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto min-h-[220px] lg:col-span-6 lg:min-h-[340px]">
                          {!heroImgError && normalizedHeroBannerUrl ? (
                            <img
                              src={normalizedHeroBannerUrl}
                              alt={config.hero.headline}
                              width={1200}
                              height={750}
                              loading="eager"
                              fetchPriority="high"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={() => setHeroImgError(true)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div
                              className="flex h-full min-h-[240px] items-center justify-center p-8 text-center"
                              style={{ backgroundColor: config.colors.background }}
                            >
                              <span
                                className="text-2xl font-bold"
                                style={{ fontFamily: fontPair.displayFont }}
                              >
                                {tenant.name}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </section>
                );
              }

              if (section.key === 'featured_products') {
                return (
                  <section
                    key="featured_products"
                    id="catalogue"
                    className="mx-auto max-w-7xl px-4 py-8 sm:px-6"
                  >
                    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                      <div>
                        <h2
                          className="text-2xl font-bold tracking-tight"
                          style={{ fontFamily: fontPair.displayFont }}
                        >
                          {section.title}
                        </h2>
                        <p className="mt-1 text-xs" style={{ color: mutedText }}>
                          Curated products stocked directly by {tenant.name}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {categories.map((cat) => {
                          const active = selectedCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setSelectedCategory(cat)}
                              style={
                                active
                                  ? { backgroundColor: config.colors.accent, color: '#FFFFFF' }
                                  : {
                                      backgroundColor: config.colors.surface,
                                      border: `1px solid ${borderSubtle}`,
                                      color: config.colors.text,
                                    }
                              }
                              className="rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
                            >
                              {cat}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Mobile / Compact Store Product Search */}
                    <div className={`mb-5 ${previewDevice === 'mobile' ? '' : 'sm:hidden'}`}>
                      <div className="relative">
                        <Search
                          className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={`Search ${tenant.name}...`}
                          aria-label={`Search ${tenant.name} catalogue`}
                          style={{
                            backgroundColor: config.colors.surface,
                            border: `1px solid ${borderSubtle}`,
                            color: config.colors.text,
                          }}
                          className="w-full rounded-lg py-2.5 pl-9 pr-9 text-xs outline-none placeholder:opacity-60"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="Clear store search"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {filteredProducts.length === 0 ? (
                      <div
                        className="rounded-2xl p-10 text-center text-sm"
                        style={{
                          backgroundColor: config.colors.surface,
                          border: `1px solid ${borderSubtle}`,
                          color: mutedText,
                        }}
                      >
                        <p>No products match your filter.</p>
                        {(searchQuery || selectedCategory !== 'All') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('');
                              setSelectedCategory('All');
                            }}
                            style={{ backgroundColor: config.colors.accent, color: '#FFFFFF' }}
                            className="mt-4 inline-flex items-center rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                          >
                            Reset Store Filters
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className={`grid gap-5 ${gridColsClass}`}>
                        {filteredProducts.map((product) => {
                          const isRow = config.productLayout === 'catalog-list';
                          const productHref = getProductHref ? getProductHref(product) : undefined;
                          const handleProductLinkClick = (
                            e: React.MouseEvent<HTMLAnchorElement>
                          ) => {
                            if (
                              !productHref ||
                              !onNavigateHref ||
                              e.metaKey ||
                              e.ctrlKey ||
                              e.shiftKey ||
                              e.altKey ||
                              e.button !== 0
                            ) {
                              return;
                            }
                            e.preventDefault();
                            onNavigateHref(productHref);
                          };

                          return (
                            <article
                              key={product.id}
                              className={`group overflow-hidden rounded-xl transition-transform duration-200 hover:-translate-y-0.5 ${
                                isRow ? 'flex flex-col sm:flex-row' : 'flex flex-col'
                              }`}
                              style={{
                                backgroundColor: config.colors.surface,
                                border: `1px solid ${borderSubtle}`,
                              }}
                            >
                              {productHref ? (
                                <a
                                  href={productHref}
                                  onClick={handleProductLinkClick}
                                  aria-label={product.title}
                                  className={`block overflow-hidden text-left ${
                                    isRow ? 'sm:w-56 shrink-0 aspect-[4/3]' : 'w-full aspect-[4/3]'
                                  }`}
                                >
                                  <ProductVisual
                                    product={product}
                                    isDarkSurface={darkSurface}
                                    className="h-full w-full"
                                  />
                                </a>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setSelectedProduct(product)}
                                  className={`block overflow-hidden text-left cursor-pointer ${
                                    isRow ? 'sm:w-56 shrink-0 aspect-[4/3]' : 'w-full aspect-[4/3]'
                                  }`}
                                >
                                  <ProductVisual
                                    product={product}
                                    isDarkSurface={darkSurface}
                                    className="h-full w-full"
                                  />
                                </button>
                              )}

                              <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                                <div>
                                  <p className="text-xs font-medium" style={{ color: mutedText }}>
                                    {product.category || product.marketplaceCategory}
                                    {product.unitLabel ? ` · ${product.unitLabel}` : ''}
                                  </p>
                                  {productHref ? (
                                    <a
                                      href={productHref}
                                      onClick={handleProductLinkClick}
                                      className="mt-1 block text-left text-base font-semibold hover:underline line-clamp-2"
                                      style={{ fontFamily: fontPair.displayFont, color: config.colors.text }}
                                    >
                                      {product.title}
                                    </a>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedProduct(product)}
                                      className="mt-1 text-left text-base font-semibold hover:underline line-clamp-2 cursor-pointer"
                                      style={{ fontFamily: fontPair.displayFont, color: config.colors.text }}
                                    >
                                      {product.title}
                                    </button>
                                  )}
                                  {isRow && (
                                    <p className="mt-1.5 text-xs line-clamp-2" style={{ color: mutedText }}>
                                      {product.description}
                                    </p>
                                  )}
                                </div>

                                <div
                                  className="mt-4 flex items-center justify-between gap-3 pt-3"
                                  style={{ borderTop: `1px solid ${borderSubtle}` }}
                                >
                                  <div>
                                    <span className="block tabular-nums text-base font-bold">
                                      {formatKina(product.price)}
                                    </span>
                                    <span className="text-[11px]" style={{ color: mutedText }}>
                                      {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={product.stock === 0}
                                    onClick={() => {
                                      onTrackEngagement?.(product.id, 'click');
                                      onAddToCart(product);
                                    }}
                                    style={{ backgroundColor: config.colors.accent, color: '#FFFFFF' }}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-40 whitespace-nowrap cursor-pointer"
                                  >
                                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{product.stock > 0 ? 'Add to Bag' : 'Sold Out'}</span>
                                  </button>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              }

              if (section.key === 'category_spotlight') {
                return (
                  <section
                    key="category_spotlight"
                    id="categories"
                    className="mx-auto max-w-7xl px-4 py-8 sm:px-6"
                  >
                    <h2
                      className="text-2xl font-bold tracking-tight"
                      style={{ fontFamily: fontPair.displayFont }}
                    >
                      {section.title}
                    </h2>
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {categories
                        .filter((c) => c !== 'All')
                        .map((cat) => {
                          const count = products.filter(
                            (p) => (p.category || p.marketplaceCategory) === cat
                          ).length;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setSelectedCategory(cat);
                                handleNavClick('#catalogue');
                              }}
                              style={{
                                backgroundColor: config.colors.surface,
                                border: `1px solid ${borderSubtle}`,
                              }}
                              className="rounded-xl p-4 text-left transition-opacity hover:opacity-85 cursor-pointer"
                            >
                              <p className="text-sm font-semibold">{cat}</p>
                              <p className="mt-1 tabular-nums text-xs" style={{ color: mutedText }}>
                                {count} {count === 1 ? 'item' : 'items'}
                              </p>
                            </button>
                          );
                        })}
                    </div>
                  </section>
                );
              }

              if (section.key === 'brand_story') {
                return (
                  <section key="brand_story" id="story" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
                    <div
                      className="rounded-2xl p-6 sm:p-8 md:p-10"
                      style={{
                        backgroundColor: config.colors.surface,
                        border: `1px solid ${borderSubtle}`,
                      }}
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: config.colors.accent }}>
                        Brand Story
                      </p>
                      <h2
                        className="mt-2 text-2xl font-bold tracking-tight"
                        style={{ fontFamily: fontPair.displayFont }}
                      >
                        {config.storyTitle}
                      </h2>
                      <p className="mt-3 max-w-3xl text-sm leading-relaxed md:text-base" style={{ color: mutedText }}>
                        {config.storyBody}
                      </p>

                      {(tenant.businessInfo.returnsPolicy ||
                        tenant.businessInfo.shippingPolicy ||
                        tenant.businessInfo.warrantyPolicy) && (
                        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3 pt-5" style={{ borderTop: `1px solid ${borderSubtle}` }}>
                          {tenant.businessInfo.shippingPolicy && (
                            <div>
                              <p className="text-xs font-bold">Shipping &amp; Delivery</p>
                              <p className="mt-1 text-xs leading-relaxed" style={{ color: mutedText }}>
                                {tenant.businessInfo.shippingPolicy}
                              </p>
                            </div>
                          )}
                          {tenant.businessInfo.returnsPolicy && (
                            <div>
                              <p className="text-xs font-bold">Returns &amp; Refunds</p>
                              <p className="mt-1 text-xs leading-relaxed" style={{ color: mutedText }}>
                                {tenant.businessInfo.returnsPolicy}
                              </p>
                            </div>
                          )}
                          {tenant.businessInfo.warrantyPolicy && (
                            <div>
                              <p className="text-xs font-bold">Warranty</p>
                              <p className="mt-1 text-xs leading-relaxed" style={{ color: mutedText }}>
                                {tenant.businessInfo.warrantyPolicy}
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </section>
                );
              }

              if (section.key === 'business_info') {
                return (
                  <section key="business_info" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
                    <div
                      className="rounded-2xl p-6 sm:p-8"
                      style={{
                        backgroundColor: config.colors.surface,
                        border: `1px solid ${borderSubtle}`,
                      }}
                    >
                      <h2
                        className="text-xl font-bold tracking-tight"
                        style={{ fontFamily: fontPair.displayFont }}
                      >
                        {section.title}
                      </h2>
                      {tenant.businessInfo.fulfillmentNote && (
                        <p className="mt-1 text-xs" style={{ color: mutedText }}>
                          {tenant.businessInfo.fulfillmentNote}
                        </p>
                      )}
                      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                        {tenant.businessInfo.address && (
                          <div className="flex items-start gap-2.5">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: config.colors.accent }} />
                            <div>
                              <p className="font-semibold">Address</p>
                              <p style={{ color: mutedText }}>{tenant.businessInfo.address}</p>
                            </div>
                          </div>
                        )}
                        {tenant.businessInfo.hours && (
                          <div className="flex items-start gap-2.5">
                            <Clock className="mt-0.5 h-4 w-4 shrink-0" style={{ color: config.colors.accent }} />
                            <div>
                              <p className="font-semibold">Hours</p>
                              <p style={{ color: mutedText }}>{tenant.businessInfo.hours}</p>
                            </div>
                          </div>
                        )}
                        {tenant.businessInfo.phone && (
                          <div className="flex items-start gap-2.5">
                            <Phone className="mt-0.5 h-4 w-4 shrink-0" style={{ color: config.colors.accent }} />
                            <div>
                              <p className="font-semibold">Phone</p>
                              <p style={{ color: mutedText }}>{tenant.businessInfo.phone}</p>
                            </div>
                          </div>
                        )}
                        {tenant.businessInfo.email && (
                          <div className="flex items-start gap-2.5">
                            <Mail className="mt-0.5 h-4 w-4 shrink-0" style={{ color: config.colors.accent }} />
                            <div>
                              <p className="font-semibold">Email</p>
                              <p style={{ color: mutedText }}>{tenant.businessInfo.email}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                );
              }

              return null;
            })}
        </main>
      )}

      {/* Storefront Footer */}
      <footer
        className="mt-10"
        style={{
          borderTop: `1px solid ${borderSubtle}`,
          backgroundColor: config.colors.surface,
        }}
      >
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-6 text-xs sm:flex-row sm:items-center sm:px-6">
          <div className="space-y-1">
            <p className="font-semibold">
              {tenant.name} · <span className="font-mono opacity-75">{activeHostLabel}</span>
            </p>
            <p style={{ color: mutedText }}>{tenant.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {!isPreviewMode && (
              <PWAInstallButton storefrontName={tenant.name} accentColor={config.colors.accent} />
            )}
            {onOpenStudio && !isPreviewMode && (
              <button
                type="button"
                onClick={onOpenStudio}
                className="underline opacity-75 hover:opacity-100 cursor-pointer"
              >
                Open Store Builder
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-2xl shadow-2xl md:grid-cols-2"
            style={{
              backgroundColor: config.colors.surface,
              color: config.colors.text,
              border: `1px solid ${borderSubtle}`,
            }}
          >
            <div className="aspect-square md:aspect-auto">
              <ProductVisual
                product={selectedProduct}
                isDarkSurface={darkSurface}
                className="h-full w-full min-h-[260px]"
              />
            </div>

            <div className="flex flex-col justify-between p-6">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-medium" style={{ color: mutedText }}>
                    {selectedProduct.category} · {selectedProduct.sku}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    aria-label="Close product details"
                    className="rounded-lg p-1 hover:opacity-70 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <h3
                  className="mt-2 text-xl font-bold"
                  style={{ fontFamily: fontPair.displayFont }}
                >
                  {selectedProduct.title}
                </h3>

                <div className="mt-2 flex items-baseline gap-3">
                  <span className="tabular-nums text-xl font-bold">
                    {formatKina(selectedProduct.price)}
                  </span>
                  <span className="text-xs" style={{ color: mutedText }}>
                    {selectedProduct.stock > 0
                      ? `${selectedProduct.stock} in stock`
                      : 'Out of stock'}
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed" style={{ color: mutedText }}>
                  {selectedProduct.description}
                </p>

                {selectedProduct.specs.length > 0 && (
                  <div className="mt-4 space-y-2 pt-3" style={{ borderTop: `1px solid ${borderSubtle}` }}>
                    {selectedProduct.specs.map((spec) => (
                      <div key={spec.label} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5" style={{ color: mutedText }}>
                          <Layers className="h-3 w-3" aria-hidden="true" />
                          <span>{spec.label}</span>
                        </span>
                        <span className="font-semibold">{spec.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                {tenant.businessInfo.fulfillmentNote && (
                  <div
                    className="mt-4 flex items-start gap-2 rounded-lg p-3 text-xs"
                    style={{ backgroundColor: config.colors.background, color: mutedText }}
                  >
                    <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: config.colors.accent }} />
                    <span>{tenant.businessInfo.fulfillmentNote}</span>
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center gap-3 pt-4" style={{ borderTop: `1px solid ${borderSubtle}` }}>
                <PackageCheck className="h-4 w-4 shrink-0" style={{ color: config.colors.accent }} />
                <button
                  type="button"
                  disabled={selectedProduct.stock === 0}
                  onClick={() => {
                    onAddToCart(selectedProduct);
                    setSelectedProduct(null);
                  }}
                  style={{ backgroundColor: config.colors.accent, color: '#FFFFFF' }}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>{selectedProduct.stock > 0 ? 'Add to Bag' : 'Out of Stock'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
