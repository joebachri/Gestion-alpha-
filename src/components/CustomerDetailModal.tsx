import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Edit3,
  ExternalLink,
  Facebook,
  FileSpreadsheet,
  Globe,
  Images,
  Instagram,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Printer,
  QrCode,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {
  CardTerminalDetails,
  CashAgencyPaymentMethod,
  Customer,
  CustomerGalleryPayload,
  CustomerPurchase,
  CustomerPurchasePayload,
  Language,
  PaymentTransferDetails,
  PosInvoice,
  PosSaleInstrumentInput,
  PosSalePayload,
  Product,
  PurchasePaymentMethod,
  Shipment,
  ShopSettings,
} from '../types';
import { formatCurrency, formatNumber, translations } from '../i18n';
import { convertFromMad, convertToMad } from '../utils/currency';
import { getCustomerWhatsAppUrl, getPhoneTelHref } from '../utils/phone';
import {
  formatSocialDisplayLabel,
  getCustomerFacebookUrl,
  getCustomerInstagramUrl,
  getCustomerWebsiteUrl,
} from '../utils/socialLinks';
import {
  formatCardTerminalDetailsInline,
  formatPaymentTransferDetailsInline,
  hasCompleteCardTerminalDetails,
  hasCompletePaymentTransferDetails,
  isCashAgencyPaymentMethod,
} from '../utils/paymentDetails';
import { getCustomerCategoryLabel } from './CustomerFormModal';
import { CustomerGallerySection } from './CustomerGallerySection';
import {
  PaymentTransferDetailsModal,
  PaymentTransferSummaryBanner,
} from './PaymentTransferDetailsModal';
import { CardPaymentModal, CardPaymentSummaryBanner } from './CardPaymentModal';
import {
  createDefaultInstrumentDraft,
  isPortfolioInstrumentMethod,
  PaymentInstrumentInputs,
  validatePortfolioInstrumentDrafts,
} from './PaymentInstrumentInputs';
import {
  getShippingCarrierLabel,
  getShippingStatusLabel,
  printShipmentDocument,
} from '../utils/businessDocsPrint';

interface DraftPurchaseItem {
  productId: string;
  productCode: string;
  productName: string;
  quantity: number;
  unitPriceDisplay: number;
}

interface CustomerDetailModalProps {
  customer: Customer | null;
  lang: Language;
  currency: string;
  products: Product[];
  initialAddPurchase?: boolean;
  initialTab?: 'purchases' | 'gallery';
  onClose: () => void;
  onEditProfile: (customer: Customer) => void;
  onExportCustomerExcel: (customer: Customer) => void;
  onSavePurchase: (
    customerId: string,
    payload: CustomerPurchasePayload,
    editingPurchaseId?: string
  ) => Promise<void>;
  onCreateMultiSale?: (payload: PosSalePayload) => Promise<PosInvoice | null>;
  onPrintInvoice?: (invoice: PosInvoice, isCopy: boolean) => Promise<void>;
  onDeletePurchase: (customerId: string, purchaseId: string) => Promise<void>;
  onSaveGalleryImages: (customerId: string, items: CustomerGalleryPayload[]) => Promise<void>;
  onDeleteGalleryImage: (customerId: string, imageId: string) => Promise<void>;
  onOpenQrSellForCustomer?: (customer: Customer) => void;
  shipments?: Shipment[];
  invoices?: PosInvoice[];
  shopSettings?: Partial<ShopSettings>;
  canManageShipments?: boolean;
  onShipInvoice?: (invoice: PosInvoice) => void;
  onOpenShipments?: () => void;
}

const PAYMENT_METHODS: PurchasePaymentMethod[] = [
  'cash',
  'wafacash',
  'cashplus',
  'chaabicash',
  'baridcash',
  'damancash',
  'transfer',
  'card',
  'check',
  'bill_of_exchange',
  'credit',
  'other',
];

export function getPaymentMethodLabel(method: PurchasePaymentMethod, lang: Language): string {
  const t = translations[lang];
  const raw = String(method);
  if (raw === 'cash') return t.paymentCash;
  if (raw === 'transfer') return t.paymentTransfer;
  if (raw === 'wafacash') return t.paymentWafacash;
  if (raw === 'cashplus') return t.paymentCashplus;
  if (raw === 'chaabicash') return t.paymentChaabicash;
  if (raw === 'baridcash') return t.paymentBaridcash;
  if (raw === 'damancash') return t.paymentDamancash;
  if (raw === 'check') return t.paymentCheck;
  if (raw === 'bill_of_exchange') return t.paymentBillOfExchange;
  if (raw === 'card') return t.paymentCard;
  if (raw === 'credit') return t.paymentCredit;
  if (raw === 'mixed') return t.posPaymentMixed;
  return t.paymentOther;
}

