import type { Metadata } from 'next';
import { getProtectedStoreSetupSsrData } from '../../../../src/lib/server/sellerAuth.ts';
import { SellerAccessNotice } from '../_components/SellerAccessNotice.tsx';
import { SellerAuthGate } from '../_components/SellerAuthGate.tsx';
import { StoreSetupClientBridge } from '../_components/StoreSetupClientBridge.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Store Setup & Branding — KinaMall',
  robots: { index: false, follow: false },
};

export default async function SellerStoreSetupPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string; new?: string }>;
}) {
  const params = await searchParams;
  const requestedSlug = typeof params.slug === 'string' ? params.slug.trim() : undefined;
  const newMode = params.new === '1' || params.new === 'true';

  const result = await getProtectedStoreSetupSsrData({
    requestedSlug,
    newMode,
  });

  if (result.status === 'unauthenticated') {
    return <SellerAuthGate mode="store-setup" requestedSlug={requestedSlug || null} />;
  }

  if (result.status === 'not_found' || result.status === 'forbidden') {
    return (
      <SellerAccessNotice
        kind={result.status}
        user={result.user}
        ownedTenants={result.ownedStores}
        requestedSlug={result.requestedSlug}
        area="store-setup"
      />
    );
  }

  return (
    <StoreSetupClientBridge
      user={result.user}
      ownedStores={result.ownedStores}
      activeStore={result.activeStore}
      profileDefaults={result.profileDefaults}
      startNewMode={result.startNewMode}
    />
  );
}
