'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CustomerAccountView,
  type AccountTab,
} from '../../../../src/components/CustomerAccountView.tsx';
import type { MarketplaceSectionTab } from '../../../../src/components/MarketplaceHeader.tsx';
import { OfflineIndicator } from '../../../../src/components/OfflineIndicator.tsx';
import {
  adaptiveAuthStorage,
  getRememberMePreference,
  saveRememberedUser,
} from '../../../../src/lib/supabase.ts';
import type { PublicUser, SellerTenant } from '../../../../src/types/storefront.ts';

const AUTH_TOKEN_STORAGE_KEY = 'kinamall_auth_token_v1';

interface BuyerAuthClientPageProps {
  mode: 'login' | 'register';
  returnTo?: string;
  setupStorePrompt?: boolean;
}

function getSafeReturnPath(candidate?: string): string | null {
  if (!candidate || typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  return trimmed;
}

export const BuyerAuthClientPage: React.FC<BuyerAuthClientPageProps> = ({
  mode,
  returnTo,
  setupStorePrompt = false,
}) => {
  const router = useRouter();
  const [authModeKey] = useState(0);

  const handleNavigateTab = (tab: MarketplaceSectionTab) => {
    switch (tab) {
      case 'home':
        router.push('/');
        return;
      case 'stores':
        router.push('/stores');
        return;
      case 'search':
        router.push('/products');
        return;
      case 'seller':
        router.push('/seller');
        return;
      case 'store-setup':
        router.push('/seller/store-setup');
        return;
      case 'builder':
        router.push('/builder');
        return;
      case 'admin':
        router.push('/admin');
        return;
      case 'edit-profile':
        router.push('/account/edit');
        return;
      case 'account':
      default:
        router.push('/account');
    }
  };

  const handleAuthSuccess = (
    token: string,
    user: PublicUser,
    createdTenant?: SellerTenant
  ) => {
    if (token) {
      adaptiveAuthStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    }
    if (getRememberMePreference()) {
      saveRememberedUser(user);
    }
    const safeReturn = getSafeReturnPath(returnTo);
    if (safeReturn && safeReturn !== '/login' && safeReturn !== '/register' && safeReturn !== '/signup') {
      router.replace(safeReturn);
      router.refresh();
      return;
    }
    if (createdTenant) {
      router.replace(`/seller/${encodeURIComponent(createdTenant.slug)}`);
      router.refresh();
      return;
    }
    if (user.role === 'admin') {
      router.replace('/admin');
      router.refresh();
      return;
    }
    router.replace('/account');
    router.refresh();
  };

  return (
    <div>
      <CustomerAccountView
        currentUser={null}
        authToken={null}
        sessionAuthenticated={false}
        tenants={[]}
        products={[]}
        orders={[]}
        initialAuthMode={mode}
        authModeRequestKey={authModeKey}
        initialAccountTab={'orders' as AccountTab}
        setupStorePrompt={setupStorePrompt}
        onAuthSuccess={handleAuthSuccess}
        onUserUpdated={() => {}}
        onLogout={() => {}}
        onAddToCart={() => {}}
        onToggleSaveProduct={() => {}}
        onNavigateTab={handleNavigateTab}
        onEditProfile={() => router.push('/account/edit')}
        onSetupStore={() => router.push('/seller/store-setup')}
        onOpenSellerStore={(slug) => router.push(`/seller/${encodeURIComponent(slug)}`)}
        onVisitStorefront={(slug) => router.push(`/store/${encodeURIComponent(slug)}`)}
      />
      <OfflineIndicator />
    </div>
  );
};
