import React from 'react';
import { getMarketplaceHomeSsrData } from '../../../src/lib/server/marketplaceData.ts';
import { PublicMarketplaceShell } from './PublicMarketplaceShell.tsx';

export const dynamic = 'force-dynamic';

export default async function MarketplacePublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const ssrData = await getMarketplaceHomeSsrData();

  return (
    <PublicMarketplaceShell
      initialTenants={ssrData.activeTenants}
      initialProducts={ssrData.catalogProducts}
      freeDeliveryThresholdPgk={ssrData.platformConfig.freeDeliveryThresholdPgk}
    >
      {children}
    </PublicMarketplaceShell>
  );
}
