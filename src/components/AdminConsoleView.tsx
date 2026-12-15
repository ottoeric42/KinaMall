import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Lock,
  Package,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react';
import { formatKina, MARKETPLACE_CATEGORIES, PLAN_ENTITLEMENTS } from '../config/themes.ts';
import type {
  MarketplaceCategory,
  Order,
  OrderStatus,
  PlatformConfig,
  Product,
  PublicUser,
  SellerTenant,
  SubscriptionPlan,
} from '../types/storefront.ts';

export interface AdminOverviewPayload {
  metrics: {
    gmvPgk: number;
    sellerCount: number;
    activeSellerCount: number;
    customerCount: number;
    productCount: number;
    orderCount: number;
    flaggedProductCount: number;
  };
  categoryStats: Array<{
    category: MarketplaceCategory;
    productCount: number;
    sellerCount: number;
  }>;
  sellers: SellerTenant[];
  customers: PublicUser[];
  products: Product[];
  orders: Order[];
  platformConfig: PlatformConfig;
}

interface AdminConsoleViewProps {
  authToken: string | null;
  currentUser: PublicUser | null;
  sessionAuthenticated?: boolean;
  initialOverview?: AdminOverviewPayload | null;
  initialNeedsBootstrap?: boolean;
  onAdminAuthenticated: (token: string) => void;
  onDataMutated: () => void;
  onOpenStorefront: (slug: string) => void;
  onLogout: () => void;
}

