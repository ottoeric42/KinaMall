export type SubscriptionPlan = 'starter' | 'growth' | 'enterprise';

export type MarketplaceCategory =
  | 'Fashion & Clothing'
  | 'Electronics & Technology'
  | 'Home & Living'
  | 'Groceries & Food'
  | 'Vehicles & Automotive'
  | 'Agriculture & Farming'
  | 'Beauty & Personal Care'
  | 'Health & Wellness'
  | 'Sports & Outdoors'
  | 'Baby, Kids & Toys'
  | 'Books, Education & Stationery'
  | 'Building & Construction'
  | 'Industrial & Mining'
  | 'Hardware & Tools'
  | 'Furniture & Office Supplies'
  | 'Marine & Fishing'
  | 'Arts, Crafts & Culture'
  | 'Pets & Animals'
  | 'Travel & Tourism'
  | 'Property & Real Estate'
  | 'Business & Commercial Supplies'
  | 'Energy & Renewable Solutions'
  | 'Entertainment & Music'
  | 'Gifts & Special Occasions'
  | 'Services';

export type UserRole = 'customer' | 'seller' | 'admin';

export type ThemeId =
  | 'standard-kinamall'
  | 'theme-fashion'
  | 'theme-electronics'
  | 'theme-groceries'
  | 'theme-general';

export type StoreSetupThemeId = 'classic';

export interface StoreSetupDraftMeta {
  name?: string;
  slug?: string;
  category?: MarketplaceCategory;
  location?: string;
  description?: string;
}

export type ProductLayoutMode = 'grid-3' | 'editorial-2' | 'compact-4' | 'catalog-list';

export type HomepageSectionKey =
  | 'hero'
  | 'featured_products'
  | 'category_spotlight'
  | 'brand_story'
  | 'business_info';

export type FontPairId =
  | 'jakarta-dm'
  | 'playfair-dm'
  | 'outfit-public'
  | 'bricolage-jakarta'
  | 'manrope-dm';

export interface NavItem {
  id: string;
  label: string;
  target: string;
  visible: boolean;
}

export interface ContentPage {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  body: string;
  visible: boolean;
}

export interface StorefrontSectionConfig {
  key: HomepageSectionKey;
  title: string;
  visible: boolean;
}

export interface StorefrontConfig {
  themeId: ThemeId;
  setupTheme?: StoreSetupThemeId;
  isPublished?: boolean;
  draftSetupMeta?: StoreSetupDraftMeta;
  brandMarkText: string;
  logoImageUrl: string;
  tagline: string;
  colors: {
    primary: string;
    accent: string;
    background: string;
    surface: string;
    text: string;
  };
  fontPair: FontPairId;
  hero: {
    headline: string;
    subheadline: string;
    ctaLabel: string;
    bannerImageUrl: string;
    layout: 'split' | 'full-bleed' | 'minimal';
  };
  productLayout: ProductLayoutMode;
  sections: StorefrontSectionConfig[];
  navigation: NavItem[];
  contentPages: ContentPage[];
  announcementText: string;
  storyTitle: string;
  storyBody: string;
}

export interface CustomDomainConfig {
  domain: string;
  status: 'unconfigured' | 'pending_dns' | 'verified';
  cnameTarget: string;
  verificationRecord: string;
  verifiedAt?: string;
}

export interface SellerBusinessInfo {
  email: string;
  phone: string;
  whatsapp?: string;
  province?: string;
  townCity?: string;
  address: string;
  hours: string;
  fulfillmentNote: string;
  returnsPolicy?: string;
  shippingPolicy?: string;
  warrantyPolicy?: string;
}

