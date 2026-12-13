import type {
  StoreSetupThemeId,
  StorefrontConfig,
  ThemeId,
} from '../types/storefront.ts';

export interface StoreSetupThemeOption {
  id: StoreSetupThemeId;
  name: string;
  shortTagline: string;
  description: string;
  underlyingThemeId: ThemeId;
  previewImageUrl: string;
  accentHex: string;
  surfaceHex: string;
  darkPreview: boolean;
  layoutStyle: 'classic';
}

export const STORE_SETUP_THEMES: readonly StoreSetupThemeOption[] = [
  {
    id: 'classic',
    name: 'Classic',
    shortTagline: 'Trusted Everyday Retail',
    description:
      'Balanced KinaMall red-and-white storefront with familiar navigation, clear pricing, and verified store trust cues.',
    underlyingThemeId: 'standard-kinamall',
    previewImageUrl: '/src/assets/images/png_marketplace_banner_red_1796658273026.jpg',
    accentHex: '#B91C2B',
    surfaceHex: '#FFFFFF',
    darkPreview: false,
    layoutStyle: 'classic',
  },
] as const;

const VALID_SETUP_THEME_IDS = new Set<StoreSetupThemeId>(['classic']);

export function isValidStoreSetupThemeId(value: unknown): value is StoreSetupThemeId {
  return typeof value === 'string' && VALID_SETUP_THEME_IDS.has(value as StoreSetupThemeId);
}

export function getStoreSetupThemeById(id: StoreSetupThemeId): StoreSetupThemeOption {
  return STORE_SETUP_THEMES.find((t) => t.id === id) ?? STORE_SETUP_THEMES[0];
}

export function getUnderlyingThemeId(setupTheme: StoreSetupThemeId): ThemeId {
  return getStoreSetupThemeById(setupTheme).underlyingThemeId;
}

export function inferSetupThemeFromConfig(
  _config?: Partial<StorefrontConfig> | null
): StoreSetupThemeId {
  return 'classic';
}
