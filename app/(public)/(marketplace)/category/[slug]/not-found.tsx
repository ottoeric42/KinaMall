import Link from 'next/link';
import { FolderX } from 'lucide-react';
import { MarketplaceFooter } from '../../MarketplaceFooter.tsx';

export default function CategoryNotFound() {
  return (
    <div className="min-h-screen bg-white pb-20 text-slate-900 md:pb-8">
      <div className="mx-auto max-w-3xl px-4 py-16 text-center md:px-6">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-[#B91C2B]">
          <FolderX className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1
          className="mt-5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
          style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          Category Not Found
        </h1>
        <p className="mx-auto mt-2.5 max-w-md text-sm text-slate-600">
          We couldn&apos;t match that marketplace category slug. Explore all 25 official KinaMall
          categories or browse verified products across Papua New Guinea.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/categories"
            className="inline-flex min-h-[42px] items-center rounded-xl bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991522]"
          >
            View All 25 Categories
          </Link>
          <Link
            href="/products"
            className="inline-flex min-h-[42px] items-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Browse All Products
          </Link>
        </div>
      </div>

      <MarketplaceFooter />
    </div>
  );
}
