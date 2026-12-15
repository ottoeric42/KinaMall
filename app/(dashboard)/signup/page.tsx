import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerAuthenticatedUser } from '../../../src/lib/server/sellerAuth.ts';
import { BuyerAuthClientPage } from '../account/_components/BuyerAuthClientPage.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Create Account — KinaMall',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SignupAliasPage({
  searchParams,
}: {
  searchParams?: Promise<{ next?: string; setup?: string }>;
}) {
  const user = await getServerAuthenticatedUser();
  if (user) {
    redirect('/account');
  }

  const params = searchParams ? await searchParams : {};

  return (
    <BuyerAuthClientPage
      mode="register"
      returnTo={params.next}
      setupStorePrompt={params.setup === '1'}
    />
  );
}
