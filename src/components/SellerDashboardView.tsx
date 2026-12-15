import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CreditCard,
  Eye,
  Lock,
  Package,
  PackagePlus,
  Paintbrush,
  Pencil,
  ShoppingBag,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { formatKina, MARKETPLACE_CATEGORIES, PLAN_ENTITLEMENTS } from '../config/themes.ts';
import type {
  MarketplaceCategory,
  Order,
  OrderStatus,
  Product,
  PublicUser,
  SellerTenant,
  SubscriptionPlan,
} from '../types/storefront.ts';

interface SellerDashboardViewProps {
  tenants: SellerTenant[];
  activeSlug: string | null;
  currentUser: PublicUser | null;
  authToken: string | null;
  sessionAuthenticated?: boolean;
  initialDashboard?: DashboardPayload | null;
  onSelectSellerSlug: (slug: string) => void;
  onAuthSuccess: (token: string, user: PublicUser, tenant?: SellerTenant) => void;
  onTenantUpdated: (tenant: SellerTenant) => void;
  onProductsChanged: () => void;
  onOpenStoreBuilder: (slug: string) => void;
  onOpenStorefront: (slug: string) => void;
  onOpenStoreSetup?: (slug: string) => void;
  onOpenOnboarding: () => void;
}

type SellerTab = 'overview' | 'products' | 'inventory' | 'orders' | 'payouts' | 'plan';

interface DashboardPayload {
  tenant: SellerTenant;
  analytics: {
    totalRevenuePgk: number;
    settledPgk: number;
    pendingPgk: number;
    orderCount: number;
    productCount: number;
    lowStockCount: number;
  };
  products: Product[];
  orders: Order[];
  payoutRecords: Array<{
    orderNumber: string;
    customerName: string;
    grossPgk: number;
    commissionPgk: number;
    netPgk: number;
    payoutStatus: 'Pending' | 'Settled';
    orderStatus: OrderStatus;
    createdAt: string;
  }>;
}

