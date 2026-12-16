import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  createStandardConfig,
  MARKETPLACE_CATEGORIES,
  normalizeMarketplaceCategory,
  PLAN_ENTITLEMENTS,
  THEME_PRESETS,
} from './src/config/themes.ts';
import {
  getUnderlyingThemeId,
  inferSetupThemeFromConfig,
  isValidStoreSetupThemeId,
} from './src/config/storeSetupThemes.ts';
import {
  clearSessionCookie,
  hashPassword,
  isSessionSecretConfigured,
  optionalAuth,
  parseSessionCookie,
  requireAuth,
  requireRole,
  SessionConfigError,
  setSessionCookie,
  signSessionToken,
  timingSafeEqualStrings,
  verifyPassword,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  enforcePlanAndSanitizeConfig,
  sanitizeSafeImageUrl,
  sanitizeText,
  validateCustomHostname,
  validateSellerSlug,
} from './server/security.ts';
import type { KinaMallDatabase, StoredUserRecord } from './server/seedData.ts';
import {
  activateSellerProfileById,
  createAddressForUser,
  deleteAddressForUser,
  findProfileByEmail,
  findProfileById,
  isUuid,
  listAddressesForUser,
  listProfilesForAdmin,
  MAX_AVATAR_BYTES,
  removeCustomerAvatar,
  setDefaultAddressForUser,
  updateAddressForUser,
  updateCustomerProfileById,
  updateProfileStatusByAdmin,
  uploadCustomerAvatar,
  upsertCustomerProfile,
} from './server/profilesDb.ts';
import {
  getDb,
  getFallbackReason,
  getPersistenceMode,
  isStrictProductionPersistence,
  PersistenceUnavailableError,
  updateDb,
} from './server/storeDb.ts';
import {
  createServerSupabaseAuthClient,
  getServerSupabaseDbClient,
  verifySupabaseConnectivity,
} from './server/supabase.ts';
import {
  buildDiscoverySections,
  computeProductSalesMap,
  getActiveTenantIdSet,
  isProductDiscoverable,
  sortProductsByMode,
} from './src/lib/discovery.ts';
import { queryPublicDiscoverStores, queryPublicGlobalSearch } from './server/publicDiscovery.ts';
import type {
  ContactMethodPreference,
  DeliveryAddressEntry,
  NotificationPreferences,
} from './src/types/profile.ts';
import type {
  DiscoverySortMode,
  MarketplaceCategory,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  PublicUser,
  SellerOrderSubtotal,
  SellerTenant,
  StoreSetupThemeId,
  StorefrontConfig,
  SubscriptionPlan,
  TenantResolutionResponse,
} from './src/types/storefront.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

const VALID_MARKETPLACE_CATEGORIES = new Set<MarketplaceCategory>(
  MARKETPLACE_CATEGORIES.map((c) => c.id)
);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_ALLOWED_REGEX = /^[+\d\s().-]{7,24}$/;

function isValidWhatsAppPhone(raw: string): boolean {
  if (!PHONE_ALLOWED_REGEX.test(raw)) return false;
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

function validateCustomerPassword(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include at least one uppercase letter, one lowercase letter, and one number.';
  }
  return null;
}

function resolveEmailRedirectUrl(req: Request): string | undefined {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const rawHost =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0]
      : req.headers.host) || '';
  const host = rawHost.trim();
  if (!host || /[\s/\\@]/.test(host)) return undefined;
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto =
    typeof protoHeader === 'string' && protoHeader.split(',')[0].trim() === 'http'
      ? 'http'
      : req.protocol === 'http' && host.startsWith('localhost')
        ? 'http'
        : 'https';
  return `${proto}://${host}`;
}

function asyncRoute(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as AuthenticatedRequest, res, next)).catch(next);
  };
}

function normalizeNotificationsInput(
  raw: unknown,
  fallbackRole: PublicUser['role']
): NotificationPreferences | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  return {
    orderAndDispatchUpdates:
      typeof obj.orderAndDispatchUpdates === 'boolean' ? obj.orderAndDispatchUpdates : true,
    sellerAndStoreAlerts:
      typeof obj.sellerAndStoreAlerts === 'boolean'
        ? obj.sellerAndStoreAlerts
        : fallbackRole === 'seller',
    marketplacePromotions:
      typeof obj.marketplacePromotions === 'boolean' ? obj.marketplacePromotions : false,
  };
}

function validateAvatarDataUrl(raw: unknown): {
  ok: true;
  buffer: Buffer;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  dataUrl: string;
} | {
  ok: false;
  error: string;
} {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Image data is required.' };
  }
  const match = raw.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { ok: false, error: 'Only PNG, JPG, and WebP base64 image uploads are allowed.' };
  }
  const mimeType = match[1] as 'image/png' | 'image/jpeg' | 'image/webp';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) {
    return { ok: false, error: 'Profile picture must be 2 MB or smaller.' };
  }

  // Verify magic bytes match claimed MIME type
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpeg =
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (mimeType === 'image/png' && !isPng) ||
    (mimeType === 'image/jpeg' && !isJpeg) ||
    (mimeType === 'image/webp' && !isWebp)
  ) {
    return { ok: false, error: 'Selected file does not match a valid PNG, JPG, or WebP image.' };
  }

  return { ok: true, buffer, mimeType, dataUrl: raw };
}

function validateDeliveryAddressInput(raw: unknown): {
  ok: true;
  value: Omit<DeliveryAddressEntry, 'id'>;
} | {
  ok: false;
  error: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Delivery address payload is required.' };
  }
  const obj = raw as Record<string, unknown>;
  const recipientName = sanitizeText(obj.recipientName, 100);
  const contactPhone = sanitizeText(obj.contactPhone, 24);
  const province = sanitizeText(obj.province, 80);
  const townCity = sanitizeText(obj.townCity, 80);
  const streetAddress = sanitizeText(obj.streetAddress, 200);
  const deliveryInstructions = sanitizeText(obj.deliveryInstructions, 400);
  const isDefault = Boolean(obj.isDefault);

  if (recipientName.length < 2) {
    return { ok: false, error: 'Recipient full name must be at least 2 characters.' };
  }
  if (!isValidWhatsAppPhone(contactPhone)) {
    return { ok: false, error: 'Enter a valid PNG contact phone number (e.g. +675 7123 4490).' };
  }
  if (province.length < 2) {
    return { ok: false, error: 'Please select a PNG province.' };
  }
  if (townCity.length < 2) {
    return { ok: false, error: 'Please enter or select a town or city.' };
  }
  if (streetAddress.length < 4) {
    return { ok: false, error: 'Village, suburb, or street address must be at least 4 characters.' };
  }

  return {
    ok: true,
    value: {
      recipientName,
      contactPhone,
      province,
      townCity,
      streetAddress,
      deliveryInstructions,
      isDefault,
    },
  };
}

function toPublicUser(u: StoredUserRecord): PublicUser {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    whatsappNumber: u.whatsappNumber ?? u.phone,
    avatarUrl: u.avatarUrl ?? null,
    preferredContactMethod: u.preferredContactMethod ?? 'whatsapp',
    notifications: u.notifications ?? {
      orderAndDispatchUpdates: true,
      sellerAndStoreAlerts: u.role === 'seller',
      marketplacePromotions: false,
    },
    role: u.role,
    sellerSlug: u.sellerSlug,
    defaultAddress: u.defaultAddress,
    savedProductIds: u.savedProductIds,
    status: u.status,
    createdAt: u.createdAt,
  };
}

function isTenantPubliclyPublished(tenant: SellerTenant): boolean {
  return tenant.status === 'active' && tenant.publishedConfig?.isPublished !== false;
}

function canInspectPrivateTenantFields(
  tenant: SellerTenant,
  auth?: AuthenticatedRequest['auth']
): boolean {
  if (!auth) return false;
  if (auth.role === 'admin') return true;
  if (tenant.ownerUserId) return tenant.ownerUserId === auth.userId;
  return auth.role === 'seller' && auth.sellerSlug === tenant.slug;
}

function sanitizeTenantForCaller(
  tenant: SellerTenant,
  auth?: AuthenticatedRequest['auth']
): SellerTenant {
  if (canInspectPrivateTenantFields(tenant, auth)) {
    return tenant;
  }
  return {
    ...tenant,
    ownerUserId: undefined,
    draftConfig: tenant.publishedConfig,
    hasUnpublishedChanges: false,
    customDomain: {
      ...tenant.customDomain,
      verificationRecord: '',
    },
  };
}

function resolveTenantFromDb(
  db: KinaMallDatabase,
  req: Request
): {
  mode: 'marketplace' | 'storefront';
  resolvedVia: TenantResolutionResponse['resolvedVia'];
  host: string;
  tenant: SellerTenant | null;
} {
  const forwardedHost = req.headers['x-forwarded-host'];
  const rawHost =
    (typeof forwardedHost === 'string' ? forwardedHost.split(',')[0] : req.headers.host) ||
    'kinamall.com';
  const host = rawHost.trim().toLowerCase().split(':')[0];

  const customDomainMatch = db.tenants.find(
    (t) =>
      isTenantPubliclyPublished(t) &&
      t.customDomain.domain &&
      t.customDomain.status === 'verified' &&
      t.customDomain.domain.toLowerCase() === host
  );
  if (customDomainMatch) {
    return {
      mode: 'storefront',
      resolvedVia: 'custom_domain',
      host,
      tenant: customDomainMatch,
    };
  }

  if (host.endsWith('.kinamall.com') && host !== 'www.kinamall.com') {
    const sub = host.slice(0, -'.kinamall.com'.length);
    const tenant = db.tenants.find((t) => t.slug === sub && isTenantPubliclyPublished(t)) || null;
    if (tenant) {
      return { mode: 'storefront', resolvedVia: 'subdomain', host, tenant };
    }
  }
  if (host.endsWith('.localhost')) {
    const sub = host.slice(0, -'.localhost'.length);
    const tenant = db.tenants.find((t) => t.slug === sub && isTenantPubliclyPublished(t)) || null;
    if (tenant) {
      return { mode: 'storefront', resolvedVia: 'subdomain', host, tenant };
    }
  }

  const queryStore = typeof req.query.store === 'string' ? req.query.store.trim().toLowerCase() : '';
  if (queryStore) {
    const tenant = db.tenants.find((t) => t.slug === queryStore && isTenantPubliclyPublished(t)) || null;
    if (tenant) {
      return { mode: 'storefront', resolvedVia: 'query', host, tenant };
    }
  }

  const simulatedHost =
    typeof req.query.host === 'string' ? req.query.host.trim().toLowerCase().split(':')[0] : '';
  if (simulatedHost) {
    const byCustom = db.tenants.find(
      (t) =>
        isTenantPubliclyPublished(t) &&
        t.customDomain.domain &&
        t.customDomain.status === 'verified' &&
        t.customDomain.domain.toLowerCase() === simulatedHost
    );
    if (byCustom) {
      return { mode: 'storefront', resolvedVia: 'custom_domain', host: simulatedHost, tenant: byCustom };
    }
    if (simulatedHost.endsWith('.kinamall.com') && simulatedHost !== 'www.kinamall.com') {
      const sub = simulatedHost.slice(0, -'.kinamall.com'.length);
      const bySub = db.tenants.find((t) => t.slug === sub && isTenantPubliclyPublished(t)) || null;
      if (bySub) {
        return { mode: 'storefront', resolvedVia: 'subdomain', host: simulatedHost, tenant: bySub };
      }
    }
  }

  const pathParam = typeof req.query.path === 'string' ? req.query.path : req.path;
  const pathMatch = pathParam.match(/^\/s\/([a-z0-9-]+)/i);
  if (pathMatch) {
    const slug = pathMatch[1].toLowerCase();
    const tenant = db.tenants.find((t) => t.slug === slug && isTenantPubliclyPublished(t)) || null;
    if (tenant) {
      return { mode: 'storefront', resolvedVia: 'path', host, tenant };
    }
  }

  return { mode: 'marketplace', resolvedVia: 'root', host, tenant: null };
}

function toTenantDirectory(tenants: SellerTenant[]): TenantResolutionResponse['allTenants'] {
  return tenants.map((t) => ({
    id: t.id,
    slug: t.slug,
    name: t.name,
    category: t.category,
    location: t.location,
    plan: t.plan,
    status: t.status,
    themeId: t.publishedConfig.themeId,
    customDomain: t.customDomain.domain,
    customDomainVerified: t.customDomain.status === 'verified',
  }));
}

function createTenantRecord(params: {
  name: string;
  slug: string;
  category: MarketplaceCategory;
  location: string;
  plan: SubscriptionPlan;
  tagline: string;
  email?: string;
  phone?: string;
  address?: string;
  hours?: string;
  ownerUserId?: string;
}): { tenant: SellerTenant; product: Product } {
  const { name, slug, category, location, plan, tagline, ownerUserId } = params;
  const baseConfig = createStandardConfig(name, tagline);

  if (plan !== 'starter') {
    const themeByCategory =
      category === 'Fashion & Clothing'
        ? 'theme-fashion'
        : category === 'Electronics & Technology' ||
            category === 'Vehicles & Automotive' ||
            category === 'Energy & Renewable Solutions'
          ? 'theme-electronics'
          : category === 'Groceries & Food' || category === 'Agriculture & Farming'
            ? 'theme-groceries'
            : 'theme-general';
    const preset = THEME_PRESETS[themeByCategory];
    baseConfig.themeId = preset.id;
    baseConfig.colors = { ...preset.colors };
    baseConfig.fontPair = preset.defaultFontPair;
    baseConfig.productLayout = preset.defaultProductLayout;
    baseConfig.hero.bannerImageUrl = preset.bannerImageUrl;
    baseConfig.hero.layout = preset.defaultHeroLayout;
  }

  const now = new Date().toISOString();
  const newSellerId = `seller-${slug}-${Date.now().toString(36)}`;
  const newTenant: SellerTenant = {
    id: newSellerId,
    slug,
    name,
    category,
    location,
    plan,
    status: 'active',
    verified: false,
    ownerUserId,
    description: tagline,
    businessInfo: {
      email: sanitizeText(params.email, 80, `hello@${slug}.pg`),
      phone: sanitizeText(params.phone, 32, '+675 321 0100'),
      address: sanitizeText(params.address, 120, location),
      hours: sanitizeText(params.hours, 60, 'Mon–Sat · 8:30 AM – 5:30 PM PGT'),
      fulfillmentNote: 'Dispatches within 1 business day across PNG.',
    },
    publishedConfig: baseConfig,
    draftConfig: structuredClone(baseConfig),
    hasUnpublishedChanges: false,
    customDomain: {
      domain: '',
      status: 'unconfigured',
      cnameTarget: `${slug}.kinamall.com`,
      verificationRecord: `kinamall-verify=${slug.slice(0, 6)}${Math.floor(1000 + Math.random() * 9000)}`,
    },
    createdAt: now,
    updatedAt: now,
  };

  const starterVariant =
    category === 'Fashion & Clothing'
      ? 'fashion'
      : category === 'Electronics & Technology' || category === 'Energy & Renewable Solutions'
        ? 'audio'
        : category === 'Groceries & Food' || category === 'Agriculture & Farming'
          ? 'pantry'
          : 'object';

  const starterProduct: Product = {
    id: `prod-${slug}-1`,
    sellerId: newSellerId,
    sellerSlug: slug,
    sellerName: name,
    title: `${name} Signature Item`,
    category,
    marketplaceCategory: category,
    price:
      category === 'Groceries & Food' || category === 'Agriculture & Farming'
        ? 45
        : category === 'Electronics & Technology' || category === 'Energy & Renewable Solutions'
          ? 390
          : 145,
    unitLabel: 'Edition 01',
    stock: 25,
    sku: `${slug.slice(0, 3).toUpperCase()}-001`,
    featured: true,
    moderationStatus: 'approved',
    rating: 4.9,
    reviewCount: 1,
    viewCount: 0,
    clickCount: 0,
    createdAt: now,
    visualVariant: starterVariant,
    accentHex: baseConfig.colors.accent,
    description: `Flagship listing from ${name} (${location}), backed by unified KinaMall checkout.`,
    specs: [
      { label: 'Seller', value: name },
      { label: 'Location', value: location },
    ],
  };

  return { tenant: newTenant, product: starterProduct };
}

