'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CartCheckoutDrawer } from '../../../src/components/CartCheckoutDrawer.tsx';
import {
  MarketplaceHeader,
  type MarketplaceSectionTab,
} from '../../../src/components/MarketplaceHeader.tsx';
import {
  MarketplaceProductModal,
  MarketplaceSellerProfileModal,
} from '../../../src/components/MarketplaceModals.tsx';
import { MobileBottomNav } from '../../../src/components/MobileBottomNav.tsx';
import { OfflineIndicator } from '../../../src/components/OfflineIndicator.tsx';
import { getProductSlug } from '../../../src/lib/slugs.ts';
import type { Product, SellerTenant } from '../../../src/types/storefront.ts';
import {
  MarketplaceShellProvider,
  useMarketplaceShell,
} from './MarketplaceContext.tsx';

function resolveActiveTab(pathname: string | null): MarketplaceSectionTab {
  const path = (pathname || '/').toLowerCase();
  if (path === '/' || path === '') return 'home';
  if (
    path.startsWith('/search') ||
    path.startsWith('/products') ||
    path.startsWith('/product/') ||
    path.startsWith('/categories') ||
    path.startsWith('/category/')
  ) {
    return 'search';
  }
  if (path.startsWith('/stores')) return 'stores';
  if (path.startsWith('/seller/store-setup')) return 'store-setup';
  if (path.startsWith('/seller')) return 'seller';
  if (path.startsWith('/builder')) return 'builder';
  if (path.startsWith('/admin')) return 'admin';
  if (path.startsWith('/account/edit')) return 'edit-profile';
  if (path.startsWith('/account') || path.startsWith('/login') || path.startsWith('/register')) {
    return 'account';
  }
  return 'home';
}

const SearchQuerySync: React.FC<{
  onSync: (q: string) => void;
}> = ({ onSync }) => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQ = searchParams?.get('q') ?? '';

  useEffect(() => {
    if (pathname?.startsWith('/products') || pathname?.startsWith('/category/') || pathname?.startsWith('/search')) {
      onSync(urlQ);
    } else if (pathname === '/') {
      onSync('');
    }
  }, [pathname, urlQ, onSync]);

  return null;
};

interface ShellChromeProps {
  freeDeliveryThresholdPgk: number;
  children: React.ReactNode;
}

const ShellChrome: React.FC<ShellChromeProps> = ({ freeDeliveryThresholdPgk, children }) => {
  const pathname = usePathname();
  const router = useRouter();
  const activeTab = resolveActiveTab(pathname);
  const [searchQuery, setSearchQuery] = useState('');

  const {
    products,
    cart,
    cartCount,
    cartOpen,
    openCart,
    closeCart,
    currentUser,
    authToken,
    savedProductIds,
    focusedProduct,
    selectedSellerProfile,
    closeProductDetail,
    closeSellerProfile,
    addToCart,
    updateCartQty,
    removeCartItem,
    clearCart,
    handleOrderPlaced,
    toggleSaveProduct,
    navigateTab,
    navigateAuth,
    setupStore,
    visitStorefront,
  } = useMarketplaceShell();

  return (
    <div className="min-h-screen bg-white">
      <Suspense fallback={null}>
        <SearchQuerySync onSync={setSearchQuery} />
      </Suspense>

      <MarketplaceHeader
        activeTab={activeTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={(typeFilter) => {
          navigateTab('search', {
            searchQuery,
            searchType: typeFilter ?? 'all',
          });
        }}
        onSelectSearchSuggestion={(suggestion) => {
          setSearchQuery(suggestion);
          navigateTab('search', {
            searchQuery: suggestion,
            searchType: 'all',
          });
        }}
        onSelectSearchProduct={(product) => {
          router.push(`/product/${getProductSlug(product)}`);
        }}
        onVisitStorefront={visitStorefront}
        cartCount={cartCount}
        onOpenCart={openCart}
        onNavigate={(tab) => navigateTab(tab)}
        onNavigateAuth={navigateAuth}
        onSetupStore={setupStore}
        currentUser={currentUser}
      />

      <main>{children}</main>

      <MobileBottomNav
        activeTab={activeTab}
        cartCount={cartCount}
        onNavigate={(tab) => navigateTab(tab)}
        onOpenCart={openCart}
      />

      <MarketplaceProductModal
        product={focusedProduct}
        isSaved={focusedProduct ? savedProductIds.includes(focusedProduct.id) : false}
        onClose={closeProductDetail}
        onVisitStorefront={visitStorefront}
        onToggleSaveProduct={toggleSaveProduct}
        onAddToCart={addToCart}
      />

      <MarketplaceSellerProfileModal
        seller={selectedSellerProfile}
        onClose={closeSellerProfile}
        onVisitStorefront={visitStorefront}
      />

      <CartCheckoutDrawer
        isOpen={cartOpen}
        onClose={closeCart}
        cart={cart}
        products={products}
        currentUser={currentUser}
        authToken={authToken}
        freeDeliveryThresholdPgk={freeDeliveryThresholdPgk}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onClearCart={clearCart}
        onOrderPlaced={handleOrderPlaced}
      />

      <OfflineIndicator />
    </div>
  );
};

interface PublicMarketplaceShellProps {
  initialTenants: SellerTenant[];
  initialProducts: Product[];
  freeDeliveryThresholdPgk: number;
  children: React.ReactNode;
}

export const PublicMarketplaceShell: React.FC<PublicMarketplaceShellProps> = ({
  initialTenants,
  initialProducts,
  freeDeliveryThresholdPgk,
  children,
}) => {
  return (
    <MarketplaceShellProvider
      initialTenants={initialTenants}
      initialProducts={initialProducts}
    >
      <ShellChrome freeDeliveryThresholdPgk={freeDeliveryThresholdPgk}>
        {children}
      </ShellChrome>
    </MarketplaceShellProvider>
  );
};
