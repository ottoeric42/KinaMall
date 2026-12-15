import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatKina } from '../config/themes.ts';
import type { CartItem, Order, Product, PublicUser } from '../types/storefront.ts';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: Product[];
  currentUser: PublicUser | null;
  authToken: string | null;
  freeDeliveryThresholdPgk: number;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onOrderPlaced: (order: Order) => void;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  isOpen,
  onClose,
  cart,
  products,
  currentUser,
  authToken,
  freeDeliveryThresholdPgk,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderPlaced,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'receipt'>('cart');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Port Moresby');
  const [postalCode, setPostalCode] = useState('121');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'mobile_money' | 'cod'>('mobile_money');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (currentUser) {
      setFullName((prev) => prev || currentUser.fullName);
      setEmail((prev) => prev || currentUser.email);
      setPhone((prev) => prev || currentUser.phone);
      setAddress((prev) => prev || currentUser.defaultAddress.address);
      setCity((prev) => prev || currentUser.defaultAddress.city || 'Port Moresby');
      setPostalCode((prev) => prev || currentUser.defaultAddress.postalCode || '121');
    }
  }, [currentUser]);

  const detailedItems = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        return product ? { ...item, product } : null;
      })
      .filter((x): x is { productId: string; quantity: number; product: Product } => x !== null);
  }, [cart, products]);

  const sellerGroups = useMemo(() => {
    const map = new Map<
      string,
      { sellerName: string; sellerSlug: string; subtotal: number; items: typeof detailedItems }
    >();
    for (const entry of detailedItems) {
      const existing = map.get(entry.product.sellerId);
      const lineTotal = entry.product.price * entry.quantity;
      if (existing) {
        existing.subtotal += lineTotal;
        existing.items.push(entry);
      } else {
        map.set(entry.product.sellerId, {
          sellerName: entry.product.sellerName,
          sellerSlug: entry.product.sellerSlug,
          subtotal: lineTotal,
          items: [entry],
        });
      }
    }
    return Array.from(map.values());
  }, [detailedItems]);

  const subtotal = detailedItems.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

  if (!isOpen) return null;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          customer: {
            fullName,
            email,
            phone,
            address,
            city,
            postalCode,
            paymentMethod,
          },
          items: detailedItems.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to place order.');
      setConfirmedOrder(data.order);
      onOrderPlaced(data.order);
      onClearCart();
      setStep('receipt');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setStep('cart');
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50"
      role="dialog"
      aria-modal="true"
      aria-label="KinaMall Unified Shopping Cart"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#B91C2B]" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              {step === 'cart'
                ? 'KinaMall Shopping Cart'
                : step === 'checkout'
                  ? 'Unified PNG Checkout'
                  : 'Order Confirmed'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close shopping cart"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {step === 'receipt' && confirmedOrder ? (
            <div className="space-y-5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="flex items-center gap-2 text-emerald-800">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span className="text-sm font-semibold">
                    Order #{confirmedOrder.orderNumber} Confirmed — {confirmedOrder.status}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-emerald-900">
                  Receipt sent to {confirmedOrder.customer.email}. Sellers have received their fulfillment queues.
                </p>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold text-slate-900">Seller Breakdown</p>
                {confirmedOrder.sellerSubtotals.map((sub) => (
                  <div
                    key={sub.sellerId}
                    className="flex items-center justify-between text-xs text-slate-700"
                  >
                    <span>
                      {sub.sellerName} ({sub.sellerSlug}.kinamall.com)
                    </span>
                    <span className="tabular-nums font-medium">{formatKina(sub.subtotal)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-sm font-semibold">
                  <span>
                    Total (
                    {confirmedOrder.customer.paymentMethod === 'cod'
                      ? 'Cash on Delivery'
                      : confirmedOrder.customer.paymentMethod === 'mobile_money'
                        ? 'Mobile Money'
                        : 'Card'}
                    )
                  </span>
                  <span className="tabular-nums">{formatKina(confirmedOrder.totalAmount)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={resetAndClose}
                className="w-full rounded-lg bg-[#B91C2B] py-2.5 text-sm font-medium text-white hover:bg-[#991522] cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : detailedItems.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-900">Your cart is empty</p>
              <p className="mt-1 text-xs text-slate-500">
                Add products from the KinaMall marketplace or any independent seller storefront.
              </p>
            </div>
          ) : step === 'cart' ? (
            <div className="space-y-5">
              {sellerGroups.map((group) => (
                <div key={group.sellerSlug} className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-semibold text-slate-900">{group.sellerName}</span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {group.sellerSlug}.kinamall.com
                    </span>
                  </div>

                  {group.items.map(({ product, quantity }) => (
                    <div key={product.id} className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">{product.title}</p>
                        <p className="tabular-nums text-xs text-slate-500">
                          {formatKina(product.price)} each
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <div className="inline-flex items-center rounded-lg border border-slate-200">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, -1)}
                              aria-label={`Decrease ${product.title}`}
                              className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="tabular-nums px-2.5 text-xs font-medium">{quantity}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(product.id, 1)}
                              aria-label={`Increase ${product.title}`}
                              className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(product.id)}
                            aria-label={`Remove ${product.title}`}
                            className="p-1.5 text-slate-400 hover:text-[#B91C2B] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <span className="tabular-nums text-sm font-semibold text-slate-900">
                        {formatKina(product.price * quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              {error && (
                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Grace Kila"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="grace@example.pg"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Phone (PNG)</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+675 7123 4490"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Delivery Address</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Section 44, Lot 12, Waigani"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Town / City</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Port Moresby"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Postal Code</label>
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="121"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Payment Method</label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('mobile_money')}
                    className={`rounded-lg border px-2 py-2 text-xs font-medium cursor-pointer ${
                      paymentMethod === 'mobile_money'
                        ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Mobile Money
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`rounded-lg border px-2 py-2 text-xs font-medium cursor-pointer ${
                      paymentMethod === 'card'
                        ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Card / Bank
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`rounded-lg border px-2 py-2 text-xs font-medium cursor-pointer ${
                      paymentMethod === 'cod'
                        ? 'border-[#B91C2B] bg-red-50 text-[#B91C2B]'
                        : 'border-slate-200 text-slate-700'
                    }`}
                  >
                    Cash Delivery
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {detailedItems.length > 0 && step !== 'receipt' && (
          <div className="border-t border-slate-200 bg-slate-50 p-6">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">
                Subtotal ({sellerGroups.length} {sellerGroups.length === 1 ? 'seller' : 'sellers'})
              </span>
              <span className="tabular-nums text-base font-semibold text-slate-900">
                {formatKina(subtotal)}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {subtotal >= freeDeliveryThresholdPgk
                ? 'Qualifies for free local Port Moresby & Lae delivery.'
                : `Add ${formatKina(freeDeliveryThresholdPgk - subtotal)} more for free local delivery.`}
            </p>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="mt-4 w-full rounded-lg bg-[#B91C2B] py-2.5 text-sm font-medium text-white hover:bg-[#991522] cursor-pointer"
              >
                Proceed to Checkout
              </button>
            ) : (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="flex-1 rounded-lg bg-[#B91C2B] py-2.5 text-sm font-medium text-white hover:bg-[#991522] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Placing Order...' : `Place Order (${formatKina(subtotal)})`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
