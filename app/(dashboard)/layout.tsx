import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function ProtectedDashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="border-b border-slate-200 bg-white px-4 py-3 text-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <span className="font-semibold text-slate-700">
            KinaMall Protected Dashboard Group · Phase 1 Boundary
          </span>
          <Link href="/" className="font-semibold text-[#B91C2B] hover:underline">
            ← Back to Public Marketplace
          </Link>
        </div>
      </div>
      <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
    </div>
  );
}
