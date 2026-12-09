import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  storefrontName?: string;
  accentColor?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  storefrontName = 'KinaMall',
  accentColor = '#B91C2B',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        style={{ backgroundColor: accentColor }}
        className="inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Install App
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
        Install Store App
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-install-title" className="text-lg font-semibold">
                  Install {storefrontName}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Add this storefront to your home screen for standalone app launch and offline catalog caching.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              {isIOS ? (
                <>
                  <p>
                    1. Tap the <strong>Share</strong> icon in the Safari toolbar.
                  </p>
                  <p>
                    2. Scroll down and select <strong>Add to Home Screen</strong>.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. Open your browser menu (or address bar install icon).
                  </p>
                  <p>
                    2. Select <strong>Install {storefrontName}</strong> or <strong>Add to Home Screen</strong>.
                  </p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              style={{ backgroundColor: accentColor }}
              className="mt-5 w-full rounded-lg py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