type AdminTab = 'overview' | 'sellers' | 'customers' | 'moderation' | 'orders' | 'reports' | 'config';

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  authToken,
  currentUser,
  sessionAuthenticated = false,
  initialOverview = null,
  initialNeedsBootstrap,
  onAdminAuthenticated,
  onDataMutated,
  onOpenStorefront,
  onLogout,
}) => {
  const isSessionReady = Boolean(authToken || sessionAuthenticated);
  const isAdmin = Boolean(isSessionReady && currentUser?.role === 'admin');

  const [needsBootstrap, setNeedsBootstrap] = useState<boolean | null>(
    typeof initialNeedsBootstrap === 'boolean' ? initialNeedsBootstrap : null
  );
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewPayload | null>(initialOverview);
  const [moderationCategoryFilter, setModerationCategoryFilter] = useState<MarketplaceCategory | 'All'>('All');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Platform config form
  const [commissionRate, setCommissionRate] = useState(
    initialOverview ? String(initialOverview.platformConfig.commissionRatePct) : '5'
  );
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState(
    initialOverview ? String(initialOverview.platformConfig.freeDeliveryThresholdPgk) : '300'
  );
  const [allowRegistration, setAllowRegistration] = useState(
    initialOverview ? initialOverview.platformConfig.allowNewSellerRegistration : true
  );
  const [featuredHeadline, setFeaturedHeadline] = useState(
    initialOverview ? initialOverview.platformConfig.featuredHeadline : 'E-commerce for All'
  );

  const buildAuthHeaders = useCallback(
    (includeJson = false): Record<string, string> => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (includeJson) {
        headers['Content-Type'] = 'application/json';
      }
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      return headers;
    },
    [authToken]
  );

  useEffect(() => {
    if (typeof initialNeedsBootstrap === 'boolean' || isAdmin) return;
    fetch('/api/admin/auth-status', { credentials: 'same-origin' })
      .then((r) => r.json())
      .then((res) => setNeedsBootstrap(Boolean(res.needsBootstrap)))
      .catch(() => setNeedsBootstrap(false));
  }, [initialNeedsBootstrap, isAdmin]);

  useEffect(() => {
    if (!initialOverview) return;
    setData(initialOverview);
    setCommissionRate(String(initialOverview.platformConfig.commissionRatePct));
    setFreeDeliveryThreshold(String(initialOverview.platformConfig.freeDeliveryThresholdPgk));
    setAllowRegistration(initialOverview.platformConfig.allowNewSellerRegistration);
    setFeaturedHeadline(initialOverview.platformConfig.featuredHeadline);
  }, [initialOverview]);

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setError(null);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: buildAuthHeaders(false),
        credentials: 'same-origin',
      });
      const payload = (await res.json()) as AdminOverviewPayload & { error?: string };
      if (!res.ok) throw new Error(payload.error || 'Failed to load admin overview.');
      setData(payload);
      setCommissionRate(String(payload.platformConfig.commissionRatePct));
      setFreeDeliveryThreshold(String(payload.platformConfig.freeDeliveryThresholdPgk));
      setAllowRegistration(payload.platformConfig.allowNewSellerRegistration);
      setFeaturedHeadline(payload.platformConfig.featuredHeadline);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console.');
    }
  }, [isAdmin, buildAuthHeaders]);

  useEffect(() => {
    if (!initialOverview || authToken) {
      loadOverview();
    }
  }, [loadOverview, initialOverview, authToken]);

  const showToast = (msg: string) => {
    setError(null);
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const endpoint = needsBootstrap ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ passcode }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Admin authentication failed.');
      setPasscode('');
      setNeedsBootstrap(false);
      onAdminAuthenticated(payload.token);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const updateSeller = async (
    slug: string,
    patch: {
      status?: 'active' | 'suspended';
      verified?: boolean;
      plan?: SubscriptionPlan;
      category?: MarketplaceCategory;
    }
  ) => {
    if (!isAdmin) return;
    const res = await fetch(`/api/admin/sellers/${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      headers: buildAuthHeaders(true),
      credentials: 'same-origin',
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setError(payload.error || `Failed to update seller ${slug}.`);
      return;
    }
    await loadOverview();
    onDataMutated();
    showToast(`Updated seller ${slug}.`);
  };

  const updateCustomerStatus = async (userId: string, status: 'active' | 'suspended') => {
    if (!isAdmin) return;
    const res = await fetch(`/api/admin/customers/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: buildAuthHeaders(true),
      credentials: 'same-origin',
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setError(payload.error || 'Failed to update customer status.');
      return;
    }
    await loadOverview();
    showToast('Customer status updated.');
  };

  const moderateProduct = async (
    productId: string,
    moderationStatus: Product['moderationStatus']
  ) => {
    if (!isAdmin) return;
    const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/moderation`, {
      method: 'PATCH',
      headers: buildAuthHeaders(true),
      credentials: 'same-origin',
      body: JSON.stringify({ moderationStatus }),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setError(payload.error || 'Failed to update product moderation.');
      return;
    }
    await loadOverview();
    onDataMutated();
    showToast(`Product moderation set to ${moderationStatus}.`);
  };

  const updateProductCategory = async (
    productId: string,
    marketplaceCategory: MarketplaceCategory
  ) => {
    if (!isAdmin) return;
    const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/category`, {
      method: 'PATCH',
      headers: buildAuthHeaders(true),
      credentials: 'same-origin',
      body: JSON.stringify({ marketplaceCategory }),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setError(payload.error || 'Failed to update product category.');
      return;
    }
    await loadOverview();
    onDataMutated();
    showToast(`Product category updated to ${marketplaceCategory}.`);
  };

  const toggleProductFeatured = async (productId: string, featured: boolean) => {
    if (!isAdmin) return;
    const res = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/featured`, {
      method: 'PATCH',
      headers: buildAuthHeaders(true),
      credentials: 'same-origin',
      body: JSON.stringify({ featured }),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setError(payload.error || 'Failed to update featured status.');
      return;
    }
    await loadOverview();
    onDataMutated();
    showToast(featured ? 'Product added to Featured Products.' : 'Product removed from Featured Products.');
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!isAdmin) return;
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: buildAuthHeaders(true),
      credentials: 'same-origin',
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setError(payload.error || 'Failed to update order status.');
      return;
    }
    await loadOverview();
    onDataMutated();
    showToast(`Order status updated to ${status}.`);
  };

  const savePlatformConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const res = await fetch('/api/admin/config', {
      method: 'PATCH',
      headers: buildAuthHeaders(true),
      credentials: 'same-origin',
      body: JSON.stringify({
        commissionRatePct: Number(commissionRate),
        freeDeliveryThresholdPgk: Number(freeDeliveryThreshold),
        allowNewSellerRegistration: allowRegistration,
        featuredHeadline,
      }),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      setError(payload.error || 'Failed to save platform settings.');
      return;
    }
    await loadOverview();
    onDataMutated();
    showToast('Platform configuration saved.');
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-10 pb-24 md:py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 md:p-8">
          <div className="flex items-center gap-3">
            <img
              src="/kinamall-symbol.png"
              alt="KinaMall symbol"
              className="h-10 w-10 shrink-0 rounded-xl object-contain"
            />
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {needsBootstrap ? 'Claim Admin Console' : 'Platform Admin Sign-In'}
              </h1>
              <p className="text-xs text-slate-500">
                {needsBootstrap
                  ? 'First-run setup: choose an administrator passcode (6+ characters).'
                  : 'Enter your KinaMall platform administrator passcode.'}
              </p>
            </div>
          </div>

          {authError && (
            <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
              {authError}
            </div>
          )}

          <form onSubmit={handleAdminAuth} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {needsBootstrap ? 'Set Admin Passcode' : 'Admin Passcode'}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full rounded-lg bg-[#B91C2B] py-2.5 text-sm font-semibold text-white hover:bg-[#991522] disabled:opacity-50 cursor-pointer"
            >
              {authBusy
                ? 'Verifying...'
                : needsBootstrap
                  ? 'Claim Admin Access'
                  : 'Sign In to Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 md:px-6 md:py-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold text-[#B91C2B]">KinaMall Platform Administration</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Marketplace Governance &amp; Multi-Tenant Operations
          </h1>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
        >
          Log Out
        </button>
      </div>

      <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
        {(
          [
            ['overview', 'Dashboard', Activity],
            ['sellers', 'Sellers & Plans', Store],
            ['customers', 'Customers', Users],
            ['moderation', 'Moderation', ShieldCheck],
            ['orders', 'Orders', ShoppingBag],
            ['reports', 'Reports', Package],
            ['config', 'Configuration', Settings],
          ] as Array<[AdminTab, string, React.FC<{ className?: string }>]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
              tab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {notice && (
        <div role="status" className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <Check className="h-4 w-4" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900">
          {error}
        </div>
      )}

      {data && (
        <div className="mt-6">
          {tab === 'overview' && (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Platform GMV (PGK)</p>
                <p className="mt-1 tabular-nums text-2xl font-bold text-slate-900">
                  {formatKina(data.metrics.gmvPgk)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Active Seller Stores</p>
                <p className="mt-1 tabular-nums text-2xl font-bold text-slate-900">
                  {data.metrics.activeSellerCount} / {data.metrics.sellerCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Marketplace Listings</p>
                <p className="mt-1 tabular-nums text-2xl font-bold text-slate-900">
                  {data.metrics.productCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs text-slate-500">Total Platform Orders</p>
                <p className="mt-1 tabular-nums text-2xl font-bold text-[#B91C2B]">
                  {data.metrics.orderCount}
                </p>
              </div>
            </div>
          )}

          {tab === 'sellers' && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Storefront &amp; Subdomain</th>
                    <th className="px-4 py-3 font-semibold">Category &amp; Location</th>
                    <th className="px-4 py-3 font-semibold">Subscription</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.sellers.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{s.name}</p>
                        <p className="font-mono text-[11px] text-slate-500">{s.slug}.kinamall.com</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div className="flex flex-col gap-1">
                          <select
                            aria-label={`Category for ${s.name}`}
                            value={s.category}
                            onChange={(e) =>
                              updateSeller(s.slug, { category: e.target.value as MarketplaceCategory })
                            }
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                          >
                            {MARKETPLACE_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                          <span className="text-[11px] text-slate-500">{s.location}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Plan for ${s.name}`}
                          value={s.plan}
                          onChange={(e) => updateSeller(s.slug, { plan: e.target.value as SubscriptionPlan })}
                          className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          {Object.values(PLAN_ENTITLEMENTS).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-0.5">
                          <span
                            className={`font-semibold ${
                              s.status === 'active' ? 'text-emerald-700' : 'text-[#B91C2B]'
                            }`}
                          >
                            {s.status}
                          </span>
                          <span
                            className={`text-[11px] font-medium ${
                              s.verified ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {s.verified ? 'Verified Store' : 'Unverified'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenStorefront(s.slug)}
                          className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Visit
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSeller(s.slug, { verified: !s.verified })}
                          className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {s.verified ? 'Unverify' : 'Verify'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateSeller(s.slug, {
                              status: s.status === 'active' ? 'suspended' : 'active',
                            })
                          }
                          className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          {s.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'customers' && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              {data.customers.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No registered user accounts yet. Accounts created via Sign Up appear here.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">User</th>
                      <th className="px-4 py-3 font-semibold">Role</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.customers.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{u.fullName}</p>
                          <p className="text-slate-500">{u.email}</p>
                        </td>
                        <td className="px-4 py-3 uppercase text-slate-600">{u.role}</td>
                        <td className="px-4 py-3 font-semibold">{u.status}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              updateCustomerStatus(u.id, u.status === 'active' ? 'suspended' : 'active')
                            }
                            className="rounded border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-50 cursor-pointer"
                          >
                            {u.status === 'active' ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'moderation' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs font-semibold text-slate-800">
                  Product Category &amp; Moderation Management
                </p>
                <select
                  aria-label="Filter moderation list by category"
                  value={moderationCategoryFilter}
                  onChange={(e) =>
                    setModerationCategoryFilter(e.target.value as MarketplaceCategory | 'All')
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
                >
                  <option value="All">All 25 Categories</option>
                  {MARKETPLACE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold">Seller</th>
                      <th className="px-4 py-3 font-semibold">Price</th>
                      <th className="px-4 py-3 font-semibold">Featured</th>
                      <th className="px-4 py-3 font-semibold">Moderation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.products
                      .filter(
                        (p) =>
                          moderationCategoryFilter === 'All' ||
                          p.marketplaceCategory === moderationCategoryFilter
                      )
                      .map((p) => (
                        <tr key={p.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{p.title}</p>
                            <p className="text-slate-500">{p.sku}</p>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Category for ${p.title}`}
                              value={p.marketplaceCategory}
                              onChange={(e) =>
                                updateProductCategory(p.id, e.target.value as MarketplaceCategory)
                              }
                              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                            >
                              {MARKETPLACE_CATEGORIES.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{p.sellerName}</td>
                          <td className="px-4 py-3 tabular-nums font-medium">{formatKina(p.price)}</td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => toggleProductFeatured(p.id, !p.featured)}
                              className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                                p.featured
                                  ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {p.featured ? 'Featured' : 'Standard'}
                            </button>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Moderation status for ${p.title}`}
                              value={p.moderationStatus}
                              onChange={(e) =>
                                moderateProduct(p.id, e.target.value as Product['moderationStatus'])
                              }
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
                            >
                              <option value="approved">Approved</option>
                              <option value="pending">Pending Review</option>
                              <option value="flagged">Flagged / Hidden</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-3">
              {data.orders.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      #{o.orderNumber} · {o.customer.fullName} ({o.customer.city})
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      {o.sellerSubtotals.map((s) => `${s.sellerName}: ${formatKina(s.subtotal)}`).join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums text-sm font-bold">{formatKina(o.totalAmount)}</span>
                    <select
                      aria-label={`Admin status for order ${o.orderNumber}`}
                      value={o.status}
                      onChange={(e) => updateOrderStatus(o.id, e.target.value as OrderStatus)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Preparing">Preparing</option>
                      <option value="Dispatched">Dispatched</option>
                      <option value="Delivered">Delivered</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'reports' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Marketplace Categories ({data.categoryStats.length})
                </h2>
                <span className="text-xs text-slate-500">
                  Live listing &amp; seller breakdown across all 25 main categories
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {data.categoryStats.map((stat) => (
                  <div key={stat.category} className="rounded-xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-semibold text-slate-900 line-clamp-2 min-h-[2rem]">
                      {stat.category}
                    </p>
                    <p className="mt-2 tabular-nums text-lg font-bold text-[#B91C2B]">
                      {stat.productCount} listings
                    </p>
                    <p className="mt-0.5 tabular-nums text-xs text-slate-500">
                      {stat.sellerCount} primary sellers
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'config' && (
            <form
              onSubmit={savePlatformConfig}
              className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6"
            >
              <h2 className="text-base font-bold text-slate-900">Platform Configuration</h2>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Platform Commission (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="30"
                  step="0.5"
                  value={commissionRate}
                  onChange={(e) => setCommissionRate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Free Delivery Threshold (PGK)
                </label>
                <input
                  type="number"
                  min="0"
                  value={freeDeliveryThreshold}
                  onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Marketplace Tagline</label>
                <input
                  type="text"
                  value={featuredHeadline}
                  onChange={(e) => setFeaturedHeadline(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowRegistration}
                  onChange={(e) => setAllowRegistration(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#B91C2B]"
                />
                <span>Allow new PNG seller storefront registrations</span>
              </label>

              <button
                type="submit"
                className="rounded-lg bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
              >
                Save Platform Settings
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
