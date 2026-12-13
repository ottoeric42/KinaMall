import {
  FONT_PAIR_OPTIONS,
  PLAN_ENTITLEMENTS,
  RESERVED_SUBDOMAINS,
  THEME_PRESETS,
} from '../src/config/themes.ts';
import type {
  ContentPage,
  FontPairId,
  HomepageSectionKey,
  NavItem,
  ProductLayoutMode,
  StorefrontConfig,
  SubscriptionPlan,
  ThemeId,
} from '../src/types/storefront.ts';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const HOSTNAME_RE =
  /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

const ALLOWED_SECTIONS = new Set<HomepageSectionKey>([
  'hero',
  'featured_products',
  'category_spotlight',
  'brand_story',
  'business_info',
]);

const ALLOWED_LAYOUTS = new Set<ProductLayoutMode>([
  'grid-3',
  'editorial-2',
  'compact-4',
  'catalog-list',
]);

const ALLOWED_HERO_LAYOUTS = new Set<'split' | 'full-bleed' | 'minimal'>([
  'split',
  'full-bleed',
  'minimal',
]);

export function sanitizeText(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen) || fallback;
}

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function sanitizeSafeImageUrl(value: unknown, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/')) {
    if (trimmed.includes('..') || trimmed.startsWith('//')) return fallback;
    return trimmed.slice(0, 300);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 300);
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function sanitizeNavTarget(value: unknown): string {
  if (typeof value !== 'string') return '#catalogue';
  const trimmed = value.trim();
  if (/^#[a-zA-Z0-9_-]{1,40}$/.test(trimmed)) return trimmed;
  if (/^\/page\/[a-z0-9-]{1,40}$/.test(trimmed)) return trimmed;
  return '#catalogue';
}

export function validateSellerSlug(rawSlug: string): { ok: boolean; slug: string; error?: string } {
  const normalized = rawSlug.trim().toLowerCase();
  if (!SLUG_RE.test(normalized)) {
    return {
      ok: false,
      slug: normalized,
      error: 'Storefront slug must be 3–40 characters using lowercase letters, numbers, and hyphens.',
    };
  }
  if (RESERVED_SUBDOMAINS.has(normalized)) {
    return {
      ok: false,
      slug: normalized,
      error: `The subdomain "${normalized}" is reserved by KinaMall.`,
    };
  }
  return { ok: true, slug: normalized };
}

export function validateCustomHostname(rawDomain: string): {
  ok: boolean;
  domain: string;
  error?: string;
} {
  const normalized = rawDomain.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
  if (!HOSTNAME_RE.test(normalized)) {
    return {
      ok: false,
      domain: normalized,
      error: 'Enter a valid domain such as shop.yourbrand.com.',
    };
  }
  if (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.kinamall.com')
  ) {
    return {
      ok: false,
      domain: normalized,
      error: 'Custom domain cannot be a local host or a kinamall.com subdomain.',
    };
  }
  return { ok: true, domain: normalized };
}

/**
 * Enforces freemium subscription permissions and sanitizes all StorefrontConfig fields
 * so client-side payloads can never bypass plan entitlements or inject unsafe content.
 */
export function enforcePlanAndSanitizeConfig(
  incoming: Partial<StorefrontConfig>,
  current: StorefrontConfig,
  plan: SubscriptionPlan
): StorefrontConfig {
  const entitlements = PLAN_ENTITLEMENTS[plan];

  // Theme selection (Growth+ only)
  let nextThemeId: ThemeId = current.themeId;
  if (
    entitlements.allowIndustryThemes &&
    typeof incoming.themeId === 'string' &&
    incoming.themeId in THEME_PRESETS
  ) {
    nextThemeId = incoming.themeId as ThemeId;
  } else if (!entitlements.allowIndustryThemes) {
    nextThemeId = 'standard-kinamall';
  }

  // Brand identity (Available on all plans)
  const brandMarkText = sanitizeText(incoming.brandMarkText, 4, current.brandMarkText).toUpperCase();
  const logoImageUrl = sanitizeSafeImageUrl(incoming.logoImageUrl, current.logoImageUrl);
  const tagline = sanitizeText(incoming.tagline, 140, current.tagline);
  const announcementText = sanitizeText(incoming.announcementText, 140, current.announcementText);

  const validSetupThemes = new Set(['classic']);
  const setupTheme =
    typeof incoming.setupTheme === 'string' && validSetupThemes.has(incoming.setupTheme)
      ? (incoming.setupTheme as StorefrontConfig['setupTheme'])
      : current.setupTheme;

  const isPublished =
    typeof incoming.isPublished === 'boolean' ? incoming.isPublished : current.isPublished;
  const draftSetupMeta =
    incoming.draftSetupMeta && typeof incoming.draftSetupMeta === 'object'
      ? {
          name: sanitizeText(incoming.draftSetupMeta.name, 60, current.draftSetupMeta?.name || ''),
          slug: sanitizeText(incoming.draftSetupMeta.slug, 40, current.draftSetupMeta?.slug || ''),
          category: incoming.draftSetupMeta.category ?? current.draftSetupMeta?.category,
          location: sanitizeText(
            incoming.draftSetupMeta.location,
            80,
            current.draftSetupMeta?.location || ''
          ),
          description: sanitizeText(
            incoming.draftSetupMeta.description,
            400,
            current.draftSetupMeta?.description || ''
          ),
        }
      : current.draftSetupMeta;

  // Colors & Typography (Growth+)
  const standardPreset = THEME_PRESETS['standard-kinamall'];
  const colors = entitlements.allowColorAndFontCustomization
    ? {
        primary: sanitizeHexColor(incoming.colors?.primary, current.colors.primary),
        accent: sanitizeHexColor(incoming.colors?.accent, current.colors.accent),
        background: sanitizeHexColor(incoming.colors?.background, current.colors.background),
        surface: sanitizeHexColor(incoming.colors?.surface, current.colors.surface),
        text: sanitizeHexColor(incoming.colors?.text, current.colors.text),
      }
    : { ...standardPreset.colors };

  let fontPair: FontPairId = entitlements.allowColorAndFontCustomization
    ? current.fontPair
    : 'jakarta-dm';
  if (
    entitlements.allowColorAndFontCustomization &&
    typeof incoming.fontPair === 'string' &&
    incoming.fontPair in FONT_PAIR_OPTIONS
  ) {
    fontPair = incoming.fontPair as FontPairId;
  }

  // Banner & Story (Growth+)
  const hero = entitlements.allowBannerAndStoryEdit
    ? {
        headline: sanitizeText(incoming.hero?.headline, 90, current.hero.headline),
        subheadline: sanitizeText(incoming.hero?.subheadline, 220, current.hero.subheadline),
        ctaLabel: sanitizeText(incoming.hero?.ctaLabel, 32, current.hero.ctaLabel),
        bannerImageUrl: sanitizeSafeImageUrl(
          incoming.hero?.bannerImageUrl,
          current.hero.bannerImageUrl || standardPreset.bannerImageUrl
        ),
        layout:
          incoming.hero?.layout && ALLOWED_HERO_LAYOUTS.has(incoming.hero.layout)
            ? incoming.hero.layout
            : current.hero.layout,
      }
    : {
        ...current.hero,
        headline: sanitizeText(incoming.hero?.headline, 90, current.hero.headline),
        subheadline: tagline || current.hero.subheadline,
        bannerImageUrl: sanitizeSafeImageUrl(
          incoming.hero?.bannerImageUrl,
          current.hero.bannerImageUrl || standardPreset.bannerImageUrl
        ),
        layout: 'split' as const,
      };

  const storyTitle = entitlements.allowBannerAndStoryEdit
    ? sanitizeText(incoming.storyTitle, 80, current.storyTitle)
    : current.storyTitle;
  const storyBody = entitlements.allowBannerAndStoryEdit
    ? sanitizeText(incoming.storyBody, 600, current.storyBody)
    : current.storyBody;

  // Product layout (Enterprise)
  let productLayout: ProductLayoutMode = entitlements.allowProductLayouts
    ? current.productLayout
    : entitlements.allowIndustryThemes
      ? THEME_PRESETS[nextThemeId].defaultProductLayout
      : 'grid-3';

  if (
    entitlements.allowProductLayouts &&
    typeof incoming.productLayout === 'string' &&
    ALLOWED_LAYOUTS.has(incoming.productLayout)
  ) {
    productLayout = incoming.productLayout;
  }

  // Homepage sections order & visibility (Enterprise)
  let sections = current.sections;
  if (entitlements.allowSectionReordering && Array.isArray(incoming.sections)) {
    const seen = new Set<HomepageSectionKey>();
    const sanitized: StorefrontConfig['sections'] = [];
    for (const s of incoming.sections) {
      if (s && ALLOWED_SECTIONS.has(s.key) && !seen.has(s.key)) {
        seen.add(s.key);
        sanitized.push({
          key: s.key,
          title: sanitizeText(s.title, 60, s.key),
          visible: Boolean(s.visible),
        });
      }
    }
    for (const fallbackSection of current.sections) {
      if (!seen.has(fallbackSection.key)) {
        sanitized.push(fallbackSection);
      }
    }
    sections = sanitized;
  }

  // Custom navigation & content pages (Enterprise)
  let navigation: NavItem[] = current.navigation;
  if (entitlements.allowNavigationAndPages && Array.isArray(incoming.navigation)) {
    navigation = incoming.navigation.slice(0, 6).map((item, idx) => ({
      id: sanitizeText(item.id, 30, `nav-${idx + 1}`),
      label: sanitizeText(item.label, 24, `Link ${idx + 1}`),
      target: sanitizeNavTarget(item.target),
      visible: Boolean(item.visible),
    }));
  }

  let contentPages: ContentPage[] = current.contentPages;
  if (entitlements.allowNavigationAndPages && Array.isArray(incoming.contentPages)) {
    contentPages = incoming.contentPages.slice(0, 5).map((page, idx) => {
      const rawSlug =
        typeof page.slug === 'string' ? page.slug.toLowerCase().replace(/[^a-z0-9-]/g, '') : '';
      return {
        id: sanitizeText(page.id, 30, `page-${idx + 1}`),
        slug: rawSlug || `page-${idx + 1}`,
        title: sanitizeText(page.title, 50, 'Store Page'),
        subtitle: sanitizeText(page.subtitle, 120, ''),
        body: sanitizeText(page.body, 1500, ''),
        visible: Boolean(page.visible),
      };
    });
  }

  return {
    themeId: nextThemeId,
    ...(setupTheme ? { setupTheme } : {}),
    ...(typeof isPublished === 'boolean' ? { isPublished } : {}),
    ...(draftSetupMeta ? { draftSetupMeta } : {}),
    brandMarkText,
    logoImageUrl,
    tagline,
    colors,
    fontPair,
    hero,
    productLayout,
    sections,
    navigation,
    contentPages,
    announcementText,
    storyTitle,
    storyBody,
  };
}