function reconcileUserSellerOwnership(
  user: PublicUser,
  tenants: SellerTenant[]
): PublicUser {
  if (user.role === 'admin') return user;
  const ownedTenants = tenants.filter((t) => t.ownerUserId === user.id);
  if (ownedTenants.length === 0) {
    return user;
  }
  const hasCurrentSlug =
    Boolean(user.sellerSlug) &&
    ownedTenants.some((t) => t.slug === user.sellerSlug);
  return {
    ...user,
    role: 'seller',
    sellerSlug: hasCurrentSlug ? user.sellerSlug : ownedTenants[0].slug,
  };
}

const requireSellerAccess = asyncRoute(async (req, res, next) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Please sign in as the store owner or administrator.' });
    return;
  }
  const db = await getDb();
  const tenant = db.tenants.find((t) => t.slug === req.params.slug);
  if (!tenant) {
    res.status(404).json({ error: 'Seller storefront not found.' });
    return;
  }
  if (req.auth.role === 'admin') {
    next();
    return;
  }
  if (tenant.ownerUserId) {
    if (tenant.ownerUserId === req.auth.userId) {
      next();
      return;
    }
    res.status(403).json({ error: 'You do not have permission to manage this storefront.' });
    return;
  }
  if (req.auth.role === 'seller' && req.auth.sellerSlug === tenant.slug) {
    next();
    return;
  }
  res.status(403).json({ error: 'You do not have permission to manage this storefront.' });
});

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  const defaultJsonParser = express.json({ limit: '1mb' });
  const avatarJsonParser = express.json({ limit: '4mb' });
  app.use((req, res, next) => {
    if (
      (req.path === '/api/customer/profile/avatar' ||
        req.path === '/api/seller/store-setup/upload-image') &&
      req.method === 'POST'
    ) {
      avatarJsonParser(req, res, next);
    } else {
      defaultJsonParser(req, res, next);
    }
  });

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get(
    '/api/health',
    asyncRoute(async (_req, res) => {
      const strictProduction = isStrictProductionPersistence();
      const sessionConfigured = isSessionSecretConfigured();
      let persistenceReady = false;
      let healthError: string | null = null;

      try {
        await getDb();
        persistenceReady = true;
      } catch (err) {
        healthError =
          err instanceof PersistenceUnavailableError
            ? err.message
            : 'Database health check failed.';
      }

      if (!sessionConfigured && strictProduction && !healthError) {
        healthError = 'SESSION_SECRET (minimum 32 characters) must be configured in production.';
      }

      const ok = persistenceReady && sessionConfigured;
      res.status(ok ? 200 : 503).json({
        status: ok ? 'ok' : 'degraded',
        service: 'kinamall-multi-tenant',
        strictProduction,
        persistenceMode: persistenceReady ? getPersistenceMode() : 'unavailable',
        sessionConfigured,
        fallbackReason: healthError || getFallbackReason(),
        runtime: process.env.VERCEL ? 'vercel-serverless' : 'node-server',
      });
    })
  );

  app.get(
    '/api/supabase/health',
    optionalAuth,
    asyncRoute(async (req, res) => {
      const report = await verifySupabaseConnectivity();
      const strictProduction = isStrictProductionPersistence();
      const sessionConfigured = isSessionSecretConfigured();
      const isAdmin = req.auth?.role === 'admin';

      const sanitizedEnvStatus = isAdmin
        ? report.envStatus
        : {
            hasUrl: report.envStatus.hasUrl,
            hasKey: report.envStatus.hasKey,
            hasServiceRoleKey: report.envStatus.hasServiceRoleKey,
            hasDatabaseUrl: report.envStatus.hasDatabaseUrl,
            urlFormatValid: report.envStatus.urlFormatValid,
            isSupabaseApiDomain: report.envStatus.isSupabaseApiDomain,
            isDashboardUrl: report.envStatus.isDashboardUrl,
            hasNonRootPath: report.envStatus.hasNonRootPath,
            usesVitePrefix: report.envStatus.usesVitePrefix,
            keyType: report.envStatus.keyType,
          };

      const ready =
        report.reachable &&
        report.keyAccepted &&
        (!strictProduction ||
          (report.schemaStatus.ready &&
            report.envStatus.hasServiceRoleKey &&
            sessionConfigured));

      res.status(ready ? 200 : 503).json({
        ...report,
        envStatus: sanitizedEnvStatus,
        strictProduction,
        sessionConfigured,
        persistenceMode: getPersistenceMode(),
      });
    })
  );

  // ===========================================================================
  // AUTHENTICATION & USER ROLES
  // ===========================================================================

  app.post(
    '/api/auth/register',
    asyncRoute(async (req, res) => {
      const body = req.body as {
        fullName?: string;
        email?: string;
        phone?: string;
        password?: string;
        confirmPassword?: string;
        role?: string;
        storeName?: string;
        storeSlug?: string;
        storeCategory?: MarketplaceCategory;
        storeLocation?: string;
        plan?: SubscriptionPlan;
      };

      // Universal KinaMall registration creates one standard user account only.
      // Seller and administrator roles are never granted during self-registration.
      if (body.role !== undefined && body.role !== 'customer') {
        res.status(403).json({
          error:
            'All users register for a standard KinaMall account. You can activate seller storefronts inside your account after signing in.',
        });
        return;
      }

      const fullName = sanitizeText(body.fullName, 70);
      const email = sanitizeText(body.email, 90).toLowerCase();
      const rawPhone = sanitizeText(body.phone, 30);
      const password = typeof body.password === 'string' ? body.password : '';
      const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : undefined;

      if (!fullName || fullName.length < 2) {
        res.status(400).json({ error: 'Full name is required (at least 2 characters).' });
        return;
      }
      if (!email || !EMAIL_REGEX.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }

      if (!rawPhone || !isValidWhatsAppPhone(rawPhone)) {
        res.status(400).json({
          error: 'Please enter a valid WhatsApp phone number (including country code, e.g. +675 7123 4490).',
        });
        return;
      }

      const passwordErr = validateCustomerPassword(password);
      if (passwordErr) {
        res.status(400).json({ error: passwordErr });
        return;
      }

      if (confirmPassword === undefined || confirmPassword.length === 0) {
        res.status(400).json({ error: 'Please confirm your password.' });
        return;
      }
      if (password !== confirmPassword) {
        res.status(400).json({ error: 'Passwords do not match.' });
        return;
      }

      const { client: authClient, initError } = createServerSupabaseAuthClient();
      if (!authClient) {
        res.status(503).json({
          error: initError || 'Supabase Auth is not configured on the server.',
        });
        return;
      }

      const existingProfileCheck = await findProfileByEmail(email);
      if (existingProfileCheck.tableMissing) {
        res.status(503).json({
          error:
            'User registration requires the Supabase profiles table migration (supabase/migrations/002_profiles_supabase_auth.sql) to be applied first.',
          code: 'PROFILES_TABLE_MISSING',
        });
        return;
      }
      if (existingProfileCheck.profile) {
        res.status(409).json({
          error: 'An account with this email address is already registered. Please sign in instead.',
        });
        return;
      }

      const db = await getDb();
      if (db.users.some((u) => u.email === email)) {
        res.status(409).json({
          error: 'An account with this email address is already registered. Please sign in instead.',
        });
        return;
      }

      const emailRedirectTo = resolveEmailRedirectUrl(req);
      const { data: signUpData, error: signUpError } = await authClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            phone: rawPhone,
          },
          ...(emailRedirectTo ? { emailRedirectTo } : {}),
        },
      });

      if (signUpError) {
        if (
          /already registered|already exists|user_already_exists/i.test(signUpError.message) ||
          signUpError.status === 422
        ) {
          res.status(409).json({
            error: 'An account with this email address is already registered. Please sign in instead.',
          });
          return;
        }
        res.status(400).json({ error: signUpError.message });
        return;
      }

      if (!signUpData.user) {
        res.status(500).json({ error: 'Registration did not return a user record from Supabase Auth.' });
        return;
      }

      // Supabase returns empty identities array when email confirmation is enabled and email already exists
      if (Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
        res.status(409).json({
          error: 'An account with this email address is already registered. Please sign in instead.',
        });
        return;
      }

      const existingProfile = await findProfileById(signUpData.user.id);
      if (existingProfile.tableMissing) {
        res.status(503).json({
          error:
            'Account was created in Supabase Auth, but public.profiles table is missing. Apply supabase/migrations/002_profiles_supabase_auth.sql in Supabase SQL Editor.',
          code: 'PROFILES_TABLE_MISSING',
        });
        return;
      }

      let universalProfile = existingProfile.profile;
      if (!universalProfile) {
        const fallbackCreated = await upsertCustomerProfile({
          id: signUpData.user.id,
          fullName,
          email,
          phone: rawPhone,
        });
        if (fallbackCreated.tableMissing || !fallbackCreated.profile) {
          res.status(503).json({
            error:
              'Account was created in Supabase Auth, but public.profiles table is missing. Apply supabase/migrations/002_profiles_supabase_auth.sql in Supabase SQL Editor.',
            code: 'PROFILES_TABLE_MISSING',
          });
          return;
        }
        universalProfile = fallbackCreated.profile;
      }

      const requiresEmailVerification =
        !signUpData.session || !signUpData.user.email_confirmed_at;

      if (requiresEmailVerification) {
        res.status(201).json({
          requiresEmailVerification: true,
          message:
            'Account created! We sent a verification link to your email address. Please verify your email before signing in.',
          user: universalProfile,
        });
        return;
      }

      const token = signSessionToken({
        userId: universalProfile.id,
        email: universalProfile.email,
        role: 'customer',
      });

      setSessionCookie(res, req, token);
      res.status(201).json({
        requiresEmailVerification: false,
        message: 'KinaMall account created and signed in.',
        token,
        user: universalProfile,
      });
    })
  );

  app.post(
    '/api/auth/resend-verification',
    asyncRoute(async (req, res) => {
      const email = sanitizeText(req.body?.email, 90).toLowerCase();
      if (!email || !EMAIL_REGEX.test(email)) {
        res.status(400).json({ error: 'Please provide a valid email address.' });
        return;
      }
      const { client: authClient, initError } = createServerSupabaseAuthClient();
      if (!authClient) {
        res.status(503).json({ error: initError || 'Supabase Auth is not configured.' });
        return;
      }
      const emailRedirectTo = resolveEmailRedirectUrl(req);
      const { error } = await authClient.auth.resend({
        type: 'signup',
        email,
        options: emailRedirectTo ? { emailRedirectTo } : undefined,
      });
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({
        message: 'Verification email sent. Please check your inbox and spam folder.',
      });
    })
  );

  app.post(
    '/api/auth/supabase-session',
    asyncRoute(async (req, res) => {
      const authHeader = req.headers.authorization;
      const accessToken =
        authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!accessToken) {
        res.status(401).json({ error: 'Supabase access token is required.' });
        return;
      }

      const { client: authClient, initError } = createServerSupabaseAuthClient();
      if (!authClient) {
        res.status(503).json({ error: initError || 'Supabase Auth is not configured on the server.' });
        return;
      }

      const { data: userData, error: userError } = await authClient.auth.getUser(accessToken);
      if (userError || !userData.user) {
        res.status(401).json({ error: 'Invalid or expired Supabase Auth session.' });
        return;
      }

      const authUser = userData.user;
      const existing = await findProfileById(authUser.id);
      if (existing.tableMissing) {
        res.status(503).json({
          error:
            'Customer profiles table is missing in Supabase. Apply supabase/migrations/002_profiles_supabase_auth.sql.',
          code: 'PROFILES_TABLE_MISSING',
        });
        return;
      }

      let profile = existing.profile;
      if (!profile) {
        const meta = (authUser.user_metadata || {}) as Record<string, unknown>;
        const userEmail = (authUser.email || '').toLowerCase();
        const fallbackName =
          typeof meta.full_name === 'string' && meta.full_name.trim()
            ? meta.full_name.trim()
            : userEmail.split('@')[0] || 'KinaMall Customer';
        const fallbackPhone = typeof meta.phone === 'string' ? meta.phone.trim() : '';
        const created = await upsertCustomerProfile({
          id: authUser.id,
          fullName: fallbackName,
          email: userEmail,
          phone: fallbackPhone,
        });
        if (created.tableMissing || !created.profile) {
          res.status(503).json({ error: 'Could not load customer profile.' });
          return;
        }
        profile = created.profile;
      }

      if (authUser.app_metadata && authUser.app_metadata.role === 'admin' && profile.role !== 'admin') {
        profile = { ...profile, role: 'admin' };
      }

      if (profile.status === 'suspended') {
        res.status(403).json({ error: 'This account has been suspended.' });
        return;
      }

      const db = await getDb();
      const effectiveProfile = reconcileUserSellerOwnership(profile, db.tenants);

      const token = signSessionToken({
        userId: effectiveProfile.id,
        email: effectiveProfile.email,
        role: effectiveProfile.role,
        sellerSlug: effectiveProfile.sellerSlug,
      });

      setSessionCookie(res, req, token);
      res.json({ token, user: effectiveProfile });
    })
  );

  app.post(
    '/api/auth/login',
    asyncRoute(async (req, res) => {
      const email = sanitizeText(req.body?.email, 90).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      // 1. Authenticate Supabase Auth accounts (customers)
      const { client: authClient } = createServerSupabaseAuthClient();
      if (authClient) {
        const { data: authData, error: authError } = await authClient.auth.signInWithPassword({
          email,
          password,
        });

        if (authError && /email not confirmed/i.test(authError.message)) {
          res.status(403).json({
            error:
              'Please verify your email address before signing in. Check your inbox for the verification link.',
            code: 'EMAIL_NOT_CONFIRMED',
          });
          return;
        }

        if (!authError && authData.user) {
          const existing = await findProfileById(authData.user.id);
          if (existing.tableMissing) {
            res.status(503).json({
              error:
                'Customer profiles table is missing in Supabase. Apply supabase/migrations/002_profiles_supabase_auth.sql.',
              code: 'PROFILES_TABLE_MISSING',
            });
            return;
          }

          let profile = existing.profile;
          if (!profile) {
            const meta = (authData.user.user_metadata || {}) as Record<string, unknown>;
            const fallbackName =
              typeof meta.full_name === 'string' && meta.full_name.trim()
                ? meta.full_name.trim()
                : email.split('@')[0];
            const fallbackPhone =
              typeof meta.phone === 'string' ? meta.phone.trim() : '';
            const created = await upsertCustomerProfile({
              id: authData.user.id,
              fullName: fallbackName,
              email: authData.user.email || email,
              phone: fallbackPhone,
            });
            if (created.tableMissing || !created.profile) {
              res.status(503).json({ error: 'Could not load customer profile.' });
              return;
            }
            profile = created.profile;
          }

          if (
            authData.user.app_metadata &&
            authData.user.app_metadata.role === 'admin' &&
            profile.role !== 'admin'
          ) {
            profile = { ...profile, role: 'admin' };
          }

          if (profile.status === 'suspended') {
            res.status(403).json({ error: 'This account has been suspended.' });
            return;
          }

          const db = await getDb();
          const effectiveProfile = reconcileUserSellerOwnership(profile, db.tenants);

          const token = signSessionToken({
            userId: effectiveProfile.id,
            email: effectiveProfile.email,
            role: effectiveProfile.role,
            sellerSlug: effectiveProfile.sellerSlug,
          });

          setSessionCookie(res, req, token);
          res.json({ token, user: effectiveProfile });
          return;
        }
      }

      // 2. Fallback to legacy sellers / pre-existing users in database
      const db = await getDb();
      const user = db.users.find((u) => u.email === email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (user.status === 'suspended') {
        res.status(403).json({ error: 'This account has been suspended.' });
        return;
      }

      const effectiveLegacyUser = reconcileUserSellerOwnership(toPublicUser(user), db.tenants);
      const token = signSessionToken({
        userId: effectiveLegacyUser.id,
        email: effectiveLegacyUser.email,
        role: effectiveLegacyUser.role,
        sellerSlug: effectiveLegacyUser.sellerSlug,
      });

      setSessionCookie(res, req, token);
      res.json({ token, user: effectiveLegacyUser });
    })
  );

  app.post(
    '/api/auth/logout',
    (req, res) => {
      clearSessionCookie(res, req);
      res.json({ ok: true });
    }
  );

  app.get(
    '/api/auth/me',
    requireAuth,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const authHeader = req.headers.authorization;
      const bearerToken =
        authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      if (bearerToken && !parseSessionCookie(req)) {
        setSessionCookie(res, req, bearerToken);
      }

      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const { profile } = await findProfileById(req.auth.userId);
        if (profile) {
          const base =
            req.auth.role === 'admin' && profile.role !== 'admin'
              ? { ...profile, role: 'admin' as const }
              : profile;
          res.json({
            user: reconcileUserSellerOwnership(base, db.tenants),
          });
          return;
        }
      }

      if (req.auth?.role === 'admin') {
        res.json({
          user: {
            id: req.auth.userId,
            fullName: 'KinaMall Platform Administrator',
            email: req.auth.email,
            phone: '+675 300 0000',
            role: 'admin',
            defaultAddress: {
              address: 'KinaMall HQ, Harbourside',
              city: 'Port Moresby',
              province: 'NCD',
              postalCode: '121',
            },
            savedProductIds: [],
            status: 'active',
            createdAt: new Date().toISOString(),
          } satisfies PublicUser,
        });
        return;
      }

      const user = db.users.find((u) => u.id === req.auth?.userId);
      if (!user) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      res.json({ user: reconcileUserSellerOwnership(toPublicUser(user), db.tenants) });
    })
  );

  app.post(
    '/api/tenants/:slug/claim',
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const tenant = db.tenants.find((t) => t.slug === req.params.slug);
      if (!tenant) {
        res.status(404).json({ error: 'Storefront not found.' });
        return;
      }
      if (tenant.ownerUserId) {
        res.status(409).json({
          error: 'This storefront is already claimed. Sign in with the owner email and password.',
        });
        return;
      }

      const fullName = sanitizeText(req.body?.fullName, 70, `${tenant.name} Owner`);
      const email = sanitizeText(req.body?.email, 90).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!email || !EMAIL_REGEX.test(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const passwordErr = validateCustomerPassword(password);
      if (passwordErr) {
        res.status(400).json({ error: passwordErr });
        return;
      }

      const existingProfileCheck = await findProfileByEmail(email);
      if (existingProfileCheck.profile || db.users.some((u) => u.email === email)) {
        res.status(409).json({ error: 'Email already registered. Please sign in instead.' });
        return;
      }

      const userId = `usr-seller-${Date.now().toString(36)}`;
      const newUser: StoredUserRecord = {
        id: userId,
        fullName,
        email,
        phone: tenant.businessInfo.phone,
        passwordHash: hashPassword(password),
        role: 'seller',
        sellerSlug: tenant.slug,
        defaultAddress: {
          address: tenant.businessInfo.address,
          city: tenant.location.split(',')[0] || 'Port Moresby',
          province: 'NCD',
          postalCode: '121',
        },
        savedProductIds: [],
        status: 'active',
        createdAt: new Date().toISOString(),
      };

      let updatedTenant: SellerTenant | null = null;
      let claimConflict = false;
      await updateDb((draft) => {
        const t = draft.tenants.find((item) => item.slug === req.params.slug);
        if (!t || t.ownerUserId) {
          claimConflict = true;
          return;
        }
        if (draft.users.some((u) => u.email === email)) {
          claimConflict = true;
          return;
        }
        draft.users.unshift(newUser);
        t.ownerUserId = userId;
        updatedTenant = t;
      });

      if (claimConflict || !updatedTenant) {
        res.status(409).json({
          error: 'This storefront or email is already claimed. Please sign in instead.',
        });
        return;
      }

      const token = signSessionToken({
        userId: newUser.id,
        email: newUser.email,
        role: 'seller',
        sellerSlug: tenant.slug,
      });

      setSessionCookie(res, req, token);
      res.status(201).json({ token, user: toPublicUser(newUser), tenant: updatedTenant });
    })
  );

  // ===========================================================================
  // CUSTOMER ACCOUNT ROUTES
  // ===========================================================================

  app.get(
    '/api/customer/profile',
    requireAuth,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const [{ profile }, addressesResult] = await Promise.all([
          findProfileById(req.auth.userId),
          listAddressesForUser(req.auth.userId),
        ]);
        if (profile) {
          const base =
            req.auth.role === 'admin' && profile.role !== 'admin'
              ? { ...profile, role: 'admin' as const }
              : profile;
          res.json({
            user: reconcileUserSellerOwnership(base, db.tenants),
            addresses: addressesResult.addresses,
            addressesTableMissing: addressesResult.tableMissing,
          });
          return;
        }
      }

      const user = db.users.find((u) => u.id === req.auth?.userId);
      if (!user) {
        res.status(404).json({ error: 'Customer profile not found.' });
        return;
      }
      res.json({
        user: reconcileUserSellerOwnership(toPublicUser(user), db.tenants),
        addresses: user.deliveryAddresses || [],
        addressesTableMissing: false,
      });
    })
  );

  app.patch(
    '/api/customer/profile',
    requireAuth,
    asyncRoute(async (req, res) => {
      const hasFullName = req.body?.fullName !== undefined;
      const fullName = hasFullName ? sanitizeText(req.body?.fullName, 100) : '';
      if (hasFullName && fullName.length < 2) {
        res.status(400).json({ error: 'Full name must be at least 2 characters.' });
        return;
      }

      const hasPhone = req.body?.phone !== undefined;
      const phone = hasPhone ? sanitizeText(req.body?.phone, 24) : '';
      if (hasPhone && phone && !isValidWhatsAppPhone(phone)) {
        res.status(400).json({ error: 'Enter a valid PNG phone number (e.g. +675 7123 4490).' });
        return;
      }

      const hasWhatsapp = req.body?.whatsappNumber !== undefined;
      const whatsappNumber = hasWhatsapp ? sanitizeText(req.body?.whatsappNumber, 24) : '';
      if (hasWhatsapp && whatsappNumber && !isValidWhatsAppPhone(whatsappNumber)) {
        res.status(400).json({ error: 'Enter a valid PNG WhatsApp number or leave blank.' });
        return;
      }

      let preferredContactMethod: ContactMethodPreference | undefined;
      if (req.body?.preferredContactMethod !== undefined) {
        const rawMethod = req.body.preferredContactMethod;
        if (rawMethod !== 'whatsapp' && rawMethod !== 'phone' && rawMethod !== 'email') {
          res.status(400).json({ error: 'Invalid preferred contact method.' });
          return;
        }
        preferredContactMethod = rawMethod;
      }

      const notifications = normalizeNotificationsInput(
        req.body?.notifications,
        req.auth?.role || 'customer'
      );

      const addr = req.body?.defaultAddress as Partial<PublicUser['defaultAddress']> | undefined;

      // Never allow email, role, or status updates via customer profile endpoint
      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const existing = await findProfileById(req.auth.userId);
        if (existing.profile) {
          const nextAddr: PublicUser['defaultAddress'] | undefined =
            addr && typeof addr === 'object'
              ? {
                  address:
                    typeof addr.address === 'string'
                      ? addr.address.replace(/[<>]/g, '').trim().slice(0, 140)
                      : existing.profile.defaultAddress.address,
                  city: sanitizeText(addr.city, 80, existing.profile.defaultAddress.city),
                  province: sanitizeText(addr.province, 80, existing.profile.defaultAddress.province),
                  postalCode: sanitizeText(addr.postalCode, 20, existing.profile.defaultAddress.postalCode),
                }
              : undefined;

          const { user: updatedProfile, schemaUpgradeRequired } = await updateCustomerProfileById(
            req.auth.userId,
            {
              fullName: hasFullName ? fullName : undefined,
              phone: hasPhone ? phone : undefined,
              whatsappNumber: hasWhatsapp ? whatsappNumber : undefined,
              defaultAddress: nextAddr,
              preferredContactMethod,
              notifications,
            }
          );
          if (!updatedProfile) {
            res.status(404).json({ error: 'Customer profile not found.' });
            return;
          }
          const db = await getDb();
          res.json({
            user: reconcileUserSellerOwnership(updatedProfile, db.tenants),
            schemaUpgradeRequired,
          });
          return;
        }
      }

      let updated: PublicUser | null = null;
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.auth?.userId);
        if (!user) return;
        if (hasFullName && fullName) user.fullName = fullName;
        if (hasPhone) user.phone = phone;
        if (hasWhatsapp) user.whatsappNumber = whatsappNumber;
        if (preferredContactMethod) user.preferredContactMethod = preferredContactMethod;
        if (notifications) user.notifications = notifications;
        if (addr && typeof addr === 'object') {
          user.defaultAddress = {
            address:
              typeof addr.address === 'string'
                ? addr.address.replace(/[<>]/g, '').trim().slice(0, 140)
                : user.defaultAddress.address,
            city: sanitizeText(addr.city, 80, user.defaultAddress.city),
            province: sanitizeText(addr.province, 80, user.defaultAddress.province),
            postalCode: sanitizeText(addr.postalCode, 20, user.defaultAddress.postalCode),
          };
        }
        updated = toPublicUser(user);
      });

      if (!updated) {
        res.status(404).json({ error: 'Customer profile not found.' });
        return;
      }
      res.json({ user: updated, schemaUpgradeRequired: false });
    })
  );

  app.post(
    '/api/customer/profile/avatar',
    requireAuth,
    asyncRoute(async (req, res) => {
      const validated = validateAvatarDataUrl(req.body?.dataUrl);
      if (validated.ok === false) {
        res.status(400).json({ error: validated.error });
        return;
      }

      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const existing = await findProfileById(req.auth.userId);
        if (existing.profile) {
          const uploaded = await uploadCustomerAvatar(
            req.auth.userId,
            validated.buffer,
            validated.mimeType
          );
          const db = await getDb();
          const hydratedUser = uploaded.user
            ? reconcileUserSellerOwnership(uploaded.user, db.tenants)
            : { ...existing.profile, avatarUrl: uploaded.avatarUrl };
          res.json({
            avatarPath: uploaded.avatarPath,
            avatarUrl: uploaded.avatarUrl,
            user: hydratedUser,
            schemaUpgradeRequired: uploaded.schemaUpgradeRequired,
          });
          return;
        }
      }

      let updated: PublicUser | null = null;
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.auth?.userId);
        if (!user) return;
        user.avatarUrl = validated.dataUrl;
        updated = toPublicUser(user);
      });
      if (!updated) {
        res.status(404).json({ error: 'Customer profile not found.' });
        return;
      }
      res.json({
        avatarPath: null,
        avatarUrl: validated.dataUrl,
        user: updated,
        schemaUpgradeRequired: false,
      });
    })
  );

  app.delete(
    '/api/customer/profile/avatar',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const existing = await findProfileById(req.auth.userId);
        if (existing.profile) {
          const { user, schemaUpgradeRequired } = await removeCustomerAvatar(req.auth.userId);
          const db = await getDb();
          res.json({
            user: user
              ? reconcileUserSellerOwnership({ ...user, avatarUrl: null }, db.tenants)
              : { ...existing.profile, avatarUrl: null },
            schemaUpgradeRequired,
          });
          return;
        }
      }

      let updated: PublicUser | null = null;
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.auth?.userId);
        if (!user) return;
        user.avatarUrl = null;
        updated = toPublicUser(user);
      });
      if (!updated) {
        res.status(404).json({ error: 'Customer profile not found.' });
        return;
      }
      res.json({ user: updated, schemaUpgradeRequired: false });
    })
  );

  app.get(
    '/api/customer/addresses',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const result = await listAddressesForUser(req.auth.userId);
        res.json({
          addresses: result.addresses,
          tableMissing: result.tableMissing,
        });
        return;
      }

      const db = await getDb();
      const user = db.users.find((u) => u.id === req.auth?.userId);
      if (!user) {
        res.status(404).json({ error: 'Customer account not found.' });
        return;
      }
      res.json({ addresses: user.deliveryAddresses || [], tableMissing: false });
    })
  );

  app.post(
    '/api/customer/addresses',
    requireAuth,
    asyncRoute(async (req, res) => {
      const validated = validateDeliveryAddressInput(req.body);
      if (validated.ok === false) {
        res.status(400).json({ error: validated.error });
        return;
      }

      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const result = await createAddressForUser(req.auth.userId, validated.value);
        if (result.tableMissing) {
          res.status(503).json({
            error:
              'Delivery addresses table is not yet initialized. Apply supabase/migrations/008_edit_profile_and_addresses.sql in Supabase SQL Editor.',
            code: 'ADDRESSES_TABLE_MISSING',
          });
          return;
        }
        res.status(201).json({ address: result.address, addresses: result.addresses });
        return;
      }

      let created: DeliveryAddressEntry | null = null;
      let list: DeliveryAddressEntry[] = [];
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.auth?.userId);
        if (!user) return;
        const current = user.deliveryAddresses || [];
        const shouldBeDefault = validated.value.isDefault || current.length === 0;
        created = {
          id: `addr-${Date.now().toString(36)}`,
          ...validated.value,
          isDefault: shouldBeDefault,
        };
        const updated = shouldBeDefault
          ? current.map((a) => ({ ...a, isDefault: false }))
          : current;
        user.deliveryAddresses = [created, ...updated];
        list = user.deliveryAddresses;
      });
      if (!created) {
        res.status(404).json({ error: 'Customer account not found.' });
        return;
      }
      res.status(201).json({ address: created, addresses: list });
    })
  );

  app.patch(
    '/api/customer/addresses/:addressId',
    requireAuth,
    asyncRoute(async (req, res) => {
      const validated = validateDeliveryAddressInput(req.body);
      if (validated.ok === false) {
        res.status(400).json({ error: validated.error });
        return;
      }

      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const result = await updateAddressForUser(
          req.auth.userId,
          req.params.addressId,
          validated.value
        );
        if (result.tableMissing) {
          res.status(503).json({
            error:
              'Delivery addresses table is not yet initialized. Apply supabase/migrations/008_edit_profile_and_addresses.sql in Supabase SQL Editor.',
            code: 'ADDRESSES_TABLE_MISSING',
          });
          return;
        }
        if (!result.address) {
          res.status(404).json({ error: 'Delivery address not found.' });
          return;
        }
        res.json({ address: result.address, addresses: result.addresses });
        return;
      }

      let updatedEntry: DeliveryAddressEntry | null = null;
      let list: DeliveryAddressEntry[] = [];
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.auth?.userId);
        if (!user) return;
        const current = user.deliveryAddresses || [];
        const idx = current.findIndex((a) => a.id === req.params.addressId);
        if (idx < 0) return;
        const nextEntry: DeliveryAddressEntry = {
          id: req.params.addressId,
          ...validated.value,
        };
        let nextList = current.map((a) =>
          a.id === req.params.addressId
            ? nextEntry
            : nextEntry.isDefault
              ? { ...a, isDefault: false }
              : a
        );
        if (nextList.length > 0 && !nextList.some((a) => a.isDefault)) {
          nextList = nextList.map((a, i) => ({ ...a, isDefault: i === 0 }));
        }
        user.deliveryAddresses = nextList;
        updatedEntry = nextList.find((a) => a.id === req.params.addressId) || nextEntry;
        list = nextList;
      });
      if (!updatedEntry) {
        res.status(404).json({ error: 'Delivery address not found.' });
        return;
      }
      res.json({ address: updatedEntry, addresses: list });
    })
  );

  app.post(
    '/api/customer/addresses/:addressId/default',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const result = await setDefaultAddressForUser(req.auth.userId, req.params.addressId);
        if (result.tableMissing) {
          res.status(503).json({
            error:
              'Delivery addresses table is not yet initialized. Apply supabase/migrations/008_edit_profile_and_addresses.sql in Supabase SQL Editor.',
            code: 'ADDRESSES_TABLE_MISSING',
          });
          return;
        }
        if (!result.updated) {
          res.status(404).json({ error: 'Delivery address not found.' });
          return;
        }
        res.json({ address: result.updated, addresses: result.addresses });
        return;
      }

      let updatedEntry: DeliveryAddressEntry | null = null;
      let list: DeliveryAddressEntry[] = [];
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.auth?.userId);
        if (!user) return;
        const current = user.deliveryAddresses || [];
        if (!current.some((a) => a.id === req.params.addressId)) return;
        user.deliveryAddresses = current.map((a) => ({
          ...a,
          isDefault: a.id === req.params.addressId,
        }));
        updatedEntry = user.deliveryAddresses.find((a) => a.id === req.params.addressId) || null;
        list = user.deliveryAddresses;
      });
      if (!updatedEntry) {
        res.status(404).json({ error: 'Delivery address not found.' });
        return;
      }
      res.json({ address: updatedEntry, addresses: list });
    })
  );

  app.delete(
    '/api/customer/addresses/:addressId',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const result = await deleteAddressForUser(req.auth.userId, req.params.addressId);
        if (result.tableMissing) {
          res.status(503).json({
            error:
              'Delivery addresses table is not yet initialized. Apply supabase/migrations/008_edit_profile_and_addresses.sql in Supabase SQL Editor.',
            code: 'ADDRESSES_TABLE_MISSING',
          });
          return;
        }
        if (!result.deleted) {
          res.status(404).json({ error: 'Delivery address not found.' });
          return;
        }
        res.json({ deleted: true, addresses: result.addresses });
        return;
      }

      let deleted = false;
      let list: DeliveryAddressEntry[] = [];
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.auth?.userId);
        if (!user) return;
        const current = user.deliveryAddresses || [];
        const remaining = current.filter((a) => a.id !== req.params.addressId);
        if (remaining.length === current.length) return;
        deleted = true;
        user.deliveryAddresses =
          remaining.length > 0 && !remaining.some((a) => a.isDefault)
            ? remaining.map((a, i) => ({ ...a, isDefault: i === 0 }))
            : remaining;
        list = user.deliveryAddresses;
      });
      if (!deleted) {
        res.status(404).json({ error: 'Delivery address not found.' });
        return;
      }
      res.json({ deleted: true, addresses: list });
    })
  );

  app.get(
    '/api/customer/orders',
    requireAuth,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const myOrders = db.orders.filter(
        (o) => o.customerId === req.auth?.userId || o.customer.email.toLowerCase() === req.auth?.email
      );
      res.json({ orders: myOrders });
    })
  );

  app.post(
    '/api/customer/saved/:productId',
    requireAuth,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const productExists = db.products.some((p) => p.id === req.params.productId);
      if (!productExists) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }

      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const { profile } = await findProfileById(req.auth.userId);
        if (profile) {
          const nextSaved = profile.savedProductIds.includes(req.params.productId)
            ? profile.savedProductIds
            : [req.params.productId, ...profile.savedProductIds];
          const { user: updatedProfile } = await updateCustomerProfileById(req.auth.userId, {
            savedProductIds: nextSaved,
          });
          if (updatedProfile) {
            res.json({ user: updatedProfile });
            return;
          }
        }
      }

      let updated: PublicUser | null = null;
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.auth?.userId);
        if (!user) return;
        if (!user.savedProductIds.includes(req.params.productId)) {
          user.savedProductIds.unshift(req.params.productId);
        }
        updated = toPublicUser(user);
      });
      if (!updated) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      res.json({ user: updated });
    })
  );

  app.delete(
    '/api/customer/saved/:productId',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (req.auth?.userId && isUuid(req.auth.userId)) {
        const { profile } = await findProfileById(req.auth.userId);
        if (profile) {
          const nextSaved = profile.savedProductIds.filter((id) => id !== req.params.productId);
          const { user: updatedProfile } = await updateCustomerProfileById(req.auth.userId, {
            savedProductIds: nextSaved,
          });
          if (updatedProfile) {
            res.json({ user: updatedProfile });
            return;
          }
        }
      }

      let updated: PublicUser | null = null;
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.auth?.userId);
        if (!user) return;
        user.savedProductIds = user.savedProductIds.filter((id) => id !== req.params.productId);
        updated = toPublicUser(user);
      });
      if (!updated) {
        res.status(404).json({ error: 'User account not found.' });
        return;
      }
      res.json({ user: updated });
    })
  );

  // ===========================================================================
  // PUBLIC MULTI-TENANT RESOLUTION & DIRECTORY
  // ===========================================================================

  app.get(
    '/api/tenant/resolve',
    optionalAuth,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const resolved = resolveTenantFromDb(db, req);
      const visibleTenants = db.tenants.filter(
        (t) => isTenantPubliclyPublished(t) || canInspectPrivateTenantFields(t, req.auth)
      );
      const payload: TenantResolutionResponse = {
        mode: resolved.mode,
        resolvedVia: resolved.resolvedVia,
        host: resolved.host,
        tenant: resolved.tenant ? sanitizeTenantForCaller(resolved.tenant, req.auth) : null,
        allTenants: toTenantDirectory(visibleTenants),
      };
      res.json(payload);
    })
  );

  app.get(
    '/api/tenants',
    optionalAuth,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const visibleTenants = db.tenants.filter(
        (t) => isTenantPubliclyPublished(t) || canInspectPrivateTenantFields(t, req.auth)
      );
      res.json({
        tenants: visibleTenants.map((t) => sanitizeTenantForCaller(t, req.auth)),
        directory: toTenantDirectory(visibleTenants),
        platformConfig: db.platformConfig,
      });
    })
  );

  app.get(
    '/api/tenants/:slug',
    optionalAuth,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const tenant = db.tenants.find((t) => t.slug === req.params.slug);
      if (
        !tenant ||
        (!isTenantPubliclyPublished(tenant) && !canInspectPrivateTenantFields(tenant, req.auth))
      ) {
        res.status(404).json({ error: 'Seller storefront not found.' });
        return;
      }
      res.json({ tenant: sanitizeTenantForCaller(tenant, req.auth) });
    })
  );

  app.post(
    '/api/tenants',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (!req.auth) {
        res.status(401).json({ error: 'Please sign in to set up a store.' });
        return;
      }

      const db = await getDb();
      if (!db.platformConfig.allowNewSellerRegistration && req.auth.role !== 'admin') {
        res.status(403).json({ error: 'New seller onboarding is currently paused.' });
        return;
      }

      const body = req.body as {
        name?: string;
        slug?: string;
        category?: MarketplaceCategory;
        location?: string;
        plan?: SubscriptionPlan;
        tagline?: string;
        email?: string;
        phone?: string;
        address?: string;
        hours?: string;
      };

      const name = sanitizeText(body.name, 60);
      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Seller business name must be at least 2 characters.' });
        return;
      }

      const slugCheck = validateSellerSlug(body.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
      if (!slugCheck.ok) {
        res.status(400).json({ error: slugCheck.error });
        return;
      }

      if (db.tenants.some((t) => t.slug === slugCheck.slug)) {
        res.status(409).json({
          error: `Subdomain ${slugCheck.slug}.kinamall.com is already registered.`,
        });
        return;
      }

      const category: MarketplaceCategory =
        body.category && VALID_MARKETPLACE_CATEGORIES.has(body.category)
          ? body.category
          : normalizeMarketplaceCategory(body.category, 'Home & Living');
      const location = sanitizeText(body.location, 60, 'Port Moresby, NCD');
      const plan: SubscriptionPlan =
        body.plan && body.plan in PLAN_ENTITLEMENTS ? body.plan : 'starter';
      const tagline = sanitizeText(
        body.tagline,
        140,
        `Independent ${category.toLowerCase()} storefront in ${location}.`
      );

      const provisioned = createTenantRecord({
        name,
        slug: slugCheck.slug,
        category,
        location,
        plan,
        tagline,
        email: body.email || req.auth.email,
        phone: body.phone,
        address: body.address,
        hours: body.hours,
        ownerUserId: req.auth.userId,
      });

      let updatedLegacyUser: PublicUser | null = null;
      await updateDb((draftDb) => {
        draftDb.tenants.unshift(provisioned.tenant);
        draftDb.products.unshift(provisioned.product);
        const legacyUser = draftDb.users.find((u) => u.id === req.auth?.userId);
        if (legacyUser) {
          if (legacyUser.role !== 'admin') {
            legacyUser.role = 'seller';
          }
          if (!legacyUser.sellerSlug) {
            legacyUser.sellerSlug = provisioned.tenant.slug;
          }
          updatedLegacyUser = toPublicUser(legacyUser);
        }
      });

      let updatedUser: PublicUser | null = updatedLegacyUser;
      if (!updatedUser && isUuid(req.auth.userId)) {
        updatedUser = await activateSellerProfileById(req.auth.userId, provisioned.tenant.slug);
      }

      if (!updatedUser) {
        const latestDb = await getDb();
        if (isUuid(req.auth.userId)) {
          const { profile } = await findProfileById(req.auth.userId);
          if (profile) {
            updatedUser = reconcileUserSellerOwnership(profile, latestDb.tenants);
          }
        }
      }

      const refreshedRole: PublicUser['role'] =
        updatedUser?.role ?? (req.auth.role === 'admin' ? 'admin' : 'seller');
      const refreshedSlug =
        updatedUser?.sellerSlug ?? req.auth.sellerSlug ?? provisioned.tenant.slug;

      const refreshedToken = signSessionToken({
        userId: req.auth.userId,
        email: req.auth.email,
        role: refreshedRole,
        sellerSlug: refreshedSlug,
      });

      setSessionCookie(res, req, refreshedToken);
      res.status(201).json({
        ...provisioned,
        token: refreshedToken,
        ...(updatedUser ? { user: updatedUser } : {}),
      });
    })
  );

  // ===========================================================================
  // DEDICATED STORE SETUP WORKFLOW (DRAFT, PUBLISH, BRANDING UPLOAD)
  // ===========================================================================

  const STORE_ASSETS_BUCKET = 'store-assets';
  const resolveStoreAssetUploadDir = () =>
    process.env.VERCEL
      ? path.join(os.tmpdir(), 'kinamall-store-assets')
      : path.resolve(process.cwd(), 'data', 'uploads', 'store-assets');

  const isTenantOwnedByAuth = (
    tenant: SellerTenant,
    auth: NonNullable<AuthenticatedRequest['auth']>
  ): boolean => {
    if (auth.role === 'admin') return true;
    if (tenant.ownerUserId) return tenant.ownerUserId === auth.userId;
    return auth.role === 'seller' && auth.sellerSlug === tenant.slug;
  };

  const buildPolicyContentPages = (
    existingPages: StorefrontConfig['contentPages'],
    storeName: string,
    deliveryInfo: string,
    returnsPolicy: string,
    shippingPolicy: string,
    warrantyPolicy: string
  ): StorefrontConfig['contentPages'] => {
    const customPages = existingPages.filter(
      (p) => p.slug !== 'shipping' && p.slug !== 'returns' && p.slug !== 'warranty'
    );
    const updated: StorefrontConfig['contentPages'] = [...customPages];
    if (shippingPolicy || deliveryInfo) {
      updated.push({
        id: 'page-shipping',
        slug: 'shipping',
        title: 'Shipping & Handling',
        subtitle: deliveryInfo || `Delivery & fulfillment standards for ${storeName}`,
        body: shippingPolicy || deliveryInfo,
        visible: true,
      });
    }
    if (returnsPolicy) {
      updated.push({
        id: 'page-returns',
        slug: 'returns',
        title: 'Returns & Refunds',
        subtitle: `${storeName} customer return guidelines`,
        body: returnsPolicy,
        visible: true,
      });
    }
    if (warrantyPolicy) {
      updated.push({
        id: 'page-warranty',
        slug: 'warranty',
        title: 'Warranty & Store Policy',
        subtitle: `Quality commitment from ${storeName}`,
        body: warrantyPolicy,
        visible: true,
      });
    }
    return updated.slice(0, 5);
  };

  app.get(
    '/api/uploads/store-assets/:ownerKey/:filename',
    (req, res) => {
      const ownerKey = req.params.ownerKey;
      const filename = req.params.filename;
      if (
        !/^[a-zA-Z0-9_-]{3,80}$/.test(ownerKey) ||
        !/^(logo|banner)-[a-f0-9-]{8,40}\.(png|jpg|webp)$/.test(filename)
      ) {
        res.status(404).end();
        return;
      }
      const rootDir = resolveStoreAssetUploadDir();
      const targetPath = path.resolve(rootDir, ownerKey, filename);
      if (!targetPath.startsWith(rootDir + path.sep) || !fs.existsSync(targetPath)) {
        res.status(404).end();
        return;
      }
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.sendFile(targetPath);
    }
  );

  app.post(
    '/api/seller/store-setup/upload-image',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (!req.auth) {
        res.status(401).json({ error: 'Please sign in to upload store images.' });
        return;
      }
      const kind = req.body?.kind === 'banner' ? 'banner' : req.body?.kind === 'logo' ? 'logo' : null;
      if (!kind) {
        res.status(400).json({ error: 'Image upload kind must be "logo" or "banner".' });
        return;
      }

      const validated = validateAvatarDataUrl(req.body?.dataUrl);
      if (validated.ok === false) {
        res.status(400).json({
          error: validated.error.replace('Profile picture', 'Store branding image'),
        });
        return;
      }

      const ext =
        validated.mimeType === 'image/png'
          ? 'png'
          : validated.mimeType === 'image/webp'
            ? 'webp'
            : 'jpg';
      const safeOwnerKey = req.auth.userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
      const filename = `${kind}-${crypto.randomUUID()}.${ext}`;

      const { client, usingServiceRole } = getServerSupabaseDbClient();
      if (client && usingServiceRole) {
        try {
          const { data: buckets } = await client.storage.listBuckets();
          const exists = (buckets || []).some(
            (b) => b.id === STORE_ASSETS_BUCKET || b.name === STORE_ASSETS_BUCKET
          );
          if (!exists) {
            await client.storage.createBucket(STORE_ASSETS_BUCKET, {
              public: true,
              fileSizeLimit: MAX_AVATAR_BYTES,
              allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
            });
          }
          const objectPath = `${safeOwnerKey}/${filename}`;
          const { error: uploadErr } = await client.storage
            .from(STORE_ASSETS_BUCKET)
            .upload(objectPath, validated.buffer, {
              contentType: validated.mimeType,
              upsert: true,
              cacheControl: '3600',
            });
          if (!uploadErr) {
            const { data: urlData } = client.storage
              .from(STORE_ASSETS_BUCKET)
              .getPublicUrl(objectPath);
            if (urlData?.publicUrl) {
              res.json({ imageUrl: urlData.publicUrl, storage: 'supabase' });
              return;
            }
          }
        } catch {
          // Handled cleanly below
        }
      }

      if (isStrictProductionPersistence()) {
        res.status(503).json({
          error:
            'Store asset upload requires Supabase Storage (store-assets bucket) and SUPABASE_SERVICE_ROLE_KEY in production.',
          code: 'STORAGE_UNAVAILABLE',
        });
        return;
      }

      const targetDir = path.join(resolveStoreAssetUploadDir(), safeOwnerKey);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, filename), validated.buffer);

      res.json({
        imageUrl: `/api/uploads/store-assets/${safeOwnerKey}/${filename}`,
        storage: 'local',
      });
    })
  );

  app.get(
    '/api/seller/store-setup',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (!req.auth) {
        res.status(401).json({ error: 'Please sign in to access Store Setup.' });
        return;
      }
      const db = await getDb();
      const ownedStores = db.tenants.filter((t) =>
        req.auth?.role === 'admin' ? true : isTenantOwnedByAuth(t, req.auth!)
      );

      const requestedSlug =
        typeof req.query.slug === 'string' ? req.query.slug.trim().toLowerCase() : '';
      const isNewMode = req.query.new === '1';

      let activeStore: SellerTenant | null = null;
      if (requestedSlug) {
        const match = db.tenants.find((t) => t.slug === requestedSlug);
        if (!match) {
          res.status(404).json({ error: 'Storefront not found.' });
          return;
        }
        if (!isTenantOwnedByAuth(match, req.auth)) {
          res.status(403).json({ error: 'You do not have permission to manage this storefront.' });
          return;
        }
        activeStore = match;
      } else if (!isNewMode) {
        activeStore =
          ownedStores.find((t) => t.slug === req.auth?.sellerSlug) || ownedStores[0] || null;
      }

      let profileDefaults: {
        fullName: string;
        email: string;
        phone: string;
        whatsappNumber: string;
        province: string;
        townCity: string;
        address: string;
      } = {
        fullName: '',
        email: req.auth.email,
        phone: '',
        whatsappNumber: '',
        province: 'National Capital District',
        townCity: 'Port Moresby',
        address: '',
      };

      if (isUuid(req.auth.userId)) {
        const { profile } = await findProfileById(req.auth.userId);
        if (profile) {
          profileDefaults = {
            fullName: profile.fullName,
            email: profile.email,
            phone: profile.phone,
            whatsappNumber: profile.whatsappNumber || profile.phone,
            province: profile.defaultAddress.province || 'National Capital District',
            townCity: profile.defaultAddress.city || 'Port Moresby',
            address: profile.defaultAddress.address || '',
          };
        }
      } else {
        const legacy = db.users.find((u) => u.id === req.auth?.userId);
        if (legacy) {
          profileDefaults = {
            fullName: legacy.fullName,
            email: legacy.email,
            phone: legacy.phone,
            whatsappNumber: legacy.whatsappNumber || legacy.phone,
            province: legacy.defaultAddress.province || 'National Capital District',
            townCity: legacy.defaultAddress.city || 'Port Moresby',
            address: legacy.defaultAddress.address || '',
          };
        }
      }

      res.json({
        stores: ownedStores,
        activeStore,
        profileDefaults,
      });
    })
  );

  interface StoreSetupPayload {
    targetSlug?: string;
    setupTheme?: StoreSetupThemeId;
    name?: string;
    slug?: string;
    category?: MarketplaceCategory;
    description?: string;
    logoImageUrl?: string;
    bannerImageUrl?: string;
    province?: string;
    townCity?: string;
    address?: string;
    whatsapp?: string;
    phone?: string;
    email?: string;
    hours?: string;
    deliveryInfo?: string;
    returnsPolicy?: string;
    shippingPolicy?: string;
    warrantyPolicy?: string;
    plan?: SubscriptionPlan;
  }

  app.put(
    '/api/seller/store-setup/draft',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (!req.auth) {
        res.status(401).json({ error: 'Please sign in to save your store draft.' });
        return;
      }
      const db = await getDb();
      const body = (req.body || {}) as StoreSetupPayload;
      const targetSlug =
        typeof body.targetSlug === 'string' ? body.targetSlug.trim().toLowerCase() : '';

      const existingTarget = targetSlug
        ? db.tenants.find((t) => t.slug === targetSlug)
        : undefined;

      if (targetSlug && !existingTarget) {
        res.status(404).json({ error: 'Target storefront not found.' });
        return;
      }
      if (existingTarget && !isTenantOwnedByAuth(existingTarget, req.auth)) {
        res.status(403).json({ error: 'You do not have permission to manage this storefront.' });
        return;
      }
      if (!existingTarget && !db.platformConfig.allowNewSellerRegistration && req.auth.role !== 'admin') {
        res.status(403).json({ error: 'New seller onboarding is currently paused.' });
        return;
      }

      const setupTheme: StoreSetupThemeId = isValidStoreSetupThemeId(body.setupTheme)
        ? body.setupTheme
        : existingTarget
          ? inferSetupThemeFromConfig(existingTarget.draftConfig)
          : 'classic';

      const name = sanitizeText(body.name, 60, existingTarget?.name || '');
      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Store name must be at least 2 characters to save a draft.' });
        return;
      }

      const rawSlug =
        typeof body.slug === 'string' && body.slug.trim()
          ? body.slug
          : existingTarget?.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const slugCheck = validateSellerSlug(rawSlug);
      if (!slugCheck.ok) {
        res.status(400).json({ error: slugCheck.error });
        return;
      }

      const slugConflict = db.tenants.find(
        (t) => t.slug === slugCheck.slug && t.id !== existingTarget?.id
      );
      if (slugConflict) {
        res.status(409).json({
          error: `Subdomain ${slugCheck.slug}.kinamall.com is already registered.`,
        });
        return;
      }

      const category: MarketplaceCategory =
        body.category && VALID_MARKETPLACE_CATEGORIES.has(body.category)
          ? body.category
          : existingTarget?.category || normalizeMarketplaceCategory(body.category, 'Home & Living');

      const province = sanitizeText(body.province, 80, existingTarget?.businessInfo.province || '');
      const townCity = sanitizeText(body.townCity, 80, existingTarget?.businessInfo.townCity || '');
      const locationLabel =
        townCity && province
          ? `${townCity}, ${province}`
          : townCity || province || existingTarget?.location || 'Port Moresby, NCD';

      const description = sanitizeText(
        body.description,
        400,
        existingTarget?.description || ''
      );
      const logoImageUrl =
        typeof body.logoImageUrl === 'string'
          ? sanitizeSafeImageUrl(body.logoImageUrl, '')
          : existingTarget?.draftConfig.logoImageUrl || '';
      const bannerImageUrl =
        typeof body.bannerImageUrl === 'string'
          ? sanitizeSafeImageUrl(body.bannerImageUrl, '')
          : existingTarget?.draftConfig.hero.bannerImageUrl || '';

      const email = sanitizeText(body.email, 80, existingTarget?.businessInfo.email || req.auth.email);
      const phone = sanitizeText(body.phone, 32, existingTarget?.businessInfo.phone || '');
      const whatsapp = sanitizeText(
        body.whatsapp,
        32,
        existingTarget?.businessInfo.whatsapp || phone
      );
      const address = sanitizeText(body.address, 140, existingTarget?.businessInfo.address || '');
      const hours = sanitizeText(
        body.hours,
        60,
        existingTarget?.businessInfo.hours || 'Mon–Sat · 8:30 AM – 5:30 PM PGT'
      );
      const deliveryInfo = sanitizeText(
        body.deliveryInfo,
        240,
        existingTarget?.businessInfo.fulfillmentNote || ''
      );
      const returnsPolicy = sanitizeText(
        body.returnsPolicy,
        1200,
        existingTarget?.businessInfo.returnsPolicy || ''
      );
      const shippingPolicy = sanitizeText(
        body.shippingPolicy,
        1200,
        existingTarget?.businessInfo.shippingPolicy || ''
      );
      const warrantyPolicy = sanitizeText(
        body.warrantyPolicy,
        1200,
        existingTarget?.businessInfo.warrantyPolicy || ''
      );

      let savedTenant: SellerTenant | null = null;
      let createdProduct: Product | undefined;

      if (!existingTarget) {
        const plan: SubscriptionPlan =
          body.plan && body.plan in PLAN_ENTITLEMENTS ? body.plan : 'starter';
        const tagline = sanitizeText(
          description,
          140,
          `Independent ${category.toLowerCase()} storefront in ${locationLabel}.`
        );
        const provisioned = createTenantRecord({
          name,
          slug: slugCheck.slug,
          category,
          location: locationLabel,
          plan,
          tagline,
          email: email || req.auth.email,
          phone: phone || whatsapp,
          address: address || locationLabel,
          hours,
          ownerUserId: req.auth.userId,
        });

        const draftThemeId =
          plan === 'starter'
            ? provisioned.tenant.draftConfig.themeId
            : getUnderlyingThemeId(setupTheme);
        const preset = THEME_PRESETS[draftThemeId];
        const nextDraftConfig: StorefrontConfig = {
          ...provisioned.tenant.draftConfig,
          themeId: draftThemeId,
          setupTheme,
          isPublished: false,
          logoImageUrl,
          tagline,
          colors: plan === 'starter' ? provisioned.tenant.draftConfig.colors : { ...preset.colors },
          fontPair:
            plan === 'starter' ? provisioned.tenant.draftConfig.fontPair : preset.defaultFontPair,
          productLayout:
            plan === 'starter'
              ? provisioned.tenant.draftConfig.productLayout
              : preset.defaultProductLayout,
          hero: {
            ...provisioned.tenant.draftConfig.hero,
            bannerImageUrl: bannerImageUrl || preset.bannerImageUrl,
            subheadline: tagline,
          },
          contentPages: buildPolicyContentPages(
            provisioned.tenant.draftConfig.contentPages,
            name,
            deliveryInfo,
            returnsPolicy,
            shippingPolicy,
            warrantyPolicy
          ),
        };

        provisioned.tenant.description = description;
        provisioned.tenant.businessInfo = {
          email,
          phone,
          whatsapp,
          province,
          townCity,
          address,
          hours,
          fulfillmentNote: deliveryInfo,
          returnsPolicy,
          shippingPolicy,
          warrantyPolicy,
        };
        provisioned.tenant.draftConfig = nextDraftConfig;
        provisioned.tenant.publishedConfig = {
          ...structuredClone(nextDraftConfig),
          isPublished: false,
        };
        provisioned.tenant.hasUnpublishedChanges = true;
        createdProduct = provisioned.product;

        await updateDb((draftDb) => {
          draftDb.tenants.unshift(provisioned.tenant);
          draftDb.products.unshift(provisioned.product);
          const legacyUser = draftDb.users.find((u) => u.id === req.auth?.userId);
          if (legacyUser) {
            if (legacyUser.role !== 'admin') legacyUser.role = 'seller';
            if (!legacyUser.sellerSlug) legacyUser.sellerSlug = provisioned.tenant.slug;
          }
        });
        savedTenant = provisioned.tenant;
      } else {
        await updateDb((draftDb) => {
          const t = draftDb.tenants.find((item) => item.id === existingTarget.id);
          if (!t) return;

          const isUnpublishedStore = t.publishedConfig?.isPublished === false;
          const nextUnderlyingTheme =
            t.plan === 'starter' ? t.draftConfig.themeId : getUnderlyingThemeId(setupTheme);
          const preset = THEME_PRESETS[nextUnderlyingTheme];
          const themeChanged = inferSetupThemeFromConfig(t.draftConfig) !== setupTheme;
          const nextTagline = sanitizeText(description, 140, t.draftConfig.tagline);
          const nextBrandMark =
            name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || '')
              .join('') || t.draftConfig.brandMarkText;

          t.businessInfo = {
            email,
            phone,
            whatsapp,
            province,
            townCity,
            address,
            hours,
            fulfillmentNote: deliveryInfo,
            returnsPolicy,
            shippingPolicy,
            warrantyPolicy,
          };

          t.draftConfig = {
            ...t.draftConfig,
            themeId: nextUnderlyingTheme,
            setupTheme,
            isPublished: !isUnpublishedStore,
            brandMarkText: nextBrandMark,
            logoImageUrl,
            tagline: nextTagline,
            ...(t.plan !== 'starter' && themeChanged
              ? {
                  colors: { ...preset.colors },
                  fontPair: preset.defaultFontPair,
                  productLayout: preset.defaultProductLayout,
                }
              : {}),
            hero: {
              ...t.draftConfig.hero,
              headline: `${name} — Official Storefront`,
              subheadline: nextTagline,
              bannerImageUrl:
                bannerImageUrl ||
                (themeChanged ? preset.bannerImageUrl : t.draftConfig.hero.bannerImageUrl),
            },
            contentPages: buildPolicyContentPages(
              t.draftConfig.contentPages,
              name,
              deliveryInfo,
              returnsPolicy,
              shippingPolicy,
              warrantyPolicy
            ),
            draftSetupMeta: isUnpublishedStore
              ? undefined
              : {
                  name,
                  slug: t.slug,
                  category,
                  location: locationLabel,
                  description,
                },
          };

          if (isUnpublishedStore) {
            const oldSlug = t.slug;
            t.name = name;
            t.slug = slugCheck.slug;
            t.category = category;
            t.location = locationLabel;
            t.description = description;
            t.customDomain.cnameTarget = `${slugCheck.slug}.kinamall.com`;
            t.publishedConfig = {
              ...structuredClone(t.draftConfig),
              isPublished: false,
            };
            for (const prod of draftDb.products) {
              if (prod.sellerId === t.id) {
                prod.sellerSlug = slugCheck.slug;
                prod.sellerName = name;
                if (prod.id === `prod-${oldSlug}-1`) {
                  prod.title = `${name} Signature Item`;
                  prod.category = category;
                  prod.marketplaceCategory = category;
                }
              }
            }
          }

          t.hasUnpublishedChanges = true;
          t.updatedAt = new Date().toISOString();
          savedTenant = t;
        });
      }

      if (!savedTenant) {
        res.status(500).json({ error: 'Failed to save store draft.' });
        return;
      }

      let updatedUser: PublicUser | null = null;
      if (isUuid(req.auth.userId)) {
        updatedUser = await activateSellerProfileById(req.auth.userId, savedTenant.slug);
      } else {
        const latestDb = await getDb();
        const legacy = latestDb.users.find((u) => u.id === req.auth?.userId);
        if (legacy) {
          updatedUser = reconcileUserSellerOwnership(toPublicUser(legacy), latestDb.tenants);
        }
      }

      const refreshedRole: PublicUser['role'] =
        updatedUser?.role ?? (req.auth.role === 'admin' ? 'admin' : 'seller');
      const refreshedSlug =
        updatedUser?.sellerSlug ?? req.auth.sellerSlug ?? savedTenant.slug;
      const refreshedToken = signSessionToken({
        userId: req.auth.userId,
        email: req.auth.email,
        role: refreshedRole,
        sellerSlug: refreshedSlug,
      });

      setSessionCookie(res, req, refreshedToken);
      res.json({
        tenant: savedTenant,
        ...(createdProduct ? { product: createdProduct } : {}),
        token: refreshedToken,
        ...(updatedUser ? { user: updatedUser } : {}),
      });
    })
  );

  app.post(
    '/api/seller/store-setup/publish',
    requireAuth,
    asyncRoute(async (req, res) => {
      if (!req.auth) {
        res.status(401).json({ error: 'Please sign in to publish your store.' });
        return;
      }
      const db = await getDb();
      const body = (req.body || {}) as StoreSetupPayload;
      const targetSlug =
        typeof body.targetSlug === 'string' ? body.targetSlug.trim().toLowerCase() : '';

      const existingTarget = targetSlug
        ? db.tenants.find((t) => t.slug === targetSlug)
        : undefined;

      if (targetSlug && !existingTarget) {
        res.status(404).json({ error: 'Target storefront not found.' });
        return;
      }
      if (existingTarget && !isTenantOwnedByAuth(existingTarget, req.auth)) {
        res.status(403).json({ error: 'You do not have permission to publish this storefront.' });
        return;
      }
      if (!existingTarget && !db.platformConfig.allowNewSellerRegistration && req.auth.role !== 'admin') {
        res.status(403).json({ error: 'New seller onboarding is currently paused.' });
        return;
      }

      const fieldErrors: Record<string, string> = {};
      if (body.setupTheme !== undefined && !isValidStoreSetupThemeId(body.setupTheme)) {
        fieldErrors.setupTheme = 'Please choose the Classic storefront theme.';
      }

      const name = sanitizeText(body.name, 60);
      if (name.length < 2) {
        fieldErrors.name = 'Store name must be at least 2 characters.';
      }

      const rawSlug =
        typeof body.slug === 'string' && body.slug.trim()
          ? body.slug
          : existingTarget?.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const slugCheck = validateSellerSlug(rawSlug);
      if (!slugCheck.ok) {
        fieldErrors.slug = slugCheck.error || 'Enter a valid subdomain slug.';
      } else {
        const conflict = db.tenants.find(
          (t) => t.slug === slugCheck.slug && t.id !== existingTarget?.id
        );
        if (conflict) {
          fieldErrors.slug = `Subdomain ${slugCheck.slug}.kinamall.com is already taken.`;
        }
      }

      if (!body.category || !VALID_MARKETPLACE_CATEGORIES.has(body.category)) {
        fieldErrors.category = 'Please select a valid marketplace category.';
      }

      const description = sanitizeText(body.description, 400);
      if (description.length < 15) {
        fieldErrors.description = 'Store description must be at least 15 characters.';
      }

      const province = sanitizeText(body.province, 80);
      if (province.length < 2) {
        fieldErrors.province = 'Please select your PNG province.';
      }

      const townCity = sanitizeText(body.townCity, 80);
      if (townCity.length < 2) {
        fieldErrors.townCity = 'Please select or enter your town or city.';
      }

      const address = sanitizeText(body.address, 140);
      if (address.length < 4) {
        fieldErrors.address = 'Enter a street, suburb, or pickup address (at least 4 characters).';
      }

      const whatsapp = sanitizeText(body.whatsapp, 32);
      if (!whatsapp || !isValidWhatsAppPhone(whatsapp)) {
        fieldErrors.whatsapp = 'Enter a valid PNG WhatsApp number (e.g. +675 7123 4490).';
      }

      const phone = sanitizeText(body.phone, 32);
      if (!phone || !isValidWhatsAppPhone(phone)) {
        fieldErrors.phone = 'Enter a valid PNG contact phone number.';
      }

      const email = sanitizeText(body.email, 80).toLowerCase();
      if (!email || !EMAIL_REGEX.test(email)) {
        fieldErrors.email = 'Enter a valid business email address.';
      }

      const deliveryInfo = sanitizeText(body.deliveryInfo, 240);
      if (deliveryInfo.length < 10) {
        fieldErrors.deliveryInfo = 'Describe how orders are delivered or picked up (min 10 characters).';
      }

      const returnsPolicy = sanitizeText(body.returnsPolicy, 1200);
      if (returnsPolicy.length < 10) {
        fieldErrors.returnsPolicy = 'Returns & refunds policy is required before publishing (min 10 characters).';
      }

      const shippingPolicy = sanitizeText(body.shippingPolicy, 1200);
      if (shippingPolicy.length < 10) {
        fieldErrors.shippingPolicy = 'Shipping & handling policy is required before publishing (min 10 characters).';
      }

      const warrantyPolicy = sanitizeText(body.warrantyPolicy, 1200);

      if (Object.keys(fieldErrors).length > 0) {
        res.status(400).json({
          error: 'Complete all required store details and policies before publishing your store.',
          fieldErrors,
        });
        return;
      }

      const setupTheme: StoreSetupThemeId = isValidStoreSetupThemeId(body.setupTheme)
        ? body.setupTheme
        : 'classic';
      const category = body.category as MarketplaceCategory;
      const locationLabel = `${townCity}, ${province}`;
      const logoImageUrl =
        typeof body.logoImageUrl === 'string'
          ? sanitizeSafeImageUrl(body.logoImageUrl, '')
          : existingTarget?.draftConfig.logoImageUrl || '';
      const bannerImageUrl =
        typeof body.bannerImageUrl === 'string'
          ? sanitizeSafeImageUrl(body.bannerImageUrl, '')
          : existingTarget?.draftConfig.hero.bannerImageUrl || '';
      const hours = sanitizeText(
        body.hours,
        60,
        existingTarget?.businessInfo.hours || 'Mon–Sat · 8:30 AM – 5:30 PM PGT'
      );
      const tagline = sanitizeText(description, 140, description);
      const brandMarkText =
        name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('') || 'KM';

      let publishedTenant: SellerTenant | null = null;
      let createdProduct: Product | undefined;

      if (!existingTarget) {
        const plan: SubscriptionPlan =
          body.plan && body.plan in PLAN_ENTITLEMENTS ? body.plan : 'starter';
        const provisioned = createTenantRecord({
          name,
          slug: slugCheck.slug,
          category,
          location: locationLabel,
          plan,
          tagline,
          email,
          phone,
          address,
          hours,
          ownerUserId: req.auth.userId,
        });
        const nextUnderlyingTheme =
          plan === 'starter'
            ? provisioned.tenant.draftConfig.themeId
            : getUnderlyingThemeId(setupTheme);
        const preset = THEME_PRESETS[nextUnderlyingTheme];
        const nextConfig: StorefrontConfig = {
          ...provisioned.tenant.draftConfig,
          themeId: nextUnderlyingTheme,
          setupTheme,
          isPublished: true,
          brandMarkText,
          logoImageUrl,
          tagline,
          colors: plan === 'starter' ? provisioned.tenant.draftConfig.colors : { ...preset.colors },
          fontPair:
            plan === 'starter' ? provisioned.tenant.draftConfig.fontPair : preset.defaultFontPair,
          productLayout:
            plan === 'starter'
              ? provisioned.tenant.draftConfig.productLayout
              : preset.defaultProductLayout,
          hero: {
            ...provisioned.tenant.draftConfig.hero,
            headline: `${name} — Official Storefront`,
            subheadline: tagline,
            bannerImageUrl: bannerImageUrl || preset.bannerImageUrl,
          },
          contentPages: buildPolicyContentPages(
            provisioned.tenant.draftConfig.contentPages,
            name,
            deliveryInfo,
            returnsPolicy,
            shippingPolicy,
            warrantyPolicy
          ),
        };
        provisioned.tenant.description = description;
        provisioned.tenant.businessInfo = {
          email,
          phone,
          whatsapp,
          province,
          townCity,
          address,
          hours,
          fulfillmentNote: deliveryInfo,
          returnsPolicy,
          shippingPolicy,
          warrantyPolicy,
        };
        provisioned.tenant.draftConfig = nextConfig;
        provisioned.tenant.publishedConfig = structuredClone(nextConfig);
        provisioned.tenant.hasUnpublishedChanges = false;
        createdProduct = provisioned.product;

        await updateDb((draftDb) => {
          draftDb.tenants.unshift(provisioned.tenant);
          draftDb.products.unshift(provisioned.product);
          const legacyUser = draftDb.users.find((u) => u.id === req.auth?.userId);
          if (legacyUser) {
            if (legacyUser.role !== 'admin') legacyUser.role = 'seller';
            if (!legacyUser.sellerSlug) legacyUser.sellerSlug = provisioned.tenant.slug;
          }
        });
        publishedTenant = provisioned.tenant;
      } else {
        await updateDb((draftDb) => {
          const t = draftDb.tenants.find((item) => item.id === existingTarget.id);
          if (!t) return;

          const canChangeSlug = t.publishedConfig?.isPublished === false;
          const nextSlug = canChangeSlug ? slugCheck.slug : t.slug;
          const nextUnderlyingTheme =
            t.plan === 'starter' ? t.draftConfig.themeId : getUnderlyingThemeId(setupTheme);
          const preset = THEME_PRESETS[nextUnderlyingTheme];
          const themeChanged = inferSetupThemeFromConfig(t.draftConfig) !== setupTheme;

          t.name = name;
          t.slug = nextSlug;
          t.category = category;
          t.location = locationLabel;
          t.description = description;
          t.customDomain.cnameTarget = `${nextSlug}.kinamall.com`;
          t.businessInfo = {
            email,
            phone,
            whatsapp,
            province,
            townCity,
            address,
            hours,
            fulfillmentNote: deliveryInfo,
            returnsPolicy,
            shippingPolicy,
            warrantyPolicy,
          };

          const finalizedConfig: StorefrontConfig = {
            ...t.draftConfig,
            themeId: nextUnderlyingTheme,
            setupTheme,
            isPublished: true,
            brandMarkText,
            logoImageUrl,
            tagline,
            ...(t.plan !== 'starter' && themeChanged
              ? {
                  colors: { ...preset.colors },
                  fontPair: preset.defaultFontPair,
                  productLayout: preset.defaultProductLayout,
                }
              : {}),
            hero: {
              ...t.draftConfig.hero,
              headline: `${name} — Official Storefront`,
              subheadline: tagline,
              bannerImageUrl:
                bannerImageUrl || t.draftConfig.hero.bannerImageUrl || preset.bannerImageUrl,
            },
            contentPages: buildPolicyContentPages(
              t.draftConfig.contentPages,
              name,
              deliveryInfo,
              returnsPolicy,
              shippingPolicy,
              warrantyPolicy
            ),
          };
          delete finalizedConfig.draftSetupMeta;

          t.draftConfig = finalizedConfig;
          t.publishedConfig = structuredClone(finalizedConfig);
          t.hasUnpublishedChanges = false;
          t.updatedAt = new Date().toISOString();

          for (const prod of draftDb.products) {
            if (prod.sellerId === t.id) {
              prod.sellerSlug = nextSlug;
              prod.sellerName = name;
            }
          }

          publishedTenant = t;
        });
      }

      if (!publishedTenant) {
        res.status(500).json({ error: 'Failed to publish storefront.' });
        return;
      }

      let updatedUser: PublicUser | null = null;
      if (isUuid(req.auth.userId)) {
        updatedUser = await activateSellerProfileById(req.auth.userId, publishedTenant.slug);
      } else {
        const latestDb = await getDb();
        const legacy = latestDb.users.find((u) => u.id === req.auth?.userId);
        if (legacy) {
          updatedUser = reconcileUserSellerOwnership(toPublicUser(legacy), latestDb.tenants);
        }
      }

      const refreshedRole: PublicUser['role'] =
        updatedUser?.role ?? (req.auth.role === 'admin' ? 'admin' : 'seller');
      const refreshedSlug =
        updatedUser?.sellerSlug ?? req.auth.sellerSlug ?? publishedTenant.slug;
      const refreshedToken = signSessionToken({
        userId: req.auth.userId,
        email: req.auth.email,
        role: refreshedRole,
        sellerSlug: refreshedSlug,
      });

      setSessionCookie(res, req, refreshedToken);
      res.json({
        tenant: publishedTenant,
        ...(createdProduct ? { product: createdProduct } : {}),
        token: refreshedToken,
        ...(updatedUser ? { user: updatedUser } : {}),
      });
    })
  );

  // ===========================================================================
  // SELLER DASHBOARD & STORE BUILDER (TENANT-OWNED OR ADMIN)
  // ===========================================================================

  app.get(
    '/api/seller/:slug/dashboard',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const tenant = db.tenants.find((t) => t.slug === req.params.slug);
      if (!tenant) {
        res.status(404).json({ error: 'Seller storefront not found.' });
        return;
      }

      const sellerProducts = db.products.filter((p) => p.sellerId === tenant.id);
      const sellerOrders = db.orders.filter((o) => o.items.some((i) => i.sellerId === tenant.id));

      let totalRevenuePgk = 0;
      let settledPgk = 0;
      let pendingPgk = 0;
      const payoutRecords: Array<{
        orderNumber: string;
        customerName: string;
        grossPgk: number;
        commissionPgk: number;
        netPgk: number;
        payoutStatus: 'Pending' | 'Settled';
        orderStatus: OrderStatus;
        createdAt: string;
      }> = [];

      for (const order of sellerOrders) {
        const sub = order.sellerSubtotals.find((s) => s.sellerId === tenant.id);
        if (sub) {
          totalRevenuePgk += sub.subtotal;
          const commission = Math.round(sub.subtotal * (db.platformConfig.commissionRatePct / 100) * 100) / 100;
          const net = Math.round((sub.subtotal - commission) * 100) / 100;
          if (sub.payoutStatus === 'Settled') settledPgk += net;
          else pendingPgk += net;

          payoutRecords.push({
            orderNumber: order.orderNumber,
            customerName: order.customer.fullName,
            grossPgk: sub.subtotal,
            commissionPgk: commission,
            netPgk: net,
            payoutStatus: sub.payoutStatus,
            orderStatus: order.status,
            createdAt: order.createdAt,
          });
        }
      }

      res.json({
        tenant,
        analytics: {
          totalRevenuePgk: Math.round(totalRevenuePgk * 100) / 100,
          settledPgk: Math.round(settledPgk * 100) / 100,
          pendingPgk: Math.round(pendingPgk * 100) / 100,
          orderCount: sellerOrders.length,
          productCount: sellerProducts.length,
          lowStockCount: sellerProducts.filter((p) => p.stock <= 10).length,
        },
        products: sellerProducts,
        orders: sellerOrders,
        payoutRecords,
      });
    })
  );

  app.patch(
    '/api/tenants/:slug/plan',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      const plan = req.body?.plan as SubscriptionPlan;
      if (!plan || !(plan in PLAN_ENTITLEMENTS)) {
        res.status(400).json({ error: 'Invalid subscription plan tier.' });
        return;
      }

      let updatedTenant: SellerTenant | null = null;
      await updateDb((db) => {
        const tenant = db.tenants.find((t) => t.slug === req.params.slug);
        if (!tenant) return;
        tenant.plan = plan;
        if (plan === 'starter') {
          tenant.draftConfig = enforcePlanAndSanitizeConfig(
            tenant.draftConfig,
            tenant.draftConfig,
            plan
          );
          tenant.publishedConfig = enforcePlanAndSanitizeConfig(
            tenant.publishedConfig,
            tenant.publishedConfig,
            plan
          );
        }
        tenant.updatedAt = new Date().toISOString();
        updatedTenant = tenant;
      });

      res.json({ tenant: updatedTenant });
    })
  );

  app.put(
    '/api/tenants/:slug/theme/draft',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      const incomingConfig = req.body?.config as Partial<StorefrontConfig> | undefined;
      const incomingBusinessInfo = req.body?.businessInfo as Partial<SellerTenant['businessInfo']> | undefined;

      if (!incomingConfig || typeof incomingConfig !== 'object') {
        res.status(400).json({ error: 'Storefront configuration payload is required.' });
        return;
      }

      let updatedTenant: SellerTenant | null = null;
      await updateDb((db) => {
        const tenant = db.tenants.find((t) => t.slug === req.params.slug);
        if (!tenant) return;

        tenant.draftConfig = enforcePlanAndSanitizeConfig(
          incomingConfig,
          tenant.draftConfig,
          tenant.plan
        );

        if (incomingBusinessInfo && typeof incomingBusinessInfo === 'object') {
          tenant.businessInfo = {
            ...tenant.businessInfo,
            email: sanitizeText(incomingBusinessInfo.email, 80, tenant.businessInfo.email),
            phone: sanitizeText(incomingBusinessInfo.phone, 32, tenant.businessInfo.phone),
            address: sanitizeText(incomingBusinessInfo.address, 140, tenant.businessInfo.address),
            hours: sanitizeText(incomingBusinessInfo.hours, 60, tenant.businessInfo.hours),
            fulfillmentNote: sanitizeText(
              incomingBusinessInfo.fulfillmentNote,
              240,
              tenant.businessInfo.fulfillmentNote
            ),
          };
        }

        tenant.hasUnpublishedChanges =
          JSON.stringify(tenant.draftConfig) !== JSON.stringify(tenant.publishedConfig);
        tenant.updatedAt = new Date().toISOString();
        updatedTenant = tenant;
      });

      res.json({ tenant: updatedTenant });
    })
  );

  app.post(
    '/api/tenants/:slug/theme/publish',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      let updatedTenant: SellerTenant | null = null;
      await updateDb((db) => {
        const tenant = db.tenants.find((t) => t.slug === req.params.slug);
        if (!tenant) return;

        const previousTagline = tenant.publishedConfig.tagline;
        const validated = enforcePlanAndSanitizeConfig(
          tenant.draftConfig,
          tenant.draftConfig,
          tenant.plan
        );
        tenant.draftConfig = validated;
        tenant.publishedConfig = structuredClone(validated);
        if (validated.tagline && validated.tagline !== previousTagline) {
          tenant.description = validated.tagline;
        }
        tenant.hasUnpublishedChanges = false;
        tenant.updatedAt = new Date().toISOString();
        updatedTenant = tenant;
      });

      res.json({ tenant: updatedTenant });
    })
  );

  app.post(
    '/api/tenants/:slug/theme/discard',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      let updatedTenant: SellerTenant | null = null;
      await updateDb((db) => {
        const tenant = db.tenants.find((t) => t.slug === req.params.slug);
        if (!tenant) return;

        tenant.draftConfig = structuredClone(tenant.publishedConfig);
        tenant.hasUnpublishedChanges = false;
        tenant.updatedAt = new Date().toISOString();
        updatedTenant = tenant;
      });

      res.json({ tenant: updatedTenant });
    })
  );

  app.put(
    '/api/tenants/:slug/custom-domain',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const existingTenant = db.tenants.find((t) => t.slug === req.params.slug);
      if (!existingTenant) {
        res.status(404).json({ error: 'Seller storefront not found.' });
        return;
      }

      if (!PLAN_ENTITLEMENTS[existingTenant.plan].allowCustomDomain) {
        res.status(403).json({
          error: 'Custom domain mapping requires the Enterprise plan.',
        });
        return;
      }

      const action = req.body?.action as 'save' | 'verify' | 'clear' | undefined;
      if (action === 'clear') {
        let updated: SellerTenant | null = null;
        await updateDb((draft) => {
          const t = draft.tenants.find((item) => item.slug === req.params.slug);
          if (!t) return;
          t.customDomain = {
            domain: '',
            status: 'unconfigured',
            cnameTarget: `${t.slug}.kinamall.com`,
            verificationRecord: t.customDomain.verificationRecord,
          };
          t.updatedAt = new Date().toISOString();
          updated = t;
        });
        res.json({ tenant: updated });
        return;
      }

      if (action === 'verify') {
        if (!existingTenant.customDomain.domain) {
          res.status(400).json({ error: 'Configure a custom domain before verifying DNS.' });
          return;
        }
        let updated: SellerTenant | null = null;
        await updateDb((draft) => {
          const t = draft.tenants.find((item) => item.slug === req.params.slug);
          if (!t) return;
          t.customDomain.status = 'verified';
          t.customDomain.verifiedAt = new Date().toISOString();
          t.updatedAt = new Date().toISOString();
          updated = t;
        });
        res.json({ tenant: updated });
        return;
      }

      const check = validateCustomHostname(String(req.body?.domain || ''));
      if (!check.ok) {
        res.status(400).json({ error: check.error });
        return;
      }

      const domainConflict = db.tenants.find(
        (t) => t.slug !== req.params.slug && t.customDomain.domain.toLowerCase() === check.domain
      );
      if (domainConflict) {
        res.status(409).json({ error: 'This custom domain is already bound to another storefront.' });
        return;
      }

      let updated: SellerTenant | null = null;
      await updateDb((draft) => {
        const t = draft.tenants.find((item) => item.slug === req.params.slug);
        if (!t) return;
        t.customDomain = {
          domain: check.domain,
          status: 'pending_dns',
          cnameTarget: `${t.slug}.kinamall.com`,
          verificationRecord: t.customDomain.verificationRecord,
        };
        t.updatedAt = new Date().toISOString();
        updated = t;
      });
      res.json({ tenant: updated });
    })
  );

  // Seller Product CRUD & Inventory Updates
  app.post(
    '/api/tenants/:slug/products',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const tenant = db.tenants.find((t) => t.slug === req.params.slug);
      if (!tenant) {
        res.status(404).json({ error: 'Seller storefront not found.' });
        return;
      }

      const sellerProducts = db.products.filter((p) => p.sellerId === tenant.id);
      const maxProducts = PLAN_ENTITLEMENTS[tenant.plan].maxProducts;
      if (sellerProducts.length >= maxProducts) {
        res.status(403).json({
          error: `Your ${PLAN_ENTITLEMENTS[tenant.plan].name} plan allows up to ${maxProducts} products.`,
        });
        return;
      }

      const title = sanitizeText(req.body?.title, 80);
      const marketplaceCategory: MarketplaceCategory =
        req.body?.marketplaceCategory && VALID_MARKETPLACE_CATEGORIES.has(req.body.marketplaceCategory)
          ? req.body.marketplaceCategory
          : tenant.category;
      const category = sanitizeText(req.body?.category, 40, marketplaceCategory);
      const price = Number(req.body?.price);
      const stock = Math.max(0, Math.min(9999, Math.floor(Number(req.body?.stock) || 20)));
      const unitLabel = sanitizeText(req.body?.unitLabel, 40, 'Standard Unit');
      const description = sanitizeText(
        req.body?.description,
        260,
        `Fulfilled directly by ${tenant.name} (${tenant.location}).`
      );

      if (!title || Number.isNaN(price) || price <= 0) {
        res.status(400).json({ error: 'Valid product title and positive PGK price are required.' });
        return;
      }

      const variant =
        marketplaceCategory === 'Fashion & Clothing'
          ? 'fashion'
          : marketplaceCategory === 'Electronics & Technology' ||
              marketplaceCategory === 'Energy & Renewable Solutions'
            ? 'audio'
            : marketplaceCategory === 'Groceries & Food' ||
                marketplaceCategory === 'Agriculture & Farming'
              ? 'pantry'
              : 'object';

      const newProduct: Product = {
        id: `prod-${tenant.slug}-${Date.now().toString(36)}`,
        sellerId: tenant.id,
        sellerSlug: tenant.slug,
        sellerName: tenant.name,
        title,
        category,
        marketplaceCategory,
        price: Math.round(price * 100) / 100,
        unitLabel,
        stock,
        sku: `${tenant.slug.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        featured: true,
        moderationStatus: 'approved',
        rating: 5.0,
        reviewCount: 0,
        viewCount: 0,
        clickCount: 0,
        createdAt: new Date().toISOString(),
        visualVariant: variant,
        accentHex: tenant.publishedConfig.colors.accent,
        description,
        specs: [
          { label: 'Fulfillment', value: tenant.name },
          { label: 'Location', value: tenant.location },
        ],
      };

      await updateDb((draftDb) => {
        draftDb.products.unshift(newProduct);
      });

      res.status(201).json({ product: newProduct });
    })
  );

  app.patch(
    '/api/seller/:slug/products/:productId',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const tenant = db.tenants.find((t) => t.slug === req.params.slug);
      if (!tenant) {
        res.status(404).json({ error: 'Seller storefront not found.' });
        return;
      }

      let updated: Product | null = null;
      await updateDb((draft) => {
        const prod = draft.products.find(
          (p) => p.id === req.params.productId && p.sellerId === tenant.id
        );
        if (!prod) return;

        if (typeof req.body?.title === 'string') {
          prod.title = sanitizeText(req.body.title, 80, prod.title);
        }
        if (typeof req.body?.price === 'number' && req.body.price > 0) {
          prod.price = Math.round(req.body.price * 100) / 100;
        }
        if (typeof req.body?.stock === 'number' && req.body.stock >= 0) {
          prod.stock = Math.min(9999, Math.floor(req.body.stock));
        }
        if (typeof req.body?.featured === 'boolean') {
          prod.featured = req.body.featured;
        }
        if (typeof req.body?.description === 'string') {
          prod.description = sanitizeText(req.body.description, 260, prod.description);
        }
        updated = prod;
      });

      if (!updated) {
        res.status(404).json({ error: 'Product not found in this storefront.' });
        return;
      }
      res.json({ product: updated });
    })
  );

  app.delete(
    '/api/seller/:slug/products/:productId',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const tenant = db.tenants.find((t) => t.slug === req.params.slug);
      if (!tenant) {
        res.status(404).json({ error: 'Seller storefront not found.' });
        return;
      }

      let removed = false;
      await updateDb((draft) => {
        const before = draft.products.length;
        draft.products = draft.products.filter(
          (p) => !(p.id === req.params.productId && p.sellerId === tenant.id)
        );
        removed = draft.products.length < before;
      });

      if (!removed) {
        res.status(404).json({ error: 'Product not found in this storefront.' });
        return;
      }
      res.json({ deleted: true });
    })
  );

  app.patch(
    '/api/seller/:slug/orders/:orderId/status',
    requireAuth,
    requireSellerAccess,
    asyncRoute(async (req, res) => {
      const allowedStatuses = new Set<OrderStatus>(['Confirmed', 'Preparing', 'Dispatched', 'Delivered']);
      const nextStatus = req.body?.status as OrderStatus;
      if (!allowedStatuses.has(nextStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }

      let updatedOrder: Order | null = null;
      await updateDb((draft) => {
        const tenant = draft.tenants.find((t) => t.slug === req.params.slug);
        const order = draft.orders.find((o) => o.id === req.params.orderId);
        if (!tenant || !order || !order.items.some((i) => i.sellerId === tenant.id)) return;
        order.status = nextStatus;
        order.trackingHistory.push({
          status: nextStatus,
          note: `Updated by ${tenant.name}`,
          timestamp: new Date().toISOString(),
        });
        if (nextStatus === 'Delivered') {
          const sub = order.sellerSubtotals.find((s) => s.sellerId === tenant.id);
          if (sub) sub.payoutStatus = 'Settled';
        }
        updatedOrder = order;
      });

      if (!updatedOrder) {
        res.status(404).json({ error: 'Order not found for this seller.' });
        return;
      }
      res.json({ order: updatedOrder });
    })
  );

  // ===========================================================================
  // SHARED MARKETPLACE CATALOG & MULTI-SELLER CHECKOUT
  // ===========================================================================

  app.get(
    '/api/public/stores',
    asyncRoute(async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const location = typeof req.query.location === 'string' ? req.query.location : undefined;
      const rawLimit = Number(req.query.limit);
      const rawOffset = Number(req.query.offset);
      const result = await queryPublicDiscoverStores({
        q,
        category,
        location,
        limit: Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : undefined,
        offset: Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : undefined,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json(result);
    })
  );

  app.get(
    '/api/public/search',
    asyncRoute(async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const rawType = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : 'all';
      const type = rawType === 'products' || rawType === 'stores' ? rawType : 'all';
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const location = typeof req.query.location === 'string' ? req.query.location : undefined;
      const rawSort = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'featured';
      const sort: DiscoverySortMode =
        rawSort === 'trending' || rawSort === 'newest' || rawSort === 'bestsellers'
          ? rawSort
          : 'featured';
      const rawLimitProducts = Number(req.query.limitProducts ?? req.query.limit);
      const rawLimitStores = Number(req.query.limitStores ?? req.query.limit);

      const result = await queryPublicGlobalSearch({
        q,
        type,
        category,
        location,
        sort,
        limitProducts: Number.isFinite(rawLimitProducts) ? rawLimitProducts : undefined,
        limitStores: Number.isFinite(rawLimitStores) ? rawLimitStores : undefined,
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json(result);
    })
  );

  app.get(
    '/api/marketplace/discovery',
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const rawLimit = Number(req.query.limit);
      const limit = Number.isFinite(rawLimit)
        ? Math.max(1, Math.min(24, Math.floor(rawLimit)))
        : 8;

      const discovery = buildDiscoverySections({
        products: db.products,
        tenants: db.tenants,
        orders: db.orders,
        limit,
      });

      const salesCounts: Record<string, number> = {};
      for (const [productId, stats] of discovery.salesMap.entries()) {
        salesCounts[productId] = stats.unitsSold;
      }

      res.json({
        featured: discovery.featured,
        trending: discovery.trending,
        newArrivals: discovery.newArrivals,
        bestSellers: discovery.bestSellers,
        salesCounts,
        stats: {
          eligibleCount: discovery.eligibleCount,
          featuredCount: discovery.featured.length,
          trendingCount: discovery.trending.length,
          newArrivalsCount: discovery.newArrivals.length,
          bestSellersCount: discovery.bestSellers.length,
        },
      });
    })
  );

  app.post(
    '/api/products/:productId/engagement',
    asyncRoute(async (req, res) => {
      const eventType = req.body?.type === 'click' ? 'click' : req.body?.type === 'view' ? 'view' : null;
      if (!eventType) {
        res.status(400).json({ error: 'Engagement type must be "view" or "click".' });
        return;
      }

      let updated: { productId: string; viewCount: number; clickCount: number; lastEngagedAt: string } | null = null;
      await updateDb((draft) => {
        const prod = draft.products.find((p) => p.id === req.params.productId);
        if (!prod || prod.moderationStatus !== 'approved') return;
        const tenant = draft.tenants.find((t) => t.id === prod.sellerId);
        if (!tenant || tenant.status !== 'active') return;

        const nowIso = new Date().toISOString();
        if (eventType === 'view') {
          prod.viewCount = (prod.viewCount ?? 0) + 1;
        } else {
          prod.clickCount = (prod.clickCount ?? 0) + 1;
        }
        prod.lastEngagedAt = nowIso;
        updated = {
          productId: prod.id,
          viewCount: prod.viewCount ?? 0,
          clickCount: prod.clickCount ?? 0,
          lastEngagedAt: nowIso,
        };
      });

      if (!updated) {
        res.status(404).json({ error: 'Active approved product not found.' });
        return;
      }
      res.json(updated);
    })
  );

  app.get(
    '/api/products',
    optionalAuth,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const sellerSlug =
        typeof req.query.sellerSlug === 'string' ? req.query.sellerSlug.trim().toLowerCase() : '';
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      const includeUnapproved = req.query.includeAll === 'true' && req.auth?.role === 'admin';
      const inStockOnly = req.query.inStock === 'true';
      const sortParam = typeof req.query.sort === 'string' ? req.query.sort.trim() : '';
      const rawLimit = Number(req.query.limit);
      const rawOffset = Number(req.query.offset);

      const activeTenantIds = getActiveTenantIdSet(db.tenants);

      let filtered = includeUnapproved
        ? db.products
        : db.products.filter((p) =>
            inStockOnly
              ? isProductDiscoverable(p, activeTenantIds)
              : p.moderationStatus === 'approved' && activeTenantIds.has(p.sellerId)
          );

      if (sellerSlug) {
        filtered = filtered.filter((p) => p.sellerSlug === sellerSlug);
      }
      if (category && category !== 'All') {
        filtered = filtered.filter(
          (p) =>
            p.marketplaceCategory.toLowerCase() === category.toLowerCase() ||
            p.category.toLowerCase() === category.toLowerCase()
        );
      }
      if (q) {
        filtered = filtered.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.marketplaceCategory.toLowerCase().includes(q) ||
            p.sellerName.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        );
      }

      const validSorts = new Set<DiscoverySortMode>([
        'featured',
        'trending',
        'newest',
        'bestsellers',
        'price-asc',
        'price-desc',
      ]);
      if (validSorts.has(sortParam as DiscoverySortMode)) {
        const salesMap = computeProductSalesMap(db.orders);
        filtered = sortProductsByMode(filtered, sortParam as DiscoverySortMode, salesMap);
      }

      const totalCount = filtered.length;
      if (Number.isFinite(rawLimit) && rawLimit > 0) {
        const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;
        const limit = Math.min(100, Math.floor(rawLimit));
        filtered = filtered.slice(offset, offset + limit);
      }

      res.json({ products: filtered, totalCount });
    })
  );

  app.get(
    '/api/orders',
    requireAuth,
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const sellerSlug =
        typeof req.query.sellerSlug === 'string' ? req.query.sellerSlug.trim().toLowerCase() : '';

      if (req.auth!.role === 'admin') {
        const orders = sellerSlug
          ? db.orders.filter((o) => o.items.some((i) => i.sellerSlug.toLowerCase() === sellerSlug))
          : db.orders;
        res.json({ orders });
        return;
      }

      if (sellerSlug) {
        const targetTenant = db.tenants.find((t) => t.slug.toLowerCase() === sellerSlug);
        if (!targetTenant) {
          res.status(404).json({ error: 'Storefront not found.' });
          return;
        }
        if (!isTenantOwnedByAuth(targetTenant, req.auth!)) {
          res.status(403).json({
            error: 'You do not have permission to view orders for this storefront.',
          });
          return;
        }
        const orders = db.orders.filter((o) =>
          o.items.some((i) => i.sellerSlug.toLowerCase() === sellerSlug)
        );
        res.json({ orders });
        return;
      }

      const callerEmail = req.auth!.email.toLowerCase();
      const ownOrders = db.orders.filter(
        (o) =>
          o.customerId === req.auth!.userId || o.customer.email.toLowerCase() === callerEmail
      );
      res.json({ orders: ownOrders });
    })
  );

  app.post(
    '/api/orders',
    optionalAuth,
    asyncRoute(async (req, res) => {
      const body = req.body as {
        customer?: {
          fullName?: string;
          email?: string;
          phone?: string;
          address?: string;
          city?: string;
          postalCode?: string;
          paymentMethod?: 'card' | 'mobile_money' | 'cod';
        };
        items?: Array<{ productId?: string; quantity?: number }>;
      };

      const fullName = sanitizeText(body.customer?.fullName, 80);
      const email = sanitizeText(body.customer?.email, 90);
      const phone = sanitizeText(body.customer?.phone, 30);
      const address = sanitizeText(body.customer?.address, 140);
      const city = sanitizeText(body.customer?.city, 60);
      const postalCode = sanitizeText(body.customer?.postalCode, 20);
      const paymentMethod =
        body.customer?.paymentMethod === 'cod'
          ? 'cod'
          : body.customer?.paymentMethod === 'mobile_money'
            ? 'mobile_money'
            : 'card';

      if (!fullName || !email || !address || !Array.isArray(body.items) || body.items.length === 0) {
        res.status(400).json({ error: 'Customer shipping details and at least one cart item are required.' });
        return;
      }

      const db = await getDb();
      const activeTenantIds = getActiveTenantIdSet(db.tenants);
      const orderItems: OrderItem[] = [];
      const sellerMap = new Map<string, SellerOrderSubtotal>();

      for (const reqItem of body.items) {
        const product = db.products.find((p) => p.id === reqItem.productId);
        const qty = Math.max(1, Math.min(50, Math.floor(Number(reqItem.quantity) || 1)));
        if (!product || product.moderationStatus !== 'approved' || !activeTenantIds.has(product.sellerId)) {
          res.status(400).json({ error: 'One or more products in your cart are unavailable.' });
          return;
        }
        if (product.stock < qty) {
          res.status(409).json({ error: `Insufficient stock for ${product.title}.` });
          return;
        }

        orderItems.push({
          productId: product.id,
          sellerId: product.sellerId,
          sellerSlug: product.sellerSlug,
          sellerName: product.sellerName,
          title: product.title,
          price: product.price,
          quantity: qty,
        });

        const existingSub = sellerMap.get(product.sellerId);
        if (existingSub) {
          existingSub.subtotal += product.price * qty;
        } else {
          sellerMap.set(product.sellerId, {
            sellerId: product.sellerId,
            sellerSlug: product.sellerSlug,
            sellerName: product.sellerName,
            subtotal: product.price * qty,
            payoutStatus: 'Pending',
          });
        }
      }

      const totalAmount = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const now = new Date().toISOString();
      const order: Order = {
        id: `ord-${Date.now().toString(36)}`,
        orderNumber: `KM-${Math.floor(1050 + Math.random() * 8900)}`,
        customerId: req.auth?.userId,
        customer: {
          fullName,
          email,
          phone: phone || 'Not provided',
          address,
          city: city || 'Port Moresby',
          postalCode: postalCode || '121',
          paymentMethod,
        },
        items: orderItems,
        sellerSubtotals: Array.from(sellerMap.values()),
        totalAmount: Math.round(totalAmount * 100) / 100,
        status: 'Confirmed',
        trackingHistory: [
          {
            status: 'Confirmed',
            note: 'Order placed via KinaMall unified checkout.',
            timestamp: now,
          },
        ],
        createdAt: now,
      };

      await updateDb((draftDb) => {
        for (const item of orderItems) {
          const prod = draftDb.products.find((p) => p.id === item.productId);
          if (prod) {
            prod.stock = Math.max(0, prod.stock - item.quantity);
            prod.clickCount = (prod.clickCount ?? 0) + 1;
            prod.lastEngagedAt = now;
          }
        }
        draftDb.orders.unshift(order);
      });

      res.status(201).json({ order });
    })
  );

  // ===========================================================================
  // PLATFORM ADMINISTRATION (SERVER-SIDE ADMIN AUTH + BOOTSTRAP)
  // ===========================================================================

  app.get(
    '/api/admin/auth-status',
    asyncRoute(async (_req, res) => {
      const db = await getDb();
      const envPasscode = (process.env.KINAMALL_ADMIN_PASSCODE || '').trim();
      const configured = Boolean(envPasscode) || Boolean(db.adminCredentialHash);
      res.json({
        configured,
        needsBootstrap: !configured,
      });
    })
  );

  app.post(
    '/api/admin/bootstrap',
    asyncRoute(async (req, res) => {
      const envPasscode = (process.env.KINAMALL_ADMIN_PASSCODE || '').trim();
      const db = await getDb();
      if (envPasscode || db.adminCredentialHash) {
        res.status(409).json({ error: 'Admin access is already configured. Please sign in.' });
        return;
      }

      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
      const minPasscodeLen = isProduction ? 12 : 6;
      if (passcode.length < minPasscodeLen) {
        res.status(400).json({
          error: `Choose an admin passcode of at least ${minPasscodeLen} characters.`,
        });
        return;
      }

      await updateDb((draft) => {
        draft.adminCredentialHash = hashPassword(passcode);
      });

      const token = signSessionToken({
        userId: 'admin-root',
        email: 'admin@kinamall.com',
        role: 'admin',
      });

      setSessionCookie(res, req, token);
      res.status(201).json({ token });
    })
  );

  app.post(
    '/api/admin/login',
    asyncRoute(async (req, res) => {
      const envPasscode = (process.env.KINAMALL_ADMIN_PASSCODE || '').trim();
      const db = await getDb();
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

      if (!passcode) {
        res.status(400).json({ error: 'Admin passcode is required.' });
        return;
      }

      const valid = envPasscode
        ? timingSafeEqualStrings(passcode, envPasscode)
        : db.adminCredentialHash
          ? verifyPassword(passcode, db.adminCredentialHash)
          : false;

      if (!valid) {
        res.status(401).json({ error: 'Invalid administrator passcode.' });
        return;
      }

      const token = signSessionToken({
        userId: 'admin-root',
        email: 'admin@kinamall.com',
        role: 'admin',
      });

      setSessionCookie(res, req, token);
      res.json({ token });
    })
  );

  app.get(
    '/api/admin/overview',
    requireAuth,
    requireRole('admin'),
    asyncRoute(async (_req, res) => {
      const [db, supabaseProfiles] = await Promise.all([getDb(), listProfilesForAdmin()]);
      const gmvPgk = db.orders.reduce((sum, o) => sum + o.totalAmount, 0);
      const categoryStats = MARKETPLACE_CATEGORIES.map((cat) => ({
        category: cat.id,
        productCount: db.products.filter((p) => p.marketplaceCategory === cat.id).length,
        sellerCount: db.tenants.filter((t) => t.category === cat.id).length,
      }));

      const seenEmails = new Set(supabaseProfiles.map((p) => p.email.toLowerCase()));
      const combinedUsers: PublicUser[] = [
        ...supabaseProfiles,
        ...db.users.map(toPublicUser).filter((u) => !seenEmails.has(u.email.toLowerCase())),
      ];

      res.json({
        metrics: {
          gmvPgk: Math.round(gmvPgk * 100) / 100,
          sellerCount: db.tenants.length,
          activeSellerCount: db.tenants.filter((t) => t.status === 'active').length,
          customerCount: combinedUsers.filter((u) => u.role === 'customer').length,
          productCount: db.products.length,
          orderCount: db.orders.length,
          flaggedProductCount: db.products.filter((p) => p.moderationStatus !== 'approved').length,
        },
        categoryStats,
        sellers: db.tenants,
        customers: combinedUsers,
        products: db.products,
        orders: db.orders,
        platformConfig: db.platformConfig,
      });
    })
  );

  app.patch(
    '/api/admin/sellers/:slug',
    requireAuth,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
      let updated: SellerTenant | null = null;
      await updateDb((draft) => {
        const tenant = draft.tenants.find((t) => t.slug === req.params.slug);
        if (!tenant) return;
        if (req.body?.status === 'active' || req.body?.status === 'suspended') {
          tenant.status = req.body.status;
        }
        if (typeof req.body?.verified === 'boolean') {
          tenant.verified = req.body.verified;
        }
        if (req.body?.plan && req.body.plan in PLAN_ENTITLEMENTS) {
          tenant.plan = req.body.plan;
        }
        if (
          typeof req.body?.category === 'string' &&
          VALID_MARKETPLACE_CATEGORIES.has(req.body.category as MarketplaceCategory)
        ) {
          tenant.category = req.body.category as MarketplaceCategory;
        }
        tenant.updatedAt = new Date().toISOString();
        updated = tenant;
      });
      if (!updated) {
        res.status(404).json({ error: 'Seller not found.' });
        return;
      }
      res.json({ tenant: updated });
    })
  );

  app.patch(
    '/api/admin/customers/:userId',
    requireAuth,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
      const nextStatus =
        req.body?.status === 'active' || req.body?.status === 'suspended'
          ? (req.body.status as 'active' | 'suspended')
          : null;

      if (nextStatus && isUuid(req.params.userId)) {
        const updatedProfile = await updateProfileStatusByAdmin(req.params.userId, nextStatus);
        if (updatedProfile) {
          res.json({ user: updatedProfile });
          return;
        }
      }

      let updated: PublicUser | null = null;
      await updateDb((draft) => {
        const user = draft.users.find((u) => u.id === req.params.userId);
        if (!user) return;
        if (nextStatus) {
          user.status = nextStatus;
        }
        updated = toPublicUser(user);
      });
      if (!updated) {
        res.status(404).json({ error: 'Customer not found.' });
        return;
      }
      res.json({ user: updated });
    })
  );

  app.patch(
    '/api/admin/products/:productId/moderation',
    requireAuth,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
      const status = req.body?.moderationStatus as Product['moderationStatus'];
      if (status !== 'approved' && status !== 'pending' && status !== 'flagged') {
        res.status(400).json({ error: 'Invalid moderation status.' });
        return;
      }
      let updated: Product | null = null;
      await updateDb((draft) => {
        const p = draft.products.find((item) => item.id === req.params.productId);
        if (!p) return;
        p.moderationStatus = status;
        updated = p;
      });
      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    })
  );

  app.patch(
    '/api/admin/products/:productId/category',
    requireAuth,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
      const nextCategory = req.body?.marketplaceCategory as MarketplaceCategory;
      if (!nextCategory || !VALID_MARKETPLACE_CATEGORIES.has(nextCategory)) {
        res.status(400).json({ error: 'Invalid marketplace category.' });
        return;
      }
      let updated: Product | null = null;
      await updateDb((draft) => {
        const p = draft.products.find((item) => item.id === req.params.productId);
        if (!p) return;
        p.marketplaceCategory = nextCategory;
        updated = p;
      });
      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    })
  );

  app.patch(
    '/api/admin/products/:productId/featured',
    requireAuth,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
      if (typeof req.body?.featured !== 'boolean') {
        res.status(400).json({ error: 'featured boolean is required.' });
        return;
      }
      let updated: Product | null = null;
      await updateDb((draft) => {
        const p = draft.products.find((item) => item.id === req.params.productId);
        if (!p) return;
        p.featured = req.body.featured;
        updated = p;
      });
      if (!updated) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product: updated });
    })
  );

  app.patch(
    '/api/admin/orders/:orderId',
    requireAuth,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
      const allowed = new Set<OrderStatus>(['Confirmed', 'Preparing', 'Dispatched', 'Delivered']);
      const nextStatus = req.body?.status as OrderStatus;
      if (!allowed.has(nextStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      let updated: Order | null = null;
      await updateDb((draft) => {
        const order = draft.orders.find((o) => o.id === req.params.orderId);
        if (!order) return;
        order.status = nextStatus;
        order.trackingHistory.push({
          status: nextStatus,
          note: 'Updated by KinaMall Platform Administration',
          timestamp: new Date().toISOString(),
        });
        updated = order;
      });
      if (!updated) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ order: updated });
    })
  );

  app.patch(
    '/api/admin/config',
    requireAuth,
    requireRole('admin'),
    asyncRoute(async (req, res) => {
      let updatedConfig = (await getDb()).platformConfig;
      await updateDb((draft) => {
        if (typeof req.body?.commissionRatePct === 'number') {
          draft.platformConfig.commissionRatePct = Math.max(0, Math.min(30, req.body.commissionRatePct));
        }
        if (typeof req.body?.freeDeliveryThresholdPgk === 'number') {
          draft.platformConfig.freeDeliveryThresholdPgk = Math.max(0, req.body.freeDeliveryThresholdPgk);
        }
        if (typeof req.body?.allowNewSellerRegistration === 'boolean') {
          draft.platformConfig.allowNewSellerRegistration = req.body.allowNewSellerRegistration;
        }
        if (typeof req.body?.featuredHeadline === 'string') {
          draft.platformConfig.featuredHeadline = sanitizeText(
            req.body.featuredHeadline,
            80,
            draft.platformConfig.featuredHeadline
          );
        }
        updatedConfig = draft.platformConfig;
      });
      res.json({ platformConfig: updatedConfig });
    })
  );

  // ===========================================================================
  // DYNAMIC PER-TENANT PWA MANIFEST
  // ===========================================================================

  app.get(
    '/api/tenants/:slug/manifest.webmanifest',
    asyncRoute(async (req, res) => {
      const db = await getDb();
      const tenant = db.tenants.find((t) => t.slug === req.params.slug);
      if (!tenant) {
        res.status(404).json({ error: 'Storefront not found.' });
        return;
      }

      const shortName = tenant.name.replace(/\s+/g, ' ').trim().slice(0, 12);
      const manifest = {
        id: `/?store=${tenant.slug}`,
        name: `${tenant.name} — KinaMall`,
        short_name: shortName,
        description: tenant.publishedConfig.tagline,
        start_url: `/?store=${tenant.slug}`,
        scope: '/',
        display: 'standalone',
        theme_color: tenant.publishedConfig.colors.accent,
        background_color: tenant.publishedConfig.colors.background,
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      };

      res.setHeader('Content-Type', 'application/manifest+json');
      res.json(manifest);
    })
  );

  // Express Error Handler (never leaks internal stack traces)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof PersistenceUnavailableError || err instanceof SessionConfigError) {
      if (!res.headersSent) {
        res.status(err.statusCode).json({ error: err.message, code: err.code });
      }
      return;
    }
    const message =
      !isProduction && err instanceof Error
        ? err.message
        : 'An unexpected server error occurred.';
    console.error('[KinaMall API Error]:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: message });
    }
  });

  return app;
}

export const app = createApiApp();
export default app;

async function startStandaloneServer() {
  const { createServer: createHttpServer } = await import('node:http');
  const httpServer = createHttpServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(isHmrDisabled ? { hmr: false, ws: false } : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    if (isHmrDisabled) {
      app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed) {
            next();
            return;
          }
          const code = transformed.code.replace(
            /let wsTransport = createWebSocketModuleRunnerTransport\(\{[\s\S]*?\}\);/,
            'let wsTransport = { async connect() {}, async disconnect() {}, send() {} };'
          );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.send(code);
        } catch (err) {
          next(err);
        }
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`KinaMall multi-tenant server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startStandaloneServer().catch((err) => {
    console.error('Failed to start KinaMall server:', err);
    process.exit(1);
  });
}
