import React, { useState } from 'react';
import { Handshake, MessageSquare, PackageCheck, ShoppingBag } from 'lucide-react';

interface BuyingStep {
  number: string;
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  fallbackIcon: React.FC<{ className?: string }>;
}

const BUYING_STEPS: BuyingStep[] = [
  {
    number: 'Step 1',
    title: 'Find & Order',
    description:
      'Explore products from PNG businesses, add your favourites to your cart and place your order through KinaMall.',
    imageUrl: '/src/assets/images/how_buying_find_order_1797084316860.jpg',
    imageAlt: 'Smartphone displaying an online marketplace alongside a KinaMall shopping bag',
    fallbackIcon: ShoppingBag,
  },
  {
    number: 'Step 2',
    title: 'Connect & Pay',
    description:
      'Connect directly with the seller to confirm your order and arrange payment using an agreed payment method.',
    imageUrl: '/src/assets/images/how_buying_connect_pay_1797084316264.jpg',
    imageAlt: 'Buyer and seller communicating via smartphone to confirm order and payment',
    fallbackIcon: MessageSquare,
  },
  {
    number: 'Step 3',
    title: 'Arrange Delivery',
    description:
      'Coordinate delivery or collection directly with the seller and receive your purchase.',
    imageUrl: '/src/assets/images/how_buying_arrange_delivery_1797084316664.jpg',
    imageAlt: 'Local business seller handing a sealed parcel package directly to a customer',
    fallbackIcon: PackageCheck,
  },
];

export const HowBuyingWorksSection: React.FC = () => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <section
      aria-labelledby="how-buying-heading"
      className="mx-auto max-w-7xl px-4 pb-10 pt-2 md:px-6 md:pb-12"
    >
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm md:p-8">
        <div className="max-w-2xl">
          <h2
            id="how-buying-heading"
            className="text-lg font-bold tracking-tight text-slate-900 md:text-2xl"
            style={{ fontFamily: '"Plus Jakarta Sans", sans-serif', textWrap: 'balance' }}
          >
            How Buying on KinaMall Works
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 md:text-sm">
            Shopping made simple. Discover products, connect with sellers, and arrange payment and
            delivery directly.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {BUYING_STEPS.map((step) => {
            const FallbackIcon = step.fallbackIcon;
            const hasFailed = Boolean(failedImages[step.number]);

            return (
              <article
                key={step.number}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="aspect-[4/3] w-full overflow-hidden border-b border-slate-100 bg-[#F8FAFC]">
                  {!hasFailed ? (
                    <img
                      src={step.imageUrl}
                      alt={step.imageAlt}
                      width={1200}
                      height={896}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      decoding="async"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [step.number]: true }))
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-slate-900 text-white">
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#B91C2B]">
                        <FallbackIcon className="h-6 w-6 text-white" aria-hidden="true" />
                      </span>
                      <span className="text-xs font-semibold">{step.title}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <span className="text-xs font-semibold text-[#B91C2B]">{step.number}</span>
                  <h3
                    className="mt-1 text-base font-bold tracking-tight text-slate-900"
                    style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                  >
                    {step.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 md:text-[13px]">
                    {step.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>

        {/* Direct Transaction Model Statement */}
        <div className="mt-6 flex flex-col gap-4 rounded-2xl bg-slate-900 p-5 text-white sm:flex-row sm:items-center md:p-6">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#B91C2B] text-white">
            <Handshake className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3
              className="text-sm font-bold tracking-tight text-white md:text-base"
              style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
            >
              Direct Transactions. Local Connections.
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-200 md:text-[13px]">
              Payments and delivery arrangements are handled directly between buyers and sellers.
              KinaMall provides the marketplace and checkout experience that brings them together.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
