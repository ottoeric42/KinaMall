import type { Metadata } from 'next';
import Link from 'next/link';
import { RefreshCw, ShoppingBag, Store, WifiOff } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Offline — Connection Unavailable',
  description:
    'You appear to be offline. Reconnect to browse live inventory, place orders, or manage your KinaMall storefront.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function OfflineFallbackPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-16 text-slate-900">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
          <WifiOff className="h-7 w-7" aria-hidden="true" />
        </div>

        <h1
          className="mt-5 text-xl font-bold tracking-tight text-slate-900"
          style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          You&apos;re currently offline
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          KinaMall couldn&apos;t reach the network right now. Reconnect to load live pricing, stock levels, and checkout.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#991522]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry Homepage</span>
          </Link>
          <Link
            href="/products"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#B91C2B]" aria-hidden="true" />
            <span>Products</span>
          </Link>
          <Link
            href="/stores"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            <Store className="h-3.5 w-3.5 text-[#B91C2B]" aria-hidden="true" />
            <span>Stores</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
