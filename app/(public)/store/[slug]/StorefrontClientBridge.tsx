'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { CartCheckoutDrawer } from '../../../../src/components/CartCheckoutDrawer.tsx';
import { StorefrontRenderer } from '../../../../src/components/StorefrontRenderer.tsx';
import type { CartItem, Product, SellerTenant } from '../../../../src/types/storefront.ts';

const CART_STORAGE_KEY = 'kinamall_shared_cart_v1';

interface StorefrontClientBridgeProps {
  tenant: SellerTenant;
  products: Product[];
  freeDeliveryThresholdPgk: number;
}

export const StorefrontClientBridge: React.FC<StorefrontClientBridgeProps> = ({
  tenant,
  products,
  freeDeliveryThresholdPgk,
}) => {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        setCart(JSON.parse(saved) as CartItem[]);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: Math.min(product.stock || 99, item.quantity + 1) }
            : item
        );
      }
      return [...prev, { productId: product.id, sellerId: product.sellerId, quantity: 1 }];
    });
    setCartOpen(true);
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="border-b border-slate-200 bg-slate-950 px-4 py-2 text-xs text-slate-200">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-red-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to KinaMall</span>
          </Link>
          <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">
            SSR /store/{tenant.slug} · {tenant.slug}.kinamall.com
          </span>
        </div>
      </div>

      <StorefrontRenderer
        tenant={tenant}
        config={tenant.publishedConfig}
        products={products}
        cartCount={cartCount}
        onAddToCart={handleAddToCart}
        onOpenCart={() => setCartOpen(true)}
      />

      <CartCheckoutDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        products={products}
        currentUser={null}
        authToken={null}
        freeDeliveryThresholdPgk={freeDeliveryThresholdPgk}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onOrderPlaced={() => {}}
      />
    </div>
  );
};
