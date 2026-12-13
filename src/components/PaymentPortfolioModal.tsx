import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  FileSpreadsheet,
  FileText,
  Landmark,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  Customer,
  Language,
  PaymentInstrument,
  PaymentInstrumentDirection,
  PaymentInstrumentPartyRole,
  PaymentInstrumentPayload,
  PaymentInstrumentStatus,
  PaymentInstrumentType,
  PaymentPortfolioSummary,
  Supplier,
} from '../types';
import { formatCurrency, formatNumber, translations } from '../i18n';
import { convertFromMad, convertToMad } from '../utils/currency';
import { buildPaymentPortfolioExcelBlob } from '../utils/excel';
import { saveOrShareBlob } from '../utils/download';
import { getTodayIsoLocal } from '../utils/portfolioNotifications';

interface PaymentPortfolioModalProps {
  isOpen: boolean;
  lang: Language;
  currency: string;
  storeName?: string;
  instruments: PaymentInstrument[];
  summary: PaymentPortfolioSummary;
  customers: Customer[];
  suppliers: Supplier[];
  initialStatusFilter?: 'all' | 'urgent' | PaymentInstrumentStatus;
  focusedInstrumentId?: string | null;
  canDelete?: boolean;
  onClose: () => void;
  onCreate: (payload: PaymentInstrumentPayload) => Promise<void>;
  onUpdate: (id: string, payload: Partial<PaymentInstrumentPayload>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onNotify?: (message: string, tone?: 'success' | 'warning') => void;
}

type SortOption = 'due_asc' | 'due_desc' | 'receipt_desc' | 'receipt_asc';

export function PaymentPortfolioModal({
  isOpen,
  lang,
  currency,
  storeName = '',
  instruments,
  summary,
  customers,
  suppliers,
  initialStatusFilter = 'all',
  focusedInstrumentId = null,
  canDelete = true,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
  onNotify,
}: PaymentPortfolioModalProps) {
  const t = translations[lang];
  const todayIso = getTodayIsoLocal();

  const [searchQuery, setSearchQuery] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'all' | PaymentInstrumentDirection>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | PaymentInstrumentType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'urgent' | PaymentInstrumentStatus>(
    initialStatusFilter
  );
  const [dateTarget, setDateTarget] = useState<'dueDate' | 'receiptDate'>('dueDate');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('due_asc');
  const [exporting, setExporting] = useState(false);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Add / Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingInstrument, setEditingInstrument] = useState<PaymentInstrument | null>(null);
  const [formPartyRole, setFormPartyRole] = useState<PaymentInstrumentPartyRole>('client');
  const [formType, setFormType] = useState<PaymentInstrumentType>('check');
  const [formCustomerId, setFormCustomerId] = useState('');
  const [formCustomerName, setFormCustomerName] = useState('');
  const [formCustomerPhone, setFormCustomerPhone] = useState('');
  const [formSupplierId, setFormSupplierId] = useState('');
  const [formSupplierName, setFormSupplierName] = useState('');
  const [formSupplierPhone, setFormSupplierPhone] = useState('');
  const [formBankName, setFormBankName] = useState('');
  const [formInstrumentNumber, setFormInstrumentNumber] = useState('');
  const [formHolderName, setFormHolderName] = useState('');
  const [formAmountDisplay, setFormAmountDisplay] = useState('');
  const [formBlNumber, setFormBlNumber] = useState('');
  const [formReceiptDate, setFormReceiptDate] = useState(todayIso);
  const [formDueDate, setFormDueDate] = useState(todayIso);
  const [formStatus, setFormStatus] = useState<PaymentInstrumentStatus>('pending');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [formSaving, setFormSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStatusFilter(initialStatusFilter);
      setPendingDeleteId(null);
      setFormError('');
    } else {
      setFormOpen(false);
      setEditingInstrument(null);
    }
  }, [isOpen, initialStatusFilter]);

  const resetForm = (role: PaymentInstrumentPartyRole = 'client') => {
    setEditingInstrument(null);
    setFormPartyRole(role);
    setFormType('check');
    setFormCustomerId('');
    setFormCustomerName('');
    setFormCustomerPhone('');
    setFormSupplierId('');
    setFormSupplierName('');
    setFormSupplierPhone('');
    setFormBankName('');
    setFormInstrumentNumber('');
    setFormHolderName(role === 'administration' ? storeName.trim() || 'Administration' : '');
    setFormAmountDisplay('');
    setFormBlNumber('');
    setFormReceiptDate(todayIso);
    setFormDueDate(todayIso);
    setFormStatus('pending');
    setFormNotes('');
    setFormError('');
  };

  const openCreateForm = () => {
    resetForm('client');
    setFormOpen(true);
  };

  const openEditForm = (inst: PaymentInstrument) => {
    const role: PaymentInstrumentPartyRole =
      inst.partyRole || (inst.direction === 'outgoing' ? 'administration' : 'client');
    setEditingInstrument(inst);
    setFormPartyRole(role);
    setFormType(inst.instrumentType);
    setFormCustomerId(inst.customerId || '');
    setFormCustomerName(inst.customerName || '');
    setFormCustomerPhone(inst.customerPhone || '');
    setFormSupplierId(inst.supplierId || '');
    setFormSupplierName(inst.supplierName || '');
    setFormSupplierPhone(inst.supplierPhone || '');
    setFormBankName(inst.bankName || '');
    setFormInstrumentNumber(inst.instrumentNumber || '');
    setFormHolderName(inst.holderName || '');
    setFormAmountDisplay(String(convertFromMad(Number(inst.amount) || 0, currency)));
    setFormBlNumber(inst.blNumber || inst.invoiceNumber || '');
    setFormReceiptDate(inst.receiptDate || todayIso);
    setFormDueDate(inst.dueDate || inst.receiptDate || todayIso);
    setFormStatus(inst.status || 'pending');
    setFormNotes(inst.notes || '');
    setFormError('');
    setFormOpen(true);
  };

  const handlePartyRoleChange = (nextRole: PaymentInstrumentPartyRole) => {
    setFormPartyRole(nextRole);
    if (!editingInstrument) {
      if (nextRole === 'administration' && !formHolderName.trim()) {
        setFormHolderName(storeName.trim() || 'Administration');
      } else if (nextRole === 'client' && formHolderName === (storeName.trim() || 'Administration')) {
        setFormHolderName(formCustomerName.trim());
      }
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formSaving) return;

    if (formType === 'card') {
      if (!formHolderName.trim() || !formInstrumentNumber.trim()) {
        setFormError(t.portfolioValidationCardRequired);
        return;
      }
    } else if (
      !formBankName.trim() ||
      !formInstrumentNumber.trim() ||
      !formHolderName.trim() ||
      !formDueDate.trim()
    ) {
      const typeLabel =
        formType === 'bill_of_exchange' ? t.portfolioTypeBillOfExchange : t.portfolioTypeCheck;
      setFormError(`${t.portfolioValidationRequired} ${typeLabel}`);
      return;
    }

    const amountMad =
      Math.round(convertToMad(Math.max(0, Number(formAmountDisplay) || 0), currency) * 100) / 100;
    const direction: PaymentInstrumentDirection =
      formPartyRole === 'administration' ? 'outgoing' : 'incoming';

    const payload: PaymentInstrumentPayload = {
      instrumentType: formType,
      direction,
      partyRole: formPartyRole,
      sourceType: editingInstrument?.sourceType || 'manual',
      sourceId: editingInstrument?.sourceId || '',
      invoiceId: editingInstrument?.invoiceId || '',
      invoiceNumber: editingInstrument?.invoiceNumber || '',
      blNumber: formBlNumber.trim(),
      customerId: formPartyRole === 'client' ? formCustomerId : '',
      customerName: formPartyRole === 'client' ? formCustomerName.trim() : '',
      customerPhone: formPartyRole === 'client' ? formCustomerPhone.trim() : '',
      supplierId: formPartyRole === 'administration' ? formSupplierId : '',
      supplierName: formPartyRole === 'administration' ? formSupplierName.trim() : '',
      supplierPhone: formPartyRole === 'administration' ? formSupplierPhone.trim() : '',
      holderName: formHolderName.trim(),
      bankName: formBankName.trim(),
      instrumentNumber: formInstrumentNumber.trim(),
      amount: amountMad,
      receiptDate: formReceiptDate || todayIso,
      dueDate: formDueDate || formReceiptDate || todayIso,
      status: formStatus,
      notes: formNotes.trim(),
    };

    setFormSaving(true);
    setFormError('');
    try {
      if (editingInstrument) {
        await onUpdate(editingInstrument.id, payload);
      } else {
        await onCreate(payload);
      }
      onNotify?.(t.portfolioSavedToast);
      setFormOpen(false);
      setEditingInstrument(null);
    } catch {
      setFormError(t.errorSave);
    } finally {
      setFormSaving(false);
    }
  };

  const handleQuickStatus = async (inst: PaymentInstrument, nextStatus: PaymentInstrumentStatus) => {
    if (updatingId) return;
    setUpdatingId(inst.id);
    try {
      await onUpdate(inst.id, { status: nextStatus });
      onNotify?.(t.portfolioStatusUpdatedToast);
    } catch {
      onNotify?.(t.errorSave, 'warning');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    if (updatingId) return;
    setUpdatingId(id);
    try {
      await onDelete(id);
      setPendingDeleteId(null);
      onNotify?.(t.portfolioDeletedToast);
    } catch {
      onNotify?.(t.errorSave, 'warning');
    } finally {
      setUpdatingId(null);
    }
  };

  const isInstrumentUrgent = (inst: PaymentInstrument): boolean => {
    if (inst.status === 'bounced') return true;
    if (inst.status !== 'pending' && inst.status !== 'deposited') return false;
    const due = inst.dueDate || inst.receiptDate;
    if (!due) return false;
    const dToday = new Date(`${todayIso}T00:00:00Z`).getTime();
    const dDue = new Date(`${due.slice(0, 10)}T00:00:00Z`).getTime();
    if (!Number.isFinite(dDue)) return false;
    const diffDays = Math.round((dDue - dToday) / 86_400_000);
    return diffDays <= 7;
  };

  const filteredInstruments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = instruments.filter((inst) => {
      const dir: PaymentInstrumentDirection = inst.direction === 'outgoing' ? 'outgoing' : 'incoming';
      if (directionFilter !== 'all' && dir !== directionFilter) return false;
      if (typeFilter !== 'all' && inst.instrumentType !== typeFilter) return false;
      if (statusFilter === 'urgent') {
        if (!isInstrumentUrgent(inst)) return false;
      } else if (statusFilter !== 'all' && inst.status !== statusFilter) {
        return false;
      }

      const targetDate = (dateTarget === 'dueDate' ? inst.dueDate : inst.receiptDate) || '';
      if (dateFrom && targetDate && targetDate < dateFrom) return false;
      if (dateTo && targetDate && targetDate > dateTo) return false;

      if (q) {
        const hay = [
          inst.instrumentNumber,
          inst.bankName,
          inst.holderName,
          inst.customerName,
          inst.customerPhone,
          inst.supplierName || '',
          inst.supplierPhone || '',
          inst.blNumber,
          inst.invoiceNumber,
          inst.notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'due_asc') return (a.dueDate || '').localeCompare(b.dueDate || '');
      if (sortBy === 'due_desc') return (b.dueDate || '').localeCompare(a.dueDate || '');
      if (sortBy === 'receipt_desc')
        return (b.receiptDate || '').localeCompare(a.receiptDate || '');
      return (a.receiptDate || '').localeCompare(b.receiptDate || '');
    });
    return list;
  }, [
    instruments,
    searchQuery,
    directionFilter,
    typeFilter,
    statusFilter,
    dateTarget,
    dateFrom,
    dateTo,
    sortBy,
  ]);

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = buildPaymentPortfolioExcelBlob(filteredInstruments, currency, lang);
      await saveOrShareBlob(
        blob,
        `portefeuille-effets-${todayIso}.xlsx`,
        t.portfolioTitle
      );
    } finally {
      setExporting(false);
    }
  };

  if (!isOpen) return null;

  const typeLabel = (type: PaymentInstrumentType) => {
    if (type === 'bill_of_exchange') return t.portfolioTypeBillOfExchange;
    if (type === 'card') return t.portfolioTypeCard;
    return t.portfolioTypeCheck;
  };

  const statusLabel = (st: PaymentInstrumentStatus) => {
    if (st === 'deposited') return t.portfolioStatusDeposited;
    if (st === 'collected') return t.portfolioStatusCollected;
    if (st === 'bounced') return t.portfolioStatusBounced;
    if (st === 'cancelled') return t.portfolioStatusCancelled;
    return t.portfolioStatusPending;
  };

  const sourceLabel = (src?: string) => {
    if (src === 'pos_sale') return t.portfolioSourceSale;
    if (src === 'customer_purchase') return t.portfolioSourceCustomerPurchase;
    if (src === 'customer_credit') return t.portfolioSourceCustomerCredit;
    if (src === 'supplier_purchase' || src === 'purchase_order')
      return t.portfolioSourceSupplierPurchase;
    return t.portfolioSourceManual;
  };

  const statusBadgeClass = (st: PaymentInstrumentStatus) => {
    if (st === 'collected') {
      return 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300';
    }
    if (st === 'deposited') {
      return 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300';
    }
    if (st === 'bounced') {
      return 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300';
    }
    if (st === 'cancelled') {
      return 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-400';
    }
    return 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300';
  };

  const inputClass =
    'min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E]';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[95dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-3xl border border-[#DCE7E0] bg-white shadow-2xl sm:rounded-3xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE7E0] px-5 py-4 dark:border-[#1E3A2D]">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
              <Landmark className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {t.portfolioTitle}
              </h2>
              <p className="truncate text-xs text-[#335947] dark:text-[#9EC0AE]">
                {t.portfolioSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={exporting || filteredInstruments.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] disabled:opacity-50 dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#34D399]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span className="hidden sm:inline">{t.portfolioExportExcel}</span>
            </button>

            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3.5 text-xs font-bold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.portfolioAddButton}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => setStatusFilter('pending')}
              className="rounded-2xl border border-amber-200 bg-amber-50/75 p-3.5 text-start transition-colors hover:border-amber-400 dark:border-amber-900/50 dark:bg-amber-950/25"
            >
              <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                {t.portfolioKpiPending}
              </p>
              <p className="tabular-nums mt-1 font-display text-lg font-extrabold text-[#0B1F16] dark:text-[#F2F9F5]">
                {formatCurrency(summary.pendingAmountMad, currency, lang)}
              </p>
              <div className="tabular-nums mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                <span>{formatNumber(summary.pendingCount, lang)}</span>
                {typeof summary.incomingPendingAmountMad === 'number' &&
                  summary.incomingPendingAmountMad > 0 && (
                    <span className="text-emerald-700 dark:text-emerald-300">
                      ↓ {formatCurrency(summary.incomingPendingAmountMad, currency, lang)}
                    </span>
                  )}
                {typeof summary.outgoingPendingAmountMad === 'number' &&
                  summary.outgoingPendingAmountMad > 0 && (
                    <span className="text-amber-700 dark:text-amber-300">
                      ↑ {formatCurrency(summary.outgoingPendingAmountMad, currency, lang)}
                    </span>
                  )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('urgent')}
              className="rounded-2xl border border-orange-200 bg-orange-50/75 p-3.5 text-start transition-colors hover:border-orange-400 dark:border-orange-900/50 dark:bg-orange-950/25"
            >
              <p className="flex items-center gap-1 text-[11px] font-bold text-orange-800 dark:text-orange-300">
                <Clock className="h-3.5 w-3.5" />
                <span>{t.portfolioKpiDueSoon}</span>
              </p>
              <p className="tabular-nums mt-1 font-display text-lg font-extrabold text-[#0B1F16] dark:text-[#F2F9F5]">
                {formatCurrency(summary.dueSoonAmountMad, currency, lang)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                {formatNumber(summary.dueSoonCount, lang)}
                {(summary.overdueCount || 0) > 0 && (
                  <span className="ms-1.5 font-bold text-red-600 dark:text-red-400">
                    · {formatNumber(summary.overdueCount || 0, lang)} {t.portfolioOverdueTag}
                  </span>
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('collected')}
              className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-3.5 text-start transition-colors hover:border-emerald-400 dark:border-emerald-900/50 dark:bg-emerald-950/25"
            >
              <p className="flex items-center gap-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{t.portfolioKpiCollected}</span>
              </p>
              <p className="tabular-nums mt-1 font-display text-lg font-extrabold text-[#115E3B] dark:text-[#34D399]">
                {formatCurrency(summary.collectedAmountMad, currency, lang)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                {formatNumber(summary.collectedCount, lang)}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('bounced')}
              className="rounded-2xl border border-red-200 bg-red-50/75 p-3.5 text-start transition-colors hover:border-red-400 dark:border-red-900/50 dark:bg-red-950/25"
            >
              <p className="flex items-center gap-1 text-[11px] font-bold text-red-700 dark:text-red-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{t.portfolioKpiBounced}</span>
              </p>
              <p className="tabular-nums mt-1 font-display text-lg font-extrabold text-red-700 dark:text-red-300">
                {formatCurrency(summary.bouncedAmountMad, currency, lang)}
              </p>
              <p className="tabular-nums mt-1 text-[11px] text-red-600 dark:text-red-400">
                {formatNumber(summary.bouncedCount, lang)}
              </p>
            </button>
          </div>

          {/* Add / Edit Inline Panel */}
          {formOpen && (
            <form
              onSubmit={(e) => void handleFormSubmit(e)}
              className="space-y-3 rounded-2xl border border-[#115E3B]/35 bg-[#ECF7F1]/55 p-4 dark:border-[#10B981]/30 dark:bg-[#132B20]/50"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {editingInstrument ? t.portfolioEditTitle : t.portfolioNewTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingInstrument(null);
                  }}
                  className="text-xs font-semibold text-[#335947] hover:underline dark:text-[#9EC0AE]"
                >
                  {t.cancel}
                </button>
              </div>

              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {t.portfolioPartyRoleLabel}
                  </label>
                  <select
                    value={formPartyRole}
                    onChange={(e) =>
                      handlePartyRoleChange(e.target.value as PaymentInstrumentPartyRole)
                    }
                    className={inputClass}
                  >
                    <option value="client">{t.portfolioDirectionIncoming}</option>
                    <option value="administration">{t.portfolioDirectionOutgoing}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {t.portfolioTypeAll}
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as PaymentInstrumentType)}
                    className={inputClass}
                  >
                    <option value="check">{t.portfolioTypeCheck}</option>
                    <option value="bill_of_exchange">{t.portfolioTypeBillOfExchange}</option>
                    <option value="card">{t.portfolioTypeCard}</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {t.portfolioStatusLabel}
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as PaymentInstrumentStatus)}
                    className={inputClass}
                  >
                    <option value="pending">{t.portfolioStatusPending}</option>
                    <option value="deposited">{t.portfolioStatusDeposited}</option>
                    <option value="collected">{t.portfolioStatusCollected}</option>
                    <option value="bounced">{t.portfolioStatusBounced}</option>
                    <option value="cancelled">{t.portfolioStatusCancelled}</option>
                  </select>
                </div>
              </div>

              {formPartyRole === 'client' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {customers.length > 0 && (
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                        {t.posSelectCustomer}
                      </label>
                      <select
                        value={formCustomerId}
                        onChange={(e) => {
                          const cid = e.target.value;
                          setFormCustomerId(cid);
                          const match = customers.find((c) => c.id === cid);
                          if (match) {
                            setFormCustomerName(match.name);
                            setFormCustomerPhone(match.phone || '');
                            if (!formHolderName.trim()) setFormHolderName(match.name);
                          }
                        }}
                        className={inputClass}
                      >
                        <option value="">{t.posWalkInCustomer}</option>
                        {customers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                      {t.posCustomerLabel}
                    </label>
                    <input
                      type="text"
                      value={formCustomerName}
                      onChange={(e) => setFormCustomerName(e.target.value)}
                      placeholder={t.posCustomerNamePlaceholder}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                      {t.portfolioCustomerPhoneLabel}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={formCustomerPhone}
                      onChange={(e) => setFormCustomerPhone(e.target.value)}
                      placeholder="+212 6..."
                      className={inputClass}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {suppliers.length > 0 && (
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                        {t.portfolioSupplierLabel}
                      </label>
                      <select
                        value={formSupplierId}
                        onChange={(e) => {
                          const sid = e.target.value;
                          setFormSupplierId(sid);
                          const match = suppliers.find((s) => s.id === sid);
                          if (match) {
                            setFormSupplierName(match.name);
                            setFormSupplierPhone(match.phone || '');
                          }
                        }}
                        className={inputClass}
                      >
                        <option value="">—</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.code} — {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                      {t.portfolioSupplierLabel}
                    </label>
                    <input
                      type="text"
                      value={formSupplierName}
                      onChange={(e) => setFormSupplierName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                      {t.customerPhoneLabel}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={formSupplierPhone}
                      onChange={(e) => setFormSupplierPhone(e.target.value)}
                      placeholder="+212 6..."
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {formType === 'card' ? t.portfolioBankCardLabel : t.portfolioBankLabel} *
                  </label>
                  <input
                    type="text"
                    value={formBankName}
                    onChange={(e) => setFormBankName(e.target.value)}
                    placeholder="Attijariwafa, BMCE, BP..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {formType === 'card' ? t.portfolioCardNumberLabel : t.portfolioNumberLabel} *
                  </label>
                  <input
                    type="text"
                    value={formInstrumentNumber}
                    onChange={(e) => setFormInstrumentNumber(e.target.value)}
                    placeholder={formType === 'bill_of_exchange' ? 'LC-001234' : 'CHQ-001234'}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {formType === 'card' ? t.portfolioCardHolderLabel : t.portfolioHolderLabel} *
                  </label>
                  <input
                    type="text"
                    value={formHolderName}
                    onChange={(e) => setFormHolderName(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {t.portfolioAmountLabel} ({currency}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formAmountDisplay}
                    onChange={(e) => setFormAmountDisplay(e.target.value)}
                    className={`${inputClass} tabular-nums font-bold`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {t.portfolioBlNumberLabel}
                  </label>
                  <input
                    type="text"
                    value={formBlNumber}
                    onChange={(e) => setFormBlNumber(e.target.value)}
                    placeholder="BL..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {t.portfolioReceiptDateLabel}
                  </label>
                  <input
                    type="date"
                    value={formReceiptDate}
                    onChange={(e) => setFormReceiptDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {formType === 'card'
                      ? t.portfolioCardSettlementDateLabel
                      : t.portfolioDueDateLabel}{' '}
                    *
                  </label>
                  <input
                    type="date"
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="mb-1 block text-[11px] font-bold text-[#335947] dark:text-[#9EC0AE]">
                    {t.purchaseNotesLabel}
                  </label>
                  <input
                    type="text"
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder={t.purchaseNotesPlaceholder}
                    className={inputClass}
                  />
                </div>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#115E3B] px-5 text-xs font-bold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  <Check className="h-4 w-4" />
                  <span>{formSaving ? t.saving : t.save}</span>
                </button>
              </div>
            </form>
          )}

          {/* Filters Toolbar */}
          <div className="space-y-2.5 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search
                  className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B8A79] ${
                    lang === 'ar' ? 'right-3' : 'left-3'
                  }`}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.portfolioSearchPlaceholder}
                  className={`${inputClass} ${lang === 'ar' ? 'pr-9' : 'pl-9'}`}
                />
              </div>

              <select
                value={directionFilter}
                onChange={(e) =>
                  setDirectionFilter(e.target.value as 'all' | PaymentInstrumentDirection)
                }
                className={inputClass}
              >
                <option value="all">{t.portfolioDirectionAll}</option>
                <option value="incoming">{t.portfolioDirectionIncoming}</option>
                <option value="outgoing">{t.portfolioDirectionOutgoing}</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | PaymentInstrumentType)}
                className={inputClass}
              >
                <option value="all">{t.portfolioTypeAll}</option>
                <option value="check">{t.portfolioTypeCheck}</option>
                <option value="bill_of_exchange">{t.portfolioTypeBillOfExchange}</option>
                <option value="card">{t.portfolioTypeCard}</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as 'all' | 'urgent' | PaymentInstrumentStatus
                  )
                }
                className={inputClass}
              >
                <option value="all">{t.portfolioStatusAll}</option>
                <option value="urgent">{t.portfolioKpiDueSoon}</option>
                <option value="pending">{t.portfolioStatusPending}</option>
                <option value="deposited">{t.portfolioStatusDeposited}</option>
                <option value="collected">{t.portfolioStatusCollected}</option>
                <option value="bounced">{t.portfolioStatusBounced}</option>
                <option value="cancelled">{t.portfolioStatusCancelled}</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <select
                value={dateTarget}
                onChange={(e) => setDateTarget(e.target.value as 'dueDate' | 'receiptDate')}
                className={inputClass}
              >
                <option value="dueDate">
                  {t.portfolioDateFilterTarget}: {t.portfolioDateTargetDue}
                </option>
                <option value="receiptDate">
                  {t.portfolioDateFilterTarget}: {t.portfolioDateTargetReceipt}
                </option>
              </select>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="From"
                className={inputClass}
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="To"
                className={inputClass}
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className={inputClass}
              >
                <option value="due_asc">
                  {t.portfolioSortLabel}: {t.portfolioSortDueAsc}
                </option>
                <option value="due_desc">
                  {t.portfolioSortLabel}: {t.portfolioSortDueDesc}
                </option>
                <option value="receipt_desc">
                  {t.portfolioSortLabel}: {t.portfolioSortReceiptDesc}
                </option>
                <option value="receipt_asc">
                  {t.portfolioSortLabel}: {t.portfolioSortReceiptAsc}
                </option>
              </select>
            </div>
          </div>

          {/* Instruments List */}
          {filteredInstruments.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] px-6 py-12 text-center dark:border-[#1E3A2D] dark:bg-[#091611]">
              <Landmark className="mx-auto mb-2.5 h-8 w-8 text-[#115E3B]/50 dark:text-[#34D399]/50" />
              <p className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {t.portfolioEmptyTitle}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-[#335947] dark:text-[#9EC0AE]">
                {t.portfolioEmptySubtitle}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredInstruments.map((inst) => {
                const isOutgoing = inst.direction === 'outgoing';
                const isOpenStatus = inst.status === 'pending' || inst.status === 'deposited';
                const due = (inst.dueDate || inst.receiptDate || '').slice(0, 10);
                const isOverdue = isOpenStatus && due && due < todayIso;
                const isToday = isOpenStatus && due && due === todayIso;
                const isFocused = focusedInstrumentId === inst.id;
                const isDeleting = pendingDeleteId === inst.id;
                const counterparty = isOutgoing
                  ? inst.supplierName || inst.holderName
                  : inst.customerName || inst.holderName;
                const phone = isOutgoing ? inst.supplierPhone || '' : inst.customerPhone || '';

                return (
                  <div
                    key={inst.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isFocused
                        ? 'border-[#115E3B] bg-[#ECF7F1]/75 ring-2 ring-[#115E3B]/25 dark:border-[#10B981] dark:bg-[#132B20]/70'
                        : isOverdue || inst.status === 'bounced'
                        ? 'border-red-200 bg-red-50/35 dark:border-red-900/50 dark:bg-red-950/15'
                        : 'border-[#DCE7E0] bg-white dark:border-[#1E3A2D] dark:bg-[#091611]'
                    }`}
                  >
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              isOutgoing
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'
                            }`}
                          >
                            {isOutgoing ? (
                              <ArrowUpRight className="h-3 w-3" />
                            ) : (
                              <ArrowDownLeft className="h-3 w-3" />
                            )}
                            <span>
                              {isOutgoing
                                ? t.portfolioDirectionOutgoing
                                : t.portfolioDirectionIncoming}
                            </span>
                          </span>

                          <span className="inline-flex items-center gap-1 rounded-md border border-[#DCE7E0] bg-[#F7FAF8] px-2 py-0.5 text-[11px] font-bold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]">
                            {inst.instrumentType === 'card' ? (
                              <CreditCard className="h-3 w-3" />
                            ) : (
                              <FileText className="h-3 w-3" />
                            )}
                            <span>{typeLabel(inst.instrumentType)}</span>
                          </span>

                          <span className="font-mono-code text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
                            #{inst.instrumentNumber || '—'}
                          </span>

                          {inst.bankName && (
                            <span className="text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                              · {inst.bankName}
                            </span>
                          )}

                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${statusBadgeClass(
                              inst.status
                            )}`}
                          >
                            {statusLabel(inst.status)}
                          </span>

                          {isOverdue && (
                            <span className="rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">
                              {t.portfolioOverdueTag}
                            </span>
                          )}
                          {isToday && (
                            <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
                              {t.portfolioTodayTag}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
                          <span className="font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                            {counterparty}
                          </span>
                          {inst.holderName && inst.holderName !== counterparty && (
                            <span>
                              ({t.portfolioHolderLabel}: {inst.holderName})
                            </span>
                          )}
                          {phone && (
                            <span dir="ltr" className="inline-flex items-center gap-1 tabular-nums">
                              <Phone className="h-3 w-3" />
                              {phone}
                            </span>
                          )}
                          <span className="rounded bg-[#F7FAF8] px-1.5 py-0.5 text-[11px] dark:bg-[#0F2119]">
                            {sourceLabel(inst.sourceType)}
                          </span>
                          {(inst.blNumber || inst.invoiceNumber) && (
                            <span className="font-mono-code font-semibold text-[#115E3B] dark:text-[#34D399]">
                              {inst.blNumber || inst.invoiceNumber}
                            </span>
                          )}
                        </div>

                        <div className="tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {t.portfolioReceiptDateLabel}: {inst.receiptDate || '—'}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                            <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                            {t.portfolioDueDateLabel}: {inst.dueDate || '—'}
                          </span>
                          {inst.notes && <span className="italic">· {inst.notes}</span>}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-col lg:items-end">
                        <span className="tabular-nums font-display text-base font-extrabold text-[#115E3B] dark:text-[#34D399]">
                          {formatCurrency(inst.amount, currency, lang)}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {inst.status === 'pending' && !isOutgoing && (
                            <button
                              type="button"
                              disabled={updatingId === inst.id}
                              onClick={() => void handleQuickStatus(inst, 'deposited')}
                              className="min-h-[34px] rounded-lg border border-sky-300 bg-sky-50 px-2.5 text-[11px] font-bold text-sky-800 hover:bg-sky-100 disabled:opacity-50 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                            >
                              {t.portfolioActionDeposit}
                            </button>
                          )}

                          {(inst.status === 'pending' || inst.status === 'deposited') && (
                            <>
                              <button
                                type="button"
                                disabled={updatingId === inst.id}
                                onClick={() => void handleQuickStatus(inst, 'collected')}
                                className="min-h-[34px] rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                              >
                                {isOutgoing ? t.portfolioActionPay : t.portfolioActionCollect}
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === inst.id}
                                onClick={() => void handleQuickStatus(inst, 'bounced')}
                                className="min-h-[34px] rounded-lg border border-red-300 bg-red-50 px-2.5 text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
                              >
                                {t.portfolioActionBounce}
                              </button>
                            </>
                          )}

                          {inst.status === 'bounced' && (
                            <button
                              type="button"
                              disabled={updatingId === inst.id}
                              onClick={() => void handleQuickStatus(inst, 'collected')}
                              className="min-h-[34px] rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                            >
                              {isOutgoing ? t.portfolioActionPay : t.portfolioActionCollect}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openEditForm(inst)}
                            aria-label={t.edit}
                            title={t.edit}
                            className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#DCE7E0] text-[#0B1F16] hover:bg-[#F7FAF8] dark:border-[#1E3A2D] dark:text-[#F2F9F5]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(inst.id)}
                              aria-label={t.delete}
                              title={t.delete}
                              className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[#DCE7E0] text-red-600 hover:bg-red-50 dark:border-[#1E3A2D] dark:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {isDeleting && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs dark:border-red-900/50 dark:bg-red-950/40">
                        <span className="font-semibold text-red-700 dark:text-red-300">
                          {t.portfolioDeleteConfirm}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="min-h-[32px] rounded-lg bg-white px-3 font-semibold text-[#0B1F16] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === inst.id}
                            onClick={() => void handleConfirmDelete(inst.id)}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-red-600 px-3 font-semibold text-white"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>{t.delete}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
