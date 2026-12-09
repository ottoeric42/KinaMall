import React from 'react';
import { Search, ShoppingCart, User } from 'lucide-react';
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
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  cartCount: number;
  onOpenCart: () => void;
  onNavigate: (tab: MarketplaceSectionTab) => void;
  currentUser: PublicUser | null;
}

export const MarketplaceHeader: React.FC<MarketplaceHeaderProps> = ({
  activeTab,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  cartCount,
  onOpenCart,
  onNavigate,
  currentUser,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
  };

  return (
    <header className="sticky top-0 z-40 bg-[#B91C2B] text-white shadow-sm">
      <div className="mx-auto max-w-7xl px-4 py-2.5 md:px-6 md:py-3">
        {/* Top Row: Brand Wordmark + Prominent White Search (desktop) + Cart & Account */}
        <div className="flex items-center justify-between gap-4 md:gap-6">
          {/* Brand Lockup */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex flex-col text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span
              className="text-xl font-bold tracking-tight text-white md:text-2xl leading-none"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              KinaMall
            </span>
            <span className="mt-0.5 text-[10px] font-medium tracking-wide text-red-100 md:text-[11px]">
              Buy • Sell • Support PNG
            </span>
          </button>

          {/* Prominent White Search Bar inside Red Header (Desktop/Tablet) */}
          <form onSubmit={handleSubmit} className="hidden flex-1 max-w-2xl md:flex">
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

          {/* Desktop Navigation + Cart & Account Icons */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <nav className="hidden lg:flex items-center gap-1 mr-2 text-xs font-medium">
              {(
                [
                  ['home', 'Home'],
                  ['stores', 'Stores'],
                  ['seller', 'Seller Hub'],
                  ['builder', 'Store Builder'],
                  ['admin', 'Admin'],
                ] as Array<[MarketplaceSectionTab, string]>
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => onNavigate(tab)}
                  className={`rounded-md px-2.5 py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab
                      ? 'bg-white/20 text-white'
                      : 'text-red-100 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </nav>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping cart with ${cartCount} items`}
              className="relative inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-white transition-colors hover:bg-white/15 cursor-pointer"
            >
              <ShoppingCart className="h-5 w-5" aria-hidden="true" />
              <span className="hidden sm:inline text-xs font-medium">Cart</span>
              {cartCount > 0 && (
                <span className="tabular-nums inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white px-1 text-[11px] font-bold text-[#B91C2B]">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('account')}
              aria-label="Customer account"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-white transition-colors hover:bg-white/15 cursor-pointer"
            >
              <User className="h-5 w-5" aria-hidden="true" />
              <span className="hidden sm:inline text-xs font-medium max-w-[96px] truncate">
                {currentUser ? currentUser.fullName.split(' ')[0] : 'Account'}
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
