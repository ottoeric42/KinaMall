import type { Metadata } from 'next';
import type { AccountTab } from '../../../src/components/CustomerAccountView.tsx';
import { getProtectedBuyerAccountSsrData } from '../../../src/lib/server/buyerAuth.ts';
import { BuyerAccountClientBridge } from './_components/BuyerAccountClientBridge.tsx';
import { BuyerAuthClientPage } from './_components/BuyerAuthClientPage.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'My KinaMall Account — KinaMall',
  robots: {
    index: false,
    follow: false,
  },
};

function parseInitialTab(raw?: string): AccountTab {
  if (raw === 'saved' || raw === 'profile' || raw === 'settings') {
    return raw;
  }
  return 'orders';
}

export default async function BuyerAccountPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string; setup?: string }>;
}) {
  const params = searchParams ? await searchParams : {};
  const result = await getProtectedBuyerAccountSsrData();

  if (result.status === 'unauthenticated') {
    return (
      <BuyerAuthClientPage
        mode="login"
        setupStorePrompt={params.setup === '1'}
        returnTo="/account"
      />
    );
  }

  return (
    <BuyerAccountClientBridge
      user={result.user}
      ownedTenants={result.ownedTenants}
      initialOrders={result.orders}
      catalogProducts={result.catalogProducts}
      freeDeliveryThresholdPgk={result.freeDeliveryThresholdPgk}
      initialTab={parseInitialTab(params.tab)}
    />
  );
}
