"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Download, MonitorSmartphone, Share, X } from "lucide-react";
import { useLocale } from "@/lib/i18n";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaContextValue {
  canInstallNatively: boolean;
  isInstalled: boolean;
  isIos: boolean;
  triggerInstall: () => Promise<void>;
  openGuide: () => void;
}

const PwaContext = createContext<PwaContextValue>({
  canInstallNatively: false,
  isInstalled: false,
  isIos: false,
  triggerInstall: async () => {},
  openGuide: () => {},
});

export function usePwaInstall() {
  return useContext(PwaContext);
}

/**
 * Registers `/sw.js` and exposes one-click app installation across desktop
 * (Windows/macOS Chrome/Edge), Android, and iOS Safari (with clean 2-step guide).
 */
export function PwaInstallProvider({ children }: { children: ReactNode }) {
  const { locale } = useLocale();
  const ar = locale === "ar";

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(Boolean(standalone));

    const ua = window.navigator.userAgent;
    setIsIos(/iPad|iPhone|iPod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => null);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setGuideOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice.catch(() => ({ outcome: "dismissed" as const }));
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setGuideOpen(true);
  }, [deferredPrompt]);

  return (
    <PwaContext.Provider
      value={{
        canInstallNatively: Boolean(deferredPrompt),
        isInstalled,
        isIos,
        triggerInstall,
        openGuide: () => setGuideOpen(true),
      }}
    >
      {children}

      {guideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className="glass-strong relative w-full max-w-md rounded-3xl border border-gold/40 bg-surface-solid p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              aria-label={ar ? "إغلاق" : "Close"}
              className="absolute end-4 top-4 flex size-9 items-center justify-center rounded-full border border-hairline text-ink-3 hover:text-ink-1"
            >
              <X className="size-4" />
            </button>

            <div className="mb-3 flex size-11 items-center justify-center rounded-2xl border border-gold/30 bg-gold/10 text-gold">
              <MonitorSmartphone className="size-5" aria-hidden="true" />
            </div>

            <h2 id="pwa-install-title" className="display-arabic text-xl font-bold text-ink-1">
              {ar ? "تثبيت عقل في صندوق كتطبيق مستقل" : "Install Mind in a Box as an App"}
            </h2>

            <p className="display-arabic mt-2.5 text-sm leading-relaxed text-ink-2">
              {ar
                ? "يعمل الملاذ كتطبيق مستقل سريع على الهاتف والتابلت والكمبيوتر، مع حفظ ملاحظاتك حتى دون اتصال."
                : "Runs as a fast standalone app on mobile, tablet, and desktop with offline journal persistence."}
            </p>

            <ol className="mt-5 space-y-3 rounded-2xl border border-hairline bg-surface-1 p-4 text-xs leading-relaxed text-ink-1">
              {isIos ? (
                <>
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-gold">١.</span>
                    <span className="flex items-center gap-1.5 flex-wrap">
                      {ar ? "اضغط على زر المشاركة" : "Tap the Share icon"}
                      <Share className="inline size-3.5 text-gold" aria-hidden="true" />
                      {ar ? "في شريط المتصفح." : "in Safari's toolbar."}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-gold">٢.</span>
                    <span>
                      {ar
                        ? "اختر «إضافة إلى الشاشة الرئيسية» ليظهر التطبيق بشعاره الرسمي."
                        : "Select 'Add to Home Screen' to launch directly anytime."}
                    </span>
                  </li>
                </>
              ) : (
                <>
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-gold">١.</span>
                    <span>
                      {ar
                        ? "افتح قائمة المتصفح أو اضغط على أيقونة التثبيت في شريط العنوان أعلى المتصفح."
                        : "Click the install icon in your browser address bar or menu."}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-bold text-gold">٢.</span>
                    <span>
                      {ar
                        ? "اختر «تثبيت التطبيق» ليُضاف إلى سطح المكتب أو الشاشة الرئيسية على جهازك."
                        : "Choose 'Install app' to add it to your desktop or home screen."}
                    </span>
                  </li>
                </>
              )}
            </ol>

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="btn-gold mt-6 w-full py-3 text-xs font-semibold"
            >
              {ar ? "فهمت" : "Got it"}
            </button>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}

/** Subtle, theme-adaptive button for installing Mind in a Box on mobile/tablet/desktop. */
export function InstallAppButton({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const { isInstalled, triggerInstall } = usePwaInstall();
  const { locale } = useLocale();
  const ar = locale === "ar";

  if (isInstalled) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => void triggerInstall()}
      aria-label={ar ? "تثبيت التطبيق على جهازك" : "Install app"}
      className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-gold/35 bg-surface-1 px-4 py-2 text-xs font-semibold text-ink-1 transition-colors hover:border-gold/70 hover:text-gold-light ${className}`}
    >
      <Download className="size-3.5 text-gold shrink-0" aria-hidden="true" />
      <span>{compact ? (ar ? "التطبيق" : "App") : ar ? "تثبيت التطبيق" : "Install App"}</span>
    </button>
  );
}
