import React from 'react';
import { Home, Search, ShoppingCart, Store, User, UserPlus } from 'lucide-react';
import type { PublicUser } from '../types/storefront.ts';

export type MarketplaceSectionTab =
  | 'home'
  | 'search'
  | 'stores'
  | 'account'
  | 'seller'
  | 'builder'
  | 'admin';

interface MarketplaceHeaderProps {
  activeTab: MarketplaceSectionTab;
  authMode?: 'login' | 'register';
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  cartCount: number;
  onOpenCart: () => void;
  onNavigate: (tab: MarketplaceSectionTab) => void;
  onNavigateAuth?: (mode: 'login' | 'register') => void;
  currentUser: PublicUser | null;
}

export const MarketplaceHeader: React.FC<MarketplaceHeaderProps> = ({
  activeTab,
  authMode = 'login',
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  cartCount,
  onOpenCart,
  onNavigate,
  onNavigateAuth,
  currentUser,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
  };

  const handleAuthNav = (mode: 'login' | 'register') => {
    if (onNavigateAuth) {
      onNavigateAuth(mode);
    } else {
      onNavigate('account');
    }
  };

  const accountLabel = currentUser ? currentUser.fullName.split(' ')[0] : 'Log in';

  return (
    <header className="sticky top-0 z-40 bg-[#B91C2B] text-white shadow-sm">
      <div className="mx-auto max-w-7xl px-4 py-2.5 md:px-6 md:py-3">
        {/* Top Row: Brand Wordmark + Prominent White Search (desktop/tablet) + Navigation */}
        <div className="flex items-center justify-between gap-2 md:gap-4">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/133f538b-e12b-4b2c-92de-dc3bdbe7d20c_d52d9f98.png"
              alt="KinaMall official logo"
              className="h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 shrink-0 rounded-lg object-contain"
            />
            <span className="flex flex-col">
              <span
                className="text-lg font-bold tracking-tight text-white sm:text-xl md:text-2xl leading-none"
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              >
                KinaMall
              </span>
              <span className="mt-0.5 text-[10px] font-medium tracking-wide text-red-100 md:text-[11px]">
                Buy • Sell • Support PNG
              </span>
            </span>
          </button>

          {/* Prominent White Search Bar inside Red Header (Desktop/Tablet) */}
          <form onSubmit={handleSubmit} className="hidden flex-1 min-w-[160px] max-w-xl md:flex">
            <div className="flex w-full items-center overflow-hidden rounded-lg bg-white text-slate-900 shadow-xs">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search products, stores, or categories across PNG..."
                aria-label="Search KinaMall marketplace"
                className="w-full px-4 py-2 text-sm text-slate-900 placeholder:text-slate-500 outline-none"
              />
              <button
                type="submit"
                aria-label="Submit search"
                className="flex h-10 items-center justify-center bg-slate-900 px-4 text-white transition-colors hover:bg-slate-800 cursor-pointer"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* PC Top Locked Navigator (with vector graphics matching mobile icon + description) */}
          <nav aria-label="Desktop primary navigation" className="hidden lg:flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'home'
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">Home</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('search')}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'search'
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">Find Products</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('stores')}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'stores'
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Store className="h-4 w-4" aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">Visit Stores</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`My Cart with ${cartCount} items`}
              className="relative flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 text-red-100 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <div className="relative">
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
                {cartCount > 0 && (
                  <span className="tabular-nums absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-[#B91C2B]">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-medium leading-none">My Cart</span>
            </button>

            <button
              type="button"
              onClick={() => handleAuthNav('register')}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'account' && authMode === 'register' && !currentUser
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span className="text-[11px] font-medium leading-none">Create Account</span>
            </button>

            <button
              type="button"
              onClick={() => handleAuthNav('login')}
              aria-label={currentUser ? `Signed in as ${currentUser.fullName}` : 'Log in'}
              className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'account' && (authMode !== 'register' || Boolean(currentUser))
                  ? 'bg-white/20 text-white'
                  : 'text-red-100 hover:bg-white/10 hover:text-white'
              }`}
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span className="max-w-[84px] truncate text-[11px] font-medium leading-none">
                {accountLabel}
              </span>
            </button>
          </nav>

          {/* Mobile & Tablet Top Locked Navigator Actions: My Cart, Create Account, Log in */}
          <div className="flex items-center gap-1 sm:gap-1.5 lg:hidden shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`My Cart with ${cartCount} items`}
              className="relative flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-white transition-colors hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <div className="relative">
                <ShoppingCart className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                {cartCount > 0 && (
                  <span className="tabular-nums absolute -right-2 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-[#B91C2B]">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium leading-none">My Cart</span>
            </button>

            <button
              type="button"
              onClick={() => handleAuthNav('register')}
              aria-label="Create Account"
              className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'account' && authMode === 'register' && !currentUser
                  ? 'bg-white/20 text-white'
                  : 'text-white hover:bg-white/15'
              }`}
            >
              <UserPlus className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              <span className="text-[10px] font-medium leading-none">Create Account</span>
            </button>

            <button
              type="button"
              onClick={() => handleAuthNav('login')}
              aria-label={currentUser ? `Signed in as ${currentUser.fullName}` : 'Log in'}
              className={`flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'account' && (authMode !== 'register' || Boolean(currentUser))
                  ? 'bg-white/20 text-white'
                  : 'text-white hover:bg-white/15'
              }`}
            >
              <User className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              <span className="max-w-[68px] truncate text-[10px] font-medium leading-none">
                {accountLabel}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Prominent White Search Bar inside Red Header */}
        <form onSubmit={handleSubmit} className="mt-2 md:hidden">
          <div className="flex w-full items-center overflow-hidden rounded-lg bg-white text-slate-900">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search KinaMall PNG..."
              aria-label="Search KinaMall marketplace"
              className="w-full px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 outline-none"
            />
            <button
              type="submit"
              aria-label="Submit search"
              className="flex h-9 items-center justify-center px-3 text-[#B91C2B] cursor-pointer"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </header>
  );
};
