import { Download, ExternalLink, RefreshCw, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { Language } from '../types';
import { translations } from '../i18n';
import { openSafeUpdateUrl, type AppUpdateCheckResult } from '../utils/appUpdater';

interface AppUpdateModalProps {
  isOpen: boolean;
  lang: Language;
  updateInfo: AppUpdateCheckResult | null;
  applyingPwa?: boolean;
  onApplyPwaUpdate?: () => Promise<void> | void;
  onDismiss: () => void;
}

export function AppUpdateModal({
  isOpen,
  lang,
  updateInfo,
  applyingPwa = false,
  onApplyPwaUpdate,
  onDismiss,
}: AppUpdateModalProps) {
  if (!isOpen || !updateInfo || updateInfo.status !== 'available') return null;

  const t = translations[lang];
  const isWebOrIos = updateInfo.platform === 'ios' || updateInfo.platform === 'web';
  const showDownloadButtons = !isWebOrIos && Boolean(updateInfo.downloadUrl || updateInfo.releasePageUrl);

  const platformHint =
    updateInfo.platform === 'windows'
      ? t.updateModalWindowsHint
      : updateInfo.platform === 'mac'
        ? t.updateModalMacHint
        : updateInfo.platform === 'android'
          ? t.updateModalAndroidHint
          : t.updateModalWebHint;

  const primaryBtnLabel =
    updateInfo.platform === 'windows'
      ? t.updateDownloadWinBtn
      : updateInfo.platform === 'mac'
        ? t.updateDownloadMacBtn
        : updateInfo.platform === 'android'
          ? t.updateDownloadAndroidBtn
          : t.updateReloadNowBtn;

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#115E3B]/25 bg-white shadow-2xl dark:border-[#10B981]/30 dark:bg-[#0D1E16]">
        <div className="flex items-start justify-between gap-3 border-b border-[#DCE7E0] bg-[#ECF7F1]/80 px-5 py-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {t.updateModalTitle}
              </h2>
              <p className="mt-0.5 tabular-nums text-xs font-semibold text-[#115E3B] dark:text-[#34D399]">
                {updateInfo.pwaWaiting && !updateInfo.downloadUrl
                  ? `v${updateInfo.localVersion}`
                  : `v${updateInfo.localVersion} → v${updateInfo.remoteVersion}`}
              </p>
            </div>
          </div>

          {!updateInfo.mandatory && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label={t.close}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#335947] hover:bg-white/80 dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="space-y-4 p-5">
          <p className="text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
            {platformHint}
          </p>

          {updateInfo.notes && (
            <div className="rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#115E3B] dark:text-[#34D399]">
                {t.updateNotesLabel}
              </p>
              <p className="whitespace-pre-line text-xs leading-relaxed text-[#0B1F16] dark:text-[#F2F9F5]">
                {updateInfo.notes}
              </p>
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-2xl border border-[#115E3B]/20 bg-[#ECF7F1]/60 p-3 dark:border-[#10B981]/25 dark:bg-[#0B2218]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
            <p className="text-[11px] leading-relaxed text-[#0B1F16] dark:text-[#D5EFE2]">
              {t.updateDataSafeNote}
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            {isWebOrIos ? (
              <button
                type="button"
                disabled={applyingPwa}
                onClick={() => void onApplyPwaUpdate?.()}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-4 text-sm font-bold text-white transition-colors hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <RefreshCw className={`h-4 w-4 ${applyingPwa ? 'animate-spin' : ''}`} />
                <span>{applyingPwa ? t.updateReloadingLabel : primaryBtnLabel}</span>
              </button>
            ) : showDownloadButtons ? (
              <>
                {updateInfo.downloadUrl && (
                  <button
                    type="button"
                    onClick={() => void openSafeUpdateUrl(updateInfo.downloadUrl)}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-4 text-sm font-bold text-white transition-colors hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                  >
                    <Download className="h-4 w-4" />
                    <span>{primaryBtnLabel}</span>
                  </button>
                )}

                {updateInfo.secondaryUrl && (
                  <button
                    type="button"
                    onClick={() => void openSafeUpdateUrl(updateInfo.secondaryUrl)}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#115E3B]/30 bg-[#F7FAF8] px-4 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#10B981]/35 dark:bg-[#091611] dark:text-[#34D399]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {updateInfo.platform === 'mac'
                        ? t.updateDownloadMacIntelBtn
                        : t.updateDownloadWinPortableBtn}
                    </span>
                  </button>
                )}

                {updateInfo.releasePageUrl && (
                  <button
                    type="button"
                    onClick={() => void openSafeUpdateUrl(updateInfo.releasePageUrl)}
                    className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-[#335947] underline hover:text-[#115E3B] dark:text-[#9EC0AE] dark:hover:text-[#34D399]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{t.updateOpenReleasesPageBtn}</span>
                  </button>
                )}
              </>
            ) : null}

            {!updateInfo.mandatory && (
              <button
                type="button"
                onClick={onDismiss}
                className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] px-4 text-xs font-semibold text-[#335947] hover:bg-[#F7FAF8] dark:border-[#1E3A2D] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
              >
                {t.updateLaterBtn}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
