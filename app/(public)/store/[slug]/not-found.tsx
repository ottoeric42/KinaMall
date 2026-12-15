import Link from 'next/link';
import { Store } from 'lucide-react';

export default function StorefrontNotFound() {
  return (
    <main className="mx-auto flex min-h-[75vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-[#B91C2B]">
        <Store className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[#B91C2B]">
        Storefront Not Found
      </p>
      <h1
        className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl"
        style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
      >
        This KinaMall store is unavailable
      </h1>
      <p className="mt-2.5 text-sm text-slate-600">
        The seller storefront URL may have changed, is unpublished, or is no longer active.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[42px] items-center rounded-xl bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991522]"
        >
          Back to KinaMall
        </Link>
        <Link
          href="/products"
          className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          Browse Products
        </Link>
      </div>
    </main>
  );
}
