import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  Eye,
  Globe,
  Lock,
  Monitor,
  PackagePlus,
  RotateCcw,
  Save,
  Smartphone,
  Upload,
} from 'lucide-react';
import {
  BANNER_PRESET_IMAGES,
  FONT_PAIR_OPTIONS,
  formatKina,
  MARKETPLACE_CATEGORIES,
  PLAN_ENTITLEMENTS,
  THEME_PRESETS,
} from '../config/themes.ts';
import type {
  FontPairId,
  MarketplaceCategory,
  Product,
  ProductLayoutMode,
  PublicUser,
  SellerTenant,
  StorefrontConfig,
  SubscriptionPlan,
  ThemeId,
} from '../types/storefront.ts';
import { StorefrontRenderer } from './StorefrontRenderer.tsx';

interface ThemeCustomizerStudioProps {
  tenants: SellerTenant[];
  tenant: SellerTenant | null;
  products: Product[];
  currentUser: PublicUser | null;
  authToken: string | null;
  sessionAuthenticated?: boolean;
  onSelectSellerSlug: (slug: string) => void;
  onAuthSuccess: (token: string, user: PublicUser, tenant?: SellerTenant) => void;
  onTenantUpdated: (tenant: SellerTenant) => void;
  onProductCreated: (product: Product) => void;
  onOpenStorefront: (slug: string) => void;
  onOpenSellerDashboard: (slug: string) => void;
  onOpenOnboarding: () => void;
  onAddToCart: (product: Product) => void;
  onOpenCart: () => void;
  cartCount: number;
}

type StudioTab =
  | 'themes'
  | 'branding'
  | 'layout'
  | 'pages'
  | 'catalog'
  | 'domain'
  | 'plan';

