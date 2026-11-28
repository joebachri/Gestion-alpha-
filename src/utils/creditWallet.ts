import type { Customer, Language } from '../types';
import { formatCurrency, formatNumber, translations } from '../i18n';

export type CustomerCreditStatus = 'none' | 'ok' | 'approaching' | 'exceeded';

export interface CustomerCreditStats {
  creditEnabled: boolean;
  creditLimitMad: number;
  alertThresholdPct: number;
  creditPurchasesMad: number;
  manualLoansMad: number;
  repaymentsMad: number;
  usedCreditMad: number;
  projectedUsedMad: number;
  remainingCreditMad: number;
  overLimitMad: number;
  utilizationPct: number;
  hasCollateralCheck: boolean;
  status: CustomerCreditStatus;
}

export function getPurchaseCreditMad(purchase: {
  paymentMethod?: string;
  totalPrice?: number;
  creditAmount?: number;
}): number {
  const explicit = Number(purchase.creditAmount) || 0;
  if (explicit > 0) return Math.round(explicit * 100) / 100;
  if (purchase.paymentMethod === 'credit') {
    return Math.max(0, Math.round((Number(purchase.totalPrice) || 0) * 100) / 100);
  }
  return 0;
}

export function computeCustomerCreditStats(
  customer: Customer,
  additionalCreditMad = 0
): CustomerCreditStats {
  const creditLimitMad = Math.max(0, Math.round((Number(customer.creditLimitMad) || 0) * 100) / 100);
  const rawThreshold = Number(customer.creditAlertThresholdPct);
  const alertThresholdPct =
    Number.isFinite(rawThreshold) && rawThreshold >= 50 && rawThreshold <= 99
      ? Math.round(rawThreshold)
      : 80;
  const creditEnabled = Boolean(customer.creditEnabled) || creditLimitMad > 0;

  const creditPurchasesMad = Math.round(
    (customer.purchases || []).reduce((sum, p) => sum + getPurchaseCreditMad(p), 0) * 100
  ) / 100;

  let manualLoansMad = 0;
  let repaymentsMad = 0;
  for (const tx of customer.creditTransactions || []) {
    const amt = Math.max(0, Number(tx.amount) || 0);
    if (tx.txType === 'loan') {
      manualLoansMad += amt;
    } else if (tx.txType === 'repayment') {
      repaymentsMad += amt;
    }
  }
  manualLoansMad = Math.round(manualLoansMad * 100) / 100;
  repaymentsMad = Math.round(repaymentsMad * 100) / 100;

  const usedCreditMad = Math.max(
    0,
    Math.round((creditPurchasesMad + manualLoansMad - repaymentsMad) * 100) / 100
  );
  const extra = Math.max(0, Number(additionalCreditMad) || 0);
  const projectedUsedMad = Math.max(0, Math.round((usedCreditMad + extra) * 100) / 100);
  const remainingCreditMad =
    creditLimitMad > 0 ? Math.max(0, Math.round((creditLimitMad - projectedUsedMad) * 100) / 100) : 0;
  const overLimitMad =
    creditLimitMad > 0 && projectedUsedMad > creditLimitMad
      ? Math.round((projectedUsedMad - creditLimitMad) * 100) / 100
      : 0;
  const utilizationPct =
    creditLimitMad > 0 ? Math.round((projectedUsedMad / creditLimitMad) * 1000) / 10 : 0;

  const hasCollateralCheck = Boolean(
    (customer.collateralCheckNumber || '').trim() ||
      (customer.collateralBankName || '').trim() ||
      (customer.collateralHolderName || '').trim() ||
      (Number(customer.collateralAmountMad) || 0) > 0
  );

  let status: CustomerCreditStatus = 'none';
  if (creditLimitMad > 0) {
    if (projectedUsedMad >= creditLimitMad) {
      status = 'exceeded';
    } else if (utilizationPct >= alertThresholdPct) {
      status = 'approaching';
    } else {
      status = 'ok';
    }
  }

  return {
    creditEnabled,
    creditLimitMad,
    alertThresholdPct,
    creditPurchasesMad,
    manualLoansMad,
    repaymentsMad,
    usedCreditMad,
    projectedUsedMad,
    remainingCreditMad,
    overLimitMad,
    utilizationPct,
    hasCollateralCheck,
    status,
  };
}

export function formatCreditLimitAlertMessage(
  customer: Customer,
  stats: CustomerCreditStats,
  currency: string,
  lang: Language
): string {
  const t = translations[lang];
  const pct = formatNumber(Math.min(999, stats.utilizationPct), lang);
  const usedStr = formatCurrency(stats.projectedUsedMad, currency, lang);
  const limitStr = formatCurrency(stats.creditLimitMad, currency, lang);
  const remStr = formatCurrency(stats.remainingCreditMad, currency, lang);

  if (stats.status === 'exceeded') {
    return `${t.creditAlertExceededPrefix} ${customer.name} (${customer.code}) — ${usedStr} / ${limitStr} (${pct}%)`;
  }
  return `${t.creditAlertApproachingPrefix} ${customer.name} (${customer.code}) — ${pct}% (${usedStr} / ${limitStr}, ${t.creditRemainingShort}: ${remStr})`;
}
