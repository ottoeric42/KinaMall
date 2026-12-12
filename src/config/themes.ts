import type {
  FontPairId,
  MarketplaceCategory,
  PlanEntitlements,
  ProductLayoutMode,
  StorefrontConfig,
  SubscriptionPlan,
  ThemeId,
} from '../types/storefront.ts';

export const KINAMALL_BRAND_RED = '#B91C2B';

export const MARKETPLACE_CATEGORIES: Array<{
  id: MarketplaceCategory;
  label: string;
  subtitle: string;
}> = [
  { id: 'Fashion & Clothing', label: 'Fashion & Clothing', subtitle: 'Apparel, bilums & footwear' },
  { id: 'Electronics & Technology', label: 'Electronics & Technology', subtitle: 'Phones, audio & computing' },
  { id: 'Home & Living', label: 'Home & Living', subtitle: 'Decor, kitchen & bedding' },
  { id: 'Groceries & Food', label: 'Groceries & Food', subtitle: 'Fresh pantry & bakery' },
  { id: 'Vehicles & Automotive', label: 'Vehicles & Automotive', subtitle: 'Parts, tyres & 4WD gear' },
  { id: 'Agriculture & Farming', label: 'Agriculture & Farming', subtitle: 'Coffee, cacao & farm inputs' },
  { id: 'Beauty & Personal Care', label: 'Beauty & Personal Care', subtitle: 'Skincare, hair & grooming' },
  { id: 'Health & Wellness', label: 'Health & Wellness', subtitle: 'Supplements & medical care' },
  { id: 'Sports & Outdoors', label: 'Sports & Outdoors', subtitle: 'Fitness, camping & team gear' },
  { id: 'Baby, Kids & Toys', label: 'Baby, Kids & Toys', subtitle: 'Nursery, clothing & play' },
  { id: 'Books, Education & Stationery', label: 'Books, Education & Stationery', subtitle: 'Textbooks, school & paper' },
  { id: 'Building & Construction', label: 'Building & Construction', subtitle: 'Timber, roofing & cement' },
  { id: 'Industrial & Mining', label: 'Industrial & Mining', subtitle: 'Safety PPE & site equipment' },
  { id: 'Hardware & Tools', label: 'Hardware & Tools', subtitle: 'Power tools & fasteners' },
  { id: 'Furniture & Office Supplies', label: 'Furniture & Office Supplies', subtitle: 'Desks, seating & filing' },
  { id: 'Marine & Fishing', label: 'Marine & Fishing', subtitle: 'Outboards, tackle & boat gear' },
  { id: 'Arts, Crafts & Culture', label: 'Arts, Crafts & Culture', subtitle: 'Carvings, weaving & PNG art' },
  { id: 'Pets & Animals', label: 'Pets & Animals', subtitle: 'Pet nutrition & animal care' },
  { id: 'Travel & Tourism', label: 'Travel & Tourism', subtitle: 'Luggage, tours & stays' },
  { id: 'Property & Real Estate', label: 'Property & Real Estate', subtitle: 'Rentals, land & commercial' },
  { id: 'Business & Commercial Supplies', label: 'Business & Commercial Supplies', subtitle: 'POS, packaging & wholesale' },
  { id: 'Energy & Renewable Solutions', label: 'Energy & Renewable Solutions', subtitle: 'Solar panels, inverters & backup' },
  { id: 'Entertainment & Music', label: 'Entertainment & Music', subtitle: 'Instruments, media & events' },
  { id: 'Gifts & Special Occasions', label: 'Gifts & Special Occasions', subtitle: 'Hampers, flowers & keepsakes' },
  { id: 'Services', label: 'Services', subtitle: 'Repairs, print & logistics' },
];

const MARKETPLACE_CATEGORY_SET = new Set<string>(MARKETPLACE_CATEGORIES.map((c) => c.id));

const LEGACY_CATEGORY_MAP: Record<string, MarketplaceCategory> = {
  fashion: 'Fashion & Clothing',
  'fashion & apparel': 'Fashion & Clothing',
  electronics: 'Electronics & Technology',
  home: 'Home & Living',
  ceramics: 'Home & Living',
  workspace: 'Furniture & Office Supplies',
  groceries: 'Groceries & Food',
  vehicles: 'Vehicles & Automotive',
  agriculture: 'Agriculture & Farming',
  services: 'Services',
  more: 'Gifts & Special Occasions',
};

