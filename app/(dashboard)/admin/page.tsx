import type { Metadata } from 'next';
import { getProtectedAdminSsrData } from '../../../src/lib/server/adminAuth.ts';
import { AdminAccessNotice } from './_components/AdminAccessNotice.tsx';
import { AdminAuthGate } from './_components/AdminAuthGate.tsx';
import { AdminConsoleClientBridge } from './_components/AdminConsoleClientBridge.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Platform Administration — KinaMall',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminConsolePage() {
  const result = await getProtectedAdminSsrData();

  if (result.status === 'unauthenticated') {
    return <AdminAuthGate needsBootstrap={result.needsBootstrap} />;
  }

  if (result.status === 'forbidden') {
    return <AdminAccessNotice user={result.user} />;
  }

  return (
    <AdminConsoleClientBridge
      user={result.user}
      initialOverview={result.initialOverview}
    />
  );
}
