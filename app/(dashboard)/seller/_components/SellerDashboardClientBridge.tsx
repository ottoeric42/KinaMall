'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { OfflineIndicator } from '../../../../src/components/OfflineIndicator.tsx';
import { SellerDashboardView } from '../../../../src/components/SellerDashboardView.tsx';
import {
  adaptiveAuthStorage,
  getRememberMePreference,
  saveRememberedUser,
} from '../../../../src/lib/supabase.ts';
import type { SellerDashboardPayload } from '../../../../src/lib/server/sellerAuth.ts';
import type { PublicUser, SellerTenant } from '../../../../src/types/storefront.ts';
import { SellerWorkspaceBar } from './SellerWorkspaceBar.tsx';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface SellerDashboardClientBridgeProps {
  user: PublicUser;
  ownedTenants: SellerTenant[];
  targetTenant: SellerTenant;
  initialDashboard: SellerDashboardPayload;
}

export const SellerDashboardClientBridge: React.FC<SellerDashboardClientBridgeProps> = ({
  user,
  ownedTenants,
  targetTenant,
  initialDashboard,
}) => {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<PublicUser>(user);
  const [tenants, setTenants] = useState<SellerTenant[]>(ownedTenants);
  const [authToken, setAuthToken] = useState<string | null>(null);

  useEffect(() => {
    setCurrentUser(user);
    setTenants(ownedTenants);
  }, [user, ownedTenants]);

  useEffect(() => {
    const savedToken = adaptiveAuthStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (savedToken) {
      setAuthToken(savedToken);
    }
  }, []);

  const handleAuthSuccess = (token: string, nextUser: PublicUser, createdTenant?: SellerTenant) => {
    setAuthToken(token);
    setCurrentUser(nextUser);
    adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    if (getRememberMePreference()) {
      saveRememberedUser(nextUser);
    }
    if (createdTenant) {
      setTenants((prev) => {
        const exists = prev.some((t) => t.id === createdTenant.id);
        return exists
          ? prev.map((t) => (t.id === createdTenant.id ? createdTenant : t))
          : [createdTenant, ...prev];
      });
    }
    router.refresh();
  };

  const handleTenantUpdated = (updated: SellerTenant) => {
    setTenants((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    router.refresh();
  };

  return (
    <div>
      <SellerWorkspaceBar
        user={currentUser}
        activeSection="seller"
        activeSlug={targetTenant.slug}
      />

      <SellerDashboardView
        tenants={tenants}
        activeSlug={targetTenant.slug}
        currentUser={currentUser}
        authToken={authToken}
        sessionAuthenticated={true}
        initialDashboard={initialDashboard}
        onSelectSellerSlug={(slug) => router.push(`/seller/${encodeURIComponent(slug)}`)}
        onAuthSuccess={handleAuthSuccess}
        onTenantUpdated={handleTenantUpdated}
        onProductsChanged={() => router.refresh()}
        onOpenStoreBuilder={(slug) => router.push(`/builder/${encodeURIComponent(slug)}`)}
        onOpenStorefront={(slug) => router.push(`/store/${encodeURIComponent(slug)}`)}
        onOpenStoreSetup={(slug) =>
          router.push(`/seller/store-setup?slug=${encodeURIComponent(slug)}`)
        }
        onOpenOnboarding={() => router.push('/seller/store-setup?new=1')}
      />

      <OfflineIndicator />
    </div>
  );
};
