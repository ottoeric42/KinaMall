'use client';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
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
import type { Product, SellerTenant } from '../../../src/types/storefront.ts';
import {
  MarketplaceShellProvider,
  useMarketplaceShell,
} from './MarketplaceContext.tsx';

function resolveActiveTab(pathname: string | null): MarketplaceSectionTab {
  const path = (pathname || '/').toLowerCase();
  if (path === '/' || path === '') return 'home';
  if (path.startsWith('/search') || path.startsWith('/products')) return 'search';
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

interface ShellChromeProps {
  freeDeliveryThresholdPgk: number;
  children: React.ReactNode;
}

const ShellChrome: React.FC<ShellChromeProps> = ({ freeDeliveryThresholdPgk, children }) => {
  const pathname = usePathname();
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
    openProductDetail,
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
          openProductDetail(product);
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
