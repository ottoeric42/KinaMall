import type { MarketplaceCategory } from '../types/storefront.ts';

const CATEGORY_COVER_FALLBACK_MAP: Record<MarketplaceCategory, string> = {
  'Fashion & Clothing': '/src/assets/images/store_fashion_atelier_1796656860360.jpg',
  'Electronics & Technology': '/src/assets/images/store_electronics_audio_1796656860516.jpg',
  'Home & Living': '/src/assets/images/png_rattan_home_chair_1796658272151.jpg',
  'Groceries & Food': '/src/assets/images/store_groceries_harvest_1796656861250.jpg',
  'Vehicles & Automotive': '/src/assets/images/store_electronics_audio_1796656860516.jpg',
  'Agriculture & Farming': '/src/assets/images/png_highlands_coffee_1796658273309.jpg',
  'Beauty & Personal Care': '/src/assets/images/store_fashion_atelier_1796656860360.jpg',
  'Health & Wellness': '/src/assets/images/store_groceries_harvest_1796656861250.jpg',
  'Sports & Outdoors': '/src/assets/images/product_leather_weekender_1796656862496.jpg',
  'Baby, Kids & Toys': '/src/assets/images/marketplace_hero_showcase_1796656860427.jpg',
  'Books, Education & Stationery': '/src/assets/images/marketplace_hero_showcase_1796656860427.jpg',
  'Building & Construction': '/src/assets/images/png_rattan_home_chair_1796658272151.jpg',
  'Industrial & Mining': '/src/assets/images/store_electronics_audio_1796656860516.jpg',
  'Hardware & Tools': '/src/assets/images/store_electronics_audio_1796656860516.jpg',
  'Furniture & Office Supplies': '/src/assets/images/png_rattan_home_chair_1796658272151.jpg',
  'Marine & Fishing': '/src/assets/images/product_leather_weekender_1796656862496.jpg',
  'Arts, Crafts & Culture': '/src/assets/images/product_ceramic_vessel_1796656860966.jpg',
  'Pets & Animals': '/src/assets/images/store_groceries_harvest_1796656861250.jpg',
  'Travel & Tourism': '/src/assets/images/product_leather_weekender_1796656862496.jpg',
  'Property & Real Estate': '/src/assets/images/png_rattan_home_chair_1796658272151.jpg',
  'Business & Commercial Supplies': '/src/assets/images/marketplace_hero_showcase_1796656860427.jpg',
  'Energy & Renewable Solutions': '/src/assets/images/png_solar_power_station_1796658273374.jpg',
  'Entertainment & Music': '/src/assets/images/store_electronics_audio_1796656860516.jpg',
  'Gifts & Special Occasions': '/src/assets/images/product_ceramic_vessel_1796656860966.jpg',
  Services: '/src/assets/images/marketplace_hero_showcase_1796656860427.jpg',
};

export function getCategoryCoverFallbackUrl(category: MarketplaceCategory): string {
  return (
    CATEGORY_COVER_FALLBACK_MAP[category] ||
    '/src/assets/images/marketplace_hero_showcase_1796656860427.jpg'
  );
}

export function getStoreInitials(name: string, brandMarkText?: string): string {
  const custom = (brandMarkText || '').trim();
  if (custom) return custom.slice(0, 3).toUpperCase();
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || 'KM';
}

export function normalizePublicAssetUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/public/')) {
    return trimmed.slice('/public'.length);
  }
  return trimmed;
}

