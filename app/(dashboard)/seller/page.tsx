import type { Metadata } from 'next';
import { getProtectedSellerDashboardSsrData } from '../../../src/lib/server/sellerAuth.ts';
import { SellerAccessNotice } from './_components/SellerAccessNotice.tsx';
import { SellerAuthGate } from './_components/SellerAuthGate.tsx';
import { SellerDashboardClientBridge } from './_components/SellerDashboardClientBridge.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Seller Dashboard — KinaMall',
  robots: { index: false, follow: false },
};

export default async function SellerDashboardPage() {
  const result = await getProtectedSellerDashboardSsrData();

  if (result.status === 'unauthenticated') {
    return (
      <SellerAuthGate
        mode="seller"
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
        requestedSlug={'requestedSlug' in result ? result.requestedSlug : undefined}
        area="seller"
      />
    );
  }

  return (
    <SellerDashboardClientBridge
      user={result.user}
      ownedTenants={result.ownedTenants}
      targetTenant={result.targetTenant}
      initialDashboard={result.initialDashboard}
    />
  );
}
