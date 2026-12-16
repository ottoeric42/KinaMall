import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Search, ShoppingBag, Store } from 'lucide-react';

export default function GlobalNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-16 text-slate-900">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-xs">
          <Image
            src="/kinamall-symbol.png"
            alt="KinaMall"
            width={36}
            height={36}
            referrerPolicy="no-referrer"
            className="h-9 w-9 object-contain"
          />
        </div>

        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-[#B91C2B]">
          Page Not Found · 404
        </p>
        <h1
          className="mt-2 text-2xl font-bold tracking-tight text-slate-900"
          style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          We couldn&apos;t find that KinaMall page
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The link may have moved, expired, or belong to a storefront or product that is currently unavailable.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#991522]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
          <Link
            href="/products"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#B91C2B]" aria-hidden="true" />
            <span>Browse Products</span>
          </Link>
          <Link
            href="/stores"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            <Store className="h-3.5 w-3.5 text-[#B91C2B]" aria-hidden="true" />
            <span>Discover Stores</span>
          </Link>
          <Link
            href="/categories"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            <Search className="h-3.5 w-3.5 text-[#B91C2B]" aria-hidden="true" />
            <span>Categories</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