export function normalizeMarketplaceCategory(
  raw?: string | null,
  fallback: MarketplaceCategory = 'Home & Living'
): MarketplaceCategory {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (MARKETPLACE_CATEGORY_SET.has(trimmed)) {
    return trimmed as MarketplaceCategory;
  }
  const exactCi = MARKETPLACE_CATEGORIES.find(
    (c) => c.id.toLowerCase() === trimmed.toLowerCase()
  );
  if (exactCi) return exactCi.id;
  const mapped = LEGACY_CATEGORY_MAP[trimmed.toLowerCase()];
  if (mapped) return mapped;
  return fallback;
}

export const PNG_MAIN_LOCATIONS: readonly string[] = [
  'Port Moresby',
  'Lae',
  'Mount Hagen',
  'Goroka',
  'Kokopo',
  'Rabaul',
  'Madang',
  'Wewak',
  'Kimbe',
  'Kavieng',
  'Alotau',
  'Kundiawa',
  'Mendi',
  'Wabag',
  'Tari',
  'Buka',
  'Arawa',
  'Popondetta',
  'Vanimo',
  'Kerema',
  'Daru',
  'Lorengau',
  'Bulolo',
  'Kainantu',
  'Tabubil',
  'Kiunga',
] as const;

export function matchesSellerLocation(
  sellerLocation: string | undefined | null,
  selectedLocation: string
): boolean {
  if (!selectedLocation || selectedLocation === 'All') return true;
  if (!sellerLocation || !sellerLocation.trim()) return false;
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/\bmt\.?\s+hagen\b/g, 'mount hagen')
      .trim();
  return normalize(sellerLocation).includes(normalize(selectedLocation));
}

