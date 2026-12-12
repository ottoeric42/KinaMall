import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { FONT_PAIR_OPTIONS, formatKina, THEME_PRESETS } from '../config/themes.ts';
import type {
  ContentPage,
  Product,
  SellerTenant,
  StorefrontConfig,
} from '../types/storefront.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface StorefrontRendererProps {
  tenant: SellerTenant;
  config: StorefrontConfig;
  products: Product[];
  cartCount: number;
  onAddToCart: (product: Product) => void;
  onOpenCart: () => void;
  onBackToMarketplace?: () => void;
  onOpenStudio?: () => void;
  activePageSlug?: string | null;
  onSelectPage?: (pageSlug: string | null) => void;
  isPreviewMode?: boolean;
  previewDevice?: 'desktop' | 'mobile';
}

function isColorDark(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.48;
}

export const StorefrontRenderer: React.FC<StorefrontRendererProps> = ({
  tenant,
  config,
  products,
  cartCount,
  onAddToCart,
  onOpenCart,
  onBackToMarketplace,
  onOpenStudio,
  activePageSlug,
  onSelectPage,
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
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    if (activePageSlug === undefined) return;
    if (!activePageSlug) {
      setActivePage(null);
      return;
    }
    const found = config.contentPages.find((p) => p.slug === activePageSlug && p.visible) || null;
    setActivePage(found);
  }, [activePageSlug, config.contentPages]);

  const fontPair = FONT_PAIR_OPTIONS[config.fontPair] || FONT_PAIR_OPTIONS['jakarta-dm'];
  const preset = THEME_PRESETS[config.themeId] || THEME_PRESETS['standard-kinamall'];
  const isDark = isColorDark(config.colors.background);
  const borderCol = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.1)';
  const mutedText = isDark ? 'rgba(248,250,252,0.68)' : 'rgba(15,23,42,0.62)';

  const categories = useMemo(() => {
    const cats = Array.from(new Set(products.map((p) => p.category)));
    return ['All', ...cats];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const catMatch = selectedCategory === 'All' || p.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const qMatch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [products, selectedCategory, searchQuery]);

  const activeHostLabel =
    tenant.customDomain.domain && tenant.customDomain.status === 'verified'
      ? tenant.customDomain.domain
      : `${tenant.slug}.kinamall.com`;

  const handleNavClick = (target: string) => {
    if (target.startsWith('/page/')) {
      const pageSlug = target.replace('/page/', '');
      const found = config.contentPages.find((p) => p.slug === pageSlug && p.visible);
      if (found) {
        setActivePage(found);
        if (!isPreviewMode && onSelectPage) {
          onSelectPage(found.slug);
        }
      }
      return;
    }
    setActivePage(null);
    if (!isPreviewMode && onSelectPage) {
      onSelectPage(null);
    }
    if (!isPreviewMode && target.startsWith('#')) {
      const el = document.querySelector(target);
      el?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const productGridCols =
    previewDevice === 'mobile'
      ? 'grid-cols-1'
      : config.productLayout === 'editorial-2'
        ? 'grid-cols-1 md:grid-cols-2'
        : config.productLayout === 'compact-4'
          ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
          : config.productLayout === 'catalog-list'
            ? 'grid-cols-1'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  const renderSection = (key: StorefrontConfig['sections'][number]['key']) => {
    switch (key) {
      case 'hero':
        return (
          <section key="hero" className="mx-auto max-w-6xl px-6 py-10 md:py-14">
            {config.hero.layout === 'full-bleed' ? (
              <div
                className="relative overflow-hidden rounded-2xl"
                style={{ border: `1px solid ${borderCol}`, minHeight: previewDevice === 'mobile' ? '340px' : '420px' }}
              >
                {config.hero.bannerImageUrl && !heroImgFailed ? (
                  <img
                    src={config.hero.bannerImageUrl}
                    alt={tenant.name}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(135deg, ${config.colors.primary}, ${config.colors.accent})`,
                    }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/20" />
                <div className="relative z-10 flex h-full min-h-[360px] flex-col justify-end p-8 md:p-12">
                  <p className="text-xs font-medium tracking-wide text-white/80">
                    {tenant.category} · {activeHostLabel}
                  </p>
                  <h1
                    className="mt-2 max-w-2xl text-3xl font-bold tracking-tight text-white md:text-5xl"
                    style={{ fontFamily: fontPair.displayFont }}
                  >
                    {config.hero.headline}
                  </h1>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 md:text-base">
                    {config.hero.subheadline}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleNavClick('#catalogue')}
                      style={{ backgroundColor: config.colors.accent }}
                      className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {config.hero.ctaLabel}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            ) : config.hero.layout === 'minimal' ? (
              <div
                className="rounded-2xl p-8 md:p-12"
                style={{
                  backgroundColor: config.colors.surface,
                  border: `1px solid ${borderCol}`,
                }}
              >
                <p className="text-xs font-medium" style={{ color: mutedText }}>
                  {tenant.category} · {activeHostLabel}
                </p>
                <h1
                  className="mt-3 max-w-3xl text-3xl font-bold tracking-tight md:text-5xl"
                  style={{ fontFamily: fontPair.displayFont }}
                >
                  {config.hero.headline}
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-relaxed" style={{ color: mutedText }}>
                  {config.hero.subheadline}
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => handleNavClick('#catalogue')}
                    style={{ backgroundColor: config.colors.accent }}
                    className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {config.hero.ctaLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="text-xs" style={{ color: mutedText }}>
                    {tenant.businessInfo.fulfillmentNote}
                  </span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
                <div
                  className="flex flex-col justify-between rounded-2xl p-8 md:p-10 lg:col-span-6"
                  style={{
                    backgroundColor: config.colors.surface,
                    border: `1px solid ${borderCol}`,
                  }}
                >
                  <div>
                    <p className="text-xs font-medium" style={{ color: mutedText }}>
                      {tenant.category} · {activeHostLabel}
                    </p>
                    <h1
                      className="mt-3 text-3xl font-bold tracking-tight md:text-4xl lg:text-[42px] lg:leading-[1.12]"
                      style={{ fontFamily: fontPair.displayFont }}
                    >
                      {config.hero.headline}
                    </h1>
                    <p className="mt-4 text-sm leading-relaxed md:text-base" style={{ color: mutedText }}>
                      {config.hero.subheadline}
                    </p>
                  </div>
                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => handleNavClick('#catalogue')}
                      style={{ backgroundColor: config.colors.accent }}
                      className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {config.hero.ctaLabel}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="text-xs" style={{ color: mutedText }}>
                      {products.length} products available
                    </span>
                  </div>
                </div>
                <div
                  className="overflow-hidden rounded-2xl lg:col-span-6"
                  style={{
                    border: `1px solid ${borderCol}`,
                    minHeight: '300px',
                  }}
                >
                  {config.hero.bannerImageUrl && !heroImgFailed ? (
                    <img
                      src={config.hero.bannerImageUrl}
                      alt={`${tenant.name} showcase`}
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full min-h-[300px] items-center justify-center p-8"
                      style={{
                        background: `linear-gradient(135deg, ${config.colors.surface}, ${config.colors.accent}22)`,
                      }}
                    >
                      <span
                        className="text-2xl font-semibold"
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

      case 'category_spotlight':
        return (
          <section
            key="category_spotlight"
            id="categories"
            className="mx-auto max-w-6xl px-6 pb-4"
          >
            <div
              className="flex flex-col justify-between gap-4 rounded-xl p-4 sm:flex-row sm:items-center"
              style={{
                backgroundColor: config.colors.surface,
                border: `1px solid ${borderCol}`,
              }}
            >
              <div className="flex flex-wrap items-center gap-1.5">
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
                          : { color: config.colors.text }
                      }
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? '' : 'hover:opacity-75'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
                  style={{ color: mutedText }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${tenant.name}...`}
                  aria-label={`Search ${tenant.name} products`}
                  style={{
                    backgroundColor: config.colors.background,
                    border: `1px solid ${borderCol}`,
                    color: config.colors.text,
                  }}
                  className="w-full rounded-lg py-1.5 pl-8 pr-3 text-xs placeholder:opacity-60"
                />
              </div>
            </div>
          </section>
        );

      case 'featured_products':
        return (
          <section key="featured_products" id="catalogue" className="mx-auto max-w-6xl px-6 py-8">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2
                  className="text-2xl font-semibold tracking-tight"
                  style={{ fontFamily: fontPair.displayFont }}
                >
                  Store Catalogue
                </h2>
                <p className="mt-1 text-xs" style={{ color: mutedText }}>
                  {filteredProducts.length} items · Direct fulfillment from {tenant.name}
                </p>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div
                className="rounded-xl p-10 text-center"
                style={{
                  backgroundColor: config.colors.surface,
                  border: `1px solid ${borderCol}`,
                }}
              >
                <p className="text-sm font-medium">No matching products found in {tenant.name}.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('All');
                    setSearchQuery('');
                  }}
                  style={{ backgroundColor: config.colors.accent }}
                  className="mt-4 rounded-lg px-4 py-2 text-xs font-medium text-white cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : config.productLayout === 'catalog-list' ? (
              <div className="space-y-3">
                {filteredProducts.map((product) => (
                  <article
                    key={product.id}
                    className="group flex flex-col justify-between gap-4 rounded-xl p-4 sm:flex-row sm:items-center"
                    style={{
                      backgroundColor: config.colors.surface,
                      border: `1px solid ${borderCol}`,
                    }}
                  >
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        className="h-20 w-24 shrink-0 overflow-hidden rounded-lg text-left cursor-pointer"
                      >
                        <ProductVisual
                          product={product}
                          isDarkSurface={isDark}
                          className="h-full w-full"
                        />
                      </button>
                      <div>
                        <p className="text-xs" style={{ color: mutedText }}>
                          {product.category} · {product.sku}
                        </p>
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="mt-0.5 text-left text-base font-semibold hover:underline cursor-pointer"
                        >
                          {product.title}
                        </button>
                        <p className="mt-1 line-clamp-1 text-xs" style={{ color: mutedText }}>
                          {product.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <span className="tabular-nums text-base font-semibold">
                        {formatKina(product.price)}
                      </span>
                      <button
                        type="button"
                        disabled={product.stock === 0}
                        onClick={() => onAddToCart(product)}
                        style={{ backgroundColor: config.colors.accent }}
                        className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        Add to Bag
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className={`grid gap-6 ${productGridCols}`}>
                {filteredProducts.map((product) => (
                  <article
                    key={product.id}
                    className="group flex flex-col overflow-hidden rounded-xl transition-transform duration-200 hover:-translate-y-0.5"
                    style={{
                      backgroundColor: config.colors.surface,
                      border: `1px solid ${borderCol}`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className={`w-full overflow-hidden text-left cursor-pointer ${
                        config.productLayout === 'editorial-2' ? 'aspect-[4/3]' : 'aspect-[4/3]'
                      }`}
                    >
                      <ProductVisual
                        product={product}
                        isDarkSurface={isDark}
                        className="h-full w-full"
                      />
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <p className="text-xs" style={{ color: mutedText }}>
                          {product.category} · {product.unitLabel || product.sku}
                        </p>
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="mt-1 text-left text-base font-semibold leading-snug hover:underline cursor-pointer"
                        >
                          {product.title}
                        </button>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed" style={{ color: mutedText }}>
                          {product.description}
                        </p>
                      </div>

                      <div
                        className="mt-4 flex items-center justify-between gap-3 pt-4"
                        style={{ borderTop: `1px solid ${borderCol}` }}
                      >
                        <div>
                          <span className="tabular-nums text-base font-semibold">
                            {formatKina(product.price)}
                          </span>
                          <span className="ml-2 text-xs" style={{ color: mutedText }}>
                            {product.stock > 0 ? `${product.stock} in stock` : 'Sold out'}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={product.stock === 0}
                          onClick={() => onAddToCart(product)}
                          style={{ backgroundColor: config.colors.accent }}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Add
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        );

      case 'brand_story':
        return (
          <section key="brand_story" id="story" className="mx-auto max-w-6xl px-6 py-8">
            <div
              className="grid grid-cols-1 gap-8 rounded-2xl p-8 md:grid-cols-12 md:p-10"
              style={{
                backgroundColor: config.colors.surface,
                border: `1px solid ${borderCol}`,
              }}
            >
              <div className="md:col-span-7">
                <p className="text-xs font-medium" style={{ color: mutedText }}>
                  Brand Story · {preset.name}
                </p>
                <h2
                  className="mt-2 text-2xl font-semibold tracking-tight md:text-3xl"
                  style={{ fontFamily: fontPair.displayFont }}
                >
                  {config.storyTitle}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed md:text-base" style={{ color: mutedText }}>
                  {config.storyBody}
                </p>
              </div>
              <div
                className="flex flex-col justify-between rounded-xl p-6 md:col-span-5"
                style={{
                  backgroundColor: config.colors.background,
                  border: `1px solid ${borderCol}`,
                }}
              >
                <div className="space-y-2">
                  <p className="text-xs font-medium" style={{ color: mutedText }}>
                    Storefront Pages
                  </p>
                  <div className="flex flex-col gap-2">
                    {config.contentPages
                      .filter((p) => p.visible)
                      .map((page) => (
                        <button
                          key={page.id}
                          type="button"
                          onClick={() => setActivePage(page)}
                          className="flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-opacity hover:opacity-75 cursor-pointer"
                          style={{ border: `1px solid ${borderCol}` }}
                        >
                          <span>{page.title}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ))}
                  </div>
                </div>
                <p className="mt-4 text-xs" style={{ color: mutedText }}>
                  Protected by unified KinaMall checkout &amp; order tracking.
                </p>
              </div>
            </div>
          </section>
        );

      case 'business_info':
        return (
          <section key="business_info" id="business-info" className="mx-auto max-w-6xl px-6 py-8">
            <div
              className="rounded-2xl p-8"
              style={{
                backgroundColor: config.colors.surface,
                border: `1px solid ${borderCol}`,
              }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <h2
                    className="text-xl font-semibold"
                    style={{ fontFamily: fontPair.displayFont }}
                  >
                    Business &amp; Fulfillment Information
                  </h2>
                  <p className="mt-1 text-xs" style={{ color: mutedText }}>
                    {tenant.businessInfo.fulfillmentNote}
                  </p>
                </div>
                <span className="font-mono text-xs" style={{ color: mutedText }}>
                  {activeHostLabel}
                </span>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div
                  className="rounded-xl p-4"
                  style={{ backgroundColor: config.colors.background, border: `1px solid ${borderCol}` }}
                >
                  <div className="flex items-center gap-2 text-xs" style={{ color: mutedText }}>
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Location</span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium">{tenant.businessInfo.address}</p>
                </div>
                <div
                  className="rounded-xl p-4"
                  style={{ backgroundColor: config.colors.background, border: `1px solid ${borderCol}` }}
                >
                  <div className="flex items-center gap-2 text-xs" style={{ color: mutedText }}>
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Business Hours</span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium">{tenant.businessInfo.hours}</p>
                </div>
                <div
                  className="rounded-xl p-4"
                  style={{ backgroundColor: config.colors.background, border: `1px solid ${borderCol}` }}
                >
                  <div className="flex items-center gap-2 text-xs" style={{ color: mutedText }}>
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Contact Email</span>
                  </div>
                  <p className="mt-1.5 truncate text-sm font-medium">{tenant.businessInfo.email}</p>
                </div>
                <div
                  className="rounded-xl p-4"
                  style={{ backgroundColor: config.colors.background, border: `1px solid ${borderCol}` }}
                >
                  <div className="flex items-center gap-2 text-xs" style={{ color: mutedText }}>
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Phone</span>
                  </div>
                  <p className="mt-1.5 tabular-nums text-sm font-medium">{tenant.businessInfo.phone}</p>
                </div>
              </div>
            </div>
          </section>
        );
    }
  };

  return (
    <div
      style={{
        backgroundColor: config.colors.background,
        color: config.colors.text,
        fontFamily: fontPair.bodyFont,
      }}
      className="min-h-full transition-colors duration-200"
    >
      {/* Slim announcement bar (<= 40px) */}
      {config.announcementText && (
        <div
          style={{
            backgroundColor: config.colors.primary,
            color: isColorDark(config.colors.primary) ? '#FFFFFF' : '#0F172A',
          }}
          className="px-4 py-2 text-center text-xs font-medium"
        >
          {config.announcementText}
        </div>
      )}

      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header
        style={{
          backgroundColor: config.colors.background,
          borderBottom: `1px solid ${borderCol}`,
        }}
        className="sticky top-0 z-30"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActivePage(null)}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {config.logoImageUrl ? (
              <img
                src={config.logoImageUrl}
                alt={tenant.name}
                referrerPolicy="no-referrer"
                className="h-7 w-7 rounded-md object-cover"
              />
            ) : (
              <span
                style={{ backgroundColor: config.colors.accent }}
                className="flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold text-white"
              >
                {config.brandMarkText}
              </span>
            )}
            <span
              className="text-lg font-bold tracking-tight"
              style={{ fontFamily: fontPair.displayFont }}
            >
              {tenant.name}
            </span>
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          {previewDevice !== 'mobile' && (
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
              {config.navigation
                .filter((n) => n.visible)
                .slice(0, 5)
                .map((nav) => (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => handleNavClick(nav.target)}
                    style={{ color: mutedText }}
                    className="transition-colors hover:opacity-100 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {nav.label}
                  </button>
                ))}
            </nav>
          )}

          {/* Zone 3: 1 Primary Action (Cart / Bag) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              style={{ backgroundColor: config.colors.accent }}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bag</span>
              <span className="tabular-nums">({cartCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content: either custom Content Page or configured Homepage Sections */}
      {activePage ? (
        <main className="mx-auto max-w-4xl px-6 py-12">
          <button
            type="button"
            onClick={() => {
              setActivePage(null);
              if (!isPreviewMode && onSelectPage) {
                onSelectPage(null);
              }
            }}
            className="text-xs font-medium hover:underline cursor-pointer"
            style={{ color: config.colors.accent }}
          >
            Back to {tenant.name} Storefront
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
            className="mt-6 rounded-2xl p-8 text-sm leading-relaxed md:text-base"
            style={{
              backgroundColor: config.colors.surface,
              border: `1px solid ${borderCol}`,
            }}
          >
            {activePage.body}
          </div>
        </main>
      ) : (
        <main>
          {config.sections
            .filter((s) => s.visible)
            .map((section) => renderSection(section.key))}
        </main>
      )}

      {/* Storefront Footer */}
      <footer
        className="mt-8"
        style={{
          borderTop: `1px solid ${borderCol}`,
          backgroundColor: config.colors.surface,
        }}
      >
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-8 md:flex-row md:items-center">
          <div>
            <p className="text-sm font-semibold">{tenant.name}</p>
            <p className="mt-1 text-xs" style={{ color: mutedText }}>
              {activeHostLabel} · Powered by KinaMall Shared Commerce Infrastructure
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isPreviewMode && <PWAInstallButton storefrontName={tenant.name} accentColor={config.colors.accent} />}
            {onOpenStudio && (
              <button
                type="button"
                onClick={onOpenStudio}
                style={{ border: `1px solid ${borderCol}` }}
                className="rounded-lg px-3.5 py-2 text-xs font-medium transition-opacity hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Customize Storefront
              </button>
            )}
            {onBackToMarketplace && (
              <button
                type="button"
                onClick={onBackToMarketplace}
                className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                style={{ color: config.colors.accent }}
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                KinaMall Marketplace
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Product Detail Modal (Contiguous Purchase Module) */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-title"
        >
          <div
            className="grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-2xl shadow-2xl md:grid-cols-12"
            style={{
              backgroundColor: config.colors.background,
              color: config.colors.text,
              border: `1px solid ${borderCol}`,
            }}
          >
            <div className="md:col-span-6">
              <ProductVisual
                product={selectedProduct}
                isDarkSurface={isDark}
                className="h-64 w-full md:h-full md:min-h-[360px]"
              />
            </div>
            <div className="flex flex-col justify-between p-6 md:col-span-6 md:p-8">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <p className="text-xs" style={{ color: mutedText }}>
                    {selectedProduct.category} · {selectedProduct.sku}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    aria-label="Close product details"
                    className="rounded-lg p-1.5 hover:opacity-75 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <h2
                  id="pdp-title"
                  className="mt-2 text-2xl font-bold"
                  style={{ fontFamily: fontPair.displayFont }}
                >
                  {selectedProduct.title}
                </h2>
                <p className="mt-2 tabular-nums text-xl font-semibold">
                  {formatKina(selectedProduct.price)}
                </p>
                <p className="mt-3 text-sm leading-relaxed" style={{ color: mutedText }}>
                  {selectedProduct.description}
                </p>

                <div className="mt-5 space-y-2 pt-4" style={{ borderTop: `1px solid ${borderCol}` }}>
                  {selectedProduct.specs.map((spec) => (
                    <div key={spec.label} className="flex items-center justify-between text-xs">
                      <span style={{ color: mutedText }}>{spec.label}</span>
                      <span className="font-medium">{spec.value}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: mutedText }}>Availability</span>
                    <span className="font-medium">
                      {selectedProduct.stock > 0 ? `${selectedProduct.stock} ready to ship` : 'Out of stock'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  disabled={selectedProduct.stock === 0}
                  onClick={() => {
                    onAddToCart(selectedProduct);
                    setSelectedProduct(null);
                  }}
                  style={{ backgroundColor: config.colors.accent }}
                  className="flex-1 rounded-lg py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40 cursor-pointer"
                >
                  Add to Bag — {formatKina(selectedProduct.price)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
