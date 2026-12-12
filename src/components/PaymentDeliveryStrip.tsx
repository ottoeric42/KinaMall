import React from 'react';
import { ArrowLeftRight, Banknote, Landmark, Smartphone } from 'lucide-react';

const WhatsAppLogo: React.FC<{ className?: string }> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="16" cy="16" r="15" fill="#25D366" />
    <path
      d="M16.002 7.5C11.314 7.5 7.5 11.31 7.5 15.995c0 1.62.458 3.197 1.325 4.56L7.96 23.7l3.23-.846A8.46 8.46 0 0 0 16.002 24.49c4.687 0 8.498-3.81 8.498-8.495S20.69 7.5 16.002 7.5Zm4.948 11.883c-.21.588-1.224 1.123-1.694 1.192-.432.064-.978.09-1.58-.1-.366-.115-.836-.27-1.438-.53-2.53-1.093-4.183-3.647-4.31-3.816-.126-.17-1.028-1.367-1.028-2.608 0-1.242.65-1.852.88-2.104.231-.252.504-.315.672-.315.168 0 .336.002.483.009.155.007.363-.059.568.433.21.504.714 1.743.777 1.87.063.126.105.273.021.441-.084.168-.126.273-.252.42-.126.147-.265.329-.378.441-.126.126-.257.263-.11.515.147.252.653 1.077 1.402 1.744.963.858 1.775 1.124 2.027 1.25.252.126.399.105.546-.063.147-.168.63-.735.798-.987.168-.252.336-.21.567-.126.231.084 1.47.693 1.722.819.252.126.42.189.483.294.063.105.063.609-.147 1.197Z"
      fill="#FFFFFF"
    />
  </svg>
);

const VisaLogo: React.FC<{ className?: string }> = ({ className = 'h-4 w-auto' }) => (
  <svg
    viewBox="0 0 64 22"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M27.32 1.74 21.86 19.26h-4.38L22.94 1.74h4.38ZM45.45 13.06c.02-4.63-6.4-4.89-6.36-6.96.02-.63.61-1.3 1.92-1.47.65-.09 2.44-.15 4.47.78l.8-3.71A12.16 12.16 0 0 0 42.06.96c-4.14 0-7.05 2.2-7.08 5.35-.03 2.33 2.08 3.63 3.66 4.4 1.63.79 2.18 1.3 2.17 2.01-.01 1.08-1.3 1.56-2.51 1.58-2.1.03-3.32-.57-4.29-1.02l-.76 3.54c.98.45 2.78.84 4.65.86 4.4 0 7.28-2.17 7.3-5.62h.25ZM56.28 19.26h3.88L56.78 1.74h-3.58c-.81 0-1.49.47-1.79 1.19l-6.31 16.33h4.39l.88-2.42h5.37l.54 2.42Zm-4.68-5.73 2.2-6.07 1.27 6.07h-3.47ZM20.09 1.74l-3.44 11.95-.37-1.88C15.64 9.65 13.66 7.3 11.43 6.13l3.92 13.12h4.42L26.55 1.74h-6.46Z"
      fill="#1A1F71"
    />
    <path
      d="M11.67 1.74H4.62L4.55 2.1c5.48 1.4 9.1 4.78 10.61 8.85l-1.53-7.77c-.26-1.06-1.02-1.4-1.96-1.44Z"
      fill="#F7B600"
    />
  </svg>
);

const PaymentOptionsSequence: React.FC<{ hiddenFromScreenReaders?: boolean }> = ({
  hiddenFromScreenReaders = false,
}) => (
  <div
    aria-hidden={hiddenFromScreenReaders || undefined}
    className={`flex shrink-0 items-center ${hiddenFromScreenReaders ? 'payment-marquee-duplicate' : ''}`}
  >
    {/* 1. WhatsApp Checkout & Delivery */}
    <div className="flex shrink-0 items-center gap-2.5 px-5">
      <WhatsAppLogo className="h-5 w-5 shrink-0" />
      <span className="whitespace-nowrap text-xs font-semibold text-slate-800">
        WhatsApp Checkout &amp; Delivery
      </span>
    </div>

    <span aria-hidden="true" className="h-4 w-px shrink-0 bg-slate-200" />

    {/* 2. Visa */}
    <div className="flex shrink-0 items-center gap-2 px-5">
      <span className="inline-flex items-center rounded border border-slate-200 bg-white px-2 py-0.5 shadow-2xs">
        <VisaLogo className="h-3.5 w-auto" />
      </span>
      <span className="whitespace-nowrap text-xs font-semibold text-slate-800">Visa</span>
    </div>

    <span aria-hidden="true" className="h-4 w-px shrink-0 bg-slate-200" />

    {/* 3. Mobile & Internet Transfer */}
    <div className="flex shrink-0 items-center gap-2 px-5">
      <ArrowLeftRight className="h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
      <span className="whitespace-nowrap text-xs font-semibold text-slate-800">
        Mobile &amp; Internet Transfer
      </span>
    </div>

    <span aria-hidden="true" className="h-4 w-px shrink-0 bg-slate-200" />

    {/* 4. Bank & ATM Deposit */}
    <div className="flex shrink-0 items-center gap-2 px-5">
      <Landmark className="h-4 w-4 shrink-0 text-slate-700" aria-hidden="true" />
      <span className="whitespace-nowrap text-xs font-semibold text-slate-800">
        Bank &amp; ATM Deposit
      </span>
    </div>

    <span aria-hidden="true" className="h-4 w-px shrink-0 bg-slate-200" />

    {/* 5. Mobile Money */}
    <div className="flex shrink-0 items-center gap-2 px-5">
      <Smartphone className="h-4 w-4 shrink-0 text-[#B91C2B]" aria-hidden="true" />
      <span className="whitespace-nowrap text-xs font-semibold text-slate-800">Mobile Money</span>
    </div>

    <span aria-hidden="true" className="h-4 w-px shrink-0 bg-slate-200" />

    {/* 6. Cash on Delivery */}
    <div className="flex shrink-0 items-center gap-2 px-5">
      <Banknote className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
      <span className="whitespace-nowrap text-xs font-semibold text-slate-800">
        Cash on Delivery
      </span>
    </div>

    <span aria-hidden="true" className="h-4 w-px shrink-0 bg-slate-200" />
  </div>
);

export const PaymentDeliveryStrip: React.FC = () => {
  return (
    <section
      aria-labelledby="payment-delivery-heading"
      className="mx-auto max-w-7xl px-4 pb-8 md:px-6"
    >
      <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 px-5 py-4 md:px-7 md:py-5">
        <div className="flex flex-col gap-1 border-b border-slate-200/80 pb-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <h2
            id="payment-delivery-heading"
            className="text-sm font-bold tracking-tight text-slate-900"
            style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
          >
            Payment &amp; Delivery Options
          </h2>
          <p className="text-[11px] leading-snug text-slate-500">
            Arranged directly between buyer and seller. Visa acceptance depends on each seller&apos;s
            payment setup.
          </p>
        </div>

        <div className="payment-marquee-viewport relative mt-3.5 w-full overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-slate-50 to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-slate-50 to-transparent"
          />

          <div className="payment-marquee-track flex w-max items-center py-0.5">
            <PaymentOptionsSequence />
            <PaymentOptionsSequence hiddenFromScreenReaders />
          </div>
        </div>
      </div>
    </section>
  );
};
