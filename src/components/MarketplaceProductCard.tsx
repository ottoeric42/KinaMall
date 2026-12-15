import React from 'react';
import { Bookmark, Plus } from 'lucide-react';
import { formatKina } from '../config/themes.ts';
import type { Product } from '../types/storefront.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface MarketplaceProductCardProps {
  product: Product;
  isSaved: boolean;
  onOpenDetail: (product: Product) => void;
  onToggleSave: (productId: string) => void;
  onOpenSeller: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  productHref?: string;
  sellerHref?: string;
  onNavigateHref?: (href: string) => void;
}

export const MarketplaceProductCard: React.FC<MarketplaceProductCardProps> = ({
  product,
  isSaved,
  onOpenDetail,
  onToggleSave,
  onOpenSeller,
  onAddToCart,
  productHref,
  sellerHref,
  onNavigateHref,
}) => {
  const handleProductLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      !onNavigateHref ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    onNavigateHref(productHref!);
  };

  const handleSellerLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      !onNavigateHref ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    onNavigateHref(sellerHref!);
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-transform duration-200 hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-50">
        {productHref ? (
          <a
            href={productHref}
            onClick={handleProductLinkClick}
            className="block h-full w-full text-left"
            aria-label={product.title}
          >
            <ProductVisual product={product} className="h-full w-full" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() => onOpenDetail(product)}
            className="h-full w-full text-left cursor-pointer"
          >
            <ProductVisual product={product} className="h-full w-full" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onToggleSave(product.id)}
          aria-label={isSaved ? `Unsave ${product.title}` : `Save ${product.title}`}
          className={`absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full border bg-white/95 shadow-xs transition-colors cursor-pointer ${
            isSaved
              ? 'border-[#B91C2B] text-[#B91C2B]'
              : 'border-slate-200 text-slate-500 hover:text-[#B91C2B]'
          }`}
        >
          <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
        <div>
          <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
            {sellerHref ? (
              <a
                href={sellerHref}
                onClick={handleSellerLinkClick}
                className="truncate font-medium text-[#B91C2B] hover:underline"
              >
                {product.sellerName}
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onOpenSeller(product)}
                className="truncate font-medium text-[#B91C2B] hover:underline cursor-pointer"
              >
                {product.sellerName}
              </button>
            )}
            <span className="shrink-0">{product.marketplaceCategory}</span>
          </div>

          {productHref ? (
            <a
              href={productHref}
              onClick={handleProductLinkClick}
              className="mt-1 line-clamp-2 block text-left text-xs font-semibold leading-snug text-slate-900 hover:underline sm:text-sm"
            >
              {product.title}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onOpenDetail(product)}
              className="mt-1 line-clamp-2 text-left text-xs font-semibold leading-snug text-slate-900 hover:underline sm:text-sm cursor-pointer"
            >
              {product.title}
            </button>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <span className="tabular-nums text-sm font-bold text-slate-900 sm:text-base">
            {formatKina(product.price)}
          </span>
          <button
            type="button"
            disabled={product.stock === 0}
            onClick={() => onAddToCart(product)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#B91C2B] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#991522] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </div>
    </article>
  );
};
