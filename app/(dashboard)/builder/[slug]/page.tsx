import type { Metadata } from 'next';
import { getProtectedStoreBuilderSsrData } from '../../../../src/lib/server/sellerAuth.ts';
import { SellerAccessNotice } from '../../seller/_components/SellerAccessNotice.tsx';
import { SellerAuthGate } from '../../seller/_components/SellerAuthGate.tsx';
import { StoreBuilderClientBridge } from '../_components/StoreBuilderClientBridge.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Storefront Builder Studio — KinaMall',
  robots: { index: false, follow: false },
};

export default async function ScopedStoreBuilderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);
  const result = await getProtectedStoreBuilderSsrData(decodedSlug);

  if (result.status === 'unauthenticated') {
    return (
      <SellerAuthGate
        mode="builder"
        storeChoices={result.storeChoices}
        requestedSlug={result.requestedSlug}
      />
    );
  }

  if (result.status === 'no_store' || result.status === 'not_found' || result.status === 'forbidden') {
    return (
      <SellerAccessNotice
        kind={result.status}
        user={result.user}
        ownedTenants={result.ownedTenants}
        requestedSlug={'requestedSlug' in result ? result.requestedSlug : decodedSlug}
        area="builder"
      />
    );
  }

  return (
    <StoreBuilderClientBridge
      user={result.user}
      ownedTenants={result.ownedTenants}
      targetTenant={result.targetTenant}
      sellerProducts={result.sellerProducts}
      freeDeliveryThresholdPgk={result.freeDeliveryThresholdPgk}
    />
  );
}
