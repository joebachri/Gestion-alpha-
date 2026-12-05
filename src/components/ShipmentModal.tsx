import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  MapPin,
  Package,
  Phone,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import type {
  Customer,
  Language,
  PosInvoice,
  Product,
  Shipment,
  ShipmentItem,
  ShipmentPayload,
  ShippingCarrier,
  ShippingLinkType,
  ShippingStatus,
  ShopSettings,
} from '../types';
import { formatNumber, translations } from '../i18n';
import {
  getShippingCarrierLabel,
  getShippingStatusLabel,
  printShipmentDocument,
} from '../utils/businessDocsPrint';

export interface ShipmentInitialLinkContext {
  linkType: ShippingLinkType;
  invoice?: PosInvoice;
  product?: Product;
}

interface ShipmentModalProps {
  isOpen: boolean;
  lang: Language;
  shopSettings?: Partial<ShopSettings>;
  products: Product[];
  invoices: PosInvoice[];
  customers: Customer[];
  shipments: Shipment[];
  canManageShipments: boolean;
  canDeleteRecords: boolean;
  initialLinkContext?: ShipmentInitialLinkContext | null;
  onClose: () => void;
  onCreateShipment: (payload: ShipmentPayload) => Promise<Shipment | null>;
  onUpdateShipment: (id: string, payload: Partial<ShipmentPayload>) => Promise<Shipment | null>;
  onDeleteShipment: (id: string) => Promise<void>;
  onNotify?: (message: string) => void;
}

const CARRIERS: ShippingCarrier[] = [
  'ctm',
  'cashplus',
  'chaabicash',
  'wafacash',
  'amana',
  'public_transport',
  'transport_company',
  'other',
];

const STATUSES: ShippingStatus[] = ['preparing', 'shipped', 'delivered'];

