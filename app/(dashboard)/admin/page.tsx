export const dynamic = 'force-dynamic';

export default function AdminDashboardBoundaryPage() {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#B91C2B]">
        Protected Admin Route
      </p>
      <h1 className="mt-1 text-xl font-bold text-slate-900">KinaMall Platform Administration</h1>
      <p className="mt-2 text-sm text-slate-600">
        Phase 1 establishes the separated Next.js App Router admin console boundary. Existing
        AdminConsoleView and server-side RBAC endpoints remain active until Phase 2 migration.
      </p>
    </section>
  );
}
