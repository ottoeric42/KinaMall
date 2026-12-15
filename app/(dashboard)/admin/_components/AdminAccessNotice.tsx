'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, ShieldAlert, Store } from 'lucide-react';
import { adaptiveAuthStorage, getBrowserSupabaseClient } from '../../../../src/lib/supabase.ts';
import type { PublicUser } from '../../../../src/types/storefront.ts';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface AdminAccessNoticeProps {
  user: PublicUser;
}

export const AdminAccessNotice: React.FC<AdminAccessNoticeProps> = ({ user }) => {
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

  return (
    <div className="mx-auto max-w-xl py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#B91C2B]">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Platform Administrator Access Required
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Signed in as <strong>{user.email}</strong> (role: <strong>{user.role}</strong>).
              Only KinaMall platform administrators may access governance, moderation, and platform
              settings.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2.5">
          {user.role === 'seller' && (
            <Link
              href={user.sellerSlug ? `/seller/${encodeURIComponent(user.sellerSlug)}` : '/seller'}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B91C2B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#991522]"
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Go to Seller Dashboard</span>
            </Link>
          )}

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <span>Return to Marketplace</span>
          </Link>

          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{signingOut ? 'Signing Out...' : 'Sign Out & Switch to Admin'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