export function ShipmentModal({
  isOpen,
  lang,
  shopSettings,
  products,
  invoices,
  customers,
  shipments,
  canManageShipments,
  canDeleteRecords,
  initialLinkContext,
  onClose,
  onCreateShipment,
  onUpdateShipment,
  onDeleteShipment,
  onNotify,
}: ShipmentModalProps) {
  const t = translations[lang];
  const [activeTab, setActiveTab] = useState<'form' | 'history'>('form');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [linkType, setLinkType] = useState<ShippingLinkType>('bl');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [selectedItems, setSelectedItems] = useState<ShipmentItem[]>([]);
  const [draftProductId, setDraftProductId] = useState('');
  const [draftQty, setDraftQty] = useState('1');

  const [carrier, setCarrier] = useState<ShippingCarrier>('ctm');
  const [carrierName, setCarrierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [status, setStatus] = useState<ShippingStatus>('preparing');
  const [shippingDate, setShippingDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [customerId, setCustomerId] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [includeProductQr, setIncludeProductQr] = useState(true);

  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // History filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCarrier, setFilterCarrier] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const applyInvoiceToForm = (inv: PosInvoice) => {
    setLinkType('bl');
    setSelectedInvoiceId(inv.id);
    const linkedCustomer = inv.customerId
      ? customers.find((c) => c.id === inv.customerId)
      : undefined;
    setCustomerId(inv.customerId || '');
    setRecipientName(inv.customerName || linkedCustomer?.name || '');
    setRecipientPhone(inv.customerPhone || linkedCustomer?.phone || '');
    setRecipientAddress(
      inv.customerAddress ||
        [linkedCustomer?.address, linkedCustomer?.city].filter(Boolean).join(', ') ||
        ''
    );
    const itemsFromInv: ShipmentItem[] =
      inv.items && inv.items.length > 0
        ? inv.items.map((it) => ({
            productId: it.productId,
            productCode: it.productCode,
            productName: it.productName,
            quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
          }))
        : inv.productId || inv.productName
        ? [
            {
              productId: inv.productId,
              productCode: inv.productCode,
              productName: inv.productName,
              quantity: Math.max(1, Math.floor(Number(inv.quantity) || 1)),
            },
          ]
        : [];
    setSelectedItems(itemsFromInv);
  };

  const resetForm = () => {
    setEditingId(null);
    setLinkType('bl');
    setSelectedInvoiceId('');
    setSelectedItems([]);
    setDraftProductId(products[0]?.id || '');
    setDraftQty('1');
    setCarrier('ctm');
    setCarrierName('');
    setTrackingNumber('');
    setStatus('preparing');
    setShippingDate(new Date().toISOString().slice(0, 10));
    setCustomerId('');
    setRecipientName('');
    setRecipientPhone('');
    setRecipientAddress('');
    setNotes('');
    setIncludeProductQr(true);
    setFormError('');
  };

  useEffect(() => {
    if (!isOpen) return;
    resetForm();
    setConfirmDeleteId(null);
    if (initialLinkContext?.linkType === 'bl' && initialLinkContext.invoice) {
      applyInvoiceToForm(initialLinkContext.invoice);
      setActiveTab('form');
    } else if (initialLinkContext?.linkType === 'product' && initialLinkContext.product) {
      setLinkType('product');
      setSelectedItems([
        {
          productId: initialLinkContext.product.id,
          productCode: initialLinkContext.product.code,
          productName: initialLinkContext.product.name,
          quantity: 1,
        },
      ]);
      setActiveTab('form');
    } else if (!canManageShipments) {
      setActiveTab('history');
    } else {
      setActiveTab('form');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialLinkContext]);

  const filteredShipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shipments.filter((sh) => {
      if (filterCarrier !== 'all' && sh.carrier !== filterCarrier) return false;
      if (filterStatus !== 'all' && sh.status !== filterStatus) return false;
      if (!q) return true;
      const hay = [
        sh.shipmentNumber,
        sh.trackingNumber,
        sh.recipientName,
        sh.recipientPhone,
        sh.recipientAddress,
        sh.blNumber,
        sh.carrierName,
        getShippingCarrierLabel(sh.carrier, lang),
        ...sh.items.map((it) => `${it.productCode} ${it.productName}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [shipments, filterCarrier, filterStatus, searchQuery, lang]);

  if (!isOpen) return null;

  const handleSelectInvoice = (invId: string) => {
    setSelectedInvoiceId(invId);
    const inv = invoices.find((i) => i.id === invId);
    if (inv) {
      applyInvoiceToForm(inv);
    } else {
      setSelectedItems([]);
    }
  };

  const handleQuickFillCustomer = (custId: string) => {
    setCustomerId(custId);
    const cust = customers.find((c) => c.id === custId);
    if (cust) {
      setRecipientName(cust.name || '');
      setRecipientPhone(cust.phone || '');
      setRecipientAddress([cust.address, cust.city].filter(Boolean).join(', '));
    }
  };

  const handleAddProductItem = () => {
    const prod = products.find((p) => p.id === draftProductId);
    if (!prod) return;
    const qty = Math.max(1, Math.floor(Number(draftQty) || 1));
    setSelectedItems((prev) => {
      const idx = prev.findIndex((x) => x.productId === prod.id);
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, quantity: x.quantity + qty } : x));
      }
      return [
        ...prev,
        {
          productId: prod.id,
          productCode: prod.code,
          productName: prod.name,
          quantity: qty,
        },
      ];
    });
    setDraftQty('1');
  };

  const handleRemoveProductItem = (productId: string) => {
    setSelectedItems((prev) => prev.filter((it) => it.productId !== productId));
  };

  const handleEditExisting = (sh: Shipment) => {
    setEditingId(sh.id);
    setLinkType(sh.linkType);
    setSelectedInvoiceId(sh.invoiceId || '');
    setSelectedItems(sh.items || []);
    setCarrier(sh.carrier);
    setCarrierName(sh.carrierName || '');
    setTrackingNumber(sh.trackingNumber || '');
    setStatus(sh.status);
    setShippingDate(sh.shippingDate || new Date().toISOString().slice(0, 10));
    setCustomerId(sh.customerId || '');
    setRecipientName(sh.recipientName || '');
    setRecipientPhone(sh.recipientPhone || '');
    setRecipientAddress(sh.recipientAddress || '');
    setNotes(sh.notes || '');
    setIncludeProductQr(sh.includeProductQr !== false);
    setFormError('');
    setActiveTab('form');
  };

  const handleSubmit = async (shouldPrint: boolean) => {
    if (saving || !canManageShipments) return;
    setFormError('');

    if (!recipientName.trim()) {
      setFormError(t.shipmentsValidationRecipient);
      return;
    }
    if ((linkType === 'bl' && !selectedInvoiceId) || (linkType === 'product' && selectedItems.length === 0)) {
      setFormError(t.shipmentsValidationLink);
      return;
    }

    const linkedInv =
      linkType === 'bl'
        ? invoices.find((i) => i.id === selectedInvoiceId) ||
          (initialLinkContext?.invoice?.id === selectedInvoiceId
            ? initialLinkContext.invoice
            : undefined)
        : undefined;
    const payload: ShipmentPayload = {
      shippingDate,
      carrier,
      carrierName: carrierName.trim(),
      trackingNumber: trackingNumber.trim(),
      status,
      linkType,
      invoiceId: linkType === 'bl' ? selectedInvoiceId : '',
      blNumber: linkType === 'bl' ? linkedInv?.blNumber || linkedInv?.invoiceNumber || '' : '',
      customerId: customerId || linkedInv?.customerId || '',
      recipientName: recipientName.trim(),
      recipientPhone: recipientPhone.trim(),
      recipientAddress: recipientAddress.trim(),
      items: selectedItems,
      notes: notes.trim(),
      includeProductQr,
    };

    setSaving(true);
    try {
      const saved = editingId
        ? await onUpdateShipment(editingId, payload)
        : await onCreateShipment(payload);
      if (saved) {
        onNotify?.(editingId ? t.shipmentsUpdatedToast : t.shipmentsSavedToast);
        if (shouldPrint) {
          await printShipmentDocument(saved, shopSettings, lang, 'print', {
            products,
            includeProductQr,
          });
        }
        resetForm();
        setActiveTab('history');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (sh: Shipment, nextStatus: ShippingStatus) => {
    if (!canManageShipments || sh.status === nextStatus) return;
    const updated = await onUpdateShipment(sh.id, { status: nextStatus });
    if (updated) {
      onNotify?.(t.shipmentsUpdatedToast);
    }
  };

  const statusBadgeClass = (s: ShippingStatus) => {
    if (s === 'delivered') {
      return 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/50 dark:text-emerald-300';
    }
    if (s === 'shipped') {
      return 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/50 dark:bg-amber-950/50 dark:text-amber-300';
    }
    return 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';
  };

  const inputClass =
    'min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E]';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[85] flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-[#DCE7E0] bg-white shadow-2xl sm:rounded-3xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#DCE7E0] px-5 py-4 dark:border-[#1E3A2D]">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECF7F1] text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
              <Truck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-bold text-[#0B1F16] sm:text-xl dark:text-[#F2F9F5]">
                {t.shipmentsModalTitle}
              </h2>
              <p className="truncate text-xs text-[#335947] dark:text-[#9EC0AE]">
                {t.shipmentsModalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-[#DCE7E0] bg-[#F7FAF8] px-5 py-2.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
          {canManageShipments && (
            <button
              type="button"
              onClick={() => setActiveTab('form')}
              className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition-colors ${
                activeTab === 'form'
                  ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                  : 'border border-[#DCE7E0] bg-white text-[#0B1F16] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]'
              }`}
            >
              {editingId ? t.shipmentsUpdateBtn : t.shipmentsTabNew}
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`min-h-[38px] rounded-xl px-3.5 text-xs font-bold transition-colors ${
              activeTab === 'history'
                ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                : 'border border-[#DCE7E0] bg-white text-[#0B1F16] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]'
            }`}
          >
            {t.shipmentsTabHistory} ({formatNumber(shipments.length, lang)})
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'form' && canManageShipments ? (
            <div className="space-y-4">
              {formError && (
                <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-800/50 dark:bg-red-950/40 dark:text-red-300">
                  {formError}
                </div>
              )}

              {/* Link type + Linked Document / Products */}
              <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.shipmentsLinkTypeLabel}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={Boolean(editingId)}
                      onClick={() => {
                        setLinkType('bl');
                        setSelectedItems([]);
                      }}
                      className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold transition-colors disabled:opacity-60 ${
                        linkType === 'bl'
                          ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                          : 'border-[#DCE7E0] bg-white text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]'
                      }`}
                    >
                      {t.shipmentsLinkBl}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(editingId)}
                      onClick={() => {
                        setLinkType('product');
                        setSelectedInvoiceId('');
                      }}
                      className={`min-h-[36px] rounded-xl border px-3 text-xs font-bold transition-colors disabled:opacity-60 ${
                        linkType === 'product'
                          ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                          : 'border-[#DCE7E0] bg-white text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]'
                      }`}
                    >
                      {t.shipmentsLinkProducts}
                    </button>
                  </div>
                </div>

                {linkType === 'bl' ? (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.shipmentsSelectBlLabel}
                    </label>
                    <select
                      value={selectedInvoiceId}
                      disabled={Boolean(editingId)}
                      onChange={(e) => handleSelectInvoice(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">{t.shipmentsSelectBlPlaceholder}</option>
                      {initialLinkContext?.invoice &&
                        !invoices.some((i) => i.id === initialLinkContext.invoice?.id) && (
                          <option value={initialLinkContext.invoice.id}>
                            {initialLinkContext.invoice.blNumber || initialLinkContext.invoice.invoiceNumber} ·{' '}
                            {initialLinkContext.invoice.saleDate} ·{' '}
                            {initialLinkContext.invoice.customerName || t.posWalkInShort} (
                            {formatNumber(initialLinkContext.invoice.quantity, lang)} {t.articlesUnit})
                          </option>
                        )}
                      {invoices.map((inv) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.blNumber || inv.invoiceNumber} · {inv.saleDate} · {inv.customerName || t.posWalkInShort} ({formatNumber(inv.quantity, lang)} {t.articlesUnit})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="min-w-[200px] flex-1">
                        <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                          {t.shipmentsAddProductLabel}
                        </label>
                        <select
                          value={draftProductId}
                          onChange={(e) => setDraftProductId(e.target.value)}
                          className={inputClass}
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.code} — {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="w-24">
                        <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                          {t.purchaseQuantityLabel}
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={draftQty}
                          onChange={(e) => setDraftQty(e.target.value)}
                          className={`${inputClass} tabular-nums text-center font-bold`}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddProductItem}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3.5 text-xs font-bold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>{t.shipmentsAddProductBtn}</span>
                      </button>
                    </div>
                  </div>
                )}

                {selectedItems.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#335947] dark:text-[#9EC0AE]">
                      {t.shipmentsLinkedItemsTitle} ({selectedItems.length})
                    </p>
                    <div className="divide-y divide-[#DCE7E0] rounded-xl border border-[#DCE7E0] bg-white dark:divide-[#1E3A2D] dark:border-[#1E3A2D] dark:bg-[#0F2119]">
                      {selectedItems.map((item) => (
                        <div
                          key={`${item.productId}-${item.productCode}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Package className="h-3.5 w-3.5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                            <span className="font-mono text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                              {item.productCode || '—'}
                            </span>
                            <span className="truncate font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                              {item.productName}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="tabular-nums rounded-lg bg-[#ECF7F1] px-2 py-0.5 text-[11px] font-bold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                              ×{formatNumber(item.quantity, lang)}
                            </span>
                            {linkType === 'product' && (
                              <button
                                type="button"
                                onClick={() => handleRemoveProductItem(item.productId)}
                                className="text-red-600 hover:opacity-80 dark:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Carrier & Tracking */}
              <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
                <div>
                  <label className="mb-2 block text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.shipmentsCarrierLabel}
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {CARRIERS.map((c) => {
                      const active = carrier === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCarrier(c)}
                          className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2.5 text-center text-xs font-bold transition-colors ${
                            active
                              ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                              : 'border-[#DCE7E0] bg-white text-[#0B1F16] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]'
                          }`}
                        >
                          <Truck className="h-3.5 w-3.5 shrink-0" />
                          <span className="leading-tight">{getShippingCarrierLabel(c, lang)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.shipmentsTrackingLabel}
                    </label>
                    <input
                      type="text"
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder={t.shipmentsTrackingPlaceholder}
                      className={`${inputClass} font-mono font-semibold`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.shipmentsCarrierCustomLabel}
                    </label>
                    <input
                      type="text"
                      value={carrierName}
                      onChange={(e) => setCarrierName(e.target.value)}
                      placeholder={t.shipmentsCarrierCustomPlaceholder}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.shipmentsStatusLabel}
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ShippingStatus)}
                      className={inputClass}
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {getShippingStatusLabel(st, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.shipmentsDateLabel}
                    </label>
                    <input
                      type="date"
                      value={shippingDate}
                      onChange={(e) => setShippingDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* Recipient details */}
              <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
                {customers.length > 0 && linkType === 'product' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.posSelectCustomer}
                    </label>
                    <select
                      value={customerId}
                      onChange={(e) => handleQuickFillCustomer(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">{t.posWalkInCustomer}</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.name} ({c.phone})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.shipmentsRecipientNameLabel} *
                    </label>
                    <input
                      type="text"
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder={t.shipmentsRecipientNamePlaceholder}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.shipmentsRecipientPhoneLabel}
                    </label>
                    <input
                      type="tel"
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder={t.shipmentsRecipientPhonePlaceholder}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.shipmentsRecipientAddressLabel}
                    </label>
                    <input
                      type="text"
                      value={recipientAddress}
                      onChange={(e) => setRecipientAddress(e.target.value)}
                      placeholder={t.shipmentsRecipientAddressPlaceholder}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.shipmentsNotesLabel}
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t.shipmentsNotesPlaceholder}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE7E0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]">
                      <input
                        type="checkbox"
                        checked={includeProductQr}
                        onChange={(e) => setIncludeProductQr(e.target.checked)}
                        className="h-4 w-4 shrink-0 accent-[#115E3B] dark:accent-[#10B981]"
                      />
                      <QrCode className="h-4 w-4 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                      <span>{t.shipmentsIncludeQrLabel}</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="min-h-[44px] rounded-xl border border-[#DCE7E0] bg-white px-4 text-xs font-bold text-[#0B1F16] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
                  >
                    {t.shipmentsCancelEditBtn}
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSubmit(false)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#115E3B] bg-white px-4 text-xs font-bold text-[#115E3B] hover:bg-[#ECF7F1] disabled:opacity-50 dark:border-[#10B981] dark:bg-[#091611] dark:text-[#34D399]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{editingId ? t.shipmentsUpdateBtn : t.shipmentsSaveOnlyBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSubmit(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-4 text-xs font-extrabold text-white hover:bg-[#0D4A2E] disabled:opacity-50 dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  <Printer className="h-4 w-4" />
                  <span>{t.shipmentsCreateAndPrintBtn}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Filters */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-[#6B8A79]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.shipmentsSearchPlaceholder}
                    className={`${inputClass} ps-9`}
                  />
                </div>
                <select
                  value={filterCarrier}
                  onChange={(e) => setFilterCarrier(e.target.value)}
                  className={inputClass}
                >
                  <option value="all">{t.shipmentsFilterCarrierAll}</option>
                  {CARRIERS.map((c) => (
                    <option key={c} value={c}>
                      {getShippingCarrierLabel(c, lang)}
                    </option>
                  ))}
                </select>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className={inputClass}
                >
                  <option value="all">{t.shipmentsFilterStatusAll}</option>
                  {STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {getShippingStatusLabel(st, lang)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Shipments list */}
              {filteredShipments.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DCE7E0] bg-[#F7FAF8] p-8 text-center dark:border-[#1E3A2D] dark:bg-[#091611]">
                  <Truck className="mx-auto mb-2 h-8 w-8 text-[#115E3B]/45 dark:text-[#34D399]/45" />
                  <p className="text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                    {t.shipmentsEmptyHistory}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredShipments.map((sh) => (
                    <div
                      key={sh.id}
                      className="rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-[#115E3B] px-2.5 py-0.5 font-mono text-xs font-bold text-white dark:bg-[#10B981] dark:text-[#052E1C]">
                              {sh.shipmentNumber}
                            </span>
                            <span className="rounded-lg border border-[#DCE7E0] bg-white px-2.5 py-0.5 text-xs font-bold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]">
                              {getShippingCarrierLabel(sh.carrier, lang)}
                              {sh.carrierName ? ` · ${sh.carrierName}` : ''}
                            </span>
                            {sh.trackingNumber && (
                              <span className="rounded-lg bg-[#ECF7F1] px-2.5 py-0.5 font-mono text-xs font-bold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                                #{sh.trackingNumber}
                              </span>
                            )}
                            {sh.linkType === 'bl' && sh.blNumber && (
                              <span className="rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                                {sh.blNumber}
                              </span>
                            )}
                            <span className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                              {sh.shippingDate}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#0B1F16] dark:text-[#F2F9F5]">
                            <span className="inline-flex items-center gap-1 font-bold">
                              <User className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
                              {sh.recipientName}
                            </span>
                            {sh.recipientPhone && (
                              <span className="inline-flex items-center gap-1 text-[#335947] dark:text-[#9EC0AE]">
                                <Phone className="h-3.5 w-3.5" />
                                {sh.recipientPhone}
                              </span>
                            )}
                            {sh.recipientAddress && (
                              <span className="inline-flex items-center gap-1 text-[#335947] dark:text-[#9EC0AE]">
                                <MapPin className="h-3.5 w-3.5" />
                                {sh.recipientAddress}
                              </span>
                            )}
                          </div>

                          {sh.items.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                              <Package className="h-3.5 w-3.5 shrink-0" />
                              {sh.items.map((it, idx) => (
                                <span
                                  key={`${it.productId}-${idx}`}
                                  className="rounded-md border border-[#DCE7E0] bg-white px-2 py-0.5 dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                                >
                                  {it.productCode ? `${it.productCode} · ` : ''}
                                  {it.productName} ×{formatNumber(it.quantity, lang)}
                                </span>
                              ))}
                            </div>
                          )}

                          {sh.notes && (
                            <p className="text-[11px] italic text-[#335947] dark:text-[#9EC0AE]">
                              {sh.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {canManageShipments ? (
                            <select
                              value={sh.status}
                              onChange={(e) =>
                                void handleQuickStatusChange(sh, e.target.value as ShippingStatus)
                              }
                              className={`min-h-[34px] rounded-xl border px-2.5 text-[11px] font-bold ${statusBadgeClass(sh.status)}`}
                            >
                              {STATUSES.map((st) => (
                                <option key={st} value={st}>
                                  {getShippingStatusLabel(st, lang)}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold ${statusBadgeClass(sh.status)}`}
                            >
                              {getShippingStatusLabel(sh.status, lang)}
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              void printShipmentDocument(sh, shopSettings, lang, 'print', {
                                products,
                                includeProductQr: sh.includeProductQr !== false,
                              })
                            }
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#115E3B] bg-white px-2.5 text-[11px] font-bold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#10B981] dark:bg-[#0F2119] dark:text-[#34D399]"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>{t.shipmentsPrintDocBtn}</span>
                          </button>

                          {canManageShipments && (
                            <button
                              type="button"
                              onClick={() => handleEditExisting(sh)}
                              aria-label={t.edit}
                              className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-xl border border-[#DCE7E0] bg-white text-[#0B1F16] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          )}

                          {canDeleteRecords && (
                            confirmDeleteId === sh.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteShipment(sh.id);
                                  setConfirmDeleteId(null);
                                  onNotify?.(t.shipmentsDeletedToast);
                                }}
                                className="min-h-[34px] rounded-xl bg-red-600 px-2.5 text-[11px] font-bold text-white"
                              >
                                {t.confirmDeleteAction}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(sh.id)}
                                aria-label={t.delete}
                                className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-xl border border-red-200 bg-white text-red-600 hover:bg-red-50 dark:border-red-900/40 dark:bg-[#0F2119] dark:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
