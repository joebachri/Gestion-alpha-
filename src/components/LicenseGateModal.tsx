import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  KeyRound,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AuthSessionInfo, Language } from '../types';
import { formatNumber, getIntlLocale, translations } from '../i18n';
import {
  activateLicenseCodeApi,
  ApiError,
  syncRemoteLicenseApi,
} from '../utils/api';
import { buildSafeWhatsappUrl } from '../utils/vendorRecoveryCrypto';

interface LicenseGateModalProps {
  isOpen: boolean;
  locked: boolean;
  lang: Language;
  storeName?: string;
  authInfo: AuthSessionInfo;
  onUpdated: (auth: AuthSessionInfo) => Promise<void> | void;
  onClose?: () => void;
}

export function LicenseGateModal({
  isOpen,
  locked,
  lang,
  storeName = '',
  authInfo,
  onUpdated,
  onClose,
}: LicenseGateModalProps) {
  const t = translations[lang];
  const license = authInfo.license;
  const [licenseCodeInput, setLicenseCodeInput] = useState('');
  const [activating, setActivating] = useState(false);
  const [checkingOnline, setCheckingOnline] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'warning' | 'error'; text: string } | null>(
    null
  );
  const [copiedId, setCopiedId] = useState(false);

  if (!isOpen || !license) return null;

  const isSuspended = license.status === 'suspended';
  const isExpired = license.status === 'expired';
  const isFull = license.status === 'licensed_full';
  const isSub = license.status === 'licensed_sub';

  const formatLicenseError = (err: unknown): string => {
    const code = err instanceof Error ? err.message : '';
    if (code === 'RATE_LIMITED_LOCKOUT') {
      const secs = err instanceof ApiError && err.retryAfterSeconds ? err.retryAfterSeconds : 60;
      return `${t.securityLockoutError} ${Math.max(1, Math.ceil(secs / 60))} min`;
    }
    if (code === 'LICENSE_INVALID_FORMAT') return t.licenseInvalidFormatError;
    if (code === 'LICENSE_WRONG_DEVICE') return t.licenseWrongDeviceError;
    if (code === 'LICENSE_WRONG_EDITION') return t.licenseWrongEditionError;
    if (code === 'LICENSE_CODE_EXPIRED') return t.licenseCodeExpiredError;
    if (code === 'LICENSE_INVALID_SIGNATURE') return t.licenseInvalidSignatureError;
    if (code === 'VENDOR_RECOVERY_NOT_CONFIGURED') return t.licenseStatusUnconfigured;
    return code || t.licenseInvalidSignatureError;
  };

  const handleCopyInstallId = async () => {
    try {
      await navigator.clipboard?.writeText(license.installId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCheckOnline = async () => {
    setFeedback(null);
    setCheckingOnline(true);
    try {
      const res = await syncRemoteLicenseApi();
      await onUpdated(res.auth);
      if (!res.reachable) {
        setFeedback({ tone: 'error', text: t.licenseOnlineUnreachableError });
      } else if (
        res.license.status === 'licensed_full' ||
        res.license.status === 'licensed_sub'
      ) {
        setFeedback({ tone: 'success', text: t.licenseOnlineActivatedToast });
      } else if (res.license.status === 'suspended') {
        setFeedback({ tone: 'error', text: res.license.remoteMessage || t.licenseGateSubtitleSuspended });
      } else if (res.license.status === 'trial') {
        setFeedback({ tone: 'warning', text: t.licenseOnlineStillTrialToast });
      } else {
        setFeedback({ tone: 'warning', text: t.licenseOnlineNotActiveToast });
      }
    } catch (err) {
      setFeedback({ tone: 'error', text: formatLicenseError(err) });
    } finally {
      setCheckingOnline(false);
    }
  };

  const handleActivateOffline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licenseCodeInput.trim()) return;
    setFeedback(null);
    setActivating(true);
    try {
      const res = await activateLicenseCodeApi(licenseCodeInput.trim());
      setLicenseCodeInput('');
      await onUpdated(res.auth);
      setFeedback({ tone: 'success', text: t.licenseActivatedToast });
    } catch (err) {
      setFeedback({ tone: 'error', text: formatLicenseError(err) });
    } finally {
      setActivating(false);
    }
  };

  const statusLabel = (() => {
    if (isFull) return t.licenseStatusFull;
    if (isSub) return t.licenseStatusSub;
    if (isSuspended) return t.licenseStatusSuspended;
    if (isExpired) return t.licenseStatusExpired;
    if (license.status === 'unconfigured') return t.licenseStatusUnconfigured;
    return t.licenseStatusTrial;
  })();

  const statusPillClass = (() => {
    if (isFull || isSub) {
      return 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300';
    }
    if (isSuspended || isExpired) {
      return 'border-red-300 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300';
    }
    return 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-300';
  })();

  const formattedExpiry = (() => {
    if (isFull) return t.licensePermanentLabel;
    if (!license.expiresAt) return '—';
    const d = new Date(license.expiresAt);
    if (Number.isNaN(d.getTime())) return license.expiresAt;
    return d.toLocaleDateString(getIntlLocale(lang), {
      dateStyle: 'medium',
    });
  })();

  const whatsappUrl = buildSafeWhatsappUrl(
    license.supportWhatsapp || '',
    [
      t.licenseWhatsappTemplate,
      `ID: ${license.installId}`,
      `Edition: ${license.edition}`,
      storeName ? `${lang === 'en' ? 'Store' : lang === 'es' ? 'Tienda' : lang === 'ar' ? 'المتجر' : 'Magasin'}: ${storeName}` : '',
    ]
      .filter(Boolean)
      .join('\n')
  );

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[85] flex items-center justify-center overflow-y-auto bg-[#06120D]/80 p-4 backdrop-blur-md"
    >
      <div className="my-auto w-full max-w-lg overflow-hidden rounded-3xl border border-[#DCE7E0] bg-white shadow-2xl dark:border-[#1E3A2D] dark:bg-[#0B1B14]">
        {/* Header */}
        <div
          className={`flex items-start justify-between gap-3 border-b px-5 py-4 ${
            isSuspended || isExpired
              ? 'border-red-200 bg-red-50/90 dark:border-red-900/50 dark:bg-red-950/35'
              : 'border-[#DCE7E0] bg-[#ECF7F1]/80 dark:border-[#1E3A2D] dark:bg-[#10261C]'
          }`}
        >
          <div className="flex min-w-0 items-start gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                isSuspended || isExpired
                  ? 'bg-red-600 text-white dark:bg-red-500'
                  : isFull || isSub
                    ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'bg-amber-600 text-white dark:bg-amber-500'
              }`}
            >
              {isSuspended || isExpired ? (
                <Lock className="h-5 w-5" />
              ) : isFull || isSub ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <Clock className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-extrabold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isSuspended
                  ? t.licenseGateTitleSuspended
                  : isExpired
                    ? t.licenseGateTitleExpired
                    : t.licenseGateTitleActive}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                {isSuspended
                  ? t.licenseGateSubtitleSuspended
                  : isExpired
                    ? t.licenseGateSubtitleExpired
                    : t.licenseGateSubtitleManage}
              </p>
            </div>
          </div>

          {!locked && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DCE7E0] bg-white text-[#335947] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="max-h-[80vh] space-y-4 overflow-y-auto p-5">
          {/* Status Summary Card */}
          <div className="space-y-2.5 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-3.5 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[#335947] dark:text-[#9EC0AE]">
                {t.licenseStatusLabel} :
              </span>
              <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${statusPillClass}`}>
                {statusLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[#335947] dark:text-[#9EC0AE]">
                {t.licenseRemainingLabel} :
              </span>
              <span className="tabular-nums font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isFull
                  ? t.licensePermanentLabel
                  : `${formatNumber(license.daysRemaining, lang)} ${t.licenseBadgeDaysSuffix} (${formattedExpiry})`}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE7E0]/70 pt-2 dark:border-[#1E3A2D]/70">
              <span className="font-medium text-[#335947] dark:text-[#9EC0AE]">
                {t.vendorRecoverInstallIdLabel} :
              </span>
              <div className="flex items-center gap-1.5">
                <span dir="ltr" className="font-mono-code font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {license.installId}
                </span>
                <span className="rounded bg-[#ECF7F1] px-1.5 py-0.5 font-mono-code text-[10px] font-bold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                  {license.edition}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyInstallId()}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DCE7E0] bg-white text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]"
                >
                  {copiedId ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {license.clockTampered && (
            <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{t.licenseClockTamperWarning}</span>
            </div>
          )}

          {license.remoteMessage && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200">
              {license.remoteMessage}
            </div>
          )}

          {(isExpired || isSuspended) && (
            <div className="flex items-center gap-2 rounded-xl border border-[#115E3B]/25 bg-[#ECF7F1]/75 p-3 text-xs font-medium text-[#115E3B] dark:border-[#10B981]/30 dark:bg-[#10261C] dark:text-[#34D399]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t.licenseDataSafeNotice}</span>
            </div>
          )}

          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
                feedback.tone === 'success'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : feedback.tone === 'warning'
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'border-red-300 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300'
              }`}
            >
              {feedback.tone === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* 1. Online Remote Verification */}
          {license.remoteUrl && (
            <div className="space-y-2.5 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
              <h3 className="flex items-center gap-2 text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                <Globe className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
                <span>{t.licenseOnlineSectionTitle}</span>
              </h3>
              <p className="text-[11px] leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                {t.licenseOnlineSectionHint}
              </p>
              <button
                type="button"
                disabled={checkingOnline}
                onClick={() => void handleCheckOnline()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-4 text-xs font-bold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <RefreshCw className={`h-4 w-4 ${checkingOnline ? 'animate-spin' : ''}`} />
                <span>
                  {checkingOnline ? t.licenseOnlineChecking : t.licenseCheckOnlineBtn}
                </span>
              </button>
            </div>
          )}

          {/* 2. Offline Signed Key Activation */}
          <form
            onSubmit={(e) => void handleActivateOffline(e)}
            className="space-y-2.5 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]"
          >
            <h3 className="flex items-center gap-2 text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              <KeyRound className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
              <span>{t.licenseOfflineSectionTitle}</span>
            </h3>
            <p className="text-[11px] leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
              {t.licenseOfflineSectionHint}
            </p>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                {t.licenseCodeInputLabel}
              </label>
              <textarea
                rows={2}
                dir="ltr"
                value={licenseCodeInput}
                onChange={(e) => setLicenseCodeInput(e.target.value)}
                placeholder={t.licenseCodePlaceholder}
                className="font-mono-code w-full rounded-xl border border-[#DCE7E0] bg-white px-3 py-2 text-xs text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={activating || !licenseCodeInput.trim()}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0B1F16] px-4 text-xs font-bold text-white hover:bg-[#163829] disabled:opacity-50 dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{t.licenseActivateBtn}</span>
              </button>

              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#115E3B]/35 bg-white px-3.5 text-xs font-bold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#34D399]/35 dark:bg-[#0F2119] dark:text-[#34D399]"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t.licenseRequestWhatsappBtn}</span>
                </a>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
