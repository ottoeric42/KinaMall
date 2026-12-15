import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import {
  getTownsForPngProvince,
  isValidPngPhone,
  normalizePngProvince,
  PNG_PROVINCES_AND_TOWNS,
} from '../config/pngLocations.ts';
import {
  getStoreSetupThemeById,
  inferSetupThemeFromConfig,
  STORE_SETUP_THEMES,
  type StoreSetupThemeOption,
} from '../config/storeSetupThemes.ts';
import {
  BANNER_PRESET_IMAGES,
  formatKina,
  MARKETPLACE_CATEGORIES,
  PLAN_ENTITLEMENTS,
} from '../config/themes.ts';
import { getStoreInitials } from '../lib/storeVisuals.ts';
import type {
  MarketplaceCategory,
  Product,
  PublicUser,
  SellerTenant,
  StoreSetupThemeId,
  SubscriptionPlan,
} from '../types/storefront.ts';

interface StoreSetupProfileDefaults {
  fullName: string;
  email: string;
  phone: string;
  whatsappNumber: string;
  province: string;
  townCity: string;
  address: string;
}

interface StoreSetupPageProps {
  currentUser: PublicUser | null;
  authToken: string | null;
  sessionAuthenticated?: boolean;
  initialSetupData?: {
    stores: SellerTenant[];
    activeStore: SellerTenant | null;
    profileDefaults: StoreSetupProfileDefaults | null;
  } | null;
  tenants: SellerTenant[];
  requestedStoreSlug?: string | null;
  startNewMode?: boolean;
  onStoreSaved: (
    tenant: SellerTenant,
    options?: {
      product?: Product;
      token?: string;
      user?: PublicUser;
      published?: boolean;
    }
  ) => void;
  onSelectStoreForSetup?: (options: { newStore?: boolean; storeSlug?: string }) => void;
  onRequireAuth: (mode: 'login' | 'register') => void;
  onOpenSellerDashboard: (slug: string) => void;
  onVisitStorefront: (slug: string) => void;
  onBackToMarketplace: () => void;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeSlugCandidate(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
}

function parseLocationPair(location: string): { townCity: string; province: string } {
  const parts = location
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return {
      townCity: parts[0],
      province: normalizePngProvince(parts.slice(1).join(', ')),
    };
  }
  if (parts.length === 1) {
    return { townCity: parts[0], province: '' };
  }
  return { townCity: '', province: '' };
}

function isSafeImageSrc(src: string | null | undefined): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  return (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/api/uploads/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,')
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read selected image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.readAsDataURL(file);
  });
}

