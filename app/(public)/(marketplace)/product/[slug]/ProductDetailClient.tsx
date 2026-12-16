'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bookmark, Minus, Plus, ShoppingCart, Store } from 'lucide-react';
import { MarketplaceProductCard } from '../../../../../src/components/MarketplaceProductCard.tsx';
import { ProductVisual } from '../../../../../src/components/ProductVisual.tsx';
import { formatKina } from '../../../../../src/config/themes.ts';
import { getProductSlug } from '../../../../../src/lib/slugs.ts';
import type { Product } from '../../../../../src/types/storefront.ts';
import { useMarketplaceShell } from '../../MarketplaceContext.tsx';

export const ProductVisualBridge: React.FC<{
  product: Product;
  className?: string;
}> = ({ product, className = '' }) => {
  return <ProductVisual product={product} className={className} priority />;
};

export const ProductDetailActions: React.FC<{
  product: Product;
}> = ({ product }) => {
  const router = useRouter();
  const { savedProductIds, toggleSaveProduct, addQuantityToCart, trackEngagement } =
    useMarketplaceShell();
  const [quantity, setQuantity] = useState(1);
  const trackedIdRef = useRef<string | null>(null);

  useEffect(() => {
    setQuantity(1);
    if (trackedIdRef.current !== product.id) {
      trackedIdRef.current = product.id;
      trackEngagement(product.id, 'view');
    }
  }, [product.id, trackEngagement]);

  const isSaved = savedProductIds.includes(product.id);
  const maxQty = Math.max(1, product.stock);
  const isOutOfStock = product.stock <= 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white">
          <button
            type="button"
            disabled={isOutOfStock || quantity <= 1}
            onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
            aria-label="Decrease quantity"
            className="flex h-11 w-10 items-center justify-center text-slate-600 transition-colors hover:text-slate-900 disabled:opacity-40 cursor-pointer"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
          <span
            aria-label="Selected quantity"
            className="min-w-[36px] text-center text-sm font-semibold tabular-nums text-slate-900"
          >
            {isOutOfStock ? 0 : quantity}
          </span>
          <button
            type="button"
            disabled={isOutOfStock || quantity >= maxQty}
            onClick={() => setQuantity((prev) => Math.min(maxQty, prev + 1))}
            aria-label="Increase quantity"
            className="flex h-11 w-10 items-center justify-center text-slate-600 transition-colors hover:text-slate-900 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => toggleSaveProduct(product.id)}
          aria-label={isSaved ? `Unsave ${product.title}` : `Save ${product.title}`}
          className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-semibold transition-colors cursor-pointer ${
            isSaved
              ? 'border-[#B91C2B] bg-rose-50 text-[#B91C2B]'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
          <span>{isSaved ? 'Saved' : 'Save'}</span>
        </button>
      </div>

      <div className="flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={() => addQuantityToCart(product, quantity)}
          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#B91C2B] px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#991522] disabled:opacity-40 cursor-pointer"
        >
          <ShoppingCart className="h-4 w-4" aria-hidden="true" />
          <span>
            {isOutOfStock
              ? 'Currently Out of Stock'
              : `Add to Cart — ${formatKina(product.price * quantity)}`}
          </span>
        </button>

        <button
          type="button"
          onClick={() => router.push(`/store/${encodeURIComponent(product.sellerSlug)}`)}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-400 hover:bg-slate-50 cursor-pointer"
        >
          <Store className="h-4 w-4 text-[#B91C2B]" aria-hidden="true" />
          <span>Visit {product.sellerName}</span>
        </button>
      </div>
    </div>
  );
};

export const RelatedProductsGrid: React.FC<{
  products: Product[];
}> = ({ products }) => {
  const router = useRouter();
  const { savedProductIds, openProductDetail, toggleSaveProduct, openSellerProfile, addToCart } =
    useMarketplaceShell();

  if (products.length === 0) return null;

  return (
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4">
      {products.map((item) => (
        <MarketplaceProductCard
          key={item.id}
          product={item}
          isSaved={savedProductIds.includes(item.id)}
          onOpenDetail={openProductDetail}
          onToggleSave={toggleSaveProduct}
          onOpenSeller={openSellerProfile}
          onAddToCart={addToCart}
          productHref={`/product/${getProductSlug(item)}`}
          sellerHref={`/store/${encodeURIComponent(item.sellerSlug)}`}
          onNavigateHref={(href) => router.push(href)}
        />
      ))}
    </div>
  );
};
