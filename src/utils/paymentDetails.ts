import type {
  CardNetworkBrand,
  CardPaymentStatus,
  CardTerminalDetails,
  CashAgencyPaymentMethod,
  Language,
  PaymentTransferDetails,
  PurchasePaymentMethod,
  TpeProviderKind,
} from '../types';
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

const VALID_CARD_STATUSES = new Set<CardPaymentStatus>([
  'accepted',
  'declined',
  'pending',
  'cancelled',
]);

const VALID_CARD_BRANDS = new Set<CardNetworkBrand>([
  'visa',
  'mastercard',
  'cb',
  'amex',
  'maestro',
  'discover',
  'diners',
  'unionpay',
  'other',
]);

const VALID_TPE_PROVIDERS = new Set<TpeProviderKind>([
  'manual_tpe',
  'stripe_terminal',
  'sumup_cloud',
  'square_terminal',
  'concert_serial',
  'concert_local',
]);

export function normalizeCardBrand(raw: unknown): CardNetworkBrand {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (!s) return 'other';
  if (s.includes('visa')) return 'visa';
  if (s.includes('mastercard') || s === 'mc' || s.includes('eurocard')) return 'mastercard';
  if (s === 'cb' || s.includes('cartesbancaires') || s.includes('cartebancaire')) return 'cb';
  if (s.includes('amex') || s.includes('americanexpress')) return 'amex';
  if (s.includes('maestro')) return 'maestro';
  if (s.includes('discover')) return 'discover';
  if (s.includes('diners')) return 'diners';
  if (s.includes('unionpay')) return 'unionpay';
  if (VALID_CARD_BRANDS.has(s as CardNetworkBrand)) return s as CardNetworkBrand;
  return 'other';
}

export function extractLast4Digits(raw: unknown): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 4) return '';
  return digits.slice(-4);
}

export function formatMaskedPanLast4(raw: unknown): string {
  const last4 = extractLast4Digits(raw);
  return last4 ? `**** ${last4}` : '';
}

export function sanitizeCardTerminalDetails(raw: unknown): CardTerminalDetails | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const statusRaw = typeof obj.status === 'string' ? obj.status.trim().toLowerCase() : 'accepted';
  const status: CardPaymentStatus = VALID_CARD_STATUSES.has(statusRaw as CardPaymentStatus)
    ? (statusRaw as CardPaymentStatus)
    : 'accepted';
  const authorizationCode =
    typeof obj.authorizationCode === 'string'
      ? obj.authorizationCode.trim().toUpperCase().slice(0, 64)
      : '';
  const transactionReference =
    typeof obj.transactionReference === 'string'
      ? obj.transactionReference.trim().slice(0, 120)
      : '';
  const cardBrand = normalizeCardBrand(obj.cardBrand || obj.cardBrandLabel);
  const cardBrandLabel =
    typeof obj.cardBrandLabel === 'string' ? obj.cardBrandLabel.trim().slice(0, 40) : '';
  const maskedPanLast4 = formatMaskedPanLast4(obj.maskedPanLast4);
  const terminalId =
    typeof obj.terminalId === 'string' ? obj.terminalId.trim().slice(0, 64) : '';
  const providerRaw = typeof obj.provider === 'string' ? obj.provider.trim() : '';
  const provider: TpeProviderKind | undefined = VALID_TPE_PROVIDERS.has(
    providerRaw as TpeProviderKind
  )
    ? (providerRaw as TpeProviderKind)
    : undefined;
  const aid = typeof obj.aid === 'string' ? obj.aid.trim().toUpperCase().slice(0, 32) : '';
  const capturedAt =
    typeof obj.capturedAt === 'string' ? obj.capturedAt.trim().slice(0, 40) : '';

  if (!authorizationCode && !transactionReference && !maskedPanLast4) {
    return undefined;
  }

  return {
    status,
    authorizationCode,
    transactionReference,
    cardBrand,
    ...(cardBrandLabel ? { cardBrandLabel } : {}),
    maskedPanLast4,
    ...(terminalId ? { terminalId } : {}),
    ...(provider ? { provider } : {}),
    ...(aid ? { aid } : {}),
    ...(capturedAt ? { capturedAt } : {}),
  };
}

