import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Check,
  Edit3,
  Hash,
  MapPin,
  Phone,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import type { CashAgencyPaymentMethod, Language, PaymentTransferDetails } from '../types';
import { translations } from '../i18n';
import {
  formatPaymentTransferDetailsInline,
  getCashAgencyPaymentMethodLabel,
  hasCompletePaymentTransferDetails,
} from '../utils/paymentDetails';

export interface PaymentPrefillSource {
  label?: string;
  name?: string;
  address?: string;
  phone?: string;
}

interface PaymentTransferDetailsModalProps {
  isOpen: boolean;
  method: CashAgencyPaymentMethod | null;
  lang: Language;
  initialDetails?: Partial<PaymentTransferDetails> | null;
  prefillSource?: PaymentPrefillSource | null;
  onClose: () => void;
  onSave: (details: PaymentTransferDetails) => void;
}

export function PaymentTransferDetailsModal({
  isOpen,
  method,
  lang,
  initialDetails,
  prefillSource,
  onClose,
  onSave,
}: PaymentTransferDetailsModalProps) {
  const t = translations[lang];
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [depositNumber, setDepositNumber] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen || !method) return;
    setError('');
    const hasInitial =
      initialDetails &&
      (!initialDetails.method || initialDetails.method === method) &&
      Boolean(
        initialDetails.name ||
          initialDetails.address ||
          initialDetails.phone ||
          initialDetails.depositNumber
      );

    if (hasInitial && initialDetails) {
      setName(initialDetails.name || '');
      setAddress(initialDetails.address || '');
      setPhone(initialDetails.phone || '');
      setDepositNumber(initialDetails.depositNumber || '');
    } else {
      setName((prefillSource?.name || '').trim());
      setAddress((prefillSource?.address || '').trim());
      setPhone((prefillSource?.phone || '').trim());
      setDepositNumber('');
    }
  }, [isOpen, method, initialDetails, prefillSource]);

  if (!isOpen || !method) return null;

  const isTransfer = method === 'transfer';
  const methodLabel = getCashAgencyPaymentMethodLabel(method, lang);
  const canFillFromProfile = Boolean(
    prefillSource &&
      (prefillSource.name?.trim() ||
        prefillSource.address?.trim() ||
        prefillSource.phone?.trim())
  );

  const handleCopyFromProfile = () => {
    if (!prefillSource) return;
    if (prefillSource.name?.trim()) setName(prefillSource.name.trim());
    if (prefillSource.address?.trim()) setAddress(prefillSource.address.trim());
    if (prefillSource.phone?.trim()) setPhone(prefillSource.phone.trim());
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const cleanName = name.trim();
    const cleanAddress = address.trim();
    const cleanPhone = phone.trim();
    const cleanDeposit = depositNumber.trim();

    if (!cleanName || !cleanAddress || !cleanPhone || !cleanDeposit) {
      setError(
        isTransfer ? t.paymentDetailsVirementValidationRequired : t.paymentDetailsValidationRequired
      );
      return;
    }

    onSave({
      method,
      name: cleanName,
      address: cleanAddress,
      phone: cleanPhone,
      depositNumber: cleanDeposit,
    });
  };

  const inputClass =
    'min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2 text-sm text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-[#DCE7E0] bg-white shadow-2xl sm:rounded-3xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#DCE7E0] px-5 py-4 dark:border-[#1E3A2D]">
          <div className="flex items-start gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECF7F1] text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
              <Banknote className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {t.paymentDetailsModalTitle}
                </h3>
                <span className="rounded-lg border border-[#115E3B]/30 bg-[#ECF7F1] px-2 py-0.5 text-[11px] font-bold text-[#115E3B] dark:border-[#10B981]/35 dark:bg-[#132B20] dark:text-[#34D399]">
                  {methodLabel}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#335947] dark:text-[#9EC0AE]">
                {isTransfer ? t.paymentDetailsVirementModalSubtitle : t.paymentDetailsModalSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
          {canFillFromProfile && (
            <button
              type="button"
              onClick={handleCopyFromProfile}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#115E3B]/30 bg-[#ECF7F1] px-3 text-xs font-bold text-[#115E3B] hover:bg-[#DCF0E4] dark:border-[#10B981]/30 dark:bg-[#132B20] dark:text-[#34D399]"
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0" />
              <span>
                {prefillSource?.label || t.paymentDetailsFillFromProfile}
              </span>
            </button>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
              <User className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
              <span>
                {isTransfer ? t.paymentDetailsVirementNameLabel : t.paymentDetailsNameLabel}
              </span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                isTransfer ? t.paymentDetailsVirementNamePlaceholder : t.paymentDetailsNamePlaceholder
              }
              className={inputClass}
              autoFocus
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
              <MapPin className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
              <span>
                {isTransfer ? t.paymentDetailsVirementAddressLabel : t.paymentDetailsAddressLabel}
              </span>
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                isTransfer
                  ? t.paymentDetailsVirementAddressPlaceholder
                  : t.paymentDetailsAddressPlaceholder
              }
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
              <Phone className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
              <span>{t.paymentDetailsPhoneLabel}</span>
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (error) setError('');
              }}
              placeholder={t.paymentDetailsPhonePlaceholder}
              className={`${inputClass} font-mono-code`}
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
              <Hash className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
              <span>
                {isTransfer
                  ? t.paymentDetailsVirementDepositLabel
                  : t.paymentDetailsDepositNumberLabel}
              </span>
            </label>
            <input
              type="text"
              value={depositNumber}
              onChange={(e) => {
                setDepositNumber(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                isTransfer
                  ? t.paymentDetailsVirementDepositPlaceholder
                  : t.paymentDetailsDepositNumberPlaceholder
              }
              className={`${inputClass} font-mono-code font-bold`}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#DCE7E0] bg-[#F7FAF8] px-5 py-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-[#DCE7E0] bg-white px-4 text-xs font-bold text-[#335947] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-5 text-xs font-extrabold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
          >
            <Check className="h-4 w-4" />
            <span>{t.save}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

interface PaymentTransferSummaryBannerProps {
  method: CashAgencyPaymentMethod;
  details: PaymentTransferDetails | undefined | null;
  lang: Language;
  onEdit: () => void;
}

export function PaymentTransferSummaryBanner({
  method,
  details,
  lang,
  onEdit,
}: PaymentTransferSummaryBannerProps) {
  const t = translations[lang];
  const isComplete = hasCompletePaymentTransferDetails(details, method);
  const methodLabel = getCashAgencyPaymentMethodLabel(method, lang);
  const summaryText = isComplete && details ? formatPaymentTransferDetailsInline(details, lang) : '';

  const savedLabel =
    method === 'transfer' ? t.paymentDetailsVirementSavedBadge : t.paymentDetailsSavedBadge;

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
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          )}
          <span>
            {methodLabel} — {isComplete ? savedLabel : t.paymentDetailsMissingBadge}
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
