import React, { useState } from 'react';
import { Headphones, Package, ShoppingBag, Shirt, Sprout } from 'lucide-react';
import { normalizePublicAssetUrl } from '../lib/storeVisuals.ts';
import type { Product } from '../types/storefront.ts';

interface ProductVisualProps {
  product: Product;
  className?: string;
  isDarkSurface?: boolean;
  priority?: boolean;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  product,
  className = '',
  isDarkSurface = false,
  priority = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedImageUrl = normalizePublicAssetUrl(product.imageUrl);

  if (resolvedImageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <img
          src={resolvedImageUrl}
          alt={product.title}
          width={800}
          height={600}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const bgTone = isDarkSurface ? '#182235' : '#F4F4F5';
  const strokeTone = isDarkSurface ? '#94A3B8' : '#52525B';

  const Icon =
    product.visualVariant === 'audio'
      ? Headphones
      : product.visualVariant === 'fashion' || product.visualVariant === 'leather'
        ? Shirt
        : product.visualVariant === 'pantry'
          ? Sprout
          : product.visualVariant === 'ceramic'
            ? Package
            : ShoppingBag;

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden p-6 ${className}`}
      style={{
        background: `radial-gradient(circle at 30% 25%, ${product.accentHex}18, ${bgTone} 72%)`,
      }}
    >
      <svg
        viewBox="0 0 160 110"
        className="h-24 w-32 opacity-85"
        aria-hidden="true"
      >
        <rect
          x="18"
          y="16"
          width="124"
          height="78"
          rx="10"
          fill="none"
          stroke={strokeTone}
          strokeOpacity="0.25"
          strokeWidth="1.5"
        />
        <circle
          cx="80"
          cy="55"
          r="26"
          fill={product.accentHex}
          fillOpacity="0.12"
          stroke={product.accentHex}
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
      </svg>
      <Icon
        className="absolute h-8 w-8"
        style={{ color: product.accentHex }}
        aria-hidden="true"
      />
      <span
        className="mt-1 font-mono text-[11px] tracking-wider opacity-70"
        style={{ color: isDarkSurface ? '#CBD5E1' : '#52525B' }}
      >
        {product.sku}
      </span>
    </div>
  );
};
