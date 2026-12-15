import Link from 'next/link';
import { getMarketplaceHomeSsrData } from '../../src/lib/server/marketplaceData.ts';

export const dynamic = 'force-dynamic';

export default async function MarketplaceSsrFoundationPage() {
  const data = await getMarketplaceHomeSsrData();

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 md:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="flex items-center gap-3">
          <img
            src="/kinamall-symbol.png"
            alt="KinaMall"
            className="h-10 w-10 rounded-xl border border-slate-200 object-contain p-1"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B91C2B]">
              Next.js App Router SSR Foundation · Phase 1
            </p>
            <h1
              className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              {data.platformConfig.featuredHeadline || 'KinaMall — E-commerce for All'}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800">
            SSR Active · {data.persistenceMode}
          </span>
          <a
            href="/api/next-health"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
          >
            /api/next-health
          </a>
        </div>
      </header>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-medium text-slate-500">Active Published Stores</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {data.activeTenants.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-medium text-slate-500">Featured Catalog Items</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {data.featuredProducts.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-medium text-slate-500">Discoverable Products</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {data.totalApprovedProducts}
          </p>
        </div>
      </section>

      <section className="mt-8">
        <h2
          className="text-lg font-bold text-slate-900"
          style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          Server-Rendered Independent Storefront Routes (/store/[slug])
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Each published KinaMall seller resolves dynamically on the server with SEO metadata and
          renders the preserved StorefrontRenderer component.
        </p>

        {data.activeTenants.length === 0 ? (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
            No active published stores found in the current persistence source.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.activeTenants.map((tenant) => (
              <Link
                key={tenant.id}
                href={`/store/${tenant.slug}`}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-[#B91C2B]/40 hover:bg-red-50/20"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-bold text-slate-900">{tenant.name}</h3>
                    <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                      /store/{tenant.slug}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {tenant.category} · {tenant.location}
                  </p>
                </div>
                <span className="mt-3 text-xs font-semibold text-[#B91C2B]">
                  Open SSR Storefront →
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500">
        <span>Rendered on server at {data.renderedAtIso}</span>
        <div className="flex items-center gap-4">
          <Link href="/account" className="hover:text-slate-800 hover:underline">
            Account Boundary
          </Link>
          <Link href="/seller" className="hover:text-slate-800 hover:underline">
            Seller Dashboard Boundary
          </Link>
          <Link href="/admin" className="hover:text-slate-800 hover:underline">
            Admin Console Boundary
          </Link>
        </div>
      </footer>
    </main>
  );
}