export const ThemeCustomizerStudio: React.FC<ThemeCustomizerStudioProps> = ({
  tenants,
  tenant,
  products,
  currentUser,
  authToken,
  sessionAuthenticated = false,
  onSelectSellerSlug,
  onAuthSuccess,
  onTenantUpdated,
  onProductCreated,
  onOpenStorefront,
  onOpenSellerDashboard,
  onOpenOnboarding,
  onAddToCart,
  onOpenCart,
  cartCount,
}) => {
  const targetTenant = tenant || tenants[0] || null;
  const ownedTenants = currentUser
    ? tenants.filter(
        (t) =>
          t.ownerUserId === currentUser.id ||
          (currentUser.role === 'seller' && !t.ownerUserId && currentUser.sellerSlug === t.slug)
      )
    : [];
  const isSessionReady = Boolean(authToken || sessionAuthenticated);
  const hasAccess = Boolean(
    isSessionReady &&
      currentUser &&
      targetTenant &&
      (currentUser.role === 'admin' ||
        targetTenant.ownerUserId === currentUser.id ||
        (currentUser.role === 'seller' &&
          !targetTenant.ownerUserId &&
          currentUser.sellerSlug === targetTenant.slug))
  );

  const [activeTab, setActiveTab] = useState<StudioTab>('themes');
  const [draftConfig, setDraftConfig] = useState<StorefrontConfig | null>(() =>
    targetTenant ? structuredClone(targetTenant.draftConfig) : null
  );
  const [businessInfo, setBusinessInfo] = useState(() =>
    targetTenant
      ? { ...targetTenant.businessInfo }
      : { email: '', phone: '', address: '', hours: '', fulfillmentNote: '' }
  );
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewStage, setPreviewStage] = useState<'draft' | 'published'>('draft');
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Seller auth / claim state
  const [loginMode, setLoginMode] = useState<'claim' | 'signin'>('claim');
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');

  // New product form
  const [newProdTitle, setNewProdTitle] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<MarketplaceCategory>(
    targetTenant?.category || 'Fashion & Clothing'
  );
  const [newProdPrice, setNewProdPrice] = useState('120');
  const [newProdStock, setNewProdStock] = useState('20');
  const [newProdDesc, setNewProdDesc] = useState('');

  // Custom domain input
  const [customDomainInput, setCustomDomainInput] = useState(
    targetTenant?.customDomain.domain || ''
  );

  useEffect(() => {
    if (!targetTenant) return;
    setDraftConfig(structuredClone(targetTenant.draftConfig));
    setBusinessInfo({ ...targetTenant.businessInfo });
    setCustomDomainInput(targetTenant.customDomain.domain || '');
    setNewProdCategory(targetTenant.category);
  }, [targetTenant]);

  if (!targetTenant || !draftConfig) {
    return null;
  }

  const showToast = (msg: string) => {
    setErrorMessage(null);
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleSellerAccessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      const unclaimed = !targetTenant.ownerUserId;
      const endpoint =
        loginMode === 'claim' && unclaimed
          ? `/api/tenants/${targetTenant.slug}/claim`
          : '/api/auth/login';
      const body =
        loginMode === 'claim' && unclaimed
          ? { fullName: claimName, email: claimEmail, password: claimPassword }
          : { email: claimEmail, password: claimPassword };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Seller authentication failed.');
      onAuthSuccess(data.token, data.user, data.tenant);
      setClaimPassword('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  if (!hasAccess) {
    const unclaimed = !targetTenant.ownerUserId;
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 pb-24 md:px-6 md:py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <img
                src="/kinamall-symbol.png"
                alt="KinaMall symbol"
                className="h-10 w-10 shrink-0 rounded-xl object-contain"
              />
              <div>
                <h1 className="text-lg font-bold text-slate-900">Store Builder Sign-In</h1>
                <p className="text-xs text-slate-500">
                  Authenticate as the seller of {targetTenant.name} ({targetTenant.slug}.kinamall.com)
                </p>
              </div>
            </div>

            <select
              aria-label="Choose seller storefront"
              value={targetTenant.slug}
              onChange={(e) => onSelectSellerSlug(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.name} ({t.slug}.kinamall.com)
                </option>
              ))}
            </select>
          </div>

          {unclaimed && (
            <div className="mt-4 flex gap-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setLoginMode('claim')}
                className={`flex-1 rounded-md py-2 text-xs font-semibold cursor-pointer ${
                  loginMode === 'claim' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Claim Store Ownership
              </button>
              <button
                type="button"
                onClick={() => setLoginMode('signin')}
                className={`flex-1 rounded-md py-2 text-xs font-semibold cursor-pointer ${
                  loginMode === 'signin' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Existing Seller Sign In
              </button>
            </div>
          )}

          {errorMessage && (
            <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSellerAccessSubmit} className="mt-5 space-y-4">
            {unclaimed && loginMode === 'claim' && (
              <div>
                <label className="block text-xs font-medium text-slate-700">Owner Full Name</label>
                <input
                  type="text"
                  required
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  placeholder={`${targetTenant.name} Manager`}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">Seller Email</label>
              <input
                type="email"
                required
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                placeholder={`owner@${targetTenant.slug}.pg`}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                className="rounded-lg bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
              >
                {unclaimed && loginMode === 'claim'
                  ? `Claim & Open ${targetTenant.name} Builder`
                  : 'Sign In to Store Builder'}
              </button>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Register Brand-New Storefront
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const entitlements = PLAN_ENTITLEMENTS[targetTenant.plan];
  const sellerProducts = products.filter((p) => p.sellerId === targetTenant.id);

  const hasLocalEdits =
    JSON.stringify(draftConfig) !== JSON.stringify(targetTenant.draftConfig) ||
    JSON.stringify(businessInfo) !== JSON.stringify(targetTenant.businessInfo);

  const applyThemePreset = (themeId: ThemeId) => {
    const preset = THEME_PRESETS[themeId];
    if (preset.minPlan !== 'starter' && !entitlements.allowIndustryThemes) {
      setErrorMessage('Upgrade to the Growth or Enterprise plan to unlock industry themes.');
      return;
    }
    setDraftConfig((prev) =>
      prev
        ? {
            ...prev,
            themeId: preset.id,
            colors: { ...preset.colors },
            fontPair: preset.defaultFontPair,
            productLayout: entitlements.allowProductLayouts
              ? prev.productLayout
              : preset.defaultProductLayout,
            hero: {
              ...prev.hero,
              bannerImageUrl: preset.bannerImageUrl,
              layout: preset.defaultHeroLayout,
            },
          }
        : prev
    );
    setPreviewStage('draft');
    showToast(`Applied ${preset.name} to working draft.`);
  };

  const buildAuthHeaders = (includeJson = false): Record<string, string> => ({
    'X-Requested-With': 'XMLHttpRequest',
    ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
  });

  const saveDraft = async () => {
    if (!isSessionReady) return;
    setSaving(true);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/tenants/${targetTenant.slug}/theme/draft`, {
        method: 'PUT',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ config: draftConfig, businessInfo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save draft.');
      onTenantUpdated(data.tenant);
      showToast('Draft saved. Preview changes or publish when ready.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const publishChanges = async () => {
    if (!isSessionReady) return;
    setPublishing(true);
    setErrorMessage(null);
    try {
      const saveRes = await fetch(`/api/tenants/${targetTenant.slug}/theme/draft`, {
        method: 'PUT',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ config: draftConfig, businessInfo }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok) throw new Error(saveData.error || 'Failed to validate draft.');

      const pubRes = await fetch(`/api/tenants/${targetTenant.slug}/theme/publish`, {
        method: 'POST',
        headers: buildAuthHeaders(false),
        credentials: 'same-origin',
      });
      const pubData = await pubRes.json();
      if (!pubRes.ok) throw new Error(pubData.error || 'Failed to publish storefront.');
      onTenantUpdated(pubData.tenant);
      showToast(`Published live to ${targetTenant.slug}.kinamall.com.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to publish storefront.');
    } finally {
      setPublishing(false);
    }
  };

  const discardDraft = async () => {
    if (!isSessionReady) return;
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/tenants/${targetTenant.slug}/theme/discard`, {
        method: 'POST',
        headers: buildAuthHeaders(false),
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to discard draft.');
      onTenantUpdated(data.tenant);
      showToast('Reverted draft to live published storefront.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to discard draft.');
    }
  };

  const switchPlan = async (plan: SubscriptionPlan) => {
    if (!isSessionReady) return;
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/tenants/${targetTenant.slug}/plan`, {
        method: 'PATCH',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to switch plan.');
      onTenantUpdated(data.tenant);
      showToast(`Switched ${targetTenant.name} to ${PLAN_ENTITLEMENTS[plan].name} plan.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update plan.');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSessionReady) return;
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/tenants/${targetTenant.slug}/products`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({
          title: newProdTitle,
          marketplaceCategory: newProdCategory,
          category: newProdCategory,
          price: Number(newProdPrice),
          stock: Number(newProdStock),
          description: newProdDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add product.');
      onProductCreated(data.product);
      setNewProdTitle('');
      setNewProdDesc('');
      showToast(`Added "${data.product.title}" to ${targetTenant.name} catalogue.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not create product.');
    }
  };

  const handleDomainAction = async (action: 'save' | 'verify' | 'clear') => {
    if (!isSessionReady) return;
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/tenants/${targetTenant.slug}/custom-domain`, {
        method: 'PUT',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ action, domain: customDomainInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update custom domain.');
      onTenantUpdated(data.tenant);
      showToast(
        action === 'verify'
          ? `Verified DNS for ${data.tenant.customDomain.domain}.`
          : action === 'clear'
            ? 'Removed custom domain.'
            : 'Saved custom domain. Configure CNAME and verify.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update domain.');
    }
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    if (!entitlements.allowSectionReordering) return;
    const next = [...draftConfig.sections];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= next.length) return;
    const [removed] = next.splice(index, 1);
    next.splice(targetIdx, 0, removed);
    setDraftConfig((prev) => (prev ? { ...prev, sections: next } : prev));
  };

  const tabs: Array<{ id: StudioTab; label: string }> = [
    { id: 'themes', label: 'Themes' },
    { id: 'branding', label: 'Brand & Hero' },
    { id: 'layout', label: 'Layout & Sections' },
    { id: 'pages', label: 'Nav & Pages' },
    { id: 'catalog', label: 'Catalogue' },
    { id: 'domain', label: 'Custom Domain' },
    { id: 'plan', label: 'Plan & Limits' },
  ];

  const previewConfig = previewStage === 'draft' ? draftConfig : targetTenant.publishedConfig;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 pb-24 md:px-6 md:py-8 md:pb-8">
      {/* Studio Workspace Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-medium text-[#B91C2B]">
            Store Builder · {targetTenant.slug}.kinamall.com · {entitlements.name} Plan
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {targetTenant.name} Storefront Builder
            </h1>
            {(currentUser?.role === 'admin' || ownedTenants.length > 1) && (
              <select
                aria-label="Switch seller storefront"
                value={targetTenant.slug}
                onChange={(e) => onSelectSellerSlug(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
              >
                {(currentUser?.role === 'admin' ? tenants : ownedTenants).map((t) => (
                  <option key={t.id} value={t.slug}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSellerDashboard(targetTenant.slug)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            Seller Hub
          </button>
          {(targetTenant.hasUnpublishedChanges || hasLocalEdits) && (
            <button
              type="button"
              onClick={discardDraft}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Discard Draft
            </button>
          )}
          <button
            type="button"
            onClick={saveDraft}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            type="button"
            onClick={publishChanges}
            disabled={publishing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-medium text-white hover:bg-[#991522] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {publishing ? 'Publishing...' : 'Publish Live'}
          </button>
          <button
            type="button"
            onClick={() => onOpenStorefront(targetTenant.slug)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Open Live Store
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900"
        >
          <Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900"
        >
          {errorMessage}
        </div>
      )}

      {/* Split Workspace: Controls Left (5 cols) + Live Preview Right (7 cols) */}
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Controls Panel */}
        <div className="lg:col-span-5">
          {/* Segmented Studio Navigation */}
          <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#B91C2B] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
            {/* TAB 1: THEMES */}
            {activeTab === 'themes' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Storefront Themes</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Starter stores use Standard KinaMall. Growth and Enterprise unlock specialized
                    industry themes.
                  </p>
                </div>

                <div className="space-y-3">
                  {Object.values(THEME_PRESETS).map((preset) => {
                    const selected = draftConfig.themeId === preset.id;
                    const locked =
                      preset.minPlan !== 'starter' && !entitlements.allowIndustryThemes;
                    return (
                      <div
                        key={preset.id}
                        className={`rounded-xl border p-4 transition-colors ${
                          selected
                            ? 'border-[#B91C2B] bg-red-50/40'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {preset.name}
                              </span>
                              <span className="text-xs text-slate-500">· {preset.industry}</span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-slate-600">
                              {preset.description}
                            </p>
                          </div>

                          {locked ? (
                            <button
                              type="button"
                              onClick={() => setActiveTab('plan')}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              Growth+
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => applyThemePreset(preset.id)}
                              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                                selected
                                  ? 'bg-[#B91C2B] text-white'
                                  : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                              }`}
                            >
                              {selected ? 'Active' : 'Select'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: BRANDING, COLORS, FONTS & HERO */}
            {activeTab === 'branding' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Branding, Colors &amp; Hero Banner
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Customize seller identity, typography, palette, and campaign banner.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Logo Mark (2–4 chars)
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={draftConfig.brandMarkText}
                      onChange={(e) =>
                        setDraftConfig((p) =>
                          p ? { ...p, brandMarkText: e.target.value.toUpperCase() } : p
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Announcement Bar
                    </label>
                    <input
                      type="text"
                      value={draftConfig.announcementText}
                      onChange={(e) =>
                        setDraftConfig((p) =>
                          p ? { ...p, announcementText: e.target.value } : p
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Store Tagline
                  </label>
                  <input
                    type="text"
                    value={draftConfig.tagline}
                    onChange={(e) =>
                      setDraftConfig((p) => (p ? { ...p, tagline: e.target.value } : p))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {/* Colors & Typography (Growth+) */}
                <div className="border-t border-slate-200 pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      Palette &amp; Typography
                    </span>
                    {!entitlements.allowColorAndFontCustomization && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('plan')}
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:underline cursor-pointer"
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        Requires Growth+
                      </button>
                    )}
                  </div>

                  <div
                    className={`mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 ${
                      !entitlements.allowColorAndFontCustomization
                        ? 'opacity-50 pointer-events-none'
                        : ''
                    }`}
                  >
                    {(
                      [
                        ['primary', 'Primary'],
                        ['accent', 'Accent CTA'],
                        ['background', 'Canvas'],
                        ['surface', 'Surface'],
                        ['text', 'Body Ink'],
                      ] as const
                    ).map(([key, label]) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 rounded-lg border border-slate-200 p-2 text-xs"
                      >
                        <input
                          type="color"
                          value={draftConfig.colors[key]}
                          onChange={(e) =>
                            setDraftConfig((p) =>
                              p
                                ? {
                                    ...p,
                                    colors: { ...p.colors, [key]: e.target.value },
                                  }
                                : p
                            )
                          }
                          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="truncate font-medium text-slate-700">{label}</span>
                      </label>
                    ))}
                  </div>

                  <div
                    className={`mt-3 ${
                      !entitlements.allowColorAndFontCustomization
                        ? 'opacity-50 pointer-events-none'
                        : ''
                    }`}
                  >
                    <label className="block text-xs font-medium text-slate-700">
                      Typography Pairing
                    </label>
                    <select
                      value={draftConfig.fontPair}
                      onChange={(e) =>
                        setDraftConfig((p) =>
                          p ? { ...p, fontPair: e.target.value as FontPairId } : p
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {Object.values(FONT_PAIR_OPTIONS).map((fp) => (
                        <option key={fp.id} value={fp.id}>
                          {fp.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Hero Banner & Story */}
                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      Hero Banner &amp; Brand Story
                    </span>
                    {!entitlements.allowBannerAndStoryEdit && (
                      <span className="text-xs text-amber-800">
                        Headline editable · Banner preset locked on Starter
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Hero Headline
                    </label>
                    <input
                      type="text"
                      value={draftConfig.hero.headline}
                      onChange={(e) =>
                        setDraftConfig((p) =>
                          p ? { ...p, hero: { ...p.hero, headline: e.target.value } } : p
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div
                    className={`space-y-3 ${
                      !entitlements.allowBannerAndStoryEdit ? 'opacity-50 pointer-events-none' : ''
                    }`}
                  >
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Hero Subheadline
                      </label>
                      <textarea
                        rows={2}
                        value={draftConfig.hero.subheadline}
                        onChange={(e) =>
                          setDraftConfig((p) =>
                            p ? { ...p, hero: { ...p.hero, subheadline: e.target.value } } : p
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Hero Layout
                        </label>
                        <select
                          value={draftConfig.hero.layout}
                          onChange={(e) =>
                            setDraftConfig((p) =>
                              p
                                ? {
                                    ...p,
                                    hero: {
                                      ...p.hero,
                                      layout: e.target.value as 'split' | 'full-bleed' | 'minimal',
                                    },
                                  }
                                : p
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="split">Split Showcase</option>
                          <option value="full-bleed">Full-Bleed Backdrop</option>
                          <option value="minimal">Editorial Minimal</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          CTA Button Label
                        </label>
                        <input
                          type="text"
                          value={draftConfig.hero.ctaLabel}
                          onChange={(e) =>
                            setDraftConfig((p) =>
                              p ? { ...p, hero: { ...p.hero, ctaLabel: e.target.value } } : p
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Banner Artwork Preset
                      </label>
                      <select
                        value={draftConfig.hero.bannerImageUrl}
                        onChange={(e) =>
                          setDraftConfig((p) =>
                            p ? { ...p, hero: { ...p.hero, bannerImageUrl: e.target.value } } : p
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {BANNER_PRESET_IMAGES.map((img) => (
                          <option key={img.url} value={img.url}>
                            {img.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Brand Story Title &amp; Narrative
                      </label>
                      <input
                        type="text"
                        value={draftConfig.storyTitle}
                        onChange={(e) =>
                          setDraftConfig((p) => (p ? { ...p, storyTitle: e.target.value } : p))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                      <textarea
                        rows={3}
                        value={draftConfig.storyBody}
                        onChange={(e) =>
                          setDraftConfig((p) => (p ? { ...p, storyBody: e.target.value } : p))
                        }
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: LAYOUT & HOMEPAGE SECTIONS */}
            {activeTab === 'layout' && (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Homepage Sections &amp; Product Grid
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Reorder storefront sections, toggle visibility, and choose catalogue density.
                    </p>
                  </div>
                  {!entitlements.allowSectionReordering && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('plan')}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Enterprise
                    </button>
                  )}
                </div>

                <div
                  className={
                    !entitlements.allowProductLayouts ? 'opacity-50 pointer-events-none' : ''
                  }
                >
                  <label className="block text-xs font-medium text-slate-700">
                    Product Catalogue Layout
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(
                      [
                        ['grid-3', 'Standard 3-Column'],
                        ['editorial-2', 'Editorial 2-Column'],
                        ['compact-4', 'Compact 4-Column'],
                        ['catalog-list', 'Row Catalogue List'],
                      ] as Array<[ProductLayoutMode, string]>
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          setDraftConfig((p) => (p ? { ...p, productLayout: mode } : p))
                        }
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                          draftConfig.productLayout === mode
                            ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className={`space-y-2 border-t border-slate-200 pt-4 ${
                    !entitlements.allowSectionReordering ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-900">Homepage Section Order</p>
                  {draftConfig.sections.map((sec, idx) => (
                    <div
                      key={sec.key}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
                    >
                      <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.visible}
                          onChange={(e) =>
                            setDraftConfig((p) =>
                              p
                                ? {
                                    ...p,
                                    sections: p.sections.map((item) =>
                                      item.key === sec.key
                                        ? { ...item, visible: e.target.checked }
                                        : item
                                    ),
                                  }
                                : p
                            )
                          }
                          className="h-4 w-4 rounded border-slate-300 text-[#B91C2B]"
                        />
                        <span>{sec.title}</span>
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, -1)}
                          aria-label={`Move ${sec.title} up`}
                          className="rounded p-1 text-slate-600 hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftConfig.sections.length - 1}
                          onClick={() => moveSection(idx, 1)}
                          aria-label={`Move ${sec.title} down`}
                          className="rounded p-1 text-slate-600 hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: NAVIGATION & CONTENT PAGES */}
            {activeTab === 'pages' && (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Navigation &amp; Content Pages
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Configure header navigation labels and custom store pages (About, Warranty,
                      Shipping).
                    </p>
                  </div>
                  {!entitlements.allowNavigationAndPages && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('plan')}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Enterprise
                    </button>
                  )}
                </div>

                {/* Business Info (Available on all plans) */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-900">
                    Business Information (All Plans)
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={businessInfo.hours}
                      onChange={(e) => setBusinessInfo((b) => ({ ...b, hours: e.target.value }))}
                      placeholder="Business hours"
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={businessInfo.phone}
                      onChange={(e) => setBusinessInfo((b) => ({ ...b, phone: e.target.value }))}
                      placeholder="Phone"
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    value={businessInfo.address}
                    onChange={(e) => setBusinessInfo((b) => ({ ...b, address: e.target.value }))}
                    placeholder="Business address"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>

                {/* Custom Nav & Content Pages (Enterprise) */}
                <div
                  className={`space-y-4 border-t border-slate-200 pt-4 ${
                    !entitlements.allowNavigationAndPages ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900">Header Navigation Links</p>
                    <div className="mt-2 space-y-2">
                      {draftConfig.navigation.map((nav) => (
                        <div key={nav.id} className="grid grid-cols-12 items-center gap-2">
                          <input
                            type="checkbox"
                            checked={nav.visible}
                            onChange={(e) =>
                              setDraftConfig((p) =>
                                p
                                  ? {
                                      ...p,
                                      navigation: p.navigation.map((item) =>
                                        item.id === nav.id
                                          ? { ...item, visible: e.target.checked }
                                          : item
                                      ),
                                    }
                                  : p
                              )
                            }
                            className="col-span-1 h-4 w-4 rounded border-slate-300 text-[#B91C2B]"
                          />
                          <input
                            type="text"
                            value={nav.label}
                            onChange={(e) =>
                              setDraftConfig((p) =>
                                p
                                  ? {
                                      ...p,
                                      navigation: p.navigation.map((item) =>
                                        item.id === nav.id ? { ...item, label: e.target.value } : item
                                      ),
                                    }
                                  : p
                              )
                            }
                            className="col-span-5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="text"
                            value={nav.target}
                            onChange={(e) =>
                              setDraftConfig((p) =>
                                p
                                  ? {
                                      ...p,
                                      navigation: p.navigation.map((item) =>
                                        item.id === nav.id ? { ...item, target: e.target.value } : item
                                      ),
                                    }
                                  : p
                              )
                            }
                            className="col-span-6 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-900">Content Pages</p>
                    <div className="mt-2 space-y-3">
                      {draftConfig.contentPages.map((page) => (
                        <div key={page.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={page.title}
                              onChange={(e) =>
                                setDraftConfig((p) =>
                                  p
                                    ? {
                                        ...p,
                                        contentPages: p.contentPages.map((pg) =>
                                          pg.id === page.id ? { ...pg, title: e.target.value } : pg
                                        ),
                                      }
                                    : p
                                )
                              }
                              className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium"
                            />
                            <span className="font-mono text-[11px] text-slate-500">
                              /page/{page.slug}
                            </span>
                          </div>
                          <textarea
                            rows={2}
                            value={page.body}
                            onChange={(e) =>
                              setDraftConfig((p) =>
                                p
                                  ? {
                                      ...p,
                                      contentPages: p.contentPages.map((pg) =>
                                        pg.id === page.id ? { ...pg, body: e.target.value } : pg
                                      ),
                                    }
                                  : p
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: CATALOGUE (SHARED PRODUCT INFRASTRUCTURE) */}
            {activeTab === 'catalog' && (
              <div className="space-y-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Seller Catalogue</h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Products sync across both {targetTenant.slug}.kinamall.com and the KinaMall Marketplace.
                    </p>
                  </div>
                  <span className="tabular-nums text-xs font-medium text-slate-700">
                    {sellerProducts.length} / {entitlements.maxProducts} items
                  </span>
                </div>

                <form
                  onSubmit={handleCreateProduct}
                  className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
                >
                  <p className="text-xs font-semibold text-slate-900">Add Product to Storefront</p>
                  <input
                    type="text"
                    required
                    value={newProdTitle}
                    onChange={(e) => setNewProdTitle(e.target.value)}
                    placeholder="Product title (e.g. PNG Highlands Roasted Coffee)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={newProdCategory}
                      onChange={(e) => setNewProdCategory(e.target.value as MarketplaceCategory)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      {MARKETPLACE_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={newProdPrice}
                      onChange={(e) => setNewProdPrice(e.target.value)}
                      placeholder="Price PGK"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums"
                    />
                    <input
                      type="number"
                      min="1"
                      required
                      value={newProdStock}
                      onChange={(e) => setNewProdStock(e.target.value)}
                      placeholder="Stock"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs tabular-nums"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={newProdDesc}
                    onChange={(e) => setNewProdDesc(e.target.value)}
                    placeholder="Concise product description..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#991522] cursor-pointer"
                  >
                    <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Product
                  </button>
                </form>

                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {sellerProducts.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-medium text-slate-900">{p.title}</p>
                        <p className="text-slate-500">
                          {p.marketplaceCategory} · {p.sku}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-semibold text-slate-900">{formatKina(p.price)}</p>
                        <p className="text-slate-500">{p.stock} left</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 6: CUSTOM DOMAIN MAPPING */}
            {activeTab === 'domain' && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Custom Domain Mapping
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Every storefront automatically routes on{' '}
                      <span className="font-mono text-slate-800">
                        {targetTenant.slug}.kinamall.com
                      </span>
                      . Enterprise sellers can bind a custom hostname.
                    </p>
                  </div>
                  {!entitlements.allowCustomDomain && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('plan')}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock className="h-3 w-3" aria-hidden="true" />
                      Enterprise
                    </button>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <p className="font-medium text-slate-700">Primary Subdomain Route</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                    https://{targetTenant.slug}.kinamall.com
                  </p>
                </div>

                <div
                  className={`space-y-3 ${
                    !entitlements.allowCustomDomain ? 'opacity-50 pointer-events-none' : ''
                  }`}
                >
                  <label className="block text-xs font-medium text-slate-700">
                    Custom Domain Hostname
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customDomainInput}
                      onChange={(e) => setCustomDomainInput(e.target.value)}
                      placeholder="shop.yourbrand.com.pg"
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleDomainAction('save')}
                      className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Save Domain
                    </button>
                  </div>

                  {targetTenant.customDomain.domain && (
                    <div className="space-y-2.5 rounded-xl border border-slate-200 p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-700">DNS Verification Status</span>
                        <span
                          className={`font-semibold ${
                            targetTenant.customDomain.status === 'verified'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {targetTenant.customDomain.status === 'verified'
                            ? 'Verified & Routing Live'
                            : 'Pending DNS Records'}
                        </span>
                      </div>
                      <div className="space-y-1 rounded-lg bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
                        <p>
                          CNAME: {targetTenant.customDomain.domain} →{' '}
                          {targetTenant.customDomain.cnameTarget}
                        </p>
                        <p>TXT: {targetTenant.customDomain.verificationRecord}</p>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        {targetTenant.customDomain.status !== 'verified' && (
                          <button
                            type="button"
                            onClick={() => handleDomainAction('verify')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#991522] cursor-pointer"
                          >
                            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                            Verify DNS Records
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDomainAction('clear')}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Remove Domain
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 7: FREEMIUM SUBSCRIPTION PLANS */}
            {activeTab === 'plan' && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Freemium Subscription &amp; Permissions
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Server-enforced customization entitlements for {targetTenant.name}.
                  </p>
                </div>

                <div className="space-y-3">
                  {(
                    Object.values(PLAN_ENTITLEMENTS) as Array<(typeof PLAN_ENTITLEMENTS)['starter']>
                  ).map((plan) => {
                    const isCurrent = targetTenant.plan === plan.id;
                    return (
                      <div
                        key={plan.id}
                        className={`rounded-xl border p-4 ${
                          isCurrent
                            ? 'border-[#B91C2B] bg-red-50/40'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {plan.name}{' '}
                              <span className="tabular-nums font-normal text-slate-600">
                                · {plan.priceMonthly === 0 ? 'Free' : `${formatKina(plan.priceMonthly)}/mo`}
                              </span>
                            </p>
                            <p className="text-xs text-slate-500">{plan.audienceLabel}</p>
                          </div>
                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => switchPlan(plan.id)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                              isCurrent
                                ? 'bg-[#B91C2B] text-white'
                                : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                            }`}
                          >
                            {isCurrent ? 'Current Plan' : `Switch to ${plan.name}`}
                          </button>
                        </div>
                        <ul className="mt-3 space-y-1 text-xs text-slate-600">
                          {plan.features.map((feat) => (
                            <li key={feat}>· {feat}</li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Live Preview Pane */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            {/* Preview Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setPreviewStage('draft')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    previewStage === 'draft'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Working Draft
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewStage('published')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    previewStage === 'published'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Live Published
                </button>
              </div>

              <span className="font-mono text-xs text-slate-500">
                https://{targetTenant.slug}.kinamall.com
              </span>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  aria-label="Desktop preview"
                  className={`rounded-md p-1.5 cursor-pointer ${
                    previewDevice === 'desktop'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  aria-label="Mobile preview"
                  className={`rounded-md p-1.5 cursor-pointer ${
                    previewDevice === 'mobile'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Live Viewport Container */}
            <div className="flex justify-center p-4">
              <div
                className={`overflow-y-auto rounded-xl border border-slate-200 shadow-sm transition-all duration-200 ${
                  previewDevice === 'mobile' ? 'w-[390px] max-w-full' : 'w-full'
                }`}
                style={{ maxHeight: '760px' }}
              >
                <StorefrontRenderer
                  tenant={{ ...targetTenant, businessInfo }}
                  config={previewConfig}
                  products={sellerProducts}
                  cartCount={cartCount}
                  onAddToCart={onAddToCart}
                  onOpenCart={onOpenCart}
                  isPreviewMode
                  previewDevice={previewDevice}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
