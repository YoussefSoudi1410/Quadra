import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'compact' | 'card';
  collapsed?: boolean;
}

export function PWAInstallButton({
  variant = 'sidebar',
  collapsed = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide inside installed standalone app or inside Electron desktop shell
  const isElectron =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { quadraDesktop?: { isDesktop?: boolean } }).quadraDesktop?.isDesktop);

  if (isInstalled || isElectron) {
    if (variant === 'card') {
      return (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
          {isElectron
            ? 'Running inside QUADRA Desktop App.'
            : 'QUADRA is installed and ready to run offline on this device.'}
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (variant === 'compact' && !isInstallable && !isIOS) {
    return null;
  }

  const buttonClass =
    variant === 'compact'
      ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0'
      : variant === 'card'
        ? 'inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer whitespace-nowrap'
        : `w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-colors cursor-pointer whitespace-nowrap ${
            collapsed ? 'lg:justify-center lg:px-0' : ''
          }`;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={collapsed ? 'Install App' : undefined}
        className={buttonClass}
      >
        {isIOS && !isInstallable ? (
          <Smartphone className="w-4 h-4 shrink-0" />
        ) : (
          <Download className="w-4 h-4 shrink-0" />
        )}
        <span className={collapsed && variant === 'sidebar' ? 'lg:hidden' : ''}>
          {isInstallable
            ? 'Install App'
            : variant === 'card'
              ? 'How to Install on Mobile'
              : 'Install Mobile'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111622] p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Install QUADRA on Your Phone
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Works full-screen and completely offline like a native app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 -mr-1.5 -mt-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              <div className="rounded-lg bg-slate-50 dark:bg-[#0D121E] border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
                <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  iPhone / iPad (Safari)
                </p>
                <p>1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.</p>
                <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                <p>3. Tap <strong>Add</strong> — QUADRA appears with its icon.</p>
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-[#0D121E] border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
                <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Download className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  Android (Chrome / Edge)
                </p>
                <p>1. Open the browser menu (<strong>⋮</strong>).</p>
                <p>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
                <p>3. Confirm to launch QUADRA full-screen offline.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 text-sm font-medium rounded-lg bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
