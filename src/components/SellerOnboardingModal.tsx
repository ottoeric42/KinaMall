import React, { useState } from 'react';
import { Store, X } from 'lucide-react';
import { formatKina, MARKETPLACE_CATEGORIES, PLAN_ENTITLEMENTS } from '../config/themes.ts';
import type {
  MarketplaceCategory,
  Product,
  PublicUser,
  SellerTenant,
  SubscriptionPlan,
} from '../types/storefront.ts';

interface SellerOnboardingModalProps {
  isOpen: boolean;
  authToken: string | null;
  onClose: () => void;
  onSellerCreated: (
    tenant: SellerTenant,
    starterProduct: Product,
    updatedToken?: string,
    updatedUser?: PublicUser
  ) => void;
}

export const SellerOnboardingModal: React.FC<SellerOnboardingModalProps> = ({
  isOpen,
  authToken,
  onClose,
  onSellerCreated,
}) => {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [category, setCategory] = useState<MarketplaceCategory>('Fashion & Clothing');
  const [location, setLocation] = useState('Port Moresby, NCD');
  const [plan, setPlan] = useState<SubscriptionPlan>('starter');
  const [tagline, setTagline] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugEditedManually) {
      const auto = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 36);
      setSlug(auto);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      setError('Please sign in to your KinaMall account before setting up a store.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      };

      const res = await fetch('/api/tenants', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name,
          slug,
          category,
          location,
          plan,
          tagline,
          email,
          address,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not register seller storefront.');
      onSellerCreated(data.tenant, data.product, data.token, data.user);
      setName('');
      setSlug('');
      setTagline('');
      setSlugEditedManually(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-seller-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/kinamall-symbol.png"
              alt="KinaMall symbol"
              className="h-9 w-9 shrink-0 rounded-lg object-contain"
            />
            <div>
              <h2 id="register-seller-title" className="text-lg font-bold">
                Launch PNG Seller Storefront
              </h2>
              <p className="text-xs text-slate-500">
                Instantly provision a unique subdomain on KinaMall
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close registration modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">Store / Business Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Sepik Heritage Craft"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Unique Subdomain</label>
            <div className="mt-1 flex items-center overflow-hidden rounded-lg border border-slate-300">
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugEditedManually(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                }}
                placeholder="sepik-heritage"
                className="flex-1 px-3 py-2 font-mono text-sm outline-none"
              />
              <span className="border-l border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600">
                .kinamall.com
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Marketplace Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {MARKETPLACE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Subscription Plan</label>
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as SubscriptionPlan)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {(Object.values(PLAN_ENTITLEMENTS) as Array<(typeof PLAN_ENTITLEMENTS)['starter']>).map(
                  (p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatKina(p.priceMonthly)}/mo)
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">PNG Town / Province</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Port Moresby, NCD"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Business Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hello@business.pg"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Store Tagline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Authentic woven crafts and goods made in Papua New Guinea."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Street / Pickup Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Waigani Drive, Port Moresby"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#B91C2B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#991522] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Provisioning...' : 'Provision Storefront'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
