'use client';

import { useEffect } from 'react';

export function PwaServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    // Avoid registering a conflicting SW inside Vite dev mode if dev-sw is active
    const isViteDevClient = Boolean(document.querySelector('script[src*="/@vite/client"]'));
    if (isViteDevClient) return;

    let cancelled = false;

    const registerSw = async () => {
      try {
        const existingRegistrations = await navigator.serviceWorker.getRegistrations();
        // Clean up any legacy out-of-scope worker other than /sw.js
        await Promise.all(
          existingRegistrations
            .filter((reg) => {
              const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
              return scriptUrl && !scriptUrl.endsWith('/sw.js');
            })
            .map((reg) => reg.unregister())
        );

        if (cancelled) return;

        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
          updateViaCache: 'none',
        });

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              installing.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });

        registration.update().catch(() => {});
      } catch {
        // Silent fallback: SW registration must never break page interaction
      }
    };

    registerSw();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
