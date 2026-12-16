import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, MapPin, Store } from 'lucide-react';
import { getStoreInitials } from '../lib/storeVisuals.ts';
import type { PublicDiscoverStore } from '../types/storefront.ts';

interface BrandShowcaseCardProps {
  store: PublicDiscoverStore;
  categoryIcon: React.FC<{ className?: string }>;
  onVisitStorefront: (slug: string) => void;
  storeHref?: string;
}

export const BrandShowcaseCard: React.FC<BrandShowcaseCardProps> = ({
  store,
  categoryIcon: CategoryIcon,
  onVisitStorefront,
  storeHref,
}) => {
  const uploadedCover = store.bannerImageUrl?.trim() || '';
  const uploadedLogo = store.logoImageUrl?.trim() || '';
  const [coverFailed, setCoverFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [uploadedCover]);

  useEffect(() => {
    setLogoFailed(false);
  }, [uploadedLogo]);

  const accentColor = store.accentColor || '#B91C2B';
  const description = (store.description || store.tagline || '').trim();
  const initials = getStoreInitials(store.name, store.brandMarkText);
  const isVerified = store.verified === true;
  const hasUploadedCover = Boolean(uploadedCover && !coverFailed);

  return (
    <article className="group relative flex flex-col justify-end overflow-hidden rounded-2xl border border-slate-200 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl min-h-[380px] sm:min-h-[410px]">
      <div className="absolute inset-0 h-full w-full overflow-hidden bg-slate-900">
        {hasUploadedCover ? (
          <img
            src={uploadedCover}
            alt={`${store.name} store banner`}
            width={1200}
            height={750}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={() => setCoverFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div
            style={{
              background: `linear-gradient(135deg, ${accentColor} 0%, #0F172A 100%)`,
            }}
            className="flex h-full w-full items-center justify-center text-white"
          >
            <Store className="h-12 w-12 opacity-80" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/25 transition-opacity duration-300 group-hover:opacity-95" />

      <div className="relative z-10 flex flex-col justify-end p-5 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/20 bg-white/10 backdrop-blur-md shadow-md">
            {uploadedLogo && !logoFailed ? (
              <img
                src={uploadedLogo}
                alt={`${store.name} logo`}
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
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
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="truncate text-base font-bold tracking-tight text-white drop-shadow-sm">
                {store.name}
              </h2>
              {isVerified && (
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 ring-1 ring-inset ring-emerald-400/30 backdrop-blur-xs"
                  title="Verified KinaMall Seller"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span>Verified</span>
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs font-medium text-slate-300 tabular-nums drop-shadow-xs">
              {store.slug}.kinamall.com · {store.activeProductCount}{' '}
              {store.activeProductCount === 1 ? 'active product' : 'active products'}
            </p>
          </div>
        </div>

        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-200/90 drop-shadow-xs">
          {description}
        </p>

        <div className="mt-3.5 flex items-center gap-1.5 border-t border-white/15 pt-3 text-[11px] font-medium text-slate-300 min-w-0 drop-shadow-xs">
          <CategoryIcon className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
          <span className="truncate">{store.category}</span>
          {store.location?.trim() && (
            <>
              <span aria-hidden="true" className="text-white/40">
                |
              </span>
              <MapPin className="h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
              <span className="truncate">{store.location}</span>
            </>
          )}
        </div>

        {storeHref ? (
          <a
            href={storeHref}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onVisitStorefront(store.slug);
            }}
            className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#B91C2B] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-all hover:bg-[#991522] hover:shadow-red-900/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span>Visit Storefront</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() => onVisitStorefront(store.slug)}
            className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#B91C2B] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-all hover:bg-[#991522] hover:shadow-red-900/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer"
          >
            <span>Visit Storefront</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
};
