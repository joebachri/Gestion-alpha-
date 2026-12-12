import { useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Vault,
  X,
} from 'lucide-react';
import type {
  CashExpenseCategory,
  CashVoucher,
  CashVoucherDirection,
  CashVoucherPayload,
  CreditSlip,
  CreditSlipPayload,
  Customer,
  Language,
  PosInvoice,
  Product,
  ReturnSlip,
  ReturnSlipPayload,
  ReturnSlipType,
  ShopSettings,
  UserPermissions,
} from '../types';
import { formatCurrency, translations } from '../i18n';
import { convertFromMad, convertToMad } from '../utils/currency';
import { generateMonthlyDocNumber } from '../utils/docNumbers';
import { createFullPermissions } from '../utils/permissions';
import {
  expenseCategoryLabel,
  printCashVoucherDocument,
  printCreditSlipDocument,
  printReturnSlipDocument,
} from '../utils/businessDocsPrint';

export type ActiveCaisseOpModal = 'none' | 'bcss' | 'bcrt' | 'retour';

interface CaisseOperationsModalsProps {
  activeModal: ActiveCaisseOpModal;
  lang: Language;
  currency: string;
  shopSettings: Partial<ShopSettings>;
  permissions?: UserPermissions;
  products: Product[];
  customers: Customer[];
  invoices: PosInvoice[];
  cashVouchers: CashVoucher[];
  creditSlips: CreditSlip[];
  returnSlips: ReturnSlip[];
  onClose: () => void;
  onCreateCashVoucher: (payload: CashVoucherPayload) => Promise<CashVoucher>;
  onDeleteCashVoucher: (id: string) => Promise<void>;
  onCreateCreditSlip: (payload: CreditSlipPayload) => Promise<CreditSlip>;
  onDeleteCreditSlip: (id: string) => Promise<void>;
  onCreateReturnSlip: (payload: ReturnSlipPayload) => Promise<ReturnSlip>;
  onDeleteReturnSlip: (id: string) => Promise<void>;
  onNotify?: (msg: string, tone?: 'success' | 'warning') => void;
}

