import React from 'react';
import { Calendar, FileText, Landmark, Phone, UserCheck } from 'lucide-react';
import { formatCurrency, translations } from '../i18n';
import type { Language, PosSaleInstrumentInput, PurchasePaymentMethod } from '../types';

export type PortfolioInstrumentMethod = 'check' | 'bill_of_exchange';

export function isPortfolioInstrumentMethod(
  method: PurchasePaymentMethod | string | undefined | null
): method is PortfolioInstrumentMethod {
  return method === 'check' || method === 'bill_of_exchange';
}

export function createDefaultInstrumentDraft(
  instrumentType: PortfolioInstrumentMethod,
  opts?: {
    holderName?: string;
    customerPhone?: string;
    amountMad?: number;
    receiptDate?: string;
    dueDate?: string;
    blNumber?: string;
    instrumentNumber?: string;
    bankName?: string;
    notes?: string;
  }
): PosSaleInstrumentInput {
  const today = new Date().toISOString().slice(0, 10);
  const receiptDate = (opts?.receiptDate || '').trim() || today;
  const dueDate = (opts?.dueDate || '').trim() || receiptDate;
  return {
    instrumentType,
    holderName: (opts?.holderName || '').trim(),
    customerPhone: (opts?.customerPhone || '').trim(),
    bankName: (opts?.bankName || '').trim(),
    instrumentNumber: (opts?.instrumentNumber || '').trim(),
    amount: Math.max(0, Math.round((Number(opts?.amountMad) || 0) * 100) / 100),
    blNumber: (opts?.blNumber || '').trim(),
    receiptDate,
    dueDate,
    notes: (opts?.notes || '').trim(),
  };
}

export function validatePortfolioInstrumentDrafts(
  drafts: PosSaleInstrumentInput[],
  lang: Language
): string | null {
  const t = translations[lang];
  for (const draft of drafts) {
    const typeLabel =
      draft.instrumentType === 'bill_of_exchange'
        ? t.portfolioTypeBillOfExchange
        : t.portfolioTypeCheck;
    if (
      !draft.bankName.trim() ||
      !draft.instrumentNumber.trim() ||
      !draft.holderName.trim() ||
      !draft.dueDate.trim()
    ) {
      return `${t.portfolioValidationRequired} ${typeLabel}`;
    }
  }
  return null;
}

interface PaymentInstrumentInputsProps {
  lang: Language;
  currency: string;
  partyRole: 'client' | 'administration';
  drafts: PosSaleInstrumentInput[];
  onChange: (nextDrafts: PosSaleInstrumentInput[]) => void;
  compact?: boolean;
}