const ThemeVisualThumbnail: React.FC<{ theme: StoreSetupThemeOption }> = ({ theme }) => {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* Mini Storefront Top Nav */}
      <div
        style={{ backgroundColor: theme.accentHex }}
        className="flex items-center justify-between px-2.5 py-1.5"
      >
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-white/90" />
          <span className="h-1.5 w-10 rounded-full bg-white/85" />
        </div>
        <div className="flex items-center gap-1">
          <span className="h-1.5 w-4 rounded-full bg-white/60" />
          <span className="h-1.5 w-4 rounded-full bg-white/60" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/85" />
        </div>
      </div>

      {/* Hero Stage Preview */}
      <div className="relative h-28 w-full overflow-hidden bg-slate-100">
        <img
          src={theme.previewImageUrl}
          alt={`${theme.name} storefront preview`}
          referrerPolicy="no-referrer"
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/65 via-slate-900/25 to-transparent" />
        <div className="absolute inset-x-2.5 bottom-2 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <span className="block truncate text-[10px] font-bold tracking-tight text-white">
              {theme.shortTagline}
            </span>
            <span
              style={{ backgroundColor: theme.accentHex }}
              className="mt-1 inline-block h-1.5 w-8 rounded-full"
            />
          </div>
          <span className="rounded-sm bg-white/90 px-1.5 py-0.5 text-[8px] font-bold text-slate-900">
            Shop
          </span>
        </div>
      </div>

      {/* Mini Product Grid Wireframe */}
      <div style={{ backgroundColor: theme.surfaceHex }} className="p-2">
        <div className="grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="rounded-md border border-slate-200 bg-white p-1">
              <div className="h-5 w-full rounded-xs bg-slate-200" />
              <div className="mt-1 h-1.5 w-4/5 rounded-full bg-slate-200" />
              <div
                style={{ backgroundColor: theme.accentHex }}
                className="mt-1 h-1 w-1/2 rounded-full"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const StoreSetupPage: React.FC<StoreSetupPageProps> = ({
  currentUser,
  authToken,
  sessionAuthenticated = false,
  initialSetupData = null,
  tenants,
  requestedStoreSlug,
  startNewMode = false,
  onStoreSaved,
  onSelectStoreForSetup,
  onRequireAuth,
  onOpenSellerDashboard,
  onVisitStorefront,
  onBackToMarketplace,
}) => {
  const isSessionReady = Boolean(currentUser && (authToken || sessionAuthenticated));
  const buildAuthHeaders = useCallback(
    (includeJson = false): Record<string, string> => ({
      'X-Requested-With': 'XMLHttpRequest',
      ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    }),
    [authToken]
  );

  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const skipNextReloadForSlugRef = useRef<string | null>(null);
  const initialHydratedRef = useRef(Boolean(initialSetupData));

  const [hydrating, setHydrating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ownedStores, setOwnedStores] = useState<SellerTenant[]>(
    () => initialSetupData?.stores || []
  );
  const [activeStore, setActiveStore] = useState<SellerTenant | null>(
    () => initialSetupData?.activeStore ?? null
  );
  const [profileDefaults, setProfileDefaults] = useState<StoreSetupProfileDefaults | null>(
    () => initialSetupData?.profileDefaults ?? null
  );

  // Form State
  const [setupTheme, setSetupTheme] = useState<StoreSetupThemeId>('classic');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [category, setCategory] = useState<MarketplaceCategory>('Fashion & Clothing');
  const [plan, setPlan] = useState<SubscriptionPlan>('starter');
  const [description, setDescription] = useState('');
  const [logoImageUrl, setLogoImageUrl] = useState('');
  const [bannerImageUrl, setBannerImageUrl] = useState('');

  const [province, setProvince] = useState('National Capital District');
  const [townCity, setTownCity] = useState('Port Moresby');
  const [manualTownMode, setManualTownMode] = useState(false);
  const [address, setAddress] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [hours, setHours] = useState('Mon–Sat · 8:30 AM – 5:30 PM PGT');
  const [deliveryInfo, setDeliveryInfo] = useState('');

  const [returnsPolicy, setReturnsPolicy] = useState('');
  const [shippingPolicy, setShippingPolicy] = useState('');
  const [warrantyPolicy, setWarrantyPolicy] = useState('');

  // Action & Validation State
  const [uploadingKind, setUploadingKind] = useState<'logo' | 'banner' | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [lastPublishedSlug, setLastPublishedSlug] = useState<string | null>(null);

  const applyTenantToForm = useCallback(
    (store: SellerTenant | null, defaults: StoreSetupProfileDefaults | null) => {
      setFieldErrors({});
      setBannerError(null);
      if (!store) {
        setActiveStore(null);
        setSetupTheme('classic');
        setName('');
        setSlug('');
        setSlugEditedManually(false);
        setCategory('Fashion & Clothing');
        setPlan('starter');
        setDescription('');
        setLogoImageUrl('');
        setBannerImageUrl('');
        const defaultProvince =
          normalizePngProvince(defaults?.province) || 'National Capital District';
        const defaultTown = (defaults?.townCity || 'Port Moresby').trim();
        const availableTowns = getTownsForPngProvince(defaultProvince);
        setProvince(defaultProvince);
        setTownCity(defaultTown);
        setManualTownMode(
          Boolean(defaultTown && availableTowns.length > 0 && !availableTowns.includes(defaultTown))
        );
        setAddress(defaults?.address || '');
        setWhatsapp(defaults?.whatsappNumber || defaults?.phone || '');
        setPhone(defaults?.phone || '');
        setEmail(defaults?.email || currentUser?.email || '');
        setHours('Mon–Sat · 8:30 AM – 5:30 PM PGT');
        setDeliveryInfo('');
        setReturnsPolicy('');
        setShippingPolicy('');
        setWarrantyPolicy('');
        return;
      }

      setActiveStore(store);
      const isPublished = store.publishedConfig?.isPublished !== false;
      const meta = isPublished ? store.draftConfig.draftSetupMeta : undefined;
      const resolvedName = meta?.name || store.name || '';
      const resolvedSlug = store.slug || '';
      const resolvedCategory = meta?.category || store.category || 'Fashion & Clothing';
      const resolvedDescription =
        meta?.description !== undefined ? meta.description : store.description || '';
      const parsedLocation = parseLocationPair(meta?.location || store.location || '');
      const resolvedProvince =
        normalizePngProvince(store.businessInfo.province) ||
        parsedLocation.province ||
        'National Capital District';
      const resolvedTown =
        (store.businessInfo.townCity || '').trim() || parsedLocation.townCity || 'Port Moresby';
      const provinceTowns = getTownsForPngProvince(resolvedProvince);

      setSetupTheme(inferSetupThemeFromConfig(store.draftConfig));
      setName(resolvedName);
      setSlug(resolvedSlug);
      setSlugEditedManually(true);
      setCategory(resolvedCategory);
      setPlan(store.plan || 'starter');
      setDescription(resolvedDescription);
      setLogoImageUrl(store.draftConfig.logoImageUrl || '');
      setBannerImageUrl(store.draftConfig.hero?.bannerImageUrl || '');
      setProvince(resolvedProvince);
      setTownCity(resolvedTown);
      setManualTownMode(
        Boolean(resolvedTown && provinceTowns.length > 0 && !provinceTowns.includes(resolvedTown))
      );
      setAddress(store.businessInfo.address || '');
      setWhatsapp(store.businessInfo.whatsapp || store.businessInfo.phone || '');
      setPhone(store.businessInfo.phone || '');
      setEmail(store.businessInfo.email || defaults?.email || currentUser?.email || '');
      setHours(store.businessInfo.hours || 'Mon–Sat · 8:30 AM – 5:30 PM PGT');
      setDeliveryInfo(store.businessInfo.fulfillmentNote || '');
      setReturnsPolicy(store.businessInfo.returnsPolicy || '');
      setShippingPolicy(store.businessInfo.shippingPolicy || '');
      setWarrantyPolicy(store.businessInfo.warrantyPolicy || '');
    },
    [currentUser?.email]
  );

  const loadSetupContext = useCallback(async () => {
    if (!isSessionReady || !currentUser) return;
    setHydrating(true);
    setLoadError(null);
    try {
      const qs = new URLSearchParams();
      if (startNewMode) {
        qs.set('new', '1');
      } else if (requestedStoreSlug) {
        qs.set('slug', requestedStoreSlug);
      }
      const query = qs.toString();
      const res = await fetch(`/api/seller/store-setup${query ? `?${query}` : ''}`, {
        headers: buildAuthHeaders(false),
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load your Store Setup workspace.');
      }
      const storesList = Array.isArray(data.stores) ? (data.stores as SellerTenant[]) : [];
      const defaults = (data.profileDefaults as StoreSetupProfileDefaults) || null;
      setOwnedStores(storesList);
      setProfileDefaults(defaults);
      applyTenantToForm((data.activeStore as SellerTenant | null) ?? null, defaults);
      setLastPublishedSlug(null);
      setBannerSuccess(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load store setup.');
    } finally {
      setHydrating(false);
    }
  }, [isSessionReady, currentUser, requestedStoreSlug, startNewMode, applyTenantToForm, buildAuthHeaders]);

  useEffect(() => {
    if (initialHydratedRef.current && initialSetupData) {
      initialHydratedRef.current = false;
      applyTenantToForm(initialSetupData.activeStore ?? null, initialSetupData.profileDefaults ?? null);
      return;
    }
    if (
      requestedStoreSlug &&
      !startNewMode &&
      skipNextReloadForSlugRef.current === requestedStoreSlug
    ) {
      skipNextReloadForSlugRef.current = null;
      return;
    }
    loadSetupContext();
  }, [loadSetupContext, requestedStoreSlug, startNewMode, initialSetupData, applyTenantToForm]);

  const fallbackOwnedFromApp = useMemo(() => {
    if (!currentUser) return [];
    return tenants.filter(
      (t) =>
        t.ownerUserId === currentUser.id ||
        (currentUser.role === 'seller' && !t.ownerUserId && currentUser.sellerSlug === t.slug)
    );
  }, [tenants, currentUser]);

  const selectableStores = ownedStores.length > 0 ? ownedStores : fallbackOwnedFromApp;
  const isExistingPublishedStore = Boolean(
    activeStore && activeStore.publishedConfig?.isPublished !== false
  );
  const selectedThemeOption = getStoreSetupThemeById(setupTheme);
  const availableTowns = useMemo(() => getTownsForPngProvince(province), [province]);

  // Readiness sections progress
  const readiness = useMemo(() => {
    const themeReady = Boolean(setupTheme);
    const identityReady =
      name.trim().length >= 2 &&
      /^[a-z0-9][a-z0-9-]{1,34}[a-z0-9]$/.test(slug.trim()) &&
      Boolean(category) &&
      description.trim().length >= 15;
    const contactReady =
      province.trim().length >= 2 &&
      townCity.trim().length >= 2 &&
      address.trim().length >= 4 &&
      isValidPngPhone(whatsapp) &&
      isValidPngPhone(phone) &&
      EMAIL_REGEX.test(email.trim()) &&
      deliveryInfo.trim().length >= 10;
    const policiesReady =
      returnsPolicy.trim().length >= 10 && shippingPolicy.trim().length >= 10;

    const checks = [
      { key: 'theme', label: 'Theme Selected', ready: themeReady },
      { key: 'identity', label: 'Identity & Branding', ready: identityReady },
      { key: 'contact', label: 'Contact & PNG Location', ready: contactReady },
      { key: 'policies', label: 'Store Policies', ready: policiesReady },
    ];
    const completedCount = checks.filter((c) => c.ready).length;
    return {
      checks,
      completedCount,
      totalCount: checks.length,
      percent: Math.round((completedCount / checks.length) * 100),
      allReady: completedCount === checks.length,
    };
  }, [
    setupTheme,
    name,
    slug,
    category,
    description,
    province,
    townCity,
    address,
    whatsapp,
    phone,
    email,
    deliveryInfo,
    returnsPolicy,
    shippingPolicy,
  ]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (fieldErrors.name) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.name;
        return next;
      });
    }
    if (!slugEditedManually && !isExistingPublishedStore) {
      setSlug(sanitizeSlugCandidate(val));
    }
  };

  const handleProvinceChange = (nextProvince: string) => {
    setProvince(nextProvince);
    const nextTowns = getTownsForPngProvince(nextProvince);
    if (nextTowns.length > 0) {
      setTownCity(nextTowns[0]);
      setManualTownMode(false);
    } else {
      setTownCity('');
      setManualTownMode(true);
    }
  };

  const handleFillFromAccount = () => {
    if (!profileDefaults && !currentUser) return;
    const srcEmail = profileDefaults?.email || currentUser?.email || '';
    const srcPhone = profileDefaults?.phone || currentUser?.phone || '';
    const srcWhatsapp =
      profileDefaults?.whatsappNumber || currentUser?.whatsappNumber || srcPhone;
    const srcProvince =
      normalizePngProvince(profileDefaults?.province || currentUser?.defaultAddress.province) ||
      'National Capital District';
    const srcTown =
      (profileDefaults?.townCity || currentUser?.defaultAddress.city || '').trim() ||
      'Port Moresby';
    const srcAddress = profileDefaults?.address || currentUser?.defaultAddress.address || '';

    if (srcEmail) setEmail(srcEmail);
    if (srcPhone) setPhone(srcPhone);
    if (srcWhatsapp) setWhatsapp(srcWhatsapp);
    setProvince(srcProvince);
    setTownCity(srcTown);
    const provinceTowns = getTownsForPngProvince(srcProvince);
    setManualTownMode(Boolean(provinceTowns.length > 0 && !provinceTowns.includes(srcTown)));
    if (srcAddress) setAddress(srcAddress);
    setBannerSuccess('Contact and location details filled from your KinaMall account.');
  };

  const handleApplyStarterPolicies = () => {
    const storeLabel = name.trim() || 'Our store';
    if (!returnsPolicy.trim()) {
      setReturnsPolicy(
        `${storeLabel} accepts returns within 7 days of delivery for unused items in original condition and packaging. Contact us on WhatsApp or phone with your KinaMall order number to arrange inspection or replacement.`
      );
    }
    if (!shippingPolicy.trim()) {
      setShippingPolicy(
        `Orders confirmed before 2:00 PM PGT are prepared the same business day. Local delivery within ${
          townCity.trim() || 'Port Moresby'
        } and nationwide air-freight courier across Papua New Guinea include tracking updates in your KinaMall account.`
      );
    }
    if (!warrantyPolicy.trim()) {
      setWarrantyPolicy(
        `All products sold by ${storeLabel} are guaranteed authentic and inspected prior to dispatch. Manufacturing defects reported within 14 days are repaired, replaced, or refunded.`
      );
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.returnsPolicy;
      delete next.shippingPolicy;
      return next;
    });
  };

  const handleImageFileSelect = async (
    kind: 'logo' | 'banner',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isSessionReady) return;

    setBannerError(null);
    setBannerSuccess(null);

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setBannerError('Please select a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setBannerError('Store branding image must be 2 MB or smaller.');
      return;
    }

    setUploadingKind(kind);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await fetch('/api/seller/store-setup/upload-image', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ kind, dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not upload store image.');
      }
      if (kind === 'logo') {
        setLogoImageUrl(data.imageUrl);
        setBannerSuccess('Store logo uploaded.');
      } else {
        setBannerImageUrl(data.imageUrl);
        setBannerSuccess('Store cover banner uploaded.');
      }
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingKind(null);
    }
  };

  const buildPayload = () => ({
    targetSlug: activeStore?.slug || undefined,
    setupTheme,
    name: name.trim(),
    slug: slug.trim().toLowerCase(),
    category,
    plan,
    description: description.trim(),
    logoImageUrl: logoImageUrl.trim(),
    bannerImageUrl: bannerImageUrl.trim(),
    province: province.trim(),
    townCity: townCity.trim(),
    address: address.trim(),
    whatsapp: whatsapp.trim(),
    phone: phone.trim(),
    email: email.trim().toLowerCase(),
    hours: hours.trim(),
    deliveryInfo: deliveryInfo.trim(),
    returnsPolicy: returnsPolicy.trim(),
    shippingPolicy: shippingPolicy.trim(),
    warrantyPolicy: warrantyPolicy.trim(),
  });

  const validateForPublish = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (!setupTheme) {
      errors.setupTheme = 'Please choose the storefront theme.';
    }
    if (name.trim().length < 2) {
      errors.name = 'Store name must be at least 2 characters.';
    }
    if (!/^[a-z0-9][a-z0-9-]{1,34}[a-z0-9]$/.test(slug.trim())) {
      errors.slug = 'Use 3–36 lowercase letters, numbers, or hyphens for your storefront URL.';
    }
    if (!category) {
      errors.category = 'Select a marketplace category.';
    }
    if (description.trim().length < 15) {
      errors.description = 'Store description must be at least 15 characters.';
    }
    if (province.trim().length < 2) {
      errors.province = 'Select your PNG province.';
    }
    if (townCity.trim().length < 2) {
      errors.townCity = 'Select or enter your town or city.';
    }
    if (address.trim().length < 4) {
      errors.address = 'Enter a street, suburb, or pickup address.';
    }
    if (!isValidPngPhone(whatsapp)) {
      errors.whatsapp = 'Enter a valid PNG WhatsApp number (e.g. +675 7123 4490).';
    }
    if (!isValidPngPhone(phone)) {
      errors.phone = 'Enter a valid PNG contact phone number.';
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Enter a valid business email address.';
    }
    if (deliveryInfo.trim().length < 10) {
      errors.deliveryInfo = 'Describe store delivery or pickup details (min 10 characters).';
    }
    if (returnsPolicy.trim().length < 10) {
      errors.returnsPolicy = 'Returns & refunds policy is required (min 10 characters).';
    }
    if (shippingPolicy.trim().length < 10) {
      errors.shippingPolicy = 'Shipping & handling policy is required (min 10 characters).';
    }
    return errors;
  };

  const handleSaveDraft = async () => {
    if (!isSessionReady) {
      onRequireAuth('login');
      return;
    }
    setBannerError(null);
    setBannerSuccess(null);
    setFieldErrors({});

    if (name.trim().length < 2) {
      setFieldErrors({ name: 'Store name must be at least 2 characters to save a draft.' });
      setBannerError('Enter at least a store name (2+ characters) before saving your draft.');
      return;
    }

    setSavingDraft(true);
    try {
      const res = await fetch('/api/seller/store-setup/draft', {
        method: 'PUT',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors && typeof data.fieldErrors === 'object') {
          setFieldErrors(data.fieldErrors as Record<string, string>);
        }
        throw new Error(data.error || 'Could not save store draft.');
      }

      const savedTenant = data.tenant as SellerTenant;
      setOwnedStores((prev) => {
        const exists = prev.some((s) => s.id === savedTenant.id);
        return exists ? prev.map((s) => (s.id === savedTenant.id ? savedTenant : s)) : [savedTenant, ...prev];
      });
      skipNextReloadForSlugRef.current = savedTenant.slug;
      applyTenantToForm(savedTenant, profileDefaults);
      onStoreSaved(savedTenant, {
        product: data.product as Product | undefined,
        token: data.token as string | undefined,
        user: data.user as PublicUser | undefined,
        published: false,
      });
      setLastPublishedSlug(null);
      setBannerSuccess(
        savedTenant.publishedConfig?.isPublished === false
          ? 'Draft saved. Your store remains private until you complete all sections and publish.'
          : 'Draft changes saved. Your live storefront remains unchanged until you publish.'
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to save store draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublishStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSessionReady) {
      onRequireAuth('login');
      return;
    }
    setBannerError(null);
    setBannerSuccess(null);

    const clientErrors = validateForPublish();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setBannerError(
        `Complete all required fields before publishing (${Object.keys(clientErrors).length} remaining).`
      );
      return;
    }

    setFieldErrors({});
    setPublishing(true);
    try {
      const res = await fetch('/api/seller/store-setup/publish', {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors && typeof data.fieldErrors === 'object') {
          setFieldErrors(data.fieldErrors as Record<string, string>);
        }
        throw new Error(data.error || 'Could not publish your store.');
      }

      const publishedTenant = data.tenant as SellerTenant;
      setOwnedStores((prev) => {
        const exists = prev.some((s) => s.id === publishedTenant.id);
        return exists
          ? prev.map((s) => (s.id === publishedTenant.id ? publishedTenant : s))
          : [publishedTenant, ...prev];
      });
      skipNextReloadForSlugRef.current = publishedTenant.slug;
      applyTenantToForm(publishedTenant, profileDefaults);
      setLastPublishedSlug(publishedTenant.slug);
      onStoreSaved(publishedTenant, {
        product: data.product as Product | undefined,
        token: data.token as string | undefined,
        user: data.user as PublicUser | undefined,
        published: true,
      });
      setBannerSuccess(
        `${publishedTenant.name} is now live on KinaMall (${publishedTenant.slug}.kinamall.com)!`
      );
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to publish store.');
    } finally {
      setPublishing(false);
    }
  };

  if (!isSessionReady) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 pb-24 md:px-6 md:py-14">
        <button
          type="button"
          onClick={onBackToMarketplace}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to KinaMall Marketplace</span>
        </button>

        <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-[#B91C2B]">
              <Store className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Set Up Your KinaMall Storefront
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Choose a storefront theme, configure your brand identity, and publish your
                independent PNG online store—all using one KinaMall account.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3 text-xs text-slate-700">
            <div className="flex items-start gap-2.5">
              <Palette className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C2B]" aria-hidden="true" />
              <span>Launch with the clean Classic KinaMall storefront theme</span>
            </div>
            <div className="flex items-start gap-2.5">
              <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C2B]" aria-hidden="true" />
              <span>Claim your own {'{store}'}.kinamall.com web address</span>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C2B]" aria-hidden="true" />
              <span>Save your progress privately as a draft until ready</span>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onRequireAuth('register')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#B91C2B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#991522] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Create My Account</span>
            </button>
            <button
              type="button"
              onClick={() => onRequireAuth('login')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Sign In to Continue</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const effectiveBannerPreview =
    isSafeImageSrc(bannerImageUrl) ? bannerImageUrl : selectedThemeOption.previewImageUrl;
  const storeInitials = getStoreInitials(name || 'KinaMall Store');

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-28 md:px-6 md:py-8">
      {/* Top Breadcrumb & Context Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToMarketplace}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Marketplace</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {selectableStores.length > 0 && (
            <>
              <select
                aria-label="Switch store setup target"
                value={activeStore ? activeStore.slug : '__new__'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__new__') {
                    if (onSelectStoreForSetup) {
                      onSelectStoreForSetup({ newStore: true });
                    } else {
                      applyTenantToForm(null, profileDefaults);
                    }
                  } else {
                    if (onSelectStoreForSetup) {
                      onSelectStoreForSetup({ storeSlug: val });
                    } else {
                      const found = selectableStores.find((s) => s.slug === val) || null;
                      applyTenantToForm(found, profileDefaults);
                    }
                  }
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
              >
                {selectableStores.map((store) => (
                  <option key={store.id} value={store.slug}>
                    {store.name} ({store.slug}.kinamall.com)
                    {store.publishedConfig?.isPublished === false ? ' — Draft' : ''}
                  </option>
                ))}
                <option value="__new__">+ New Storefront</option>
              </select>

              {activeStore && (
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectStoreForSetup) {
                      onSelectStoreForSetup({ newStore: true });
                    } else {
                      applyTenantToForm(null, profileDefaults);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>New Store</span>
                </button>
              )}
            </>
          )}

          {activeStore && (
            <button
              type="button"
              onClick={() => onOpenSellerDashboard(activeStore.slug)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Seller Dashboard</span>
            </button>
          )}

          {isExistingPublishedStore && activeStore && (
            <button
              type="button"
              onClick={() => onVisitStorefront(activeStore.slug)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Visit Storefront</span>
            </button>
          )}
        </div>
      </div>

      {/* Page Heading + Readiness Progress Card */}
      <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <p className="text-xs font-semibold text-[#B91C2B]">
              {activeStore
                ? isExistingPublishedStore
                  ? `Live Storefront · ${activeStore.slug}.kinamall.com`
                  : `Saved Draft · ${activeStore.slug}.kinamall.com (Not Public Yet)`
                : 'New Seller Storefront Setup'}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {activeStore ? `Store Setup: ${activeStore.name}` : 'Build Your KinaMall Storefront'}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Select a storefront design, set up your branding and PNG contact details, and configure
              clear store policies. Save your progress as a draft anytime, then publish when ready.
            </p>
          </div>

          {/* Progress Indicator */}
          <div className="w-full shrink-0 rounded-xl border border-slate-200 bg-slate-50 p-4 lg:w-80">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
              <span>Store Readiness</span>
              <span className="tabular-nums text-[#B91C2B]">
                {readiness.completedCount} of {readiness.totalCount} ready ({readiness.percent}%)
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                style={{ width: `${readiness.percent}%` }}
                className="h-full rounded-full bg-[#B91C2B] transition-all duration-300"
              />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {readiness.checks.map((item) => (
                <div
                  key={item.key}
                  className={`flex items-center gap-1.5 text-[11px] font-medium ${
                    item.ready ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  <CheckCircle2
                    className={`h-3.5 w-3.5 shrink-0 ${
                      item.ready ? 'text-emerald-600' : 'text-slate-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {hydrating && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-[#B91C2B]" aria-hidden="true" />
          <span>Loading your store setup workspace...</span>
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadSetupContext}
            className="font-semibold underline hover:no-underline shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {bannerError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" aria-hidden="true" />
          <span>{bannerError}</span>
        </div>
      )}

      {bannerSuccess && (
        <div
          role="status"
          className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-xs font-medium text-emerald-950 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>{bannerSuccess}</span>
          </div>
          {lastPublishedSlug && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onVisitStorefront(lastPublishedSlug)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991522] whitespace-nowrap cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Visit Live Storefront</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenSellerDashboard(lastPublishedSlug)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap cursor-pointer"
              >
                <span>Open Seller Dashboard</span>
              </button>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handlePublishStore} noValidate className="mt-6 space-y-6">
        {/* ================================================================= */}
        {/* SECTION 1 — STOREFRONT THEME                                      */}
        {/* ================================================================= */}
        <section
          aria-labelledby="setup-theme-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 id="setup-theme-heading" className="text-lg font-bold text-slate-900">
                Storefront Theme
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Your independent KinaMall storefront launches with the Classic retail theme.
              </p>
            </div>
            <div className="text-xs font-semibold text-slate-700">
              Active Theme:{' '}
              <span className="text-[#B91C2B]">{selectedThemeOption.name}</span>
            </div>
          </div>

          {fieldErrors.setupTheme && (
            <p className="mt-3 text-xs font-medium text-rose-700">{fieldErrors.setupTheme}</p>
          )}

          <div className="mt-5">
            {STORE_SETUP_THEMES.map((theme) => {
              const isSelected = setupTheme === theme.id;
              return (
                <div
                  key={theme.id}
                  onClick={() => {
                    setSetupTheme(theme.id);
                    if (fieldErrors.setupTheme) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.setupTheme;
                        return next;
                      });
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSetupTheme(theme.id);
                    }
                  }}
                  aria-pressed={isSelected}
                  className={`grid grid-cols-1 items-center gap-5 rounded-2xl border p-4 transition-all cursor-pointer md:grid-cols-12 ${
                    isSelected
                      ? 'border-[#B91C2B] bg-red-50/35 ring-2 ring-[#B91C2B]/20 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
                  }`}
                >
                  <div className="md:col-span-5 lg:col-span-4">
                    <ThemeVisualThumbnail theme={theme} />
                  </div>

                  <div className="flex flex-col justify-between gap-4 md:col-span-7 lg:col-span-8">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold text-slate-900">{theme.name}</h3>
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#B91C2B] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            <span>Selected</span>
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs font-semibold text-slate-500">
                        {theme.shortTagline}
                      </p>
                      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
                        {theme.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSetupTheme(theme.id);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-[#B91C2B] text-white'
                            : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Selected</span>
                          </>
                        ) : (
                          <span>Select Theme</span>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 2 — STORE IDENTITY & BRANDING                             */}
        {/* ================================================================= */}
        <section
          aria-labelledby="setup-identity-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#B91C2B]">
              <Store className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="setup-identity-heading" className="text-lg font-bold text-slate-900">
                Store Identity &amp; Branding
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Set your public store name, unique KinaMall web address, category, logo, and cover
                banner.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Identity Form Fields */}
            <div className="space-y-4 lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="store-setup-name" className="block text-xs font-semibold text-slate-700">
                    Store Name <span className="text-[#B91C2B]">*</span>
                  </label>
                  <input
                    id="store-setup-name"
                    type="text"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Sepik Heritage Craft"
                    maxLength={60}
                    className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[#B91C2B] ${
                      fieldErrors.name ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-[11px] font-medium text-rose-700">{fieldErrors.name}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="store-setup-category" className="block text-xs font-semibold text-slate-700">
                    Store Category <span className="text-[#B91C2B]">*</span>
                  </label>
                  <select
                    id="store-setup-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#B91C2B]"
                  >
                    {MARKETPLACE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category && (
                    <p className="mt-1 text-[11px] font-medium text-rose-700">{fieldErrors.category}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="store-setup-slug" className="block text-xs font-semibold text-slate-700">
                    Storefront Address (Subdomain) <span className="text-[#B91C2B]">*</span>
                  </label>
                  <div
                    className={`mt-1 flex items-center overflow-hidden rounded-lg border ${
                      fieldErrors.slug ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                    } ${isExistingPublishedStore ? 'bg-slate-50' : 'bg-white'}`}
                  >
                    <input
                      id="store-setup-slug"
                      type="text"
                      value={slug}
                      readOnly={isExistingPublishedStore}
                      onChange={(e) => {
                        setSlugEditedManually(true);
                        setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                        if (fieldErrors.slug) {
                          setFieldErrors((prev) => {
                            const next = { ...prev };
                            delete next.slug;
                            return next;
                          });
                        }
                      }}
                      placeholder="sepik-heritage"
                      className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-sm outline-none disabled:text-slate-500"
                    />
                    <span className="border-l border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-600 shrink-0">
                      .kinamall.com
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {isExistingPublishedStore
                      ? 'Published storefront addresses stay locked so customer links never break.'
                      : 'Lowercase letters, numbers, and hyphens only.'}
                  </p>
                  {fieldErrors.slug && (
                    <p className="mt-1 text-[11px] font-medium text-rose-700">{fieldErrors.slug}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="store-setup-plan" className="block text-xs font-semibold text-slate-700">
                    Storefront Plan
                  </label>
                  <select
                    id="store-setup-plan"
                    value={plan}
                    disabled={Boolean(activeStore)}
                    onChange={(e) => setPlan(e.target.value as SubscriptionPlan)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-600"
                  >
                    {(Object.values(PLAN_ENTITLEMENTS) as Array<(typeof PLAN_ENTITLEMENTS)['starter']>).map(
                      (p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {p.priceMonthly === 0 ? 'Free' : `${formatKina(p.priceMonthly)}/mo`}
                        </option>
                      )
                    )}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {PLAN_ENTITLEMENTS[plan].audienceLabel}
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="store-setup-description" className="block text-xs font-semibold text-slate-700">
                    Store Description <span className="text-[#B91C2B]">*</span>
                  </label>
                  <span className="text-[11px] tabular-nums text-slate-500">
                    {description.trim().length}/400
                  </span>
                </div>
                <textarea
                  id="store-setup-description"
                  rows={3}
                  maxLength={400}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (fieldErrors.description) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.description;
                        return next;
                      });
                    }
                  }}
                  placeholder="Tell shoppers what you sell, what makes your store trusted across PNG, and how you fulfill orders..."
                  className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[#B91C2B] ${
                    fieldErrors.description ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
                {fieldErrors.description && (
                  <p className="mt-1 text-[11px] font-medium text-rose-700">
                    {fieldErrors.description}
                  </p>
                )}
              </div>
            </div>

            {/* Store Logo & Cover Banner Uploads */}
            <div className="space-y-4 lg:col-span-5">
              {/* Store Logo */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">Store Logo</span>
                  <span className="text-[11px] text-slate-500">PNG, JPG, WebP · max 2 MB</span>
                </div>
                <div className="mt-3 flex items-center gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    {isSafeImageSrc(logoImageUrl) ? (
                      <img
                        src={logoImageUrl}
                        alt="Store logo preview"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span
                        style={{ backgroundColor: selectedThemeOption.accentHex }}
                        className="flex h-full w-full items-center justify-center text-base font-bold text-white"
                      >
                        {storeInitials}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleImageFileSelect('logo', e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingKind === 'logo'}
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      {uploadingKind === 'logo' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{logoImageUrl ? 'Replace Logo' : 'Upload Logo'}</span>
                    </button>
                    {logoImageUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoImageUrl('')}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Store Cover Banner */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">Store Cover Banner</span>
                  <span className="text-[11px] text-slate-500">16:9 recommended</span>
                </div>
                <div className="mt-3 relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {isSafeImageSrc(effectiveBannerPreview) ? (
                    <img
                      src={effectiveBannerPreview}
                      alt="Store cover banner preview"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400">
                      <ImageIcon className="h-6 w-6" aria-hidden="true" />
                      <span className="text-xs">No cover image selected</span>
                    </div>
                  )}
                  {!bannerImageUrl && (
                    <span className="absolute bottom-2 left-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white">
                      Using {selectedThemeOption.name} theme default
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => handleImageFileSelect('banner', e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingKind === 'banner'}
                    onClick={() => bannerInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {uploadingKind === 'banner' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{bannerImageUrl ? 'Replace Banner' : 'Upload Banner'}</span>
                  </button>
                  {bannerImageUrl && (
                    <button
                      type="button"
                      onClick={() => setBannerImageUrl('')}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Use Theme Default</span>
                    </button>
                  )}
                </div>

                {/* Preset Banner Strip */}
                <div className="mt-3">
                  <p className="text-[11px] font-medium text-slate-500">Or pick a quick preset:</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {BANNER_PRESET_IMAGES.slice(0, 5).map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setBannerImageUrl(preset.url)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          bannerImageUrl === preset.url
                            ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 3 — BUSINESS INFORMATION, CONTACT & PNG LOCATION          */}
        {/* ================================================================= */}
        <section
          aria-labelledby="setup-contact-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#B91C2B]">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 id="setup-contact-heading" className="text-lg font-bold text-slate-900">
                  Business Information, Contact &amp; Location
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Help shoppers across Papua New Guinea locate your store, message you on WhatsApp,
                  and understand how deliveries work.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleFillFromAccount}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#B91C2B]" aria-hidden="true" />
              <span>Fill from my account</span>
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* PNG Province */}
            <div>
              <label htmlFor="store-setup-province" className="block text-xs font-semibold text-slate-700">
                PNG Province <span className="text-[#B91C2B]">*</span>
              </label>
              <div className="relative mt-1">
                <MapPin
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <select
                  id="store-setup-province"
                  value={province}
                  onChange={(e) => {
                    handleProvinceChange(e.target.value);
                    if (fieldErrors.province) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.province;
                        return next;
                      });
                    }
                  }}
                  className={`w-full rounded-lg border bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B91C2B] ${
                    fieldErrors.province ? 'border-rose-400' : 'border-slate-300'
                  }`}
                >
                  <option value="">Select province</option>
                  {PNG_PROVINCES_AND_TOWNS.map((item) => (
                    <option key={item.province} value={item.province}>
                      {item.province}
                    </option>
                  ))}
                </select>
              </div>
              {fieldErrors.province && (
                <p className="mt-1 text-[11px] font-medium text-rose-700">{fieldErrors.province}</p>
              )}
            </div>

            {/* Town / City */}
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="store-setup-town" className="block text-xs font-semibold text-slate-700">
                  Town / City <span className="text-[#B91C2B]">*</span>
                </label>
                {availableTowns.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setManualTownMode((prev) => !prev)}
                    className="text-[11px] font-semibold text-[#B91C2B] hover:underline cursor-pointer"
                  >
                    {manualTownMode ? 'Choose from list' : 'Enter manually'}
                  </button>
                )}
              </div>
              {manualTownMode || availableTowns.length === 0 ? (
                <input
                  id="store-setup-town"
                  type="text"
                  value={townCity}
                  onChange={(e) => {
                    setTownCity(e.target.value);
                    if (fieldErrors.townCity) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.townCity;
                        return next;
                      });
                    }
                  }}
                  placeholder="Port Moresby"
                  className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[#B91C2B] ${
                    fieldErrors.townCity ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
              ) : (
                <select
                  id="store-setup-town"
                  value={townCity}
                  onChange={(e) => {
                    setTownCity(e.target.value);
                    if (fieldErrors.townCity) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.townCity;
                        return next;
                      });
                    }
                  }}
                  className={`mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm outline-none focus:border-[#B91C2B] ${
                    fieldErrors.townCity ? 'border-rose-400' : 'border-slate-300'
                  }`}
                >
                  <option value="">Select town / city</option>
                  {availableTowns.map((town) => (
                    <option key={town} value={town}>
                      {town}
                    </option>
                  ))}
                </select>
              )}
              {fieldErrors.townCity && (
                <p className="mt-1 text-[11px] font-medium text-rose-700">{fieldErrors.townCity}</p>
              )}
            </div>

            {/* Pickup / Street Address */}
            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="store-setup-address" className="block text-xs font-semibold text-slate-700">
                Pickup / Street Address <span className="text-[#B91C2B]">*</span>
              </label>
              <input
                id="store-setup-address"
                type="text"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  if (fieldErrors.address) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.address;
                      return next;
                    });
                  }
                }}
                placeholder="Section 44, Lot 12, Waigani Drive"
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[#B91C2B] ${
                  fieldErrors.address ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                }`}
              />
              {fieldErrors.address && (
                <p className="mt-1 text-[11px] font-medium text-rose-700">{fieldErrors.address}</p>
              )}
            </div>

            {/* WhatsApp Number */}
            <div>
              <label htmlFor="store-setup-whatsapp" className="block text-xs font-semibold text-slate-700">
                WhatsApp Number <span className="text-[#B91C2B]">*</span>
              </label>
              <div className="relative mt-1">
                <MessageCircle
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="store-setup-whatsapp"
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => {
                    setWhatsapp(e.target.value);
                    if (fieldErrors.whatsapp) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.whatsapp;
                        return next;
                      });
                    }
                  }}
                  placeholder="+675 7123 4490"
                  className={`w-full rounded-lg border py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B91C2B] ${
                    fieldErrors.whatsapp ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
              </div>
              {fieldErrors.whatsapp && (
                <p className="mt-1 text-[11px] font-medium text-rose-700">{fieldErrors.whatsapp}</p>
              )}
            </div>

            {/* Contact Phone Number */}
            <div>
              <label htmlFor="store-setup-phone" className="block text-xs font-semibold text-slate-700">
                Contact Phone Number <span className="text-[#B91C2B]">*</span>
              </label>
              <div className="relative mt-1">
                <Phone
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="store-setup-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (fieldErrors.phone) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.phone;
                        return next;
                      });
                    }
                  }}
                  placeholder="+675 7123 4490"
                  className={`w-full rounded-lg border py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B91C2B] ${
                    fieldErrors.phone ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
              </div>
              {fieldErrors.phone && (
                <p className="mt-1 text-[11px] font-medium text-rose-700">{fieldErrors.phone}</p>
              )}
            </div>

            {/* Business Email */}
            <div>
              <label htmlFor="store-setup-email" className="block text-xs font-semibold text-slate-700">
                Business Email <span className="text-[#B91C2B]">*</span>
              </label>
              <div className="relative mt-1">
                <Mail
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="store-setup-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.email;
                        return next;
                      });
                    }
                  }}
                  placeholder="orders@yourstore.pg"
                  className={`w-full rounded-lg border py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B91C2B] ${
                    fieldErrors.email ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-[11px] font-medium text-rose-700">{fieldErrors.email}</p>
              )}
            </div>

            {/* Trading Hours */}
            <div>
              <label htmlFor="store-setup-hours" className="block text-xs font-semibold text-slate-700">
                Trading Hours
              </label>
              <div className="relative mt-1">
                <Clock
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="store-setup-hours"
                  type="text"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  placeholder="Mon–Sat · 8:30 AM – 5:30 PM PGT"
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B91C2B]"
                />
              </div>
            </div>

            {/* Store Delivery Information */}
            <div className="sm:col-span-2">
              <label htmlFor="store-setup-delivery" className="block text-xs font-semibold text-slate-700">
                Store Delivery &amp; Pickup Information <span className="text-[#B91C2B]">*</span>
              </label>
              <div className="relative mt-1">
                <Truck
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="store-setup-delivery"
                  type="text"
                  maxLength={240}
                  value={deliveryInfo}
                  onChange={(e) => {
                    setDeliveryInfo(e.target.value);
                    if (fieldErrors.deliveryInfo) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.deliveryInfo;
                        return next;
                      });
                    }
                  }}
                  placeholder="Same-day Port Moresby rider dispatch and nationwide air-freight courier across PNG."
                  className={`w-full rounded-lg border py-2 pl-9 pr-3 text-sm outline-none focus:border-[#B91C2B] ${
                    fieldErrors.deliveryInfo ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                  }`}
                />
              </div>
              {fieldErrors.deliveryInfo && (
                <p className="mt-1 text-[11px] font-medium text-rose-700">
                  {fieldErrors.deliveryInfo}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* SECTION 4 — STORE POLICIES                                        */}
        {/* ================================================================= */}
        <section
          aria-labelledby="setup-policies-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#B91C2B]">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 id="setup-policies-heading" className="text-lg font-bold text-slate-900">
                  Store Policies
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Clear customer policies build shopper trust and are published directly on your
                  storefront info pages.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleApplyStarterPolicies}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#B91C2B]" aria-hidden="true" />
              <span>Insert PNG policy starter</span>
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div>
              <label htmlFor="store-setup-returns" className="block text-xs font-semibold text-slate-700">
                Returns &amp; Refunds Policy <span className="text-[#B91C2B]">*</span>
              </label>
              <textarea
                id="store-setup-returns"
                rows={4}
                maxLength={1200}
                value={returnsPolicy}
                onChange={(e) => {
                  setReturnsPolicy(e.target.value);
                  if (fieldErrors.returnsPolicy) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.returnsPolicy;
                      return next;
                    });
                  }
                }}
                placeholder="State return eligibility window, item condition, and refund or exchange process..."
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[#B91C2B] ${
                  fieldErrors.returnsPolicy ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                }`}
              />
              {fieldErrors.returnsPolicy && (
                <p className="mt-1 text-[11px] font-medium text-rose-700">
                  {fieldErrors.returnsPolicy}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="store-setup-shipping" className="block text-xs font-semibold text-slate-700">
                Shipping &amp; Handling Policy <span className="text-[#B91C2B]">*</span>
              </label>
              <textarea
                id="store-setup-shipping"
                rows={4}
                maxLength={1200}
                value={shippingPolicy}
                onChange={(e) => {
                  setShippingPolicy(e.target.value);
                  if (fieldErrors.shippingPolicy) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.shippingPolicy;
                      return next;
                    });
                  }
                }}
                placeholder="Outline dispatch cutoff times, local delivery areas, provincial air-freight, and pickup rules..."
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:border-[#B91C2B] ${
                  fieldErrors.shippingPolicy ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                }`}
              />
              {fieldErrors.shippingPolicy && (
                <p className="mt-1 text-[11px] font-medium text-rose-700">
                  {fieldErrors.shippingPolicy}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="store-setup-warranty" className="block text-xs font-semibold text-slate-700">
                Warranty &amp; Store Policy
              </label>
              <textarea
                id="store-setup-warranty"
                rows={4}
                maxLength={1200}
                value={warrantyPolicy}
                onChange={(e) => setWarrantyPolicy(e.target.value)}
                placeholder="Optional: Add product warranty terms, authenticity guarantees, or bulk order notes..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#B91C2B]"
              />
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* BOTTOM ACTION BAR — SAVE DRAFT & PUBLISH STORE                    */}
        {/* ================================================================= */}
        <div className="sticky bottom-16 z-20 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-lg backdrop-blur-md md:bottom-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="text-xs text-slate-600">
              <p className="font-semibold text-slate-900">
                {activeStore
                  ? isExistingPublishedStore
                    ? `Editing setup for ${activeStore.name}`
                    : `Draft saved for ${activeStore.name} (hidden from marketplace)`
                  : 'Ready to save your progress or launch live'}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Theme: <strong>{selectedThemeOption.name}</strong> ·{' '}
                {readiness.allReady
                  ? 'All required sections complete'
                  : `${readiness.completedCount}/${readiness.totalCount} required sections complete`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={savingDraft || publishing}
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {savingDraft ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{savingDraft ? 'Saving Draft...' : 'Save Draft'}</span>
              </button>

              <button
                type="submit"
                disabled={savingDraft || publishing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991522] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {publishing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {publishing
                    ? 'Publishing Store...'
                    : isExistingPublishedStore
                      ? 'Save & Publish Updates'
                      : 'Publish Store'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
