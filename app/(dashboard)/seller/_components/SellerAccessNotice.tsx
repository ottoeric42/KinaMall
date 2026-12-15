'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, Plus, ShieldAlert, Store } from 'lucide-react';
import { adaptiveAuthStorage, getBrowserSupabaseClient } from '../../../../src/lib/supabase.ts';
import type { PublicUser, SellerTenant } from '../../../../src/types/storefront.ts';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface SellerAccessNoticeProps {
  kind: 'forbidden' | 'not_found' | 'no_store';
  user: PublicUser;
  ownedTenants: SellerTenant[];
  requestedSlug?: string;
  area: 'seller' | 'builder' | 'store-setup';
}

export const SellerAccessNotice: React.FC<SellerAccessNoticeProps> = ({
  kind,
  user,
  ownedTenants,
  requestedSlug,
  area,
}) => {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = getBrowserSupabaseClient();
      if (supabase) {
        await supabase.auth.signOut().catch(() => {});
      }
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
        credentials: 'same-origin',
      }).catch(() => {});
      adaptiveAuthStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const firstStore = ownedTenants[0] || null;
  const targetPrefix = area === 'builder' ? '/builder' : '/seller';

  return (
    <div className="mx-auto max-w-xl py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            {kind === 'no_store' ? (
              <Store className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {kind === 'forbidden'
                ? 'Store Ownership Required'
                : kind === 'not_found'
                  ? 'Storefront Not Found'
                  : 'Create Your KinaMall Storefront'}
            </h1>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              {kind === 'forbidden'
                ? `Signed in as ${user.email}, which does not own storefront "${requestedSlug || ''}". Only the verified store owner can open this workspace.`
                : kind === 'not_found'
                  ? `No storefront matches "${requestedSlug || ''}". Check the store slug or open one of your owned storefronts below.`
                  : `Signed in as ${user.email}. You do not have an active seller storefront yet—complete Store Setup to launch one.`}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2.5">
          {firstStore && (
            <Link
              href={
                area === 'store-setup'
                  ? `/seller/store-setup?slug=${encodeURIComponent(firstStore.slug)}`
                  : `${targetPrefix}/${encodeURIComponent(firstStore.slug)}`
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C2B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#991B26]"
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open My Store ({firstStore.name})</span>
            </Link>
          )}

          <Link
            href="/seller/store-setup?new=1"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{firstStore ? 'Start Another Store' : 'Launch Store Setup'}</span>
          </Link>

          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{signingOut ? 'Signing Out...' : 'Sign Out & Switch Account'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
