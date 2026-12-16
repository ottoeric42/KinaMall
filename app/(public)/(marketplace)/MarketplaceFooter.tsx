import React from 'react';
import Image from 'next/image';
import { HomePwaInstallBridge } from './HomeSectionIslands.tsx';

export const MarketplaceFooter: React.FC = () => {
  return (
    <footer className="mt-10 border-t border-slate-200 bg-slate-50">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 px-4 py-8 md:flex-row md:items-center md:px-6">
        <div className="flex items-center gap-3">
          <Image
            src="/assets/aistudio/133f538b-e12b-4b2c-92de-dc3bdbe7d20c_d52d9f98.png"
            alt="KinaMall official logo"
            width={40}
            height={40}
            referrerPolicy="no-referrer"
            className="h-10 w-10 shrink-0 rounded-lg object-contain"
          />
          <div>
            <p className="text-sm font-bold text-slate-900">
              KinaMall <span className="font-normal text-slate-500">· E-commerce for All</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Multi-vendor PNG marketplace &amp; independent seller storefront platform.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-slate-600">
            Powered by <strong className="font-semibold text-slate-900">BANKBUGSfx</strong>
          </span>
          <HomePwaInstallBridge />
        </div>
      </div>
    </footer>
  );
};
