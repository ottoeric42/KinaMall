'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { OfflineIndicator } from '../../../../src/components/OfflineIndicator.tsx';
import { StoreSetupPage } from '../../../../src/components/StoreSetupPage.tsx';
import {
  adaptiveAuthStorage,
  getRememberMePreference,
  saveRememberedUser,
} from '../../../../src/lib/supabase.ts';
import type { StoreSetupProfileDefaults } from '../../../../src/lib/server/sellerAuth.ts';
import type { Product, PublicUser, SellerTenant } from '../../../../src/types/storefront.ts';
import { SellerWorkspaceBar } from './SellerWorkspaceBar.tsx';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface StoreSetupClientBridgeProps {
  user: PublicUser;
  ownedStores: SellerTenant[];
  activeStore: SellerTenant | null;
  profileDefaults: StoreSetupProfileDefaults;
  startNewMode: boolean;
}

export const StoreSetupClientBridge: React.FC<StoreSetupClientBridgeProps> = ({
  user,
  ownedStores,
  activeStore,
  profileDefaults,
  startNewMode,
}) => {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<PublicUser>(user);
  const [stores, setStores] = useState<SellerTenant[]>(ownedStores);
  const [authToken, setAuthToken] = useState<string | null>(null);

  useEffect(() => {
    setCurrentUser(user);
    setStores(ownedStores);
  }, [user, ownedStores]);

  useEffect(() => {
    const savedToken = adaptiveAuthStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    if (savedToken) {
      setAuthToken(savedToken);
    }
  }, []);

  const handleStoreSaved = (
    tenant: SellerTenant,
    options?: {
      product?: Product;
      token?: string;
      user?: PublicUser;
      published?: boolean;
    }
  ) => {
    if (options?.token) {
      setAuthToken(options.token);
      adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, options.token);
    }
    if (options?.user) {
      setCurrentUser(options.user);
      if (getRememberMePreference()) {
        saveRememberedUser(options.user);
      }
    }
    setStores((prev) => {
      const exists = prev.some((t) => t.id === tenant.id);
      return exists ? prev.map((t) => (t.id === tenant.id ? tenant : t)) : [tenant, ...prev];
    });

    router.replace(`/seller/store-setup?slug=${encodeURIComponent(tenant.slug)}`);
    router.refresh();
  };

  return (
    <div>
      <SellerWorkspaceBar
        user={currentUser}
        activeSection="store-setup"
        activeSlug={activeStore?.slug || null}
      />

      <StoreSetupPage
        currentUser={currentUser}
        authToken={authToken}
        sessionAuthenticated={true}
        initialSetupData={{
          stores,
          activeStore,
          profileDefaults,
        }}
        tenants={stores}
        requestedStoreSlug={activeStore?.slug || null}
        startNewMode={startNewMode}
        onStoreSaved={handleStoreSaved}
        onSelectStoreForSetup={(opts) => {
          if (opts.newStore) {
            router.push('/seller/store-setup?new=1');
          } else if (opts.storeSlug) {
            router.push(`/seller/store-setup?slug=${encodeURIComponent(opts.storeSlug)}`);
          } else {
            router.push('/seller/store-setup');
          }
        }}
        onRequireAuth={() => router.refresh()}
        onOpenSellerDashboard={(slug) => router.push(`/seller/${encodeURIComponent(slug)}`)}
        onVisitStorefront={(slug) => router.push(`/store/${encodeURIComponent(slug)}`)}
        onBackToMarketplace={() => router.push('/')}
      />

      <OfflineIndicator />
    </div>
  );
};
