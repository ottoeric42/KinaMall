export const dynamic = 'force-dynamic';

export default function SellerDashboardBoundaryPage() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#B91C2B]">
        Protected Seller Route
      </p>
      <h1 className="mt-1 text-xl font-bold text-slate-900">Seller Workspace & Store Setup</h1>
      <p className="mt-2 text-sm text-slate-600">
        Phase 1 establishes the separated Next.js App Router seller dashboard boundary. Existing
        SellerDashboardView, StoreSetupPage, and ThemeCustomizerStudio remain active until Phase 2
        auth cookie & server guard migration.
      </p>
    </section>
  );
}
