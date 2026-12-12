import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, MapPin, Store } from 'lucide-react';
import { getCategoryCoverFallbackUrl, getStoreInitials } from '../lib/storeVisuals.ts';
import type { MarketplaceCategory, SellerTenant } from '../types/storefront.ts';

interface DiscoverStoreCardProps {
  tenant: SellerTenant;
  categoryIcon: React.FC<{ className?: string }>;
  onVisitStorefront: (slug: string) => void;
  className?: string;
}

export const DiscoverStoreCard: React.FC<DiscoverStoreCardProps> = ({
  tenant,
  categoryIcon: CategoryIcon,
  onVisitStorefront,
  className = '',
}) => {
  const uploadedCover = tenant.publishedConfig?.hero?.bannerImageUrl?.trim() || '';
  const categoryFallbackCover = getCategoryCoverFallbackUrl(tenant.category as MarketplaceCategory);
  const uploadedLogo = tenant.publishedConfig?.logoImageUrl?.trim() || '';

  const [primaryCoverFailed, setPrimaryCoverFailed] = useState(false);
  const [fallbackCoverFailed, setFallbackCoverFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const activeCoverUrl =
    uploadedCover && !primaryCoverFailed
      ? uploadedCover
      : !fallbackCoverFailed
        ? categoryFallbackCover
        : '';

  const accentColor = tenant.publishedConfig?.colors?.accent || '#B91C2B';
  const description = (tenant.description || tenant.publishedConfig?.tagline || '').trim();
  const initials = getStoreInitials(tenant.name, tenant.publishedConfig?.brandMarkText);
  const isVerified = tenant.verified === true;

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${className}`}
    >
      {/* A. Full-width wide rectangular cover image */}
      <button
        type="button"
        onClick={() => onVisitStorefront(tenant.slug)}
        aria-label={`Visit ${tenant.name} storefront`}
        className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C2B] cursor-pointer"
      >
        {activeCoverUrl ? (
          <img
            src={activeCoverUrl}
            alt={`${tenant.name} storefront cover`}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => {
              if (uploadedCover && !primaryCoverFailed) {
                setPrimaryCoverFailed(true);
              } else {
                setFallbackCoverFailed(true);
              }
            }}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            style={{
              background: `linear-gradient(135deg, ${accentColor} 0%, #0F172A 100%)`,
            }}
            className="flex h-full w-full flex-col items-center justify-center gap-1.5 px-4 text-white"
          >
            <Store className="h-6 w-6 opacity-90" aria-hidden="true" />
            <span className="truncate max-w-full text-xs font-semibold tracking-tight">
              {tenant.name}
            </span>
          </div>
        )}
      </button>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          {/* B, C, D: Logo + Store Name + Genuine Verification Badge */}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
              {uploadedLogo && !logoFailed ? (
                <img
                  src={uploadedLogo}
                  alt={`${tenant.name} logo`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span
                  style={{ backgroundColor: accentColor }}
                  className="flex h-full w-full items-center justify-center text-xs font-bold tracking-wide text-white"
                >
                  {initials}
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-sm font-bold text-slate-900">{tenant.name}</h3>
                {isVerified && (
                  <span
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                    title="Verified KinaMall Seller"
                  >
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                    <span>Verified</span>
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                {tenant.slug}.kinamall.com
              </p>
            </div>
          </div>

          {/* E. Short Store Description (2 lines max, consistent height) */}
          <p className="mt-3 line-clamp-2 min-h-[2.45rem] text-xs leading-relaxed text-slate-600">
            {description}
          </p>

          {/* F. Compact Store Category & Location Row */}
          <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500 min-w-0">
            <CategoryIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">{tenant.category}</span>
            <span aria-hidden="true" className="shrink-0 text-slate-300">
              |
            </span>
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">{tenant.location}</span>
          </div>
        </div>

        {/* G. Outlined Red Visit Storefront Button */}
        <button
          type="button"
          onClick={() => onVisitStorefront(tenant.slug)}
          className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#B91C2B] bg-white px-4 py-2 text-xs font-semibold text-[#B91C2B] transition-colors hover:bg-[#B91C2B] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B91C2B] cursor-pointer"
        >
          <span>Visit Storefront</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};
