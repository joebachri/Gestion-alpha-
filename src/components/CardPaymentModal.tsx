import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CreditCard,
  Edit3,
  Hash,
  Loader2,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import type {
  CardNetworkBrand,
  CardPaymentStatus,
  CardTerminalDetails,
  Language,
  TpeProviderKind,
} from '../types';
import { formatNumber, translations } from '../i18n';
import { convertFromMad, convertToMad, FIXED_RATES_FROM_MAD } from '../utils/currency';
import {
  extractLast4Digits,
  formatCardTerminalDetailsInline,
  formatMaskedPanLast4,
  getCardNetworkBrandLabel,
  getCardPaymentStatusLabel,
  getTpeProviderLabel,
  hasCompleteCardTerminalDetails,
  sanitizeCardTerminalDetails,
} from '../utils/paymentDetails';
import {
  cancelTpeChargeApi,
  executeConcertSerialCharge,
  pollTpeChargeApi,
  startTpeChargeApi,
} from '../utils/tpeTerminal';

interface CardPaymentModalProps {
  isOpen: boolean;
  lang: Language;
  amountDisplay: number;
  currency?: string;
  referenceHint?: string;
  tpeProvider?: TpeProviderKind;
  tpeReaderId?: string;
  tpeReaderLabel?: string;
  tpeCurrency?: string;
  tpeSerialBaudRate?: number;
  initialDetails?: Partial<CardTerminalDetails> | null;
  onClose: () => void;
  onSave: (details: CardTerminalDetails) => void;
}

const CARD_BRANDS: CardNetworkBrand[] = [
  'visa',
  'mastercard',
  'cb',
  'amex',
  'maestro',
  'discover',
  'diners',
  'unionpay',
  'other',
];

const CARD_STATUSES: CardPaymentStatus[] = ['accepted', 'declined', 'pending', 'cancelled'];

