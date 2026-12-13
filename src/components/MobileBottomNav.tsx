import React from 'react';
import { Home, Search, ShoppingCart, Store, User } from 'lucide-react';
import type { MarketplaceSectionTab } from './MarketplaceHeader.tsx';

interface MobileBottomNavProps {
  activeTab: MarketplaceSectionTab;
  cartCount: number;
  onNavigate: (tab: MarketplaceSectionTab) => void;
  onOpenCart: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  cartCount,
  onNavigate,
  onOpenCart,
}) => {
  return (
    <nav
      aria-label="Mobile primary navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
    >
      <div className="grid h-14 grid-cols-5 items-center">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`flex h-full flex-col items-center justify-center gap-0.5 px-0.5 cursor-pointer ${
            activeTab === 'home' ? 'text-[#B91C2B]' : 'text-slate-600'
          }`}
        >
          <Home className="h-5 w-5" aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight text-center">Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('search')}
          className={`flex h-full flex-col items-center justify-center gap-0.5 px-0.5 cursor-pointer ${
            activeTab === 'search' ? 'text-[#B91C2B]' : 'text-slate-600'
          }`}
        >
          <Search className="h-5 w-5" aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight text-center">Find Products</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stores')}
          className={`flex h-full flex-col items-center justify-center gap-0.5 px-0.5 cursor-pointer ${
            activeTab === 'stores' ? 'text-[#B91C2B]' : 'text-slate-600'
          }`}
        >
          <Store className="h-5 w-5" aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight text-center">Visit Stores</span>
        </button>

        <button
          type="button"
          onClick={onOpenCart}
          className="relative flex h-full flex-col items-center justify-center gap-0.5 px-0.5 text-slate-600 cursor-pointer"
        >
          <div className="relative">
            <ShoppingCart className="h-5 w-5" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="tabular-nums absolute -right-2 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B91C2B] px-1 text-[10px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-medium leading-tight text-center">Checkout</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('account')}
          className={`flex h-full flex-col items-center justify-center gap-0.5 px-0.5 cursor-pointer ${
            activeTab === 'account' ||
            activeTab === 'edit-profile' ||
            activeTab === 'seller' ||
            activeTab === 'store-setup' ||
            activeTab === 'builder' ||
            activeTab === 'admin'
              ? 'text-[#B91C2B]'
              : 'text-slate-600'
          }`}
        >
          <User className="h-5 w-5" aria-hidden="true" />
          <span className="text-[10px] font-medium leading-tight text-center">Account</span>
        </button>
      </div>
    </nav>
  );
};
