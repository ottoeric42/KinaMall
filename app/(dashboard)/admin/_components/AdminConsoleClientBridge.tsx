'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminConsoleView, type AdminOverviewPayload } from '../../../../src/components/AdminConsoleView.tsx';
import { OfflineIndicator } from '../../../../src/components/OfflineIndicator.tsx';
import { adaptiveAuthStorage, getBrowserSupabaseClient } from '../../../../src/lib/supabase.ts';
import type { PublicUser } from '../../../../src/types/storefront.ts';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface AdminConsoleClientBridgeProps {
  user: PublicUser;
  initialOverview: AdminOverviewPayload;
}

export const AdminConsoleClientBridge: React.FC<AdminConsoleClientBridgeProps> = ({
  user,
  initialOverview,
}) => {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<PublicUser>(user);
  const [authToken, setAuthToken] = useState<string | null>(null);

  useEffect(() => {
    setCurrentUser(user);
  }, [user]);

  useEffect(() => {
    const saved = adaptiveAuthStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (saved) {
      setAuthToken(saved);
    }
  }, []);

  const handleAdminAuthenticated = (token: string) => {
    setAuthToken(token);
    adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    router.refresh();
  };

  const handleLogout = async () => {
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
    setAuthToken(null);
    router.refresh();
  };

  return (
    <div>
      <AdminConsoleView
        authToken={authToken}
        currentUser={currentUser}
        sessionAuthenticated={true}
        initialOverview={initialOverview}
        initialNeedsBootstrap={false}
        onAdminAuthenticated={handleAdminAuthenticated}
        onDataMutated={() => router.refresh()}
        onOpenStorefront={(slug) => router.push(`/store/${encodeURIComponent(slug)}`)}
        onLogout={handleLogout}
      />
      <OfflineIndicator />
    </div>
  );
};
