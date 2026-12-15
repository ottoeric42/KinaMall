import React from 'react';
import { Bookmark, Star, X } from 'lucide-react';
import { formatKina } from '../config/themes.ts';
import type { Product, SellerTenant } from '../types/storefront.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface MarketplaceProductModalProps {
  product: Product | null;
  isSaved: boolean;
  onClose: () => void;
  onVisitStorefront: (slug: string) => void;
  onToggleSaveProduct: (productId: string) => void;
  onAddToCart: (product: Product) => void;
}

export const MarketplaceProductModal: React.FC<MarketplaceProductModalProps> = ({
  product,
  isSaved,
  onClose,
  onVisitStorefront,
  onToggleSaveProduct,
  onAddToCart,
}) => {
  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="marketplace-pdp-title"
    >
      <div className="grid max-h-[90vh] w-full max-w-3xl grid-cols-1 overflow-y-auto rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl md:grid-cols-12">
        <div className="bg-slate-50 md:col-span-6">
          <ProductVisual product={product} className="h-64 w-full md:h-full md:min-h-[360px]" />
        </div>
        <div className="flex flex-col justify-between p-6 md:col-span-6">
          <div>
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const slug = product.sellerSlug;
                  onClose();
                  onVisitStorefront(slug);
                }}
                className="text-xs font-semibold text-[#B91C2B] hover:underline cursor-pointer"
              >
                {product.sellerName} ({product.sellerSlug}.kinamall.com)
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h2 id="marketplace-pdp-title" className="mt-2 text-xl font-bold text-slate-900">
              {product.title}
            </h2>

            <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
                {product.rating.toFixed(1)} ({product.reviewCount})
              </span>
              <span>·</span>
              <span>{product.marketplaceCategory}</span>
              <span>·</span>
              <span>{product.sku}</span>
            </div>

            <p className="mt-4 tabular-nums text-2xl font-bold text-slate-900">
              {formatKina(product.price)}
            </p>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">{product.description}</p>

            <div className="mt-5 space-y-2 border-t border-slate-200 pt-4 text-xs">
              {product.specs.map((spec) => (
                <div key={spec.label} className="flex items-center justify-between">
                  <span className="text-slate-500">{spec.label}</span>
                  <span className="font-medium text-slate-900">{spec.value}</span>
                </div>
              ))}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Availability</span>
                <span className="font-medium text-emerald-700">
                  {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onToggleSaveProduct(product.id)}
              className={`inline-flex min-h-[42px] items-center justify-center rounded-lg border px-3.5 text-xs font-medium cursor-pointer ${
                isSaved
                  ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              disabled={product.stock === 0}
              onClick={() => {
                onAddToCart(product);
                onClose();
              }}
              className="flex-1 min-h-[42px] rounded-lg bg-[#B91C2B] px-4 text-sm font-semibold text-white hover:bg-[#991522] disabled:opacity-40 cursor-pointer"
            >
              Add to Cart — {formatKina(product.price)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface MarketplaceSellerProfileModalProps {
  seller: SellerTenant | null;
  onClose: () => void;
  onVisitStorefront: (slug: string) => void;
}

export const MarketplaceSellerProfileModal: React.FC<MarketplaceSellerProfileModalProps> = ({
  seller,
  onClose,
  onVisitStorefront,
}) => {
  if (!seller) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-profile-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span
              style={{ backgroundColor: seller.publishedConfig.colors.accent }}
              className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-bold text-white"
            >
              {seller.publishedConfig.brandMarkText}
            </span>
            <div>
              <h2 id="seller-profile-title" className="text-lg font-bold">
                {seller.name}
              </h2>
              <p className="font-mono text-xs text-slate-500">{seller.slug}.kinamall.com</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close seller profile"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-600">{seller.description}</p>

        <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
          <p>
            <strong>Location:</strong> {seller.location}
          </p>
          <p>
            <strong>Address:</strong> {seller.businessInfo.address}
          </p>
          <p>
            <strong>Hours:</strong> {seller.businessInfo.hours}
          </p>
          <p>
            <strong>Phone:</strong> {seller.businessInfo.phone}
          </p>
          <p>
            <strong>Fulfillment:</strong> {seller.businessInfo.fulfillmentNote}
          </p>
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const slug = seller.slug;
              onClose();
              onVisitStorefront(slug);
            }}
            className="flex-1 rounded-lg bg-[#B91C2B] py-2.5 text-xs font-semibold text-white hover:bg-[#991522] cursor-pointer"
          >
            Open Independent Storefront
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
