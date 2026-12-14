import React, { useEffect, useRef, useState } from 'react';
import type { SellerTenant } from '../types/storefront.ts';

interface StoreCarouselRowProps {
  stores: readonly SellerTenant[];
  direction?: 'left' | 'right';
  speedPxPerSec?: number;
  renderStoreCard: (tenant: SellerTenant) => React.ReactNode;
  ariaLabel: string;
}

function wrapOffset(offset: number, period: number): number {
  if (period <= 0) return 0;
  let mod = offset % period;
  if (mod > 0) mod -= period;
  if (mod <= -period) mod += period;
  return mod;
}

export const StoreCarouselRow: React.FC<StoreCarouselRowProps> = ({
  stores,
  direction = 'right',
  speedPxPerSec = 28,
  renderStoreCard,
  ariaLabel,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const copy0Ref = useRef<HTMLDivElement | null>(null);
  const copy1Ref = useRef<HTMLDivElement | null>(null);

  const offsetRef = useRef(0);
  const periodWidthRef = useRef(0);
  const initializedOffsetRef = useRef(false);
  const velocityRef = useRef(0);

  const isPointerDownRef = useRef(false);
  const isHoveringRef = useRef(false);
  const isFocusedRef = useRef(false);
  const wheelPauseUntilRef = useRef(0);
  const suppressClickUntilRef = useRef(0);

  const [repeatCount, setRepeatCount] = useState(3);
  const [isDraggingVisual, setIsDraggingVisual] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  // Track reduced-motion accessibility preference dynamically
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = () => setPrefersReducedMotion(mql.matches);
    handleChange();
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }
    mql.addListener(handleChange);
    return () => mql.removeListener(handleChange);
  }, []);

  const applyTransform = (x: number) => {
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${x}px, 0, 0)`;
    }
  };

  const measurePeriod = (): number => {
    const c0 = copy0Ref.current;
    const c1 = copy1Ref.current;
    if (!c0 || !c1) return 0;
    const period = c1.offsetLeft - c0.offsetLeft;
    if (period > 0) {
      periodWidthRef.current = period;
    }
    return periodWidthRef.current;
  };

  // Measure period width, ensure enough track copies to avoid gaps, and preserve wrapped offset
  useEffect(() => {
    const updateMeasurements = () => {
      const period = measurePeriod();
      const viewportWidth = viewportRef.current?.clientWidth ?? 0;

      if (period > 0) {
        if (viewportWidth > 0) {
          const neededCopies = Math.max(3, Math.min(14, Math.ceil(viewportWidth / period) + 2));
          setRepeatCount((prev) => (prev === neededCopies ? prev : neededCopies));
        }

        if (!initializedOffsetRef.current) {
          initializedOffsetRef.current = true;
          offsetRef.current = direction === 'right' ? -period * 0.5 : 0;
        } else {
          offsetRef.current = wrapOffset(offsetRef.current, period);
        }
        applyTransform(offsetRef.current);
      }
    };

    updateMeasurements();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && trackRef.current) {
      ro = new ResizeObserver(updateMeasurements);
      ro.observe(trackRef.current);
      if (viewportRef.current) {
        ro.observe(viewportRef.current);
      }
    }
    window.addEventListener('resize', updateMeasurements);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateMeasurements);
    };
  }, [direction, stores.length]);

  // Continuous animation loop via requestAnimationFrame
  useEffect(() => {
    if (prefersReducedMotion || stores.length === 0) {
      if (trackRef.current) {
        trackRef.current.style.transform = 'translate3d(0px, 0, 0)';
      }
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      let period = periodWidthRef.current;
      if (period <= 0) {
        period = measurePeriod();
        if (period > 0 && !initializedOffsetRef.current) {
          initializedOffsetRef.current = true;
          offsetRef.current = direction === 'right' ? -period * 0.5 : 0;
        }
      }

      const isPaused =
        isPointerDownRef.current ||
        isHoveringRef.current ||
        isFocusedRef.current ||
        now < wheelPauseUntilRef.current;

      if (period > 0 && !isPaused && dt > 0) {
        let next = offsetRef.current;

        if (Math.abs(velocityRef.current) > 2) {
          next += velocityRef.current * dt;
          velocityRef.current *= Math.pow(0.03, dt);
        } else {
          velocityRef.current = 0;
        }

        const dirSign = direction === 'left' ? -1 : 1;
        next += dirSign * speedPxPerSec * dt;
        offsetRef.current = wrapOffset(next, period);
        applyTransform(offsetRef.current);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [direction, speedPxPerSec, prefersReducedMotion, stores.length]);

  // Non-passive horizontal wheel / trackpad gesture handler
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || prefersReducedMotion) return;

    const handleWheel = (e: WheelEvent) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX === 0 || absX <= absY) return;

      e.preventDefault();
      const period = periodWidthRef.current || measurePeriod();
      if (period <= 0) return;

      wheelPauseUntilRef.current = performance.now() + 360;
      velocityRef.current = 0;
      offsetRef.current = wrapOffset(offsetRef.current - e.deltaX, period);
      applyTransform(offsetRef.current);
    };

    viewport.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      viewport.removeEventListener('wheel', handleWheel);
    };
  }, [prefersReducedMotion]);

  // Pointer drag/swipe handler (mouse + touch) without blocking vertical page scroll
  const activeDragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      activeDragCleanupRef.current?.();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    activeDragCleanupRef.current?.();

    isPointerDownRef.current = true;
    velocityRef.current = 0;

    const startX = e.clientX;
    const startY = e.clientY;
    const startOffset = offsetRef.current;
    let lastX = e.clientX;
    let lastTime = performance.now();
    let decidedDirection = false;
    let hasMovedHorizontally = false;

    const handleWindowMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (!decidedDirection) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        decidedDirection = true;
        if (Math.abs(dy) > Math.abs(dx)) {
          // Vertical scroll gesture: release horizontal lock so page scrolls naturally
          isPointerDownRef.current = false;
          setIsDraggingVisual(false);
          cleanup();
          return;
        }
        hasMovedHorizontally = true;
        setIsDraggingVisual(true);
      }

      if (!hasMovedHorizontally) return;

      const period = periodWidthRef.current || measurePeriod();
      if (period <= 0) return;

      const now = performance.now();
      const dtSec = Math.max(0.004, (now - lastTime) / 1000);
      const instantVx = (ev.clientX - lastX) / dtSec;
      velocityRef.current = Math.max(-1100, Math.min(1100, instantVx));

      offsetRef.current = wrapOffset(startOffset + dx, period);
      applyTransform(offsetRef.current);

      lastX = ev.clientX;
      lastTime = now;
    };

    const handleWindowEnd = () => {
      if (hasMovedHorizontally) {
        suppressClickUntilRef.current = performance.now() + 140;
      }
      isPointerDownRef.current = false;
      setIsDraggingVisual(false);
      cleanup();
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', handleWindowEnd);
      window.removeEventListener('pointercancel', handleWindowEnd);
      activeDragCleanupRef.current = null;
    };

    window.addEventListener('pointermove', handleWindowMove, { passive: true });
    window.addEventListener('pointerup', handleWindowEnd, { passive: true });
    window.addEventListener('pointercancel', handleWindowEnd, { passive: true });
    activeDragCleanupRef.current = cleanup;
  };

  if (stores.length === 0) return null;

  const copies = prefersReducedMotion ? 1 : repeatCount;

  return (
    <div
      ref={viewportRef}
      role="region"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onDragStart={(e) => e.preventDefault()}
      onClickCapture={(e) => {
        if (performance.now() < suppressClickUntilRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') {
          isHoveringRef.current = true;
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') {
          isHoveringRef.current = false;
        }
      }}
      onFocus={() => {
        isFocusedRef.current = true;
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          isFocusedRef.current = false;
        }
      }}
      style={{ touchAction: 'pan-y' }}
      className={`relative w-full select-none py-2 ${
        prefersReducedMotion ? 'overflow-x-auto' : 'overflow-hidden'
      } ${!prefersReducedMotion && isDraggingVisual ? 'cursor-grabbing' : !prefersReducedMotion ? 'cursor-grab' : ''}`}
    >
      {/* Subtle side edge fades matching Discover Stores surface */}
      {!prefersReducedMotion && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-4 bg-gradient-to-r from-slate-50/90 to-transparent sm:w-7"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-4 bg-gradient-to-l from-slate-50/90 to-transparent sm:w-7"
          />
        </>
      )}

      <div
        ref={trackRef}
        style={{ willChange: prefersReducedMotion ? 'auto' : 'transform' }}
        className="flex w-max items-stretch gap-4 lg:gap-5"
      >
        {Array.from({ length: copies }, (_, copyIdx) => (
          <div
            key={copyIdx}
            ref={copyIdx === 0 ? copy0Ref : copyIdx === 1 ? copy1Ref : undefined}
            aria-hidden={copyIdx > 0 ? true : undefined}
            className="flex shrink-0 items-stretch gap-4 lg:gap-5"
          >
            {stores.map((store) => (
              <div
                key={`${copyIdx}-${store.id}`}
                className="flex w-[264px] shrink-0 sm:w-[280px] lg:w-[279px] [&>*]:h-full [&>*]:w-full"
              >
                {renderStoreCard(store)}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
