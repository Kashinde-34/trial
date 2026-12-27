import { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0'
            : 'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0'
        }
      >
        {isIOS && !isInstallable ? (
          <>
            <Smartphone className="h-4 w-4" />
            <span>Install on iPhone / iPad</span>
          </>
        ) : (
          <>
            <Download className="h-4 w-4" />
            <span>{isInstallable ? 'Install App' : 'Install on Android / iOS'}</span>
          </>
        )}
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="animate-sheet-up w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#121820] sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Install ChronoGrid on Phone
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Run full-screen offline like a native Android or iOS app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                aria-label="Close install guide"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  iPhone / iPad (Safari)
                </p>
                <ol className="mt-2.5 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-center gap-2">
                    <Share className="h-4 w-4 shrink-0 text-blue-500" />
                    <span>Tap the Share button in the Safari toolbar.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <PlusSquare className="h-4 w-4 shrink-0 text-blue-500" />
                    <span>Scroll down and select &ldquo;Add to Home Screen&rdquo;.</span>
                  </li>
                </ol>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/60">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Android (Chrome / Edge)
                </p>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                  Open the browser menu (three dots) and tap &ldquo;Install app&rdquo; or &ldquo;Add
                  to Home screen&rdquo;.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 h-12 w-full rounded-xl bg-slate-900 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineNotice() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed left-1/2 top-16 z-40 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/90 px-3.5 py-2 text-xs font-medium text-amber-100 shadow-lg backdrop-blur-md whitespace-nowrap">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>Offline — Alarms, timetable, and puzzles work locally</span>
    </div>
  );
}
