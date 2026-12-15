export const dynamic = 'force-dynamic';

export default function AccountDashboardBoundaryPage() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#B91C2B]">
        Protected Buyer Account Route
      </p>
      <h1 className="mt-1 text-xl font-bold text-slate-900">Customer Account Dashboard</h1>
      <p className="mt-2 text-sm text-slate-600">
        Phase 1 establishes the separated Next.js App Router dashboard boundary. Existing
        CustomerAccountView, EditProfileView, and Supabase Auth + HMAC Bearer session flows remain
        active on the live application until Phase 2 cookie/session synchronization.
      </p>
    </section>
  );
}
