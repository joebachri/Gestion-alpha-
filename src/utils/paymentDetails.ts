import type { CashAgencyPaymentMethod, Language, PaymentTransferDetails, PurchasePaymentMethod } from '../types';
import { translations } from '../i18n';

export const CASH_AGENCY_PAYMENT_METHODS: readonly CashAgencyPaymentMethod[] = [
  'transfer',
  'wafacash',
  'cashplus',
  'chaabicash',
  'baridcash',
  'damancash',
] as const;

export function isCashAgencyPaymentMethod(
  method: unknown
): method is CashAgencyPaymentMethod {
  return (
    typeof method === 'string' &&
    (CASH_AGENCY_PAYMENT_METHODS as readonly string[]).includes(method)
  );
}

export function sanitizePaymentTransferDetails(
  raw: unknown,
  fallbackMethod?: PurchasePaymentMethod | string
): PaymentTransferDetails | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const rawMethod = typeof obj.method === 'string' ? obj.method.trim() : String(fallbackMethod || '').trim();
  if (!isCashAgencyPaymentMethod(rawMethod)) return undefined;

  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 160) : '';
  const address = typeof obj.address === 'string' ? obj.address.trim().slice(0, 260) : '';
  const phone = typeof obj.phone === 'string' ? obj.phone.trim().slice(0, 60) : '';
  const depositNumber =
    typeof obj.depositNumber === 'string' ? obj.depositNumber.trim().slice(0, 120) : '';

  if (!name && !address && !phone && !depositNumber) return undefined;

  return {
    method: rawMethod,
    name,
    address,
    phone,
    depositNumber,
  };
}

export function hasCompletePaymentTransferDetails(
  details: PaymentTransferDetails | undefined | null,
  expectedMethod?: string
): boolean {
  if (!details) return false;
  if (expectedMethod && details.method !== expectedMethod) return false;
  return Boolean(
    details.name.trim() &&
      details.address.trim() &&
      details.phone.trim() &&
      details.depositNumber.trim()
  );
}

export function formatPaymentTransferDetailsInline(
  details: PaymentTransferDetails | undefined | null,
  lang: Language
): string {
  if (!details) return '';
  const t = translations[lang];
  const parts: string[] = [];
  if (details.depositNumber.trim()) {
    const shortLabel =
      details.method === 'transfer'
        ? t.paymentDetailsVirementDepositShort
        : t.paymentDetailsDepositShort;
    parts.push(`${shortLabel}: ${details.depositNumber.trim()}`);
  }
  if (details.name.trim()) parts.push(details.name.trim());
  if (details.phone.trim()) parts.push(details.phone.trim());
  if (details.address.trim()) parts.push(details.address.trim());
  return parts.join(' · ');
}

export function getCashAgencyPaymentMethodLabel(
  method: CashAgencyPaymentMethod,
  lang: Language
): string {
  const t = translations[lang];
  if (method === 'transfer') return t.paymentTransfer;
  if (method === 'wafacash') return t.paymentWafacash;
  if (method === 'cashplus') return t.paymentCashplus;
  if (method === 'chaabicash') return t.paymentChaabicash;
  if (method === 'baridcash') return t.paymentBaridcash;
  return t.paymentDamancash;
}