export function formatKina(amount: number): string {
  return `K ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const PLAN_ENTITLEMENTS: Record<SubscriptionPlan, PlanEntitlements> = {
  starter: {
    id: 'starter',
    name: 'Starter',
    priceMonthly: 0,
    audienceLabel: 'For new PNG merchants',
    maxProducts: 12,
    allowIndustryThemes: false,
    allowColorAndFontCustomization: false,
    allowBannerAndStoryEdit: false,
    allowSectionReordering: false,
    allowProductLayouts: false,
    allowNavigationAndPages: false,
    allowCustomDomain: false,
    features: [
      'Instant {slug}.kinamall.com storefront',
      'Standard KinaMall design system',
      'Logo mark, tagline & business hours',
      'Up to 12 shared-catalog products',
      'Unified KinaMall cart & PGK checkout',
    ],
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    priceMonthly: 99,
    audienceLabel: 'For growing PNG brands (PGK/mo)',
    maxProducts: 100,
    allowIndustryThemes: true,
    allowColorAndFontCustomization: true,
    allowBannerAndStoryEdit: true,
    allowSectionReordering: false,
    allowProductLayouts: false,
    allowNavigationAndPages: false,
    allowCustomDomain: false,
    features: [
      'All 4 industry storefront themes',
      'Custom brand palette & typography pairs',
      'Editable hero banner & brand story',
      'Draft preview & one-click publish',
      'Up to 100 catalog products',
    ],
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    priceMonthly: 249,
    audienceLabel: 'For flagship retail & multi-branch stores',
    maxProducts: 1000,
    allowIndustryThemes: true,
    allowColorAndFontCustomization: true,
    allowBannerAndStoryEdit: true,
    allowSectionReordering: true,
    allowProductLayouts: true,
    allowNavigationAndPages: true,
    allowCustomDomain: true,
    features: [
      'Full homepage section order & toggles',
      'Editorial, Compact & Catalog product layouts',
      'Custom navigation & rich content pages',
      'Custom domain mapping (CNAME + DNS check)',
      'Unlimited catalog & priority placement',
    ],
  },
};

export interface ThemePreset {
  id: ThemeId;
  name: string;
  industry: string;
  description: string;
  minPlan: SubscriptionPlan;
  isDark: boolean;
  defaultFontPair: FontPairId;
  defaultProductLayout: ProductLayoutMode;
  defaultHeroLayout: 'split' | 'full-bleed' | 'minimal';
  colors: StorefrontConfig['colors'];
  bannerImageUrl: string;
}

export const THEME_PRESETS: Record<ThemeId, ThemePreset> = {
  'standard-kinamall': {
    id: 'standard-kinamall',
    name: 'Standard KinaMall',
    industry: 'Universal Standard',
    description:
      'Consistent KinaMall #B91C2B and crisp white storefront system ready for immediate selling.',
    minPlan: 'starter',
    isDark: false,
    defaultFontPair: 'jakarta-dm',
    defaultProductLayout: 'grid-3',
    defaultHeroLayout: 'split',
    colors: {
      primary: '#111827',
      accent: '#B91C2B',
      background: '#FFFFFF',
      surface: '#F8F9FA',
      text: '#111827',
    },
    bannerImageUrl: '/src/assets/images/png_marketplace_banner_red_1796658273026.jpg',
  },
  'theme-fashion': {
    id: 'theme-fashion',
    name: 'Atelier Editorial',
    industry: 'Fashion & Apparel',
    description:
      'High-contrast editorial serif typography, warm gallery tones, and tall lookbook product cards.',
    minPlan: 'growth',
    isDark: false,
    defaultFontPair: 'playfair-dm',
    defaultProductLayout: 'editorial-2',
    defaultHeroLayout: 'split',
    colors: {
      primary: '#1C1917',
      accent: '#9A3412',
      background: '#FAF9F6',
      surface: '#F2EFE9',
      text: '#1C1917',
    },
    bannerImageUrl: '/src/assets/images/store_fashion_atelier_1796656860360.jpg',
  },
  'theme-electronics': {
    id: 'theme-electronics',
    name: 'Volt Precision',
    industry: 'Electronics & Solar',
    description:
      'Technical dark slate canvas with precision geometric display type and tabular spec readouts.',
    minPlan: 'growth',
    isDark: true,
    defaultFontPair: 'outfit-public',
    defaultProductLayout: 'compact-4',
    defaultHeroLayout: 'full-bleed',
    colors: {
      primary: '#38BDF8',
      accent: '#0284C7',
      background: '#0B1120',
      surface: '#111827',
      text: '#F8FAFC',
    },
    bannerImageUrl: '/src/assets/images/store_electronics_audio_1796656860516.jpg',
  },
  'theme-groceries': {
    id: 'theme-groceries',
    name: 'Harvest Pantry',
    industry: 'Groceries & Agriculture',
    description:
      'Crisp botanical surfaces, organic grotesque headlines, and fast-shopper pantry rows.',
    minPlan: 'growth',
    isDark: false,
    defaultFontPair: 'bricolage-jakarta',
    defaultProductLayout: 'grid-3',
    defaultHeroLayout: 'split',
    colors: {
      primary: '#14532D',
      accent: '#15803D',
      background: '#FCFDFC',
      surface: '#F0F7F1',
      text: '#14261C',
    },
    bannerImageUrl: '/src/assets/images/store_groceries_harvest_1796656861250.jpg',
  },
  'theme-general': {
    id: 'theme-general',
    name: 'Bazaar Architectural',
    industry: 'Home & General Retail',
    description:
      'Balanced architectural grid with modular story sections and versatile multi-category navigation.',
    minPlan: 'growth',
    isDark: false,
    defaultFontPair: 'manrope-dm',
    defaultProductLayout: 'grid-3',
    defaultHeroLayout: 'minimal',
    colors: {
      primary: '#18181B',
      accent: '#B91C2B',
      background: '#FFFFFF',
      surface: '#F4F4F5',
      text: '#18181B',
    },
    bannerImageUrl: '/src/assets/images/png_rattan_home_chair_1796658272151.jpg',
  },
};

export const FONT_PAIR_OPTIONS: Record<
  FontPairId,
  { id: FontPairId; label: string; displayFont: string; bodyFont: string }
> = {
  'jakarta-dm': {
    id: 'jakarta-dm',
    label: 'Plus Jakarta Sans + DM Sans',
    displayFont: '"Plus Jakarta Sans", sans-serif',
    bodyFont: '"DM Sans", sans-serif',
  },
  'playfair-dm': {
    id: 'playfair-dm',
    label: 'Playfair Display + DM Sans',
    displayFont: '"Playfair Display", Georgia, serif',
    bodyFont: '"DM Sans", sans-serif',
  },
  'outfit-public': {
    id: 'outfit-public',
    label: 'Outfit + Public Sans',
    displayFont: '"Outfit", sans-serif',
    bodyFont: '"Public Sans", sans-serif',
  },
  'bricolage-jakarta': {
    id: 'bricolage-jakarta',
    label: 'Bricolage Grotesque + Plus Jakarta',
    displayFont: '"Bricolage Grotesque", sans-serif',
    bodyFont: '"Plus Jakarta Sans", sans-serif',
  },
  'manrope-dm': {
    id: 'manrope-dm',
    label: 'Manrope + DM Sans',
    displayFont: '"Manrope", sans-serif',
    bodyFont: '"DM Sans", sans-serif',
  },
};

export const BANNER_PRESET_IMAGES: Array<{ label: string; url: string }> = [
  {
    label: 'KinaMall PNG Showcase',
    url: '/src/assets/images/png_marketplace_banner_red_1796658273026.jpg',
  },
  {
    label: 'PNG Highlands Coffee',
    url: '/src/assets/images/png_highlands_coffee_1796658273309.jpg',
  },
  {
    label: 'Rattan & Timber Living',
    url: '/src/assets/images/png_rattan_home_chair_1796658272151.jpg',
  },
  {
    label: 'Solar & Power Electronics',
    url: '/src/assets/images/png_solar_power_station_1796658273374.jpg',
  },
  {
    label: 'Fashion Linen Atelier',
    url: '/src/assets/images/store_fashion_atelier_1796656860360.jpg',
  },
  {
    label: 'Precision Audio Studio',
    url: '/src/assets/images/store_electronics_audio_1796656860516.jpg',
  },
  {
    label: 'Artisanal Pantry Counter',
    url: '/src/assets/images/store_groceries_harvest_1796656861250.jpg',
  },
];

export const RESERVED_SUBDOMAINS = new Set([
  'www',
  'api',
  'admin',
  'app',
  'mail',
  'smtp',
  'cdn',
  'static',
  'assets',
  'kinamall',
  'support',
  'help',
  'billing',
]);

export function createStandardConfig(sellerName: string, tagline: string): StorefrontConfig {
  const preset = THEME_PRESETS['standard-kinamall'];
  const initials =
    sellerName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'KM';

  return {
    themeId: 'standard-kinamall',
    brandMarkText: initials,
    logoImageUrl: '',
    tagline,
    colors: { ...preset.colors },
    fontPair: preset.defaultFontPair,
    hero: {
      headline: `${sellerName} — Official Storefront`,
      subheadline: tagline,
      ctaLabel: 'Shop Collection',
      bannerImageUrl: preset.bannerImageUrl,
      layout: preset.defaultHeroLayout,
    },
    productLayout: preset.defaultProductLayout,
    sections: [
      { key: 'hero', title: 'Hero Showcase', visible: true },
      { key: 'featured_products', title: 'Product Catalogue', visible: true },
      { key: 'category_spotlight', title: 'Shop by Category', visible: true },
      { key: 'brand_story', title: 'Our Craft & Standards', visible: true },
      { key: 'business_info', title: 'Business & Fulfillment Info', visible: true },
    ],
    navigation: [
      { id: 'nav-catalog', label: 'Catalogue', target: '#catalogue', visible: true },
      { id: 'nav-categories', label: 'Categories', target: '#categories', visible: true },
      { id: 'nav-story', label: 'About', target: '#story', visible: true },
      { id: 'nav-info', label: 'Store Info', target: '#business-info', visible: true },
    ],
    contentPages: [
      {
        id: 'page-about',
        slug: 'about',
        title: `About ${sellerName}`,
        subtitle: 'Independent PNG merchant powered by KinaMall Commerce',
        body: `${sellerName} operates as an independent storefront within the KinaMall ecosystem, combining direct local curation with verified fulfillment across Papua New Guinea.`,
        visible: true,
      },
      {
        id: 'page-shipping',
        slug: 'shipping',
        title: 'Shipping & Returns',
        subtitle: 'Same-day Port Moresby dispatch and nationwide courier',
        body: 'Orders placed before 2:00 PM dispatch the same business day. All purchases are covered by KinaMall unified checkout and order tracking.',
        visible: true,
      },
    ],
    announcementText: `Official ${sellerName} Storefront · E-commerce for All`,
    storyTitle: `Inside ${sellerName}`,
    storyBody: `${sellerName} connects PNG shoppers directly with local producers and verified merchants on KinaMall.`,
  };
}