export function CardPaymentModal({
  isOpen,
  lang,
  amountDisplay,
  currency = 'MAD',
  referenceHint = '',
  tpeProvider = 'manual_tpe',
  tpeReaderId = '',
  tpeReaderLabel = '',
  tpeCurrency = 'EUR',
  tpeSerialBaudRate = 9600,
  initialDetails,
  onClose,
  onSave,
}: CardPaymentModalProps) {
  const t = translations[lang];
  const [status, setStatus] = useState<CardPaymentStatus>('accepted');
  const [cardBrand, setCardBrand] = useState<CardNetworkBrand>('visa');
  const [last4Input, setLast4Input] = useState('');
  const [authorizationCode, setAuthorizationCode] = useState('');
  const [transactionReference, setTransactionReference] = useState('');
  const [terminalId, setTerminalId] = useState('');
  const [providerUsed, setProviderUsed] = useState<TpeProviderKind>(tpeProvider);
  const [aid, setAid] = useState('');
  const [error, setError] = useState('');

  const [tpeBusy, setTpeBusy] = useState(false);
  const [tpeMessage, setTpeMessage] = useState('');
  const [activeSession, setActiveSession] = useState<{
    sessionId: string;
    provider: TpeProviderKind;
    readerId: string;
  } | null>(null);
  const pollingRef = useRef<number | null>(null);
  const unmountedRef = useRef(false);

  const stopPolling = () => {
    if (pollingRef.current !== null) {
      window.clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      stopPolling();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopPolling();
      setTpeBusy(false);
      setActiveSession(null);
      return;
    }
    setError('');
    setTpeMessage('');
    setTpeBusy(false);
    setActiveSession(null);

    if (initialDetails && (initialDetails.authorizationCode || initialDetails.transactionReference || initialDetails.maskedPanLast4)) {
      setStatus(initialDetails.status || 'accepted');
      setCardBrand(initialDetails.cardBrand || 'visa');
      setLast4Input(extractLast4Digits(initialDetails.maskedPanLast4));
      setAuthorizationCode(initialDetails.authorizationCode || '');
      setTransactionReference(initialDetails.transactionReference || '');
      setTerminalId(initialDetails.terminalId || tpeReaderLabel || tpeReaderId || '');
      setProviderUsed(initialDetails.provider || tpeProvider);
      setAid(initialDetails.aid || '');
    } else {
      setStatus('accepted');
      setCardBrand('visa');
      setLast4Input('');
      setAuthorizationCode('');
      setTransactionReference('');
      setTerminalId(tpeReaderLabel || tpeReaderId || '');
      setProviderUsed(tpeProvider);
      setAid('');
    }
  }, [isOpen, initialDetails, tpeProvider, tpeReaderId, tpeReaderLabel]);

  if (!isOpen) return null;

  const applyTerminalResult = (res: CardTerminalDetails) => {
    setStatus(res.status);
    setCardBrand(res.cardBrand);
    setLast4Input(extractLast4Digits(res.maskedPanLast4));
    setAuthorizationCode(res.authorizationCode);
    setTransactionReference(res.transactionReference);
    if (res.terminalId) setTerminalId(res.terminalId);
    if (res.provider) setProviderUsed(res.provider);
    if (res.aid) setAid(res.aid);
  };

  const canRunAutoTpe = tpeProvider !== 'manual_tpe';
  const effectiveCurrency = (tpeCurrency || currency || 'EUR').toUpperCase();
  const baseDisplayAmount = Math.max(0.01, Math.round((Number(amountDisplay) || 0) * 100) / 100);
  const chargeAmount =
    effectiveCurrency !== currency.toUpperCase() &&
    Object.prototype.hasOwnProperty.call(FIXED_RATES_FROM_MAD, effectiveCurrency)
      ? Math.max(
          0.01,
          convertFromMad(convertToMad(baseDisplayAmount, currency), effectiveCurrency)
        )
      : baseDisplayAmount;

  const handleStartTpeCharge = async () => {
    setError('');
    setTpeMessage(t.cardDetailsWaitingTpe);
    setTpeBusy(true);

    try {
      if (tpeProvider === 'concert_serial') {
        const result = await executeConcertSerialCharge({
          amountDisplay: chargeAmount,
          currencyCode: effectiveCurrency,
          baudRate: tpeSerialBaudRate,
        });
        if (unmountedRef.current) return;
        applyTerminalResult(result);
        setTpeBusy(false);
        setTpeMessage('');
        if (result.status !== 'accepted') {
          setError(t.cardDetailsDeclinedError);
        }
        return;
      }

      const started = await startTpeChargeApi({
        provider: tpeProvider,
        amountDisplay: chargeAmount,
        currency: effectiveCurrency,
        readerId: tpeReaderId || undefined,
        reference: referenceHint || undefined,
        description: referenceHint ? `BL ${referenceHint}` : 'Vente Boutique',
      });
      if (unmountedRef.current) return;

      if (started.status !== 'pending' && started.cardDetails) {
        applyTerminalResult(started.cardDetails);
        setTpeBusy(false);
        setTpeMessage('');
        if (started.status !== 'accepted') {
          setError(t.cardDetailsDeclinedError);
        }
        return;
      }

      setActiveSession({
        sessionId: started.sessionId,
        provider: started.provider,
        readerId: started.readerId,
      });

      stopPolling();
      pollingRef.current = window.setInterval(async () => {
        try {
          const poll = await pollTpeChargeApi({
            sessionId: started.sessionId,
            provider: started.provider,
            readerId: started.readerId,
          });
          if (unmountedRef.current) return;
          if (poll.status !== 'pending') {
            stopPolling();
            setTpeBusy(false);
            setActiveSession(null);
            setTpeMessage('');
            if (poll.cardDetails) {
              applyTerminalResult(poll.cardDetails);
            } else {
              setStatus(poll.status);
            }
            if (poll.status !== 'accepted') {
              setError(poll.message || t.cardDetailsDeclinedError);
            }
          }
        } catch (pollErr) {
          stopPolling();
          if (unmountedRef.current) return;
          setTpeBusy(false);
          setActiveSession(null);
          setTpeMessage('');
          setError(pollErr instanceof Error ? pollErr.message : 'TPE error');
        }
      }, 1500);
    } catch (err) {
      if (unmountedRef.current) return;
      setTpeBusy(false);
      setTpeMessage('');
      setError(err instanceof Error ? err.message : 'TPE connection error');
    }
  };

  const handleCancelTpeCharge = async () => {
    stopPolling();
    const session = activeSession;
    setActiveSession(null);
    setTpeBusy(false);
    setTpeMessage('');
    if (session) {
      try {
        await cancelTpeChargeApi(session);
      } catch {
        // ignore cancel error
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (status !== 'accepted') {
      setError(t.cardDetailsDeclinedError);
      return;
    }

    const cleanLast4 = extractLast4Digits(last4Input);
    const cleanAuth = authorizationCode.trim().toUpperCase();
    const cleanRef = transactionReference.trim();

    if (cleanLast4.length !== 4 || !cleanAuth || !cleanRef) {
      setError(t.cardDetailsValidationRequired);
      return;
    }

    const sanitized = sanitizeCardTerminalDetails({
      status,
      authorizationCode: cleanAuth,
      transactionReference: cleanRef,
      cardBrand,
      maskedPanLast4: formatMaskedPanLast4(cleanLast4),
      terminalId: terminalId.trim(),
      provider: providerUsed,
      aid: aid.trim(),
      capturedAt: new Date().toISOString(),
    });

    if (!sanitized) {
      setError(t.cardDetailsValidationRequired);
      return;
    }

    onSave(sanitized);
  };

  const inputClass =
    'min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2 text-sm text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[95] flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => {
        if (!tpeBusy) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#DCE7E0] bg-white shadow-2xl sm:rounded-3xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#DCE7E0] px-5 py-4 dark:border-[#1E3A2D]">
          <div className="flex items-start gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECF7F1] text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {t.cardDetailsModalTitle}
                </h3>
                <span className="font-mono-code rounded-lg border border-[#115E3B]/30 bg-[#ECF7F1] px-2 py-0.5 text-[11px] font-bold text-[#115E3B] dark:border-[#10B981]/35 dark:bg-[#132B20] dark:text-[#34D399]">
                  {formatNumber(amountDisplay, lang)} {currency}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#335947] dark:text-[#9EC0AE]">
                {t.cardDetailsModalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void handleCancelTpeCharge();
              onClose();
            }}
            aria-label={t.close}
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
          {/* Automatic Western TPE Trigger Section */}
          <div className="rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
                <div>
                  <p className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.cardDetailsAutoSectionTitle}
                  </p>
                  <p className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                    {getTpeProviderLabel(tpeProvider, lang)}
                    {tpeReaderLabel ? ` · ${tpeReaderLabel}` : ''}
                  </p>
                </div>
              </div>

              {canRunAutoTpe && !tpeBusy && (
                <button
                  type="button"
                  onClick={() => void handleStartTpeCharge()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3.5 text-xs font-extrabold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>{t.cardDetailsSendToTpeBtn}</span>
                </button>
              )}

              {tpeBusy && (
                <button
                  type="button"
                  onClick={() => void handleCancelTpeCharge()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-300 bg-red-50 px-3 text-xs font-bold text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{t.cardDetailsCancelTpeBtn}</span>
                </button>
              )}
            </div>

            {tpeBusy && (
              <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-[#10B981]/30 bg-[#ECF7F1] px-3 py-2 text-xs font-semibold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span>{tpeMessage || t.cardDetailsWaitingTpe}</span>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Status & Card Network */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                {t.cardDetailsStatusLabel}
              </label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as CardPaymentStatus);
                  if (error) setError('');
                }}
                className={inputClass}
              >
                {CARD_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {getCardPaymentStatusLabel(st, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                {t.cardDetailsBrandLabel}
              </label>
              <select
                value={cardBrand}
                onChange={(e) => setCardBrand(e.target.value as CardNetworkBrand)}
                className={inputClass}
              >
                {CARD_BRANDS.map((br) => (
                  <option key={br} value={br}>
                    {getCardNetworkBrandLabel(br)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Masked Last 4 & Authorization Code */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                <CreditCard className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
                <span>{t.cardDetailsLast4Label}</span>
              </label>
              <div className="flex items-center gap-2">
                <span className="font-mono-code rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2.5 text-sm font-bold text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]">
                  ****
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={last4Input}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(-4);
                    setLast4Input(digits);
                    if (error) setError('');
                  }}
                  placeholder={t.cardDetailsLast4Placeholder}
                  className={`${inputClass} font-mono-code font-bold tracking-widest`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                <Hash className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
                <span>{t.cardDetailsAuthCodeLabel}</span>
              </label>
              <input
                type="text"
                maxLength={64}
                value={authorizationCode}
                onChange={(e) => {
                  setAuthorizationCode(e.target.value.toUpperCase());
                  if (error) setError('');
                }}
                placeholder={t.cardDetailsAuthCodePlaceholder}
                className={`${inputClass} font-mono-code font-bold`}
              />
            </div>
          </div>

          {/* Transaction Reference & Terminal ID */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                {t.cardDetailsTxRefLabel}
              </label>
              <input
                type="text"
                maxLength={120}
                value={transactionReference}
                onChange={(e) => {
                  setTransactionReference(e.target.value);
                  if (error) setError('');
                }}
                placeholder={t.cardDetailsTxRefPlaceholder}
                className={`${inputClass} font-mono-code font-semibold`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                {t.cardDetailsTerminalIdLabel}
              </label>
              <input
                type="text"
                maxLength={64}
                value={terminalId}
                onChange={(e) => setTerminalId(e.target.value)}
                placeholder={t.cardDetailsTerminalIdPlaceholder}
                className={`${inputClass} font-mono-code`}
              />
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2 text-[11px] text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
            <span>{t.cardDetailsPciNote}</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#DCE7E0] bg-[#F7FAF8] px-5 py-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
          <button
            type="button"
            onClick={() => {
              void handleCancelTpeCharge();
              onClose();
            }}
            className="min-h-[44px] rounded-xl border border-[#DCE7E0] bg-white px-4 text-xs font-bold text-[#335947] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            disabled={tpeBusy}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-5 text-xs font-extrabold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
          >
            <Check className="h-4 w-4" />
            <span>{t.save}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

interface CardPaymentSummaryBannerProps {
  details: CardTerminalDetails | undefined | null;
  lang: Language;
  onEdit: () => void;
}

export function CardPaymentSummaryBanner({
  details,
  lang,
  onEdit,
}: CardPaymentSummaryBannerProps) {
  const t = translations[lang];
  const isComplete = hasCompleteCardTerminalDetails(details);
  const summaryText = details ? formatCardTerminalDetailsInline(details, lang) : '';

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
        isComplete
          ? 'border-[#115E3B]/30 bg-[#ECF7F1] text-[#0B1F16] dark:border-[#10B981]/35 dark:bg-[#132B20] dark:text-[#F2F9F5]'
          : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/35 dark:text-amber-200'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 font-bold">
          {isComplete ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
          ) : (
            <CreditCard className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          )}
          <span>
            {t.paymentCard} — {isComplete ? t.cardDetailsSavedBadge : t.cardDetailsMissingBadge}
          </span>
        </div>
        {summaryText && (
          <p className="mt-0.5 truncate text-[11px] text-[#335947] dark:text-[#9EC0AE]">
            {summaryText}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-current/25 bg-white/80 px-2.5 text-[11px] font-bold hover:bg-white dark:bg-[#091611]/80 dark:hover:bg-[#091611]"
      >
        <Edit3 className="h-3 w-3" />
        <span>{isComplete ? t.paymentDetailsEditBtn : t.paymentDetailsEnterBtn}</span>
      </button>
    </div>
  );
}