export function PaymentInstrumentInputs({
  lang,
  currency,
  partyRole,
  drafts,
  onChange,
  compact = false,
}: PaymentInstrumentInputsProps) {
  const t = translations[lang];

  if (drafts.length === 0) return null;

  const updateField = (
    index: number,
    patch: Partial<PosSaleInstrumentInput>
  ) => {
    const next = drafts.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item
    );
    onChange(next);
  };

  return (
    <div
      className={`${compact ? 'space-y-2.5' : 'space-y-3'} rounded-xl border p-3 ${
        partyRole === 'administration'
          ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/25'
          : 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/25'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-bold ${
            partyRole === 'administration'
              ? 'text-amber-800 dark:text-amber-300'
              : 'text-emerald-800 dark:text-emerald-300'
          }`}
        >
          <Landmark className="h-3.5 w-3.5" />
          {t.posInstrumentSectionTitle}
        </span>
        <span
          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
            partyRole === 'administration'
              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'
          }`}
        >
          {partyRole === 'administration'
            ? t.portfolioDirectionOutgoing
            : t.portfolioDirectionIncoming}
        </span>
      </div>

      {drafts.map((draft, idx) => {
        const typeLabel =
          draft.instrumentType === 'bill_of_exchange'
            ? t.portfolioTypeBillOfExchange
            : t.portfolioTypeCheck;

        return (
          <div
            key={`${draft.instrumentType}-${idx}`}
            className="space-y-2.5 rounded-lg border border-[#DCE7E0] bg-white p-3 dark:border-[#1E3B2B] dark:bg-[#0D1E15]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBF2EE] pb-2 dark:border-[#193224]">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#10261A] dark:text-emerald-100">
                <FileText className="h-3.5 w-3.5 text-[#115E3B] dark:text-emerald-400" />
                {typeLabel}
              </span>
              <span className="rounded-md bg-[#EBF5EF] px-2 py-0.5 text-xs font-extrabold text-[#115E3B] dark:bg-[#143022] dark:text-emerald-300">
                {formatCurrency(Number(draft.amount) || 0, currency, lang)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#415C4D] dark:text-emerald-200">
                  {t.portfolioBankLabel} *
                </label>
                <input
                  type="text"
                  value={draft.bankName}
                  onChange={(e) => updateField(idx, { bankName: e.target.value })}
                  placeholder="Attijariwafa, BMCE, BP, CIH..."
                  className="w-full rounded-lg border border-[#DCE7E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#10261A] focus:border-[#115E3B] focus:outline-none dark:border-[#214130] dark:bg-[#08130E] dark:text-emerald-50"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#415C4D] dark:text-emerald-200">
                  {t.portfolioNumberLabel} *
                </label>
                <input
                  type="text"
                  value={draft.instrumentNumber}
                  onChange={(e) => updateField(idx, { instrumentNumber: e.target.value })}
                  placeholder={draft.instrumentType === 'bill_of_exchange' ? 'LC-001234' : 'CHQ-001234'}
                  className="w-full rounded-lg border border-[#DCE7E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#10261A] focus:border-[#115E3B] focus:outline-none dark:border-[#214130] dark:bg-[#08130E] dark:text-emerald-50"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-[#415C4D] dark:text-emerald-200">
                  <UserCheck className="h-3 w-3" />
                  {t.portfolioHolderLabel} *
                </label>
                <input
                  type="text"
                  value={draft.holderName}
                  onChange={(e) => updateField(idx, { holderName: e.target.value })}
                  placeholder={partyRole === 'administration' ? 'Administration / Boutique' : 'Nom complet'}
                  className="w-full rounded-lg border border-[#DCE7E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#10261A] focus:border-[#115E3B] focus:outline-none dark:border-[#214130] dark:bg-[#08130E] dark:text-emerald-50"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-[#415C4D] dark:text-emerald-200">
                  <Phone className="h-3 w-3" />
                  {partyRole === 'administration' ? t.customerPhoneLabel : t.portfolioCustomerPhoneLabel}
                </label>
                <input
                  type="text"
                  value={draft.customerPhone || ''}
                  onChange={(e) => updateField(idx, { customerPhone: e.target.value })}
                  placeholder="+212 6..."
                  className="w-full rounded-lg border border-[#DCE7E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#10261A] focus:border-[#115E3B] focus:outline-none dark:border-[#214130] dark:bg-[#08130E] dark:text-emerald-50"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-[#415C4D] dark:text-emerald-200">
                  <Calendar className="h-3 w-3" />
                  {t.portfolioReceiptDateLabel}
                </label>
                <input
                  type="date"
                  value={draft.receiptDate}
                  onChange={(e) => updateField(idx, { receiptDate: e.target.value })}
                  className="w-full rounded-lg border border-[#DCE7E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#10261A] focus:border-[#115E3B] focus:outline-none dark:border-[#214130] dark:bg-[#08130E] dark:text-emerald-50"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-bold text-[#415C4D] dark:text-emerald-200">
                  <Calendar className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                  {t.portfolioDueDateLabel} *
                </label>
                <input
                  type="date"
                  value={draft.dueDate}
                  onChange={(e) => updateField(idx, { dueDate: e.target.value })}
                  className="w-full rounded-lg border border-[#DCE7E0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#10261A] focus:border-[#115E3B] focus:outline-none dark:border-[#214130] dark:bg-[#08130E] dark:text-emerald-50"
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
