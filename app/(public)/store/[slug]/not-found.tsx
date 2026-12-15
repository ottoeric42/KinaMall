import Link from 'next/link';

export default function StorefrontNotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#B91C2B]">
        Storefront Not Found
      </p>
      <h1
        className="mt-2 text-2xl font-bold text-slate-900"
        style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
      >
        This KinaMall store is unavailable
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        The seller storefront URL may have changed or is currently unpublished.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl bg-[#B91C2B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#991522]"
      >
        Back to KinaMall
      </Link>
    </main>
  );
}