export function CaisseOperationsModals({
  activeModal,
  lang,
  currency,
  shopSettings,
  permissions,
  products,
  customers,
  invoices,
  cashVouchers,
  creditSlips,
  returnSlips,
  onClose,
  onCreateCashVoucher,
  onDeleteCashVoucher,
  onCreateCreditSlip,
  onDeleteCreditSlip,
  onCreateReturnSlip,
  onDeleteReturnSlip,
  onNotify,
}: CaisseOperationsModalsProps) {
  const t = translations[lang];
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const today = new Date().toISOString().slice(0, 10);
  const perms = permissions || createFullPermissions();

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // --- BCSS State ---
  const [bcssDate, setBcssDate] = useState(today);
  const [bcssDirection, setBcssDirection] = useState<CashVoucherDirection>('out');
  const [bcssCategory, setBcssCategory] = useState<CashExpenseCategory>('electricity');
  const [bcssNotes, setBcssNotes] = useState('');
  const [bcssLines, setBcssLines] = useState<Array<{ qnt: string; designation: string; amount: string }>>([
    { qnt: '1', designation: '', amount: '0' },
  ]);

  // --- BCRT State ---
  const [bcrtDate, setBcrtDate] = useState(today);
  const [bcrtCustomerId, setBcrtCustomerId] = useState('');
  const [bcrtClientOrderNo, setBcrtClientOrderNo] = useState('');
  const [bcrtNotes, setBcrtNotes] = useState('');
  const [bcrtLines, setBcrtLines] = useState<Array<{ productId: string; unit: string; quantity: string; unitPrice: string }>>([
    { productId: '', unit: 'U', quantity: '1', unitPrice: '0' },
  ]);

  // --- RETOUR / BRC State ---
  const [retType, setRetType] = useState<ReturnSlipType>('retour');
  const [retDate, setRetDate] = useState(today);
  const [retSourceId, setRetSourceId] = useState('');
  const [retNotes, setRetNotes] = useState('');
  const [retLineQtys, setRetLineQtys] = useState<Record<string, string>>({});

  const nextBcssNumber = useMemo(
    () => generateMonthlyDocNumber('BCSS', cashVouchers.map((v) => v.bcssNumber), bcssDate),
    [cashVouchers, bcssDate]
  );
  const nextBcrtNumber = useMemo(
    () => generateMonthlyDocNumber('BCRT', creditSlips.map((c) => c.bcrtNumber), bcrtDate),
    [creditSlips, bcrtDate]
  );
  const nextReturnNumber = useMemo(() => {
    const prefix = retType === 'retour_credit' ? 'BRC' : 'BR';
    return generateMonthlyDocNumber(prefix, returnSlips.map((r) => r.returnNumber), retDate);
  }, [returnSlips, retType, retDate]);

  // Available source docs for Retour / Retour crédit
  const returnSourceOptions = useMemo(() => {
    if (retType === 'retour_credit') {
      return creditSlips
        .filter((s) => !s.convertedInvoiceId)
        .map((s) => ({
          id: s.id,
          label: `${s.bcrtNumber} · ${s.slipDate} · ${s.customerName}`,
          items: s.items.map((it) => ({
            productId: it.productId,
            productCode: it.productCode,
            productName: it.productName,
            unit: it.unit || 'U',
            maxQty: Math.max(0, (Number(it.quantity) || 0) - (Number(it.returnedQuantity) || 0)),
            unitPrice: it.unitPrice,
          })),
        }));
    }
    return invoices.map((inv) => ({
      id: inv.id,
      label: `${inv.blNumber || inv.invoiceNumber} · ${inv.saleDate} · ${inv.customerName || t.posWalkInShort}`,
      items:
        inv.items && inv.items.length > 0
          ? inv.items.map((it) => ({
              productId: it.productId,
              productCode: it.productCode,
              productName: it.productName,
              unit: 'U',
              maxQty: it.quantity,
              unitPrice: it.unitPrice,
            }))
          : [
              {
                productId: inv.productId,
                productCode: inv.productCode,
                productName: inv.productName,
                unit: 'U',
                maxQty: inv.quantity,
                unitPrice: inv.unitPrice,
              },
            ],
    }));
  }, [retType, invoices, creditSlips, t.posWalkInShort]);

  const selectedReturnSource = returnSourceOptions.find((o) => o.id === retSourceId) || null;

  if (activeModal === 'none') return null;

  const inputClass =
    'min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 py-2 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]';

  // --- Handlers ---
  const handleSaveBcss = async (andPrint: boolean) => {
    const valid = bcssLines
      .map((l) => {
        const q = Math.max(0, Number(l.qnt) || 0);
        const amt = convertToMad(Math.max(0, Number(l.amount) || 0), currency);
        return {
          quantity: q,
          designation: l.designation.trim(),
          amount: amt,
          total: Math.round(q * amt * 100) / 100,
        };
      })
      .filter((x) => x.designation && x.quantity > 0);
    if (valid.length === 0) {
      setErrorMsg(
        isAr
          ? 'أدخل سطراً واحداً على الأقل.'
          : isEn
            ? 'Enter at least one valid line.'
            : isEs
              ? 'Introduzca al menos una línea válida.'
              : 'Saisissez au moins une ligne valide.'
      );
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const created = await onCreateCashVoucher({
        bcssNumber: nextBcssNumber,
        voucherDate: bcssDate,
        direction: bcssDirection,
        category: bcssCategory,
        items: valid,
        notes: bcssNotes.trim(),
      });
      onNotify?.(t.cashVoucherSavedToast, 'success');
      if (andPrint) await printCashVoucherDocument(created, shopSettings, currency, lang);
      setBcssLines([{ qnt: '1', designation: '', amount: '0' }]);
      setBcssNotes('');
    } catch {
      setErrorMsg(t.errorSave);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBcrt = async (andPrint: boolean) => {
    if (!bcrtCustomerId) {
      setErrorMsg(
        isAr
          ? 'اختر العميل أولاً.'
          : isEn
            ? 'Select a customer.'
            : isEs
              ? 'Seleccione un cliente.'
              : 'Sélectionnez un client.'
      );
      return;
    }
    const valid = bcrtLines
      .map((l) => ({
        productId: l.productId,
        unit: l.unit.trim() || 'U',
        quantity: Math.max(1, Math.floor(Number(l.quantity) || 0)),
        unitPrice: convertToMad(Math.max(0, Number(l.unitPrice) || 0), currency),
      }))
      .filter((l) => l.productId && l.quantity > 0);
    if (valid.length === 0) {
      setErrorMsg(
        isAr
          ? 'اختر منتجاً واحداً على الأقل.'
          : isEn
            ? 'Select at least one item.'
            : isEs
              ? 'Seleccione al menos un artículo.'
              : 'Sélectionnez au moins un article.'
      );
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const created = await onCreateCreditSlip({
        bcrtNumber: nextBcrtNumber,
        slipDate: bcrtDate,
        clientOrderNumber: bcrtClientOrderNo.trim(),
        customerId: bcrtCustomerId,
        items: valid,
        notes: bcrtNotes.trim(),
      });
      onNotify?.(t.creditSlipSavedToast, 'success');
      if (andPrint) await printCreditSlipDocument(created, shopSettings, currency, lang);
      setBcrtLines([{ productId: '', unit: 'U', quantity: '1', unitPrice: '0' }]);
      setBcrtClientOrderNo('');
      setBcrtNotes('');
    } catch {
      setErrorMsg(t.errorSave);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveReturn = async (andPrint: boolean) => {
    if (!selectedReturnSource) {
      setErrorMsg(
        isAr
          ? 'اختر المستند الأصلي.'
          : isEn
            ? 'Select the source document.'
            : isEs
              ? 'Seleccione el documento de origen.'
              : 'Sélectionnez le document source.'
      );
      return;
    }
    const items = selectedReturnSource.items
      .map((it) => {
        const qty = Math.min(it.maxQty, Math.max(0, Math.floor(Number(retLineQtys[it.productId] || 0))));
        return {
          productId: it.productId,
          unit: it.unit,
          quantity: qty,
          unitPrice: it.unitPrice,
        };
      })
      .filter((i) => i.quantity > 0);
    if (items.length === 0) {
      setErrorMsg(
        isAr
          ? 'حدد الكمية المرجعة.'
          : isEn
            ? 'Enter at least one quantity to return.'
            : isEs
              ? 'Indique al menos una cantidad para devolver.'
              : 'Indiquez au moins une quantité à retourner.'
      );
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      const created = await onCreateReturnSlip({
        returnType: retType,
        returnDate: retDate,
        sourceDocumentId: selectedReturnSource.id,
        items,
        notes: retNotes.trim(),
      });
      onNotify?.(t.returnSavedToast, 'success');
      if (andPrint) await printReturnSlipDocument(created, shopSettings, currency, lang);
      setRetLineQtys({});
      setRetSourceId('');
      setRetNotes('');
    } catch {
      setErrorMsg(t.errorSave);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[65] flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[93dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border border-[#DCE7E0] bg-white shadow-2xl sm:rounded-3xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#DCE7E0] px-5 py-3.5 dark:border-[#1E3A2D]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECF7F1] text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
              {activeModal === 'bcss' ? (
                <Vault className="h-5 w-5" />
              ) : activeModal === 'bcrt' ? (
                <CreditCard className="h-5 w-5" />
              ) : (
                <RotateCcw className="h-5 w-5" />
              )}
            </span>
            <h3 className="font-display text-base font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              {activeModal === 'bcss'
                ? t.cashVoucherTitle
                : activeModal === 'bcrt'
                ? t.creditSlipTitle
                : t.returnsTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {/* ==================== 1. BON DE CAISSE (BCSS) ==================== */}
          {activeModal === 'bcss' && (
            <>
              {perms.canManageCashVouchers && (
                <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">Date</label>
                      <input type="date" value={bcssDate} onChange={(e) => setBcssDate(e.target.value)} className={`${inputClass} tabular-nums`} />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                        {isAr ? 'رقم (BCSS)' : isEn ? 'BCSS No.' : isEs ? 'N.º BCSS' : 'N° BCSS'}
                      </label>
                      <input type="text" readOnly value={nextBcssNumber} className={`${inputClass} tabular-nums font-bold`} />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                        {isAr ? 'الاتجاه' : isEn ? 'Direction' : isEs ? 'Sentido' : 'Sens'}
                      </label>
                      <select value={bcssDirection} onChange={(e) => setBcssDirection(e.target.value as CashVoucherDirection)} className={inputClass}>
                        <option value="out">{t.cashVoucherDirOut}</option>
                        <option value="in">{t.cashVoucherDirIn}</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">{t.cashVoucherCatLabel}</label>
                      <select value={bcssCategory} onChange={(e) => setBcssCategory(e.target.value as CashExpenseCategory)} className={inputClass}>
                        <option value="electricity">{expenseCategoryLabel('electricity', lang)}</option>
                        <option value="phone">{expenseCategoryLabel('phone', lang)}</option>
                        <option value="supplier">{expenseCategoryLabel('supplier', lang)}</option>
                        <option value="rent">{expenseCategoryLabel('rent', lang)}</option>
                        <option value="transport">{expenseCategoryLabel('transport', lang)}</option>
                        <option value="return">{expenseCategoryLabel('return', lang)}</option>
                        <option value="other">{expenseCategoryLabel('other', lang)}</option>
                      </select>
                    </div>
                  </div>

                  {/* QNT / DESIGNATION / MONTANT */}
                  {bcssLines.map((l, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input
                        type="number"
                        min="1"
                        placeholder={isAr ? 'الكمية' : isEn ? 'QTY' : isEs ? 'CANT' : 'QNT'}
                        value={l.qnt}
                        onChange={(e) => setBcssLines((p) => p.map((it, i) => (i === idx ? { ...it, qnt: e.target.value } : it)))}
                        className={`${inputClass} col-span-2 tabular-nums`}
                      />
                      <input
                        type="text"
                        placeholder={isAr ? 'البيان' : isEn ? 'DESCRIPTION' : isEs ? 'CONCEPTO' : 'DESIGNATION'}
                        value={l.designation}
                        onChange={(e) => setBcssLines((p) => p.map((it, i) => (i === idx ? { ...it, designation: e.target.value } : it)))}
                        className={`${inputClass} col-span-6`}
                      />
                      <input
                        type="number"
                        min="0"
                        step="any"
                        placeholder={`${isAr ? 'المبلغ' : isEn ? 'AMOUNT' : isEs ? 'IMPORTE' : 'MONTANT'} (${currency})`}
                        value={l.amount}
                        onChange={(e) => setBcssLines((p) => p.map((it, i) => (i === idx ? { ...it, amount: e.target.value } : it)))}
                        className={`${inputClass} col-span-3 tabular-nums`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setBcssLines((p) => (p.length > 1 ? p.filter((_, i) => i !== idx) : [...p, { qnt: '1', designation: '', amount: '0' }]))
                        }
                        className="col-span-1 flex min-h-[42px] items-center justify-center rounded-xl border border-[#DCE7E0] bg-white text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                      >
                        {bcssLines.length > 1 ? <Trash2 className="h-4 w-4 text-red-500" /> : <Plus className="h-4 w-4" />}
                      </button>
                    </div>
                  ))}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setBcssLines((p) => [...p, { qnt: '1', designation: '', amount: '0' }])}
                      className="flex min-h-[38px] items-center gap-1 rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{isAr ? 'سطر جديد' : isEn ? 'Add line' : isEs ? 'Añadir línea' : 'Ajouter ligne'}</span>
                    </button>
                    <div className="flex gap-2">
                      <button type="button" disabled={saving} onClick={() => void handleSaveBcss(false)} className="min-h-[42px] rounded-xl border border-[#115E3B] px-4 text-xs font-bold text-[#115E3B] dark:border-[#10B981] dark:text-[#34D399]">
                        <Check className="inline h-4 w-4 me-1" />{t.save}
                      </button>
                      <button type="button" disabled={saving} onClick={() => void handleSaveBcss(true)} className="min-h-[42px] rounded-xl bg-[#115E3B] px-4 text-xs font-bold text-white dark:bg-[#10B981] dark:text-[#052E1C]">
                        <Printer className="inline h-4 w-4 me-1" />{t.save} &amp; {t.reportPrintNow}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {cashVouchers.map((v) => (
                  <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-white p-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]">
                    <div className="tabular-nums space-y-0.5">
                      <div>
                        <strong>{v.bcssNumber}</strong> · {v.voucherDate} · {v.direction === 'in' ? t.cashVoucherDirIn : t.cashVoucherDirOut} · {expenseCategoryLabel(v.category, lang)} ·{' '}
                        <strong className="text-[#115E3B] dark:text-[#34D399]">{formatCurrency(v.totalAmount, currency, lang)}</strong>
                      </div>
                      {(v.createdByUserName || v.branchName) && (
                        <div className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                          {[v.createdByUserName ? `${t.operatorLabel}: ${v.createdByUserName}` : '', v.branchName ? `${t.branchMetaLabel}: ${v.branchName}` : ''].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void printCashVoucherDocument(v, shopSettings, currency, lang)} className="flex h-9 items-center gap-1 rounded-lg border border-[#DCE7E0] px-2.5 font-semibold text-[#115E3B] dark:border-[#1E3A2D] dark:text-[#34D399]">
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                      {perms.canDeleteRecords && (
                        <button type="button" onClick={() => void onDeleteCashVoucher(v.id)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 dark:border-red-900/40 dark:text-red-400">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ==================== 2. BON DE CRÉDIT (BCRT) ==================== */}
          {activeModal === 'bcrt' && (
            <>
              {perms.canManageCreditSlips && (
                <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">Date</label>
                      <input type="date" value={bcrtDate} onChange={(e) => setBcrtDate(e.target.value)} className={`${inputClass} tabular-nums`} />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">
                        {isAr ? 'رقم (BCRT)' : isEn ? 'BCRT No.' : isEs ? 'N.º BCRT' : 'N° BCRT'}
                      </label>
                      <input type="text" readOnly value={nextBcrtNumber} className={`${inputClass} tabular-nums font-bold`} />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold">{t.creditSlipClientBcLabel}</label>
                      <input
                        type="text"
                        value={bcrtClientOrderNo}
                        onChange={(e) => setBcrtClientOrderNo(e.target.value)}
                        placeholder={isAr ? 'طلب العميل...' : isEn ? 'Customer PO...' : isEs ? 'Pedido cliente...' : 'BC client...'}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold">{t.posCustomerLabel} *</label>
                    <select value={bcrtCustomerId} onChange={(e) => setBcrtCustomerId(e.target.value)} className={inputClass}>
                      <option value="">
                        {isAr
                          ? '— اختر عميلاً —'
                          : isEn
                            ? '— Select a customer —'
                            : isEs
                              ? '— Elegir un cliente —'
                              : '— Choisir un client —'}
                      </option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} · {c.name} {c.phone ? `(${c.phone})` : ''} {c.address ? `— ${c.address}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {bcrtLines.map((l, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <select
                        value={l.productId}
                        onChange={(e) => {
                          const p = products.find((x) => x.id === e.target.value);
                          setBcrtLines((prev) =>
                            prev.map((it, i) =>
                              i !== idx ? it : p ? { ...it, productId: p.id, unitPrice: String(convertFromMad(p.sellingPrice, currency)) } : { ...it, productId: '' }
                            )
                          );
                        }}
                        className={`${inputClass} col-span-6`}
                      >
                        <option value="">
                          {isAr
                            ? 'اختر منتجاً...'
                            : isEn
                              ? 'Select an item...'
                              : isEs
                                ? 'Elegir un artículo...'
                                : 'Choisir un article...'}
                        </option>
                        {products.filter((p) => (Number(p.quantity) || 0) > 0).map((p) => (
                          <option key={p.id} value={p.id}>{p.code} · {p.name} ({p.quantity})</option>
                        ))}
                      </select>
                      <input type="text" value={l.unit} onChange={(e) => setBcrtLines((p) => p.map((it, i) => (i === idx ? { ...it, unit: e.target.value } : it)))} placeholder="U" className={`${inputClass} col-span-1`} />
                      <input type="number" min="1" value={l.quantity} onChange={(e) => setBcrtLines((p) => p.map((it, i) => (i === idx ? { ...it, quantity: e.target.value } : it)))} className={`${inputClass} col-span-2 tabular-nums`} />
                      <input type="number" min="0" step="any" value={l.unitPrice} onChange={(e) => setBcrtLines((p) => p.map((it, i) => (i === idx ? { ...it, unitPrice: e.target.value } : it)))} className={`${inputClass} col-span-2 tabular-nums`} />
                      <button
                        type="button"
                        onClick={() => setBcrtLines((p) => (p.length > 1 ? p.filter((_, i) => i !== idx) : [...p, { productId: '', unit: 'U', quantity: '1', unitPrice: '0' }]))}
                        className="col-span-1 flex min-h-[42px] items-center justify-center rounded-xl border border-[#DCE7E0] bg-white dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                      >
                        {bcrtLines.length > 1 ? <Trash2 className="h-4 w-4 text-red-500" /> : <Plus className="h-4 w-4" />}
                      </button>
                    </div>
                  ))}

                  <div className="flex justify-end gap-2">
                    <button type="button" disabled={saving} onClick={() => void handleSaveBcrt(false)} className="min-h-[42px] rounded-xl border border-[#115E3B] px-4 text-xs font-bold text-[#115E3B] dark:border-[#10B981] dark:text-[#34D399]">
                      <Check className="inline h-4 w-4 me-1" />{t.save}
                    </button>
                    <button type="button" disabled={saving} onClick={() => void handleSaveBcrt(true)} className="min-h-[42px] rounded-xl bg-[#115E3B] px-4 text-xs font-bold text-white dark:bg-[#10B981] dark:text-[#052E1C]">
                      <Printer className="inline h-4 w-4 me-1" />{t.save} &amp; {t.reportPrintNow}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {creditSlips.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-white p-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]">
                    <div className="tabular-nums space-y-0.5">
                      <div>
                        <strong>{s.bcrtNumber}</strong> · {s.slipDate} · {s.customerName} · Net:{' '}
                        <strong className="text-[#115E3B] dark:text-[#34D399]">{formatCurrency(Math.max(0, s.totalAmount - (s.returnedAmount || 0)), currency, lang)}</strong>
                      </div>
                      {(s.createdByUserName || s.branchName) && (
                        <div className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                          {[s.createdByUserName ? `${t.operatorLabel}: ${s.createdByUserName}` : '', s.branchName ? `${t.branchMetaLabel}: ${s.branchName}` : ''].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void printCreditSlipDocument(s, shopSettings, currency, lang)} className="flex h-9 items-center gap-1 rounded-lg border border-[#DCE7E0] px-2.5 text-[#115E3B] dark:border-[#1E3A2D] dark:text-[#34D399]">
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                      {perms.canDeleteRecords && (
                        <button type="button" onClick={() => void onDeleteCreditSlip(s.id)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 dark:border-red-900/40 dark:text-red-400">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ==================== 3. RETOUR / RETOUR CREDIT ==================== */}
          {activeModal === 'retour' && (
            <>
              {perms.canManageReturns && (
                <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(
                      [
                        ['retour', t.returnTypeRetour],
                        ['retour_credit', t.returnTypeRetourCredit],
                      ] as const
                    ).map(([rt, label]) => (
                      <button
                        key={rt}
                        type="button"
                        onClick={() => {
                          setRetType(rt);
                          setRetSourceId('');
                          setRetLineQtys({});
                        }}
                        className={`min-h-[40px] rounded-xl px-3 text-xs font-bold ${retType === rt ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]' : 'border border-[#DCE7E0] bg-white text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input type="date" value={retDate} onChange={(e) => setRetDate(e.target.value)} className={`${inputClass} tabular-nums`} />
                    <input type="text" readOnly value={nextReturnNumber} className={`${inputClass} tabular-nums font-bold`} />
                    <select
                      value={retSourceId}
                      onChange={(e) => {
                        setRetSourceId(e.target.value);
                        setRetLineQtys({});
                      }}
                      className={inputClass}
                    >
                      <option value="">
                        {isAr
                          ? '— اختر المستند الأصلي —'
                          : isEn
                            ? '— Select source document —'
                            : isEs
                              ? '— Elegir documento de origen —'
                              : '— Choisir document source —'}
                      </option>
                      {returnSourceOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                    </select>
                  </div>

                  {selectedReturnSource && (
                    <div className="space-y-2 rounded-xl border border-[#DCE7E0] bg-white p-3 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
                      {selectedReturnSource.items.map((it) => (
                        <div key={it.productId} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span>
                            <strong>{it.productCode}</strong> · {it.productName} (Max: {it.maxQty} · {formatCurrency(it.unitPrice, currency, lang)})
                          </span>
                          <input
                            type="number"
                            min="0"
                            max={it.maxQty}
                            value={retLineQtys[it.productId] ?? ''}
                            onChange={(e) => setRetLineQtys((p) => ({ ...p, [it.productId]: e.target.value }))}
                            placeholder="0"
                            className={`${inputClass} w-24 tabular-nums`}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end gap-2">
                    <button type="button" disabled={saving} onClick={() => void handleSaveReturn(false)} className="min-h-[42px] rounded-xl border border-[#115E3B] px-4 text-xs font-bold text-[#115E3B] dark:border-[#10B981] dark:text-[#34D399]">
                      <Check className="inline h-4 w-4 me-1" />{t.save}
                    </button>
                    <button type="button" disabled={saving} onClick={() => void handleSaveReturn(true)} className="min-h-[42px] rounded-xl bg-[#115E3B] px-4 text-xs font-bold text-white dark:bg-[#10B981] dark:text-[#052E1C]">
                      <Printer className="inline h-4 w-4 me-1" />{t.save} &amp; {t.reportPrintNow}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {returnSlips.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-white p-3 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]">
                    <div className="tabular-nums space-y-0.5">
                      <div>
                        <strong>{r.returnNumber}</strong> ({r.returnType.toUpperCase()}) · {r.returnDate} · ← {r.sourceDocumentNumber} ·{' '}
                        <strong className="text-[#115E3B] dark:text-[#34D399]">{formatCurrency(r.totalAmount, currency, lang)}</strong>
                      </div>
                      {(r.createdByUserName || r.branchName) && (
                        <div className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                          {[r.createdByUserName ? `${t.operatorLabel}: ${r.createdByUserName}` : '', r.branchName ? `${t.branchMetaLabel}: ${r.branchName}` : ''].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void printReturnSlipDocument(r, shopSettings, currency, lang)} className="flex h-9 items-center gap-1 rounded-lg border border-[#DCE7E0] px-2.5 text-[#115E3B] dark:border-[#1E3A2D] dark:text-[#34D399]">
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                      {perms.canDeleteRecords && (
                        <button type="button" onClick={() => void onDeleteReturnSlip(r.id)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-200 text-red-600 dark:border-red-900/40 dark:text-red-400">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