export interface SellerTenant {
  id: string;
  slug: string;
  name: string;
  category: MarketplaceCategory;
  location: string;
  plan: SubscriptionPlan;
  status: 'active' | 'suspended';
  verified?: boolean;
  ownerUserId?: string;
  description: string;
  businessInfo: SellerBusinessInfo;
  publishedConfig: StorefrontConfig;
  draftConfig: StorefrontConfig;
  hasUnpublishedChanges: boolean;
  customDomain: CustomDomainConfig;
  createdAt: string;
  updatedAt: string;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export type DiscoverySortMode =
  | 'featured'
  | 'trending'
  | 'newest'
  | 'bestsellers'
  | 'price-asc'
  | 'price-desc';

export interface Product {
  id: string;
  sellerId: string;
  sellerSlug: string;
  sellerName: string;
  title: string;
  category: string;
  marketplaceCategory: MarketplaceCategory;
  price: number;
  unitLabel?: string;
  stock: number;
  sku: string;
  featured: boolean;
  moderationStatus: 'approved' | 'pending' | 'flagged';
  rating: number;
  reviewCount: number;
  viewCount?: number;
  clickCount?: number;
  lastEngagedAt?: string;
  createdAt?: string;
  imageUrl?: string;
  visualVariant: 'ceramic' | 'leather' | 'audio' | 'fashion' | 'pantry' | 'object';
  accentHex: string;
  description: string;
  specs: ProductSpec[];
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface OrderItem {
  productId: string;
  sellerId: string;
  sellerSlug: string;
  sellerName: string;
  title: string;
  price: number;
  quantity: number;
}

export interface SellerOrderSubtotal {
  sellerId: string;
  sellerSlug: string;
  sellerName: string;
  subtotal: number;
  payoutStatus: 'Pending' | 'Settled';
}

export type OrderStatus = 'Confirmed' | 'Preparing' | 'Dispatched' | 'Delivered';

export interface OrderTrackingEvent {
  status: OrderStatus;
  note: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId?: string;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
    paymentMethod: 'card' | 'mobile_money' | 'cod';
  };
  items: OrderItem[];
  sellerSubtotals: SellerOrderSubtotal[];
  totalAmount: number;
  status: OrderStatus;
  trackingHistory: OrderTrackingEvent[];
  createdAt: string;
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  whatsappNumber?: string;
  avatarUrl?: string | null;
  preferredContactMethod?: 'whatsapp' | 'phone' | 'email';
  notifications?: {
    orderAndDispatchUpdates: boolean;
    sellerAndStoreAlerts: boolean;
    marketplacePromotions: boolean;
  };
  role: UserRole;
  sellerSlug?: string;
  defaultAddress: {
    address: string;
    city: string;
    province: string;
    postalCode: string;
  };
  savedProductIds: string[];
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface PlatformConfig {
  commissionRatePct: number;
  freeDeliveryThresholdPgk: number;
  allowNewSellerRegistration: boolean;
  featuredHeadline: string;
}

export interface PlanEntitlements {
  id: SubscriptionPlan;
  name: string;
  priceMonthly: number;
  audienceLabel: string;
  maxProducts: number;
  allowIndustryThemes: boolean;
  allowColorAndFontCustomization: boolean;
  allowBannerAndStoryEdit: boolean;
  allowSectionReordering: boolean;
  allowProductLayouts: boolean;
  allowNavigationAndPages: boolean;
  allowCustomDomain: boolean;
  features: string[];
}

export interface TenantResolutionResponse {
  mode: 'marketplace' | 'storefront';
  resolvedVia: 'subdomain' | 'custom_domain' | 'query' | 'path' | 'root';
  host: string;
  tenant: SellerTenant | null;
  allTenants: Array<{
    id: string;
    slug: string;
    name: string;
    category: MarketplaceCategory;
    location: string;
    plan: SubscriptionPlan;
    status: 'active' | 'suspended';
    themeId: ThemeId;
    customDomain: string;
    customDomainVerified: boolean;
  }>;
}

export type SearchResultTypeFilter = 'all' | 'products' | 'stores';

export interface PublicDiscoverStore {
  id: string;
  slug: string;
  name: string;
  category: MarketplaceCategory;
  location: string;
  plan: SubscriptionPlan;
  verified: boolean;
  description: string;
  tagline: string;
  logoImageUrl: string;
  bannerImageUrl: string;
  brandMarkText: string;
  accentColor: string;
  activeProductCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface GlobalSearchResponse {
  query: string;
  products: Product[];
  stores: PublicDiscoverStore[];
  productTotal: number;
  storeTotal: number;
  suggestions: string[];
}

