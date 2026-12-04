import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Monitor,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import { translations } from '../i18n';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { generateQrDataUrl } from '../utils/qr';

interface InstallAppModalProps {
  isOpen: boolean;
  lang: Language;
  publicAppUrl?: string;
  storeName?: string;
  onClose: () => void;
}

function resolveEffectivePublicOrigin(publicAppUrl?: string): string {
  const configured = (publicAppUrl || '').trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  if (typeof window !== 'undefined') {
    return window.location.origin.replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-');
  }
  return '';
}

export function InstallAppModal({
  isOpen,
  lang,
  publicAppUrl,
  storeName,
  onClose,
}: InstallAppModalProps) {
  const t = translations[lang];
  const { isInstallable, isInstalled, isIOS, isWindows, install } = usePWAInstall();
  const [installingPwa, setInstallingPwa] = useState(false);
  const [iphoneQrUrl, setIphoneQrUrl] = useState('');

  const effectiveOrigin = resolveEffectivePublicOrigin(publicAppUrl);
  const appUrlWithSlash = effectiveOrigin ? `${effectiveOrigin}/` : '';
  const windowsZipUrl = `/api/downloads/windows-pc.zip${
    effectiveOrigin ? `?url=${encodeURIComponent(effectiveOrigin)}` : ''
  }`;
  const iphoneProfileUrl = `/api/downloads/iphone.mobileconfig${
    effectiveOrigin ? `?url=${encodeURIComponent(effectiveOrigin)}` : ''
  }`;

  useEffect(() => {
    if (!isOpen || !appUrlWithSlash) return;
    let cancelled = false;
    void generateQrDataUrl(appUrlWithSlash, 180).then((dataUrl) => {
      if (!cancelled) {
        setIphoneQrUrl(dataUrl);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, appUrlWithSlash]);

  if (!isOpen) return null;

  const handleTriggerPwaInstall = async () => {
    setInstallingPwa(true);
    try {
      await install();
    } finally {
      setInstallingPwa(false);
    }
  };

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[85] flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="pb-safe max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#DCE7E0] bg-white p-5 shadow-xl sm:rounded-3xl sm:p-6 dark:border-[#1E3A2D] dark:bg-[#0F2119]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#DCE7E0] sm:hidden dark:bg-[#1E3A2D]" />

        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {t.installModalTitle}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#ECF7F1] px-2 py-0.5 text-[11px] font-semibold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                <CheckCircle2 className="h-3 w-3" />
                {t.installOfflineReadyBadge}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
              {(storeName || '').trim() ? `${storeName} — ` : ''}
              {t.installModalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isInstalled && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#115E3B]/25 bg-[#ECF7F1] px-3.5 py-2.5 text-xs font-semibold text-[#115E3B] dark:border-[#10B981]/30 dark:bg-[#132B20] dark:text-[#34D399]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{t.installAppAlreadyInstalled}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Windows Desktop Section */}
          <div
            className={`flex flex-col justify-between rounded-2xl border p-4 ${
              isWindows
                ? 'border-[#115E3B]/45 bg-[#ECF7F1]/55 dark:border-[#10B981]/45 dark:bg-[#0C2118]'
                : 'border-[#DCE7E0] bg-[#F7FAF8] dark:border-[#1E3A2D] dark:bg-[#091611]'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]">
                  <Monitor className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.installWindowsTitle}
                  </h3>
                  <p className="text-[11px] font-medium text-[#335947] dark:text-[#9EC0AE]">
                    Windows 10 / 11 (64-bit)
                  </p>
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                {t.installWindowsHint}
              </p>
            </div>

            <div className="mt-4 space-y-2">
              {isInstallable && !isIOS && (
                <button
                  type="button"
                  onClick={() => void handleTriggerPwaInstall()}
                  disabled={installingPwa}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-3.5 text-xs font-bold text-white shadow-xs hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  <Monitor className="h-4 w-4 shrink-0" />
                  <span>{t.installWindowsOneClickBtn}</span>
                </button>
              )}

              <a
                href={windowsZipUrl}
                download="Gestion-Antiquites-Windows-PC.zip"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#115E3B]/35 bg-white px-3.5 text-xs font-bold text-[#115E3B] transition-colors hover:bg-[#ECF7F1] dark:border-[#10B981]/40 dark:bg-[#0F2119] dark:text-[#34D399] dark:hover:bg-[#162E23]"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>{t.installWindowsDownloadZipBtn}</span>
              </a>
            </div>
          </div>

          {/* iPhone & iPad Section */}
          <div
            className={`flex flex-col justify-between rounded-2xl border p-4 ${
              isIOS
                ? 'border-[#115E3B]/45 bg-[#ECF7F1]/55 dark:border-[#10B981]/45 dark:bg-[#0C2118]'
                : 'border-[#DCE7E0] bg-[#F7FAF8] dark:border-[#1E3A2D] dark:bg-[#091611]'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0B1F16] text-white dark:bg-[#34D399] dark:text-[#052E1C]">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.installIphoneTitle}
                  </h3>
                  <p className="text-[11px] font-medium text-[#335947] dark:text-[#9EC0AE]">
                    Safari iOS / WebClip
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#DCE7E0] bg-white p-3 text-[11px] leading-relaxed text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]">
                <p className="mb-1.5 flex items-center gap-1.5 font-bold text-[#115E3B] dark:text-[#34D399]">
                  <Share className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.installIphoneSafariStepsTitle}</span>
                </p>
                <p>{t.installIphoneSafariStep1}</p>
                <p className="mt-1">{t.installIphoneSafariStep2}</p>
              </div>

              {iphoneQrUrl && !isIOS && (
                <div className="flex items-center gap-3 rounded-xl border border-[#DCE7E0] bg-white p-2.5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
                  <img
                    src={iphoneQrUrl}
                    alt={t.installIphoneQrLabel}
                    className="h-16 w-16 shrink-0 rounded-lg border border-[#DCE7E0] bg-white p-0.5"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.installIphoneQrLabel}
                    </p>
                    <p className="mt-0.5 truncate font-mono-code text-[10px] text-[#335947] dark:text-[#9EC0AE]">
                      {appUrlWithSlash}
                    </p>
                  </div>
                </div>
              )}

              <p className="text-[10px] leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                {t.installIphoneProfileNote}
              </p>
            </div>

            <div className="mt-4">
              <a
                href={iphoneProfileUrl}
                download="Gestion-Antiquites-iPhone.mobileconfig"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0B1F16] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#115E3B] dark:bg-[#34D399] dark:text-[#052E1C] dark:hover:bg-[#6EE7B7]"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>{t.installIphoneDownloadBtn}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PWAInstallButtonProps {
  lang: Language;
  onOpenInstallModal: () => void;
}

export function PWAInstallButton({ lang, onOpenInstallModal }: PWAInstallButtonProps) {
  const t = translations[lang];
  const { isInstalled } = usePWAInstall();

  if (isInstalled) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onOpenInstallModal}
      title={t.installModalTitle}
      aria-label={t.installModalTitle}
      className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#115E3B]/30 bg-[#ECF7F1] px-2.5 py-1.5 text-xs font-bold text-[#115E3B] transition-colors hover:bg-[#DCF0E4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E3B] dark:border-[#10B981]/35 dark:bg-[#132B20] dark:text-[#34D399] dark:hover:bg-[#193A2B]"
    >
      <Download className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden xs:inline sm:inline">{t.installButtonLabel}</span>
    </button>
  );
}

export function OfflineIndicator({ lang }: { lang: Language }) {
  const isOnline = useOnlineStatus();
  const t = translations[lang];

  if (isOnline) return null;

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>{t.offlineBannerText}</span>
    </div>
  );
}
