import type { Metadata } from 'next';
import React from 'react';
import Image from 'next/image';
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
      <div className="border-b border-slate-200 bg-white px-4 py-3 text-xs sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 font-bold text-[#B91C2B]">
              <Image
                src="/assets/aistudio/133f538b-e12b-4b2c-92de-dc3bdbe7d20c_d52d9f98.png"
                alt="KinaMall"
                width={24}
                height={24}
                referrerPolicy="no-referrer"
                className="h-6 w-6 rounded-md object-contain"
              />
              <span>KinaMall Workspace</span>
            </Link>
            <span className="hidden text-slate-300 sm:inline">/</span>
            <span className="hidden font-medium text-slate-500 sm:inline">
              Protected Account, Seller &amp; Admin Workspace
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/products" className="font-medium text-slate-600 hover:text-slate-900">
              Browse Catalog
            </Link>
            <Link href="/" className="font-semibold text-[#B91C2B] hover:underline">
              ← Public Marketplace
            </Link>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">{children}</div>
    </div>
  );
}
