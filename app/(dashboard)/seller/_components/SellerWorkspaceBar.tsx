'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, LayoutDashboard, LogOut, Paintbrush, Settings } from 'lucide-react';
import { adaptiveAuthStorage, getBrowserSupabaseClient } from '../../../../src/lib/supabase.ts';
import type { PublicUser } from '../../../../src/types/storefront.ts';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface SellerWorkspaceBarProps {
  user: PublicUser;
  activeSection: 'seller' | 'store-setup' | 'builder';
  activeSlug?: string | null;
}

export const SellerWorkspaceBar: React.FC<SellerWorkspaceBarProps> = ({
  user,
  activeSection,
  activeSlug,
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

  const sellerHref = activeSlug ? `/seller/${encodeURIComponent(activeSlug)}` : '/seller';
  const builderHref = activeSlug ? `/builder/${encodeURIComponent(activeSlug)}` : '/builder';
  const setupHref = activeSlug
    ? `/seller/store-setup?slug=${encodeURIComponent(activeSlug)}`
    : '/seller/store-setup';

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
      <nav aria-label="Seller workspace navigation" className="flex flex-wrap items-center gap-2">
        <Link
          href={sellerHref}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            activeSection === 'seller'
              ? 'bg-[#B91C2B] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Seller Dashboard</span>
        </Link>

        <Link
          href={setupHref}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            activeSection === 'store-setup'
              ? 'bg-[#B91C2B] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Store Setup</span>
        </Link>

        <Link
          href={builderHref}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            activeSection === 'builder'
              ? 'bg-[#B91C2B] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Store Builder</span>
        </Link>

        {activeSlug && (
          <Link
            href={`/store/${encodeURIComponent(activeSlug)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Public Storefront</span>
          </Link>
        )}
      </nav>

      <div className="flex items-center gap-3 text-xs">
        <span className="hidden text-slate-500 md:inline">
          Signed in as <strong className="text-slate-800">{user.email}</strong>
        </span>
        <button
          type="button"
          disabled={signingOut}
          onClick={handleSignOut}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
        </button>
      </div>
    </div>
  );
};