export function hasCompleteCardTerminalDetails(
  details: CardTerminalDetails | undefined | null
): boolean {
  if (!details) return false;
  return Boolean(
    details.status === 'accepted' &&
      details.authorizationCode.trim() &&
      details.transactionReference.trim() &&
      extractLast4Digits(details.maskedPanLast4).length === 4 &&
      Boolean(details.cardBrand)
  );
}

export function getCardNetworkBrandLabel(
  brand: CardNetworkBrand | string | undefined,
  customLabel?: string
): string {
  switch (brand) {
    case 'visa':
      return 'Visa';
    case 'mastercard':
      return 'Mastercard';
    case 'cb':
      return 'Cartes Bancaires (CB)';
    case 'amex':
      return 'American Express';
    case 'maestro':
      return 'Maestro';
    case 'discover':
      return 'Discover';
    case 'diners':
      return 'Diners Club';
    case 'unionpay':
      return 'UnionPay';
    default:
      return customLabel?.trim() || 'Carte bancaire';
  }
}

export function getCardPaymentStatusLabel(
  status: CardPaymentStatus | string | undefined,
  lang: Language
): string {
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  if (status === 'accepted') {
    return isAr ? 'مقبول' : isEn ? 'Accepted' : isEs ? 'Aceptado' : 'Accepté';
  }
  if (status === 'declined') {
    return isAr ? 'مرفوض' : isEn ? 'Declined' : isEs ? 'Rechazado' : 'Refusé';
  }
  if (status === 'cancelled') {
    return isAr ? 'ملغى' : isEn ? 'Cancelled' : isEs ? 'Cancelado' : 'Annulé';
  }
  return isAr ? 'قيد الانتظار' : isEn ? 'Pending' : isEs ? 'Pendiente' : 'En attente';
}

export function getTpeProviderLabel(
  provider: TpeProviderKind | string | undefined,
  lang: Language
): string {
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  switch (provider) {
    case 'stripe_terminal':
      return 'Stripe Terminal';
    case 'sumup_cloud':
      return 'SumUp Cloud';
    case 'square_terminal':
      return 'Square Terminal';
    case 'concert_serial':
      return isAr
        ? 'جهاز الدفع USB/سيريال (Concert E+)'
        : isEn
          ? 'USB/Serial POS (Concert E+)'
          : isEs
            ? 'TPV USB/Serie (Concert E+)'
            : 'TPE USB / Série (Concert E+)';
    case 'concert_local':
      return isAr
        ? 'جهاز الدفع عبر الشبكة (Concert IP)'
        : isEn
          ? 'Local Network POS (Concert IP)'
          : isEs
            ? 'TPV Red Local (Concert IP)'
            : 'TPE Réseau Local (Concert IP)';
    default:
      return isAr
        ? 'إيصال جهاز الدفع TPE'
        : isEn
          ? 'POS Terminal Ticket'
          : isEs
            ? 'Ticket TPV'
            : 'Ticket TPE';
  }
}

export function formatCardTerminalDetailsInline(
  details: CardTerminalDetails | undefined | null,
  lang: Language
): string {
  if (!details) return '';
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const statusLabel = getCardPaymentStatusLabel(details.status, lang);
  const brandLabel = getCardNetworkBrandLabel(details.cardBrand, details.cardBrandLabel);
  const pan = formatMaskedPanLast4(details.maskedPanLast4);
  const parts: string[] = [
    `${isAr ? 'الحالة' : isEn ? 'Status' : isEs ? 'Estado' : 'Statut'}: ${statusLabel}`,
    `${brandLabel}${pan ? ` ${pan}` : ''}`.trim(),
  ];
  if (details.authorizationCode.trim()) {
    parts.push(
      `${isAr ? 'رمز الترخيص' : isEn ? 'Auth' : isEs ? 'Aut' : 'Aut.'}: ${details.authorizationCode.trim()}`
    );
  }
  if (details.transactionReference.trim()) {
    parts.push(
      `${isAr ? 'المرجع' : isEn ? 'Ref' : isEs ? 'Ref' : 'Réf.'}: ${details.transactionReference.trim()}`
    );
  }
  return parts.join(' · ');
}