export function CustomerDetailModal({
  customer,
  lang,
  currency,
  products,
  initialAddPurchase = false,
  initialTab = 'purchases',
  onClose,
  onEditProfile,
  onExportCustomerExcel,
  onSavePurchase,
  onCreateMultiSale,
  onPrintInvoice,
  onDeletePurchase,
  onSaveGalleryImages,
  onDeleteGalleryImage,
  onOpenQrSellForCustomer,
  shipments = [],
  invoices = [],
  shopSettings,
  canManageShipments = false,
  onShipInvoice,
  onOpenShipments,
}: CustomerDetailModalProps) {
  const t = translations[lang];
  const [activeSection, setActiveSection] = useState<'purchases' | 'gallery'>(initialTab);
  const [formOpen, setFormOpen] = useState(false);
  const [purchaseMethod, setPurchaseMethod] = useState<'manual' | 'qr'>('manual');
  const [editingPurchase, setEditingPurchase] = useState<CustomerPurchase | null>(null);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [productCode, setProductCode] = useState('');
  const [productName, setProductName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<PurchasePaymentMethod>('cash');
  const [transferDetailsByMethod, setTransferDetailsByMethod] = useState<
    Partial<Record<CashAgencyPaymentMethod, PaymentTransferDetails>>
  >({});
  const [activeTransferModalMethod, setActiveTransferModalMethod] =
    useState<CashAgencyPaymentMethod | null>(null);
  const [cardDetails, setCardDetails] = useState<CardTerminalDetails | null>(null);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [instrumentDrafts, setInstrumentDrafts] = useState<PosSaleInstrumentInput[]>([]);
  const [notes, setNotes] = useState('');
  const [draftItems, setDraftItems] = useState<DraftPurchaseItem[]>([]);
  const [lastMultiInvoice, setLastMultiInvoice] = useState<PosInvoice | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pendingDeletePurchaseId, setPendingDeletePurchaseId] = useState<string | null>(null);

  const resetPurchaseForm = () => {
    setEditingPurchase(null);
    setPurchaseMethod('manual');
    setSelectedProductId('');
    setProductCode('');
    setProductName('');
    setQuantity('1');
    setUnitPrice('');
    setPurchaseDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod('cash');
    setTransferDetailsByMethod({});
    setActiveTransferModalMethod(null);
    setCardDetails(null);
    setCardModalOpen(false);
    setInstrumentDrafts([]);
    setNotes('');
    setDraftItems([]);
    setError('');
  };

  useEffect(() => {
    if (!customer) {
      setFormOpen(false);
      setPendingDeletePurchaseId(null);
      setLastMultiInvoice(null);
      return;
    }
    setPendingDeletePurchaseId(null);
    setLastMultiInvoice(null);
    resetPurchaseForm();
    const shouldOpenPurchase = Boolean(initialAddPurchase);
    setFormOpen(shouldOpenPurchase);
    setActiveSection(shouldOpenPurchase ? 'purchases' : initialTab);
  }, [customer?.id, initialAddPurchase, initialTab]);

  if (!customer) return null;

  const purchases = customer.purchases || [];
  const gallery = customer.gallery || [];
  const customerShipments = shipments.filter((sh) => sh.customerId === customer.id);
  const customerInvoices = invoices.filter((inv) => inv.customerId === customer.id);
  const totalSpentMad = purchases.reduce((sum, p) => sum + (Number(p.totalPrice) || 0), 0);

  const handleSelectInventoryProduct = (prodId: string) => {
    setSelectedProductId(prodId);
    if (!prodId) return;
    const match = products.find((p) => p.id === prodId);
    if (!match) return;
    setProductCode(match.code);
    setProductName(match.name);
    setUnitPrice(String(convertFromMad(match.sellingPrice, currency)));
  };

  const handleStartEditPurchase = (purchase: CustomerPurchase) => {
    setEditingPurchase(purchase);
    setPurchaseMethod('manual');
    setSelectedProductId(purchase.productId || '');
    setProductCode(purchase.productCode || '');
    setProductName(purchase.productName);
    setQuantity(String(purchase.quantity || 1));
    setUnitPrice(String(convertFromMad(purchase.unitPrice, currency)));
    setPurchaseDate(purchase.purchaseDate || new Date().toISOString().slice(0, 10));
    const pm = purchase.paymentMethod || 'cash';
    setPaymentMethod(pm);
    if (purchase.paymentDetails && isCashAgencyPaymentMethod(purchase.paymentDetails.method)) {
      setTransferDetailsByMethod({
        [purchase.paymentDetails.method]: purchase.paymentDetails,
      });
    } else {
      setTransferDetailsByMethod({});
    }
    setCardDetails(purchase.cardDetails || null);
    setCardModalOpen(false);
    setActiveTransferModalMethod(null);
    if (Array.isArray(purchase.paymentInstruments) && purchase.paymentInstruments.length > 0) {
      setInstrumentDrafts(purchase.paymentInstruments);
    } else if (isPortfolioInstrumentMethod(pm)) {
      setInstrumentDrafts([
        createDefaultInstrumentDraft(pm, {
          holderName: customer?.name || '',
          customerPhone: customer?.phone || '',
          amountMad: Number(purchase.totalPrice) || 0,
          receiptDate: purchase.purchaseDate,
          dueDate: purchase.purchaseDate,
        }),
      ]);
    } else {
      setInstrumentDrafts([]);
    }
    setNotes(purchase.notes || '');
    setError('');
    setFormOpen(true);
  };

  const handleAddDraftItem = () => {
    if (!productName.trim()) {
      setError(t.purchaseValidationNameRequired);
      return;
    }
    const qtyNum = Math.max(1, Math.floor(Number(quantity) || 1));
    const displayUnitPrice = Math.max(0, Number(unitPrice) || 0);
    setDraftItems((prev) => [
      ...prev,
      {
        productId: selectedProductId,
        productCode: productCode.trim(),
        productName: productName.trim(),
        quantity: qtyNum,
        unitPriceDisplay: displayUnitPrice,
      },
    ]);
    setSelectedProductId('');
    setProductCode('');
    setProductName('');
    setQuantity('1');
    setUnitPrice('');
    setError('');
  };

  const handleRemoveDraftItem = (idx: number) => {
    setDraftItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const liveLineTotalDisplay =
    Math.max(1, Math.floor(Number(quantity) || 1)) * Math.max(0, Number(unitPrice) || 0);
  const draftCartTotalDisplay =
    draftItems.reduce((sum, it) => sum + it.quantity * it.unitPriceDisplay, 0) +
    (productName.trim() ? liveLineTotalDisplay : 0);
  const activePurchaseTotalMad =
    Math.round(
      convertToMad(editingPurchase ? liveLineTotalDisplay : draftCartTotalDisplay, currency) * 100
    ) / 100;

  useEffect(() => {
    if (!formOpen || !customer || !isPortfolioInstrumentMethod(paymentMethod)) {
      setInstrumentDrafts((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const effectiveReceipt = purchaseDate || new Date().toISOString().slice(0, 10);
    setInstrumentDrafts((prev) => {
      const existing = prev.find((d) => d.instrumentType === paymentMethod);
      if (existing) {
        return [
          {
            ...existing,
            amount: activePurchaseTotalMad,
            holderName: existing.holderName || customer.name,
            customerPhone: existing.customerPhone || customer.phone || '',
            receiptDate: existing.receiptDate || effectiveReceipt,
          },
        ];
      }
      return [
        createDefaultInstrumentDraft(paymentMethod, {
          holderName: customer.name,
          customerPhone: customer.phone || '',
          amountMad: activePurchaseTotalMad,
          receiptDate: effectiveReceipt,
          dueDate: effectiveReceipt,
        }),
      ];
    });
  }, [
    formOpen,
    paymentMethod,
    activePurchaseTotalMad,
    purchaseDate,
    customer?.id,
    customer?.name,
    customer?.phone,
  ]);

  const handleSubmitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    const effectiveDate = purchaseDate || new Date().toISOString().slice(0, 10);

    let resolvedPaymentDetails: PaymentTransferDetails | undefined;
    let resolvedCardDetails: CardTerminalDetails | undefined;
    let resolvedInstruments: PosSaleInstrumentInput[] | undefined;
    if (isCashAgencyPaymentMethod(paymentMethod)) {
      const details = transferDetailsByMethod[paymentMethod];
      if (!hasCompletePaymentTransferDetails(details, paymentMethod)) {
        setError(t.paymentDetailsValidationRequired);
        setActiveTransferModalMethod(paymentMethod);
        return;
      }
      resolvedPaymentDetails = details;
    } else if (paymentMethod === 'card') {
      if (!hasCompleteCardTerminalDetails(cardDetails)) {
        setError(t.cardDetailsValidationRequired);
        setCardModalOpen(true);
        return;
      }
      resolvedCardDetails = cardDetails || undefined;
    } else if (isPortfolioInstrumentMethod(paymentMethod)) {
      const instErr = validatePortfolioInstrumentDrafts(instrumentDrafts, lang);
      if (instErr) {
        setError(instErr);
        return;
      }
      resolvedInstruments = instrumentDrafts.length > 0 ? instrumentDrafts : undefined;
    }

    if (editingPurchase) {
      if (!productName.trim()) {
        setError(t.purchaseValidationNameRequired);
        return;
      }
      const qtyNum = Math.max(1, Math.floor(Number(quantity) || 1));
      const madUnitPrice = convertToMad(Math.max(0, Number(unitPrice) || 0), currency);
      setSaving(true);
      setError('');
      try {
        await onSavePurchase(
          customer.id,
          {
            productId: selectedProductId,
            productCode: productCode.trim(),
            productName: productName.trim(),
            quantity: qtyNum,
            unitPrice: madUnitPrice,
            purchaseDate: effectiveDate,
            paymentMethod,
            paymentDetails: resolvedPaymentDetails,
            cardDetails: resolvedCardDetails,
            paymentInstruments: resolvedInstruments,
            notes: notes.trim(),
          },
          editingPurchase.id
        );
        resetPurchaseForm();
        setFormOpen(false);
      } catch {
        setError(t.errorSave);
      } finally {
        setSaving(false);
      }
      return;
    }

    // Build combined items batch (queued items + optionally current input if filled)
    const itemsToProcess: DraftPurchaseItem[] = [...draftItems];
    if (productName.trim()) {
      itemsToProcess.push({
        productId: selectedProductId,
        productCode: productCode.trim(),
        productName: productName.trim(),
        quantity: Math.max(1, Math.floor(Number(quantity) || 1)),
        unitPriceDisplay: Math.max(0, Number(unitPrice) || 0),
      });
    }

    if (itemsToProcess.length === 0) {
      setError(t.purchaseValidationNameRequired);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const inventoryItems = itemsToProcess.filter((item) => {
        if (!item.productId) return false;
        const prod = products.find((p) => p.id === item.productId);
        return Boolean(prod && prod.quantity >= item.quantity && onCreateMultiSale);
      });
      const manualItems = itemsToProcess.filter((item) => !inventoryItems.includes(item));

      if (inventoryItems.length > 0 && onCreateMultiSale) {
        const invTotalMad =
          Math.round(
            inventoryItems.reduce(
              (s, it) => s + it.quantity * convertToMad(it.unitPriceDisplay, currency),
              0
            ) * 100
          ) / 100;
        const createdInvoice = await onCreateMultiSale({
          items: inventoryItems.map((it) => ({
            productId: it.productId,
            quantity: it.quantity,
            unitPrice: convertToMad(it.unitPriceDisplay, currency),
          })),
          customerId: customer.id,
          customerName: customer.name,
          customerPhone: customer.phone,
          paymentMethod,
          paymentDetails: resolvedPaymentDetails,
          cardDetails: resolvedCardDetails,
          paymentInstruments: resolvedInstruments?.map((inst) => ({
            ...inst,
            amount: manualItems.length === 0 ? inst.amount : invTotalMad,
          })),
          saleDate: effectiveDate,
          notes: notes.trim(),
          source: 'pos_manual',
        });
        if (createdInvoice) {
          setLastMultiInvoice(createdInvoice);
        }
      }

      for (const customItem of manualItems) {
        const lineMad =
          Math.round(customItem.quantity * convertToMad(customItem.unitPriceDisplay, currency) * 100) /
          100;
        await onSavePurchase(customer.id, {
          productId: customItem.productId,
          productCode: customItem.productCode,
          productName: customItem.productName,
          quantity: customItem.quantity,
          unitPrice: convertToMad(customItem.unitPriceDisplay, currency),
          purchaseDate: effectiveDate,
          paymentMethod,
          paymentDetails: resolvedPaymentDetails,
          cardDetails: resolvedCardDetails,
          paymentInstruments: resolvedInstruments?.map((inst) => ({
            ...inst,
            amount: inventoryItems.length === 0 && manualItems.length === 1 ? inst.amount : lineMad,
          })),
          notes: notes.trim(),
        });
      }

      resetPurchaseForm();
      setFormOpen(false);
    } catch (err) {
      if (err instanceof Error && err.message === 'OUT_OF_STOCK') {
        setError(t.qrScannerOutOfStock);
      } else {
        setError(t.errorSave);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#DCE7E0] bg-white shadow-2xl sm:rounded-3xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#DCE7E0] px-5 py-4 dark:border-[#1E3A2D]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-code text-xs font-bold tracking-wider text-[#115E3B] dark:text-[#34D399]">
                {customer.code}
              </span>
              <span className="text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                · {getCustomerCategoryLabel(customer.category, lang)}
              </span>
            </div>
            <h2 className="mt-0.5 truncate font-display text-lg font-bold text-[#0B1F16] sm:text-xl dark:text-[#F2F9F5]">
              {customer.name}
            </h2>
            <p className="text-xs text-[#335947] dark:text-[#9EC0AE]">{t.customerHistoryTitle}</p>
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

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Customer Profile & Totals Card */}
          <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 sm:grid-cols-3 dark:border-[#1E3A2D] dark:bg-[#091611]">
            <div className="space-y-1.5 sm:col-span-2">
              {customer.phone && (() => {
                const whatsappUrl = getCustomerWhatsAppUrl(customer.phone);
                const telHref = getPhoneTelHref(customer.phone);
                return (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#0B1F16] dark:text-[#F2F9F5]">
                    {whatsappUrl ? (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t.customerOpenWhatsApp}
                        aria-label={`${t.customerOpenWhatsApp}: ${customer.phone}`}
                        className="group inline-flex min-h-[40px] items-center gap-2 rounded-lg py-1 font-semibold transition-colors hover:text-[#115E3B] focus-visible:outline-2 focus-visible:outline-[#115E3B] dark:hover:text-[#34D399]"
                      >
                        <MessageCircle className="h-4 w-4 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                        <span
                          dir="ltr"
                          className="tabular-nums underline decoration-[#115E3B]/35 underline-offset-2 group-hover:decoration-[#115E3B] dark:decoration-[#34D399]/35 dark:group-hover:decoration-[#34D399]"
                        >
                          {customer.phone}
                        </span>
                        <span className="text-[11px] font-medium text-[#115E3B] dark:text-[#34D399]">
                          · {t.customerWhatsAppBadge}
                        </span>
                      </a>
                    ) : (
                      <a
                        href={telHref}
                        dir="ltr"
                        className="inline-flex min-h-[40px] items-center gap-2 font-semibold hover:underline"
                      >
                        <Phone className="h-3.5 w-3.5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                        <span className="tabular-nums">{customer.phone}</span>
                      </a>
                    )}

                    {whatsappUrl && (
                      <a
                        href={telHref}
                        title={t.customerCallPhone}
                        aria-label={`${t.customerCallPhone}: ${customer.phone}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE7E0] bg-white text-[#335947] transition-colors hover:bg-[#ECF7F1] hover:text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE] dark:hover:bg-[#162E23] dark:hover:text-[#34D399]"
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                );
              })()}
              {(customer.city || customer.address) && (
                <div className="flex items-start gap-2 text-xs text-[#335947] dark:text-[#9EC0AE]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                  <span>
                    {[customer.address, customer.city].filter(Boolean).join(' · ')}
                  </span>
                </div>
              )}
              {(() => {
                const fbHref = getCustomerFacebookUrl(customer.facebookUrl || '');
                const igHref = getCustomerInstagramUrl(customer.instagramUrl || '');
                const webHref = getCustomerWebsiteUrl(customer.websiteUrl || '');
                if (!fbHref && !igHref && !webHref) return null;
                return (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs">
                    {fbHref && (
                      <a
                        href={fbHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#1877F2] hover:underline dark:text-[#60A5FA]"
                      >
                        <Facebook className="h-3.5 w-3.5 shrink-0" />
                        <span dir="ltr">
                          {formatSocialDisplayLabel(customer.facebookUrl || '', 'facebook')}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                      </a>
                    )}
                    {igHref && (
                      <a
                        href={igHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#C13584] hover:underline dark:text-[#F472B6]"
                      >
                        <Instagram className="h-3.5 w-3.5 shrink-0" />
                        <span dir="ltr">
                          {formatSocialDisplayLabel(customer.instagramUrl || '', 'instagram')}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                      </a>
                    )}
                    {webHref && (
                      <a
                        href={webHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#115E3B] hover:underline dark:text-[#34D399]"
                      >
                        <Globe className="h-3.5 w-3.5 shrink-0" />
                        <span dir="ltr">
                          {formatSocialDisplayLabel(customer.websiteUrl || '', 'website')}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                      </a>
                    )}
                  </div>
                );
              })()}
              {customer.notes && (
                <p className="text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                  {customer.notes}
                </p>
              )}
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-[#DCE7E0] bg-white p-3 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <div>
                <span className="block text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                  {t.customerTotalSpent}
                </span>
                <span className="tabular-nums font-display text-lg font-bold text-[#115E3B] dark:text-[#34D399]">
                  {formatCurrency(totalSpentMad, currency, lang)}
                </span>
              </div>
              <span className="tabular-nums mt-1 text-xs font-medium text-[#335947] dark:text-[#9EC0AE]">
                {formatNumber(purchases.length, lang)} {t.customerPurchasesCount}
              </span>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activeSection !== 'purchases') {
                    resetPurchaseForm();
                    setActiveSection('purchases');
                    setFormOpen(true);
                  } else if (formOpen) {
                    resetPurchaseForm();
                    setFormOpen(false);
                  } else {
                    resetPurchaseForm();
                    setFormOpen(true);
                  }
                }}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-4 text-xs font-bold text-white hover:bg-[#0D4A2E] whitespace-nowrap dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <span>{t.customerAddPurchase} +</span>
              </button>

              <button
                type="button"
                onClick={() => onExportCustomerExcel(customer)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] whitespace-nowrap dark:border-[#1E3A2D] dark:bg-[#102119] dark:text-[#34D399]"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>{t.exportCustomerExcel}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onEditProfile(customer)}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-semibold text-[#0B1F16] hover:bg-[#F7FAF8] whitespace-nowrap dark:border-[#1E3A2D] dark:bg-[#102119] dark:text-[#F2F9F5]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>{t.edit}</span>
            </button>
          </div>

          {/* Section Switcher: Purchases vs Client Gallery */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-1 dark:border-[#1E3A2D] dark:bg-[#091611]">
            <button
              type="button"
              onClick={() => setActiveSection('purchases')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                activeSection === 'purchases'
                  ? 'bg-[#115E3B] text-white shadow-xs dark:bg-[#10B981] dark:text-[#052E1C]'
                  : 'text-[#335947] hover:bg-white/70 dark:text-[#9EC0AE] dark:hover:bg-[#132B20]'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {t.customerTabPurchases} ({formatNumber(purchases.length, lang)})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('gallery')}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                activeSection === 'gallery'
                  ? 'bg-[#115E3B] text-white shadow-xs dark:bg-[#10B981] dark:text-[#052E1C]'
                  : 'text-[#335947] hover:bg-white/70 dark:text-[#9EC0AE] dark:hover:bg-[#132B20]'
              }`}
            >
              <Images className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {t.customerTabGallery} ({formatNumber(gallery.length, lang)})
              </span>
            </button>
          </div>

          {activeSection === 'gallery' ? (
            <CustomerGallerySection
              customer={customer}
              lang={lang}
              onSaveGalleryImages={onSaveGalleryImages}
              onDeleteGalleryImage={onDeleteGalleryImage}
            />
          ) : (
            <>
              {/* Add / Edit Purchase Section with Two Selling Methods */}
              {formOpen && (
                <div className="space-y-3 rounded-2xl border border-[#115E3B]/35 bg-[#ECF7F1]/55 p-4 dark:border-[#10B981]/30 dark:bg-[#132B20]/50">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {editingPurchase ? t.customerEditPurchase : `${t.customerAddPurchase} +`}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        resetPurchaseForm();
                        setFormOpen(false);
                      }}
                      className="text-xs font-semibold text-[#335947] hover:underline dark:text-[#9EC0AE]"
                    >
                      {t.cancel}
                    </button>
                  </div>

                  {/* Two Selling Methods Switcher (Manual vs QR Scan) */}
                  {!editingPurchase && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#335947] dark:text-[#9EC0AE]">
                        {t.customerPurchaseMethodLabel}
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setPurchaseMethod('manual')}
                          className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-start transition-colors ${
                            purchaseMethod === 'manual'
                              ? 'border-[#115E3B] bg-white text-[#0B1F16] shadow-xs dark:border-[#10B981] dark:bg-[#091611] dark:text-[#F2F9F5]'
                              : 'border-[#DCE7E0] bg-white/60 text-[#335947] hover:border-[#115E3B]/40 dark:border-[#1E3A2D] dark:bg-[#091611]/55 dark:text-[#9EC0AE]'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 text-xs font-bold">
                            <Edit3 className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
                            {t.customerMethodManual}
                          </span>
                          <span className="text-[11px] leading-snug opacity-85">
                            {t.customerMethodManualDesc}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPurchaseMethod('qr')}
                          className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-start transition-colors ${
                            purchaseMethod === 'qr'
                              ? 'border-amber-600 bg-white text-[#0B1F16] shadow-xs dark:border-amber-500 dark:bg-[#091611] dark:text-[#F2F9F5]'
                              : 'border-[#DCE7E0] bg-white/60 text-[#335947] hover:border-amber-600/40 dark:border-[#1E3A2D] dark:bg-[#091611]/55 dark:text-[#9EC0AE]'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 text-xs font-bold">
                            <QrCode className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                            {t.customerMethodQr}
                          </span>
                          <span className="text-[11px] leading-snug opacity-85">
                            {t.customerMethodQrDesc}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {!editingPurchase && purchaseMethod === 'qr' ? (
                    <div className="space-y-3 rounded-xl border border-amber-500/35 bg-white p-4 text-center dark:border-amber-500/30 dark:bg-[#091611]">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                        <QrCode className="h-6 w-6" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                          {customer.code} · {customer.name}
                        </p>
                        <p className="mx-auto max-w-md text-xs text-[#335947] dark:text-[#9EC0AE]">
                          {t.customerMethodQrDesc}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenQrSellForCustomer?.(customer)}
                        className="mx-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-5 text-xs font-bold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                      >
                        <QrCode className="h-4 w-4" />
                        <span>{t.customerMethodQrLaunchButton}</span>
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={(e) => void handleSubmitPurchase(e)} className="space-y-3">
                      {error && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                          {error}
                        </div>
                      )}

              {/* Pick from inventory */}
              {products.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.purchaseProductPickLabel}
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => handleSelectInventoryProduct(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  >
                    <option value="">{t.purchaseCustomItemOption}</option>
                    {products.map((prod) => (
                      <option key={prod.id} value={prod.id}>
                        {prod.code} — {prod.name} ({formatNumber(prod.quantity, lang)} · {formatCurrency(prod.sellingPrice, currency, lang)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.purchaseProductCodeLabel}
                  </label>
                  <input
                    type="text"
                    value={productCode}
                    onChange={(e) => setProductCode(e.target.value)}
                    placeholder={t.purchaseProductCodePlaceholder}
                    className="font-mono-code min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.purchaseProductNameLabel} {draftItems.length === 0 ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    required={draftItems.length === 0}
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder={t.purchaseProductNamePlaceholder}
                    className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.purchaseQuantityLabel}
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.purchaseUnitPriceLabel} ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.purchaseDateLabel}
                  </label>
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.purchasePaymentLabel}
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => {
                      const next = e.target.value as PurchasePaymentMethod;
                      setPaymentMethod(next);
                      setError('');
                      if (isCashAgencyPaymentMethod(next)) {
                        setActiveTransferModalMethod(next);
                      } else if (next === 'card') {
                        setCardModalOpen(true);
                      }
                    }}
                    className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {getPaymentMethodLabel(pm, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isCashAgencyPaymentMethod(paymentMethod) && (
                <PaymentTransferSummaryBanner
                  method={paymentMethod}
                  details={transferDetailsByMethod[paymentMethod]}
                  lang={lang}
                  onEdit={() => setActiveTransferModalMethod(paymentMethod)}
                />
              )}
              {paymentMethod === 'card' && (
                <CardPaymentSummaryBanner
                  details={cardDetails}
                  lang={lang}
                  onEdit={() => setCardModalOpen(true)}
                />
              )}
              {isPortfolioInstrumentMethod(paymentMethod) && instrumentDrafts.length > 0 && (
                <PaymentInstrumentInputs
                  lang={lang}
                  currency={currency}
                  partyRole="client"
                  drafts={instrumentDrafts}
                  onChange={setInstrumentDrafts}
                  compact
                />
              )}

              {!editingPurchase && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleAddDraftItem}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#115E3B] bg-white px-3.5 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#10B981] dark:bg-[#091611] dark:text-[#34D399]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t.posCartAddItem}</span>
                  </button>
                  {draftItems.length > 0 && (
                    <span className="tabular-nums text-xs font-semibold text-[#115E3B] dark:text-[#34D399]">
                      {t.posCartItemsCount}: {formatNumber(draftItems.length, lang)}
                    </span>
                  )}
                </div>
              )}

              {!editingPurchase && draftItems.length > 0 && (
                <div className="space-y-1.5 rounded-xl border border-[#DCE7E0] bg-white p-2.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
                  {draftItems.map((it, idx) => (
                    <div
                      key={`${it.productCode || 'custom'}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#F7FAF8] px-2.5 py-1.5 text-xs dark:bg-[#0F2119]"
                    >
                      <div className="min-w-0 flex-1">
                        {it.productCode && (
                          <span className="font-mono-code me-1.5 font-bold text-[#115E3B] dark:text-[#34D399]">
                            {it.productCode}
                          </span>
                        )}
                        <span className="font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                          {it.productName}
                        </span>
                        <span className="tabular-nums ms-2 text-[#335947] dark:text-[#9EC0AE]">
                          ({formatNumber(it.quantity, lang)} × {formatNumber(it.unitPriceDisplay, lang)} {currency})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-bold text-[#115E3B] dark:text-[#34D399]">
                          {formatNumber(it.quantity * it.unitPriceDisplay, lang)} {currency}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftItem(idx)}
                          aria-label={t.posCartRemoveItem}
                          className="text-red-600 hover:text-red-700 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.purchaseNotesLabel}
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t.purchaseNotesPlaceholder}
                    className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#DCE7E0] bg-white px-3 py-2 text-xs dark:border-[#1E3A2D] dark:bg-[#091611]">
                  <span className="text-[#335947] dark:text-[#9EC0AE]">{t.purchaseTotalLabel}</span>
                  <span className="tabular-nums font-bold text-[#115E3B] dark:text-[#34D399]">
                    {formatNumber(editingPurchase ? liveLineTotalDisplay : draftCartTotalDisplay, lang)} {currency}
                  </span>
                </div>
              </div>

                      <button
                        type="submit"
                        disabled={saving}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#115E3B] text-xs font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
                      >
                        <Check className="h-4 w-4" />
                        <span>{saving ? t.saving : t.save}</span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              {lastMultiInvoice && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#10B981]/40 bg-[#ECF7F1] px-4 py-3 text-xs dark:border-[#10B981]/30 dark:bg-[#132B20]">
                  <div className="font-semibold text-[#115E3B] dark:text-[#34D399]">
                    {lastMultiInvoice.invoiceNumber} · {formatCurrency(lastMultiInvoice.totalPrice, currency, lang)}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canManageShipments && onShipInvoice && (
                      <button
                        type="button"
                        onClick={() => onShipInvoice(lastMultiInvoice)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#115E3B] bg-white px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#DCF0E4] dark:border-[#10B981] dark:bg-[#091611] dark:text-[#34D399]"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        <span>{t.shipmentsShipActionBtn}</span>
                      </button>
                    )}
                    {onPrintInvoice && (
                      <button
                        type="button"
                        onClick={() => void onPrintInvoice(lastMultiInvoice, (lastMultiInvoice.printCount || 0) > 0)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#115E3B] px-3 text-xs font-semibold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>{t.posPrintInvoice}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

          {/* Purchase History List */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              <ShoppingBag className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
              <span>
                {t.customerHistoryTitle} ({formatNumber(purchases.length, lang)})
              </span>
            </h3>

            {purchases.length === 0 ? (
              <div className="rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] px-4 py-8 text-center text-xs text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]">
                {t.customerNoPurchases}
              </div>
            ) : (
              <div className="space-y-2.5">
                {purchases.map((p) => {
                  const isDeleting = pendingDeletePurchaseId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="rounded-2xl border border-[#DCE7E0] bg-white p-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {p.productCode && (
                              <span className="font-mono-code text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
                                {p.productCode}
                              </span>
                            )}
                            <span className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                              {p.productName}
                            </span>
                          </div>

                          <div className="tabular-nums mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {p.purchaseDate}
                            </span>
                            <span>·</span>
                            <span>
                              {formatNumber(p.quantity, lang)} ×{' '}
                              {formatCurrency(p.unitPrice, currency, lang)}
                            </span>
                            <span>·</span>
                            <span>{getPaymentMethodLabel(p.paymentMethod, lang)}</span>
                          </div>

                          {p.paymentDetails && (
                            <p className="mt-1 text-[11px] font-medium text-[#115E3B] dark:text-[#34D399]">
                              {formatPaymentTransferDetailsInline(p.paymentDetails, lang)}
                            </p>
                          )}
                          {p.cardDetails && (
                            <p className="mt-1 text-[11px] font-medium text-[#115E3B] dark:text-[#34D399]">
                              {formatCardTerminalDetailsInline(p.cardDetails, lang)}
                            </p>
                          )}
                          {p.paymentInstruments && p.paymentInstruments.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              {p.paymentInstruments.map((inst, idx) => (
                                <span
                                  key={`${p.id}-inst-${idx}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
                                >
                                  <span>
                                    {inst.instrumentType === 'bill_of_exchange'
                                      ? t.portfolioTypeBillOfExchange
                                      : t.portfolioTypeCheck}
                                  </span>
                                  <span>#{inst.instrumentNumber}</span>
                                  {inst.bankName && <span>· {inst.bankName}</span>}
                                  <span>· {t.portfolioDueDateLabel}: {inst.dueDate}</span>
                                </span>
                              ))}
                            </div>
                          )}

                          {p.notes && (
                            <p className="mt-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
                              {p.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="tabular-nums font-display text-sm font-bold text-[#115E3B] dark:text-[#34D399]">
                            {formatCurrency(p.totalPrice, currency, lang)}
                          </span>

                          {!isDeleting && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEditPurchase(p)}
                                aria-label={t.edit}
                                title={t.edit}
                                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#DCE7E0] text-[#0B1F16] hover:bg-[#F7FAF8] dark:border-[#1E3A2D] dark:text-[#F2F9F5]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeletePurchaseId(p.id)}
                                aria-label={t.delete}
                                title={t.delete}
                                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[#DCE7E0] text-red-600 hover:bg-red-50 dark:border-[#1E3A2D] dark:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {isDeleting && (
                        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-2 dark:border-red-900/60 dark:bg-red-950/40">
                          <button
                            type="button"
                            onClick={() => setPendingDeletePurchaseId(null)}
                            className="min-h-[36px] flex-1 rounded-lg bg-white text-xs font-semibold text-[#0B1F16] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                          >
                            {t.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPendingDeletePurchaseId(null);
                              void onDeletePurchase(customer.id, p.id);
                            }}
                            className="min-h-[36px] flex-1 rounded-lg bg-red-600 text-xs font-semibold text-white"
                          >
                            {t.delete}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Customer Shipments & Quick-Ship BLs */}
          {(customerShipments.length > 0 || (canManageShipments && customerInvoices.length > 0)) && (
            <div className="space-y-2.5 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  <Truck className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
                  <span>
                    {t.shipmentsTileTitle} ({formatNumber(customerShipments.length, lang)})
                  </span>
                </h3>
                {canManageShipments && (customerInvoices.length > 0 ? onShipInvoice : onOpenShipments) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (customerInvoices.length > 0 && onShipInvoice) {
                        onShipInvoice(customerInvoices[0]);
                      } else {
                        onOpenShipments?.();
                      }
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3 text-xs font-bold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                  >
                    <Truck className="h-3.5 w-3.5" />
                    <span>{t.shipmentsShipActionBtn}</span>
                  </button>
                )}
              </div>

              {customerShipments.length > 0 && (
                <div className="space-y-2">
                  {customerShipments.map((sh) => (
                    <div
                      key={sh.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-white px-3 py-2 text-xs dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-[#115E3B] dark:text-[#34D399]">
                            {sh.shipmentNumber}
                          </span>
                          <span className="text-[#335947] dark:text-[#9EC0AE]">
                            · {getShippingCarrierLabel(sh.carrier, lang)}
                          </span>
                          {sh.blNumber && (
                            <span className="font-mono text-[11px] text-[#0B1F16] dark:text-[#F2F9F5]">
                              · BL {sh.blNumber}
                            </span>
                          )}
                          {sh.trackingNumber && (
                            <span className="font-mono text-[11px] text-[#115E3B] dark:text-[#34D399]">
                              #{sh.trackingNumber}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                          {sh.shippingDate} · {getShippingStatusLabel(sh.status, lang)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void printShipmentDocument(sh, shopSettings, lang, 'print', {
                            products,
                            includeProductQr: sh.includeProductQr !== false,
                          })
                        }
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#115E3B] bg-white px-2.5 text-[11px] font-bold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#10B981] dark:bg-[#091611] dark:text-[#34D399]"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>{t.shipmentsPrintDocBtn}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
            </>
          )}
        </div>
      </div>

      <PaymentTransferDetailsModal
        isOpen={Boolean(activeTransferModalMethod)}
        method={activeTransferModalMethod}
        lang={lang}
        initialDetails={
          activeTransferModalMethod ? transferDetailsByMethod[activeTransferModalMethod] : null
        }
        prefillSource={{
          name: customer.name,
          address: [customer.address, customer.city].filter(Boolean).join(', '),
          phone: customer.phone,
        }}
        onClose={() => setActiveTransferModalMethod(null)}
        onSave={(details) => {
          setTransferDetailsByMethod((prev) => ({
            ...prev,
            [details.method]: details,
          }));
          setError('');
          setActiveTransferModalMethod(null);
        }}
      />

      <CardPaymentModal
        isOpen={cardModalOpen}
        lang={lang}
        amountDisplay={editingPurchase ? liveLineTotalDisplay : draftCartTotalDisplay}
        currency={currency}
        tpeProvider={shopSettings?.tpeProvider}
        tpeReaderId={shopSettings?.tpeReaderId}
        tpeReaderLabel={shopSettings?.tpeReaderLabel}
        tpeCurrency={shopSettings?.tpeCurrency}
        tpeSerialBaudRate={shopSettings?.tpeSerialBaudRate}
        initialDetails={cardDetails}
        onClose={() => setCardModalOpen(false)}
        onSave={(details) => {
          setCardDetails(details);
          setError('');
          setCardModalOpen(false);
        }}
      />
    </div>
  );
}