export const SellerDashboardView: React.FC<SellerDashboardViewProps> = ({
  tenants,
  activeSlug,
  currentUser,
  authToken,
  sessionAuthenticated = false,
  initialDashboard = null,
  onSelectSellerSlug,
  onAuthSuccess,
  onTenantUpdated,
  onProductsChanged,
  onOpenStoreBuilder,
  onOpenStorefront,
  onOpenStoreSetup,
  onOpenOnboarding,
}) => {
  const ownedTenants = currentUser
    ? tenants.filter(
        (t) =>
          t.ownerUserId === currentUser.id ||
          (currentUser.role === 'seller' && !t.ownerUserId && currentUser.sellerSlug === t.slug)
      )
    : [];

  const targetSlug =
    currentUser?.role === 'admin'
      ? activeSlug || tenants[0]?.slug || ''
      : ownedTenants.length > 0
        ? ownedTenants.some((t) => t.slug === activeSlug)
          ? (activeSlug as string)
          : ownedTenants[0].slug
        : currentUser?.role === 'seller' && currentUser.sellerSlug
          ? currentUser.sellerSlug
          : activeSlug || tenants[0]?.slug || '';

  const targetTenant =
    tenants.find((t) => t.slug === targetSlug) || ownedTenants[0] || tenants[0] || null;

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

  const [tab, setTab] = useState<SellerTab>('overview');
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(() =>
    initialDashboard && targetTenant && initialDashboard.tenant.slug === targetTenant.slug
      ? initialDashboard
      : null
  );
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Claim / Sign-In state when not authenticated for this seller
  const [claimEmail, setClaimEmail] = useState('');
  const [claimName, setClaimName] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [loginMode, setLoginMode] = useState<'claim' | 'signin'>('claim');

  // Add Product state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<MarketplaceCategory>('Fashion & Clothing');
  const [newPrice, setNewPrice] = useState('120');
  const [newStock, setNewStock] = useState('20');
  const [newDesc, setNewDesc] = useState('');

  // Inline Edit Product state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const buildAuthHeaders = useCallback(
    (includeJson = false): Record<string, string> => ({
      'X-Requested-With': 'XMLHttpRequest',
      ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    }),
    [authToken]
  );

  useEffect(() => {
    if (targetTenant) {
      setNewCategory(targetTenant.category);
    }
  }, [targetTenant]);

  const fetchDashboard = useCallback(async () => {
    if (!hasAccess || !targetTenant || !isSessionReady) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/seller/${targetTenant.slug}/dashboard`, {
        headers: buildAuthHeaders(false),
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load seller dashboard.');
      setDashboard(data as DashboardPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load seller data.');
    } finally {
      setLoading(false);
    }
  }, [hasAccess, targetTenant, isSessionReady, buildAuthHeaders]);

  useEffect(() => {
    if (initialDashboard && targetTenant && initialDashboard.tenant.slug === targetTenant.slug) {
      setDashboard(initialDashboard);
      return;
    }
    fetchDashboard();
  }, [fetchDashboard, initialDashboard, targetTenant]);

  const showNotice = (msg: string) => {
    setError(null);
    setMessage(msg);
    setTimeout(() => setMessage(null), 3000);
  };

  const handleSellerAccessSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetTenant) return;
    setError(null);
    try {
      const endpoint =
        loginMode === 'claim' && !targetTenant.ownerUserId
          ? `/api/tenants/${targetTenant.slug}/claim`
          : '/api/auth/login';
      const body =
        loginMode === 'claim' && !targetTenant.ownerUserId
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
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetTenant || !isSessionReady) return;
    setError(null);
    try {
      const res = await fetch(`/api/tenants/${targetTenant.slug}/products`, {
        method: 'POST',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({
          title: newTitle,
          marketplaceCategory: newCategory,
          category: newCategory,
          price: Number(newPrice),
          stock: Number(newStock),
          description: newDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add product.');
      setNewTitle('');
      setNewDesc('');
      onProductsChanged();
      await fetchDashboard();
      showNotice(`Added "${data.product.title}" to ${targetTenant.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create product.');
    }
  };

  const handleUpdateProduct = async (
    productId: string,
    patch: Partial<Pick<Product, 'title' | 'price' | 'stock' | 'featured' | 'description'>>
  ) => {
    if (!targetTenant || !isSessionReady) return;
    try {
      const res = await fetch(`/api/seller/${targetTenant.slug}/products/${productId}`, {
        method: 'PATCH',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      onProductsChanged();
      await fetchDashboard();
      showNotice('Product updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleStartEditProduct = (prod: Product) => {
    setEditingProductId(prod.id);
    setEditTitle(prod.title);
    setEditPrice(String(prod.price));
    setEditStock(String(prod.stock));
    setEditDesc(prod.description || '');
  };

  const handleSaveEditProduct = async (e: React.FormEvent, productId: string) => {
    e.preventDefault();
    const price = Number(editPrice);
    const stock = Math.max(0, Math.floor(Number(editStock) || 0));
    if (!editTitle.trim() || Number.isNaN(price) || price <= 0) {
      setError('Enter a valid product title and positive PGK price.');
      return;
    }
    await handleUpdateProduct(productId, {
      title: editTitle.trim(),
      price,
      stock,
      description: editDesc.trim(),
    });
    setEditingProductId(null);
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!targetTenant || !isSessionReady) return;
    try {
      const res = await fetch(`/api/seller/${targetTenant.slug}/products/${productId}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(false),
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error('Delete failed.');
      if (editingProductId === productId) {
        setEditingProductId(null);
      }
      onProductsChanged();
      await fetchDashboard();
      showNotice('Product removed from catalogue.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove product.');
    }
  };

  const handleOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!targetTenant || !isSessionReady) return;
    try {
      const res = await fetch(`/api/seller/${targetTenant.slug}/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update order status.');
      onProductsChanged();
      await fetchDashboard();
      showNotice(`Order #${data.order.orderNumber} updated to ${status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleSwitchPlan = async (plan: SubscriptionPlan) => {
    if (!targetTenant || !isSessionReady) return;
    try {
      const res = await fetch(`/api/tenants/${targetTenant.slug}/plan`, {
        method: 'PATCH',
        headers: buildAuthHeaders(true),
        credentials: 'same-origin',
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update plan.');
      onTenantUpdated(data.tenant);
      await fetchDashboard();
      showNotice(`Switched ${targetTenant.name} to ${PLAN_ENTITLEMENTS[plan].name} plan.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Plan update failed.');
    }
  };

  if (!targetTenant) {
    return null;
  }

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
                <h1 className="text-lg font-bold text-slate-900">Seller Workspace Sign-In</h1>
                <p className="text-xs text-slate-500">
                  Authenticate to manage {targetTenant.name} ({targetTenant.slug}.kinamall.com)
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

          {error && (
            <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
              {error}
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
                  ? `Claim & Open ${targetTenant.name}`
                  : 'Sign In to Dashboard'}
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 md:px-6 md:py-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-semibold text-[#B91C2B]">
            Seller Dashboard · {targetTenant.slug}.kinamall.com · {entitlements.name} Plan
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{targetTenant.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {(currentUser?.role === 'admin' || ownedTenants.length > 1) && (
            <select
              aria-label="Select seller store"
              value={targetTenant.slug}
              onChange={(e) => onSelectSellerSlug(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              {(currentUser?.role === 'admin' ? tenants : ownedTenants).map((t) => (
                <option key={t.id} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
          {onOpenStoreSetup && (
            <button
              type="button"
              onClick={() => onOpenStoreSetup(targetTenant.slug)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              Store Setup
            </button>
          )}
          <button
            type="button"
            onClick={onOpenOnboarding}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Store className="h-3.5 w-3.5" aria-hidden="true" />
            New Store
          </button>
          <button
            type="button"
            onClick={() => onOpenStoreBuilder(targetTenant.slug)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C2B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
          >
            <Paintbrush className="h-3.5 w-3.5" />
            Open Store Builder
          </button>
          <button
            type="button"
            onClick={() => onOpenStorefront(targetTenant.slug)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            View Storefront
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="mt-5 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1">
        {(
          [
            ['overview', 'Overview', BarChart3],
            ['products', 'Products', Package],
            ['inventory', 'Inventory', AlertTriangle],
            ['orders', 'Orders', ShoppingBag],
            ['payouts', 'Payments', CreditCard],
            ['plan', 'Store & Plan', Store],
          ] as Array<[SellerTab, string, React.FC<{ className?: string }>]>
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

      {message && (
        <div role="status" className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          <Check className="h-4 w-4" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900">
          {error}
        </div>
      )}

      {loading && !dashboard ? (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          Loading seller analytics...
        </div>
      ) : dashboard ? (
        <div className="mt-6">
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Gross Store Revenue</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-slate-900">
                    {formatKina(dashboard.analytics.totalRevenuePgk)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Customer Orders</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-slate-900">
                    {dashboard.analytics.orderCount}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Active Products</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-slate-900">
                    {dashboard.analytics.productCount}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      / {entitlements.maxProducts}
                    </span>
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Low Stock Alerts (≤10)</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-[#B91C2B]">
                    {dashboard.analytics.lowStockCount}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-base font-bold text-slate-900">Recent Store Orders</h2>
                {dashboard.orders.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No orders yet for {targetTenant.name}.</p>
                ) : (
                  <div className="mt-4 divide-y divide-slate-100">
                    {dashboard.orders.slice(0, 5).map((order) => (
                      <div key={order.id} className="flex items-center justify-between py-3 text-xs">
                        <div>
                          <p className="font-semibold text-slate-900">
                            #{order.orderNumber} · {order.customer.fullName}
                          </p>
                          <p className="text-slate-500">{order.customer.city}</p>
                        </div>
                        <div className="text-right">
                          <span className="font-semibold text-[#B91C2B]">{order.status}</span>
                          <p className="tabular-nums font-bold text-slate-900">
                            {formatKina(
                              order.sellerSubtotals.find((s) => s.sellerId === targetTenant.id)?.subtotal ||
                                0
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRODUCTS MANAGEMENT */}
          {tab === 'products' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleCreateProduct}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5"
              >
                <h2 className="text-sm font-bold text-slate-900">Add New Product</h2>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Product title"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as MarketplaceCategory)}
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
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="Price (PGK)"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
                  />
                  <input
                    type="number"
                    min="0"
                    required
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    placeholder="Stock"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <textarea
                  rows={3}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Product details & specs..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#B91C2B] py-2.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
                >
                  <PackagePlus className="h-4 w-4" />
                  Publish Product
                </button>
              </form>

              <div className="space-y-3 lg:col-span-7">
                {dashboard.products.map((prod) => {
                  const isEditing = editingProductId === prod.id;
                  return (
                    <div
                      key={prod.id}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{prod.title}</p>
                          <p className="text-xs text-slate-500">
                            {prod.marketplaceCategory} · {prod.sku} · {prod.moderationStatus}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="tabular-nums text-sm font-bold text-slate-900">
                            {formatKina(prod.price)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateProduct(prod.id, { featured: !prod.featured })}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                              prod.featured
                                ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                                : 'border-slate-200 text-slate-600'
                            }`}
                          >
                            {prod.featured ? 'Featured' : 'Standard'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingProductId(null) : handleStartEditProduct(prod)
                            }
                            aria-label={`Edit ${prod.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            {isEditing ? (
                              <>
                                <X className="h-3 w-3" />
                                Cancel
                              </>
                            ) : (
                              <>
                                <Pencil className="h-3 w-3" />
                                Edit
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod.id)}
                            aria-label={`Delete ${prod.title}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#B91C2B] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={(e) => handleSaveEditProduct(e, prod.id)}
                          className="mt-3 space-y-2.5 border-t border-slate-100 pt-3"
                        >
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <input
                              type="text"
                              required
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              placeholder="Product title"
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-1"
                            />
                            <input
                              type="number"
                              min="1"
                              step="0.01"
                              required
                              value={editPrice}
                              onChange={(e) => setEditPrice(e.target.value)}
                              placeholder="Price (PGK)"
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                            />
                            <input
                              type="number"
                              min="0"
                              required
                              value={editStock}
                              onChange={(e) => setEditStock(e.target.value)}
                              placeholder="Stock"
                              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs tabular-nums"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                            placeholder="Product description..."
                            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="submit"
                              className="rounded-lg bg-[#B91C2B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
                            >
                              Save Changes
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* INVENTORY MANAGEMENT */}
          {tab === 'inventory' && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">SKU &amp; Product</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Price (PGK)</th>
                    <th className="px-4 py-3 font-semibold">Stock Level</th>
                    <th className="px-4 py-3 font-semibold text-right">Quick Restock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dashboard.products.map((prod) => (
                    <tr key={prod.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{prod.title}</p>
                        <p className="font-mono text-[11px] text-slate-500">{prod.sku}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{prod.marketplaceCategory}</td>
                      <td className="px-4 py-3 tabular-nums font-medium">{formatKina(prod.price)}</td>
                      <td className="px-4 py-3 tabular-nums">
                        <span className={prod.stock <= 10 ? 'font-bold text-[#B91C2B]' : 'text-slate-900'}>
                          {prod.stock} units
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleUpdateProduct(prod.id, { stock: Math.max(0, prod.stock - 1) })}
                            className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50 cursor-pointer"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateProduct(prod.id, { stock: prod.stock + 10 })}
                            className="rounded border border-slate-300 px-2 py-1 font-medium text-slate-900 hover:bg-slate-50 cursor-pointer"
                          >
                            +10
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ORDER MANAGEMENT */}
          {tab === 'orders' && (
            <div className="space-y-3">
              {dashboard.orders.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                  No orders yet.
                </div>
              ) : (
                dashboard.orders.map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        Order #{order.orderNumber} · {order.customer.fullName}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {order.customer.address}, {order.customer.city} · {order.customer.phone}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {order.items
                          .filter((i) => i.sellerId === targetTenant.id)
                          .map((i) => `${i.quantity}× ${i.title}`)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="tabular-nums text-sm font-bold text-slate-900">
                        {formatKina(
                          order.sellerSubtotals.find((s) => s.sellerId === targetTenant.id)?.subtotal || 0
                        )}
                      </span>
                      <select
                        aria-label={`Order ${order.orderNumber} status`}
                        value={order.status}
                        onChange={(e) => handleOrderStatus(order.id, e.target.value as OrderStatus)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                      >
                        <option value="Confirmed">Confirmed</option>
                        <option value="Preparing">Preparing</option>
                        <option value="Dispatched">Dispatched</option>
                        <option value="Delivered">Delivered</option>
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* PAYMENT RECORDS */}
          {tab === 'payouts' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Settled Net Payouts</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-emerald-700">
                    {formatKina(dashboard.analytics.settledPgk)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-xs text-slate-500">Pending Settlement</p>
                  <p className="mt-1 tabular-nums text-2xl font-bold text-slate-900">
                    {formatKina(dashboard.analytics.pendingPgk)}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Order</th>
                      <th className="px-4 py-3 font-semibold">Gross (PGK)</th>
                      <th className="px-4 py-3 font-semibold">Platform Fee</th>
                      <th className="px-4 py-3 font-semibold">Net Payout</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dashboard.payoutRecords.map((rec) => (
                      <tr key={rec.orderNumber}>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          #{rec.orderNumber} · {rec.customerName}
                        </td>
                        <td className="px-4 py-3 tabular-nums">{formatKina(rec.grossPgk)}</td>
                        <td className="px-4 py-3 tabular-nums text-slate-500">
                          {formatKina(rec.commissionPgk)}
                        </td>
                        <td className="px-4 py-3 tabular-nums font-bold text-slate-900">
                          {formatKina(rec.netPgk)}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-semibold ${
                              rec.payoutStatus === 'Settled' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {rec.payoutStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STORE MANAGEMENT & SUBSCRIPTION PLANS */}
          {tab === 'plan' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {(Object.values(PLAN_ENTITLEMENTS) as Array<(typeof PLAN_ENTITLEMENTS)['starter']>).map(
                (plan) => {
                  const isCurrent = targetTenant.plan === plan.id;
                  return (
                    <div
                      key={plan.id}
                      className={`flex flex-col justify-between rounded-2xl border p-5 ${
                        isCurrent ? 'border-[#B91C2B] bg-red-50/30' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between">
                          <h3 className="text-base font-bold text-slate-900">{plan.name}</h3>
                          <span className="tabular-nums text-lg font-bold text-slate-900">
                            {formatKina(plan.priceMonthly)}/mo
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{plan.audienceLabel}</p>
                        <ul className="mt-4 space-y-1.5 text-xs text-slate-700">
                          {plan.features.map((f) => (
                            <li key={f}>· {f}</li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={() => handleSwitchPlan(plan.id)}
                        className={`mt-5 w-full rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                          isCurrent
                            ? 'bg-[#B91C2B] text-white'
                            : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50'
                        }`}
                      >
                        {isCurrent ? 'Current Plan' : `Switch to ${plan.name}`}
                      </button>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
};
