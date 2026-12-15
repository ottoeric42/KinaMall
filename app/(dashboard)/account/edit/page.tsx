import type { Metadata } from 'next';
import { getProtectedBuyerEditProfileSsrData } from '../../../../src/lib/server/buyerAuth.ts';
import { BuyerAuthClientPage } from '../_components/BuyerAuthClientPage.tsx';
import { EditProfileClientBridge } from '../_components/EditProfileClientBridge.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit Profile & PNG Delivery Addresses — KinaMall',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function BuyerEditProfilePage() {
  const result = await getProtectedBuyerEditProfileSsrData();

  if (result.status === 'unauthenticated') {
    return <BuyerAuthClientPage mode="login" returnTo="/account/edit" />;
  }

  return (
    <EditProfileClientBridge
      user={result.user}
      initialAddresses={result.addresses}
      initialAddressesTableMissing={result.addressesTableMissing}
    />
  );
}
