import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Image as ImageIcon,
  LayoutGrid,
  Package,
  Play,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  Share2,
  Trash2,
  Truck,
  UserPlus,
  Users,
  Video,
  Warehouse as WarehouseIcon,
  X,
} from 'lucide-react';
import type {
  AuthSessionInfo,
  CashVoucher,
  CashVoucherPayload,
  CreditSlip,
  CreditSlipPayload,
  Customer,
  CustomerCategory,
  CustomerGalleryPayload,
  CustomerPayload,
  CustomerPurchasePayload,
  CustomerSummary,
  ExcelImportMode,
  ExitSlip,
  ExitSlipPayload,
  InventorySummary,
  Language,
  MetaAuthStatus,
  PaymentInstrument,
  PaymentInstrumentPayload,
  PaymentInstrumentStatus,
  PaymentPortfolioSummary,
  PosInvoice,
  PosSalePayload,
  PosSummary,
  Product,
  ProductDigitalFile,
  ProductPayload,
  ReportFilters,
  ReturnSlip,
  ReturnSlipPayload,
  Shipment,
  ShipmentPayload,
  ShopSettings,
  Supplier,
  SupplierCategory,
  SupplierGalleryPayload,
  SupplierPayload,
  SupplierPurchasePayload,
  SupplierSummary,
  SyncConfig,
  UserPermissions,
  Warehouse,
  WarehousePayload,
} from './types';
import { formatCurrency, formatNumber, translations } from './i18n';
import {
  buildCustomersExcelBlob,
  buildExcelBlob,
  buildSuppliersExcelBlob,
} from './utils/excel';
import {
  apiFetch,
  applyMergedSyncPayloadApi,
  collectSyncSnapshotApi,
  createCashVoucherApi,
  createCreditSlipApi,
  createExitSlipApi,
  createPaymentInstrumentApi,
  createPosSaleApi,
  createReturnSlipApi,
  createShipmentApi,
  deleteCashVoucherApi,
  deleteCreditSlipApi,
  deleteCustomerApi,
  deleteCustomerGalleryImageApi,
  deleteCustomerPurchaseApi,
  deleteExitSlipApi,
  deletePaymentInstrumentApi,
  deletePosSaleApi,
  deleteProductApi,
  deleteReturnSlipApi,
  deleteShipmentApi,
  deleteSupplierApi,
  deleteSupplierGalleryImageApi,
  deleteSupplierPurchaseApi,
  deleteWarehouseApi,
  exportFullBackupZipApi,
  fetchAuthStatusApi,
  fetchCashVouchersApi,
  fetchCreditSlipsApi,
  fetchCustomersApi,
  fetchExchangeRatesApi,
  fetchExitSlipsApi,
  fetchMetaAuthStatusApi,
  fetchPaymentInstrumentsApi,
  fetchPosSalesApi,
  fetchProductDigitalFileApi,
  fetchProductsApi,
  fetchReturnSlipsApi,
  fetchSettingsApi,
  fetchShipmentsApi,
  fetchSuppliersApi,
  fetchWarehousesApi,
  importProductsExcelApi,
  isLocalOfflineMode,
  lookupProductByQrApi,
  markInvoicePrintedApi,
  mergeFullBackupZipApi,
  restoreFullBackupZipApi,
  saveCustomerApi,
  saveCustomerGalleryImagesApi,
  saveCustomerPurchaseApi,
  saveProductApi,
  saveSettingsApi,
  saveSupplierApi,
  saveSupplierGalleryImagesApi,
  saveSupplierPurchaseApi,
  saveWarehouseApi,
  setLicenseExpiredListener,
  setNextBlSequenceApi,
  setUnauthorizedListener,
  subscribeAnyDataMutated,
  syncRemoteLicenseApi,
  updatePaymentInstrumentApi,
  updateShipmentApi,
} from './utils/api';
import { loadSyncConfig, runBidirectionalSync } from './utils/cloudSync';
import {
  downloadZipToDownloads,
  getBackupFolderDisplay,
  saveOrShareBlob,
} from './utils/download';
import { normalizeBackupTime } from './utils/backup';
import { isVideoMedia } from './utils/image';
import { createFullPermissions, normalizeUserPermissions } from './utils/permissions';
import { localizeProduct, localizeWarehouse } from './utils/productTranslation';
import { extractQrParamFromLocation, extractSnapshotExtrasFromQrInput } from './utils/qr';
import { buildReportSpec, executeReportOutput } from './utils/printReports';
import { isBluetoothPrinterConnected, printThermalTicketBluetooth } from './utils/printer';
import { Header } from './components/Header';
import { LauncherHome } from './components/LauncherHome';
import { AuthGateModal } from './components/AuthGateModal';
import { ProductFormModal } from './components/ProductFormModal';
import { ProductDetailSheet } from './components/ProductDetailSheet';
import { ShareModal } from './components/ShareModal';
import { LogoModal } from './components/LogoModal';
import { InitialSetupModal } from './components/InitialSetupModal';
import { GuideModal } from './components/GuideModal';
import { CustomersView } from './components/CustomersView';
import { CustomerFormModal } from './components/CustomerFormModal';
import { CustomerDetailModal } from './components/CustomerDetailModal';
import { SuppliersView } from './components/SuppliersView';
import { SupplierFormModal } from './components/SupplierFormModal';
import { SupplierDetailModal } from './components/SupplierDetailModal';
import { WarehousesModal } from './components/WarehousesModal';
import { ReportsPrintModal } from './components/ReportsPrintModal';
import { CalculatorModal } from './components/CalculatorModal';
import { QrScannerModal, type QrScanMode } from './components/QrScannerModal';
import { ProductDigitalFileModal } from './components/ProductDigitalFileModal';
import { QrCodeDisplayModal } from './components/QrCodeDisplayModal';
import { PosSalesModal } from './components/PosSalesModal';
import { ImportProductsExcelModal } from './components/ImportProductsExcelModal';
import { ExitSlipModal } from './components/ExitSlipModal';
import { ShipmentModal, type ShipmentInitialLinkContext } from './components/ShipmentModal';
import { OfflineIndicator } from './components/InstallAppModal';
import { SyncCenterModal } from './components/SyncCenterModal';
import { LicenseGateModal } from './components/LicenseGateModal';
import { AppUpdateModal } from './components/AppUpdateModal';
import {
  applyPwaUpdateNow,
  checkForAppUpdate,
  dismissUpdateVersionForSession,
  isPwaUpdateWaiting,
  isUpdateVersionDismissed,
  type AppUpdateCheckResult,
} from './utils/appUpdater';
import { PaymentPortfolioModal } from './components/PaymentPortfolioModal';
import {
  computePortfolioAlerts,
  loadSeenPortfolioAlertIds,
  saveSeenPortfolioAlertIds,
} from './utils/portfolioNotifications';

const EMPTY_PORTFOLIO_SUMMARY: PaymentPortfolioSummary = {
  totalCount: 0,
  pendingCount: 0,
  pendingAmountMad: 0,
  dueSoonCount: 0,
  dueSoonAmountMad: 0,
  overdueCount: 0,
  overdueAmountMad: 0,
  dueTodayCount: 0,
  dueTodayAmountMad: 0,
  incomingPendingCount: 0,
  incomingPendingAmountMad: 0,
  outgoingPendingCount: 0,
  outgoingPendingAmountMad: 0,
  collectedCount: 0,
  collectedAmountMad: 0,
  bouncedCount: 0,
  bouncedAmountMad: 0,
};

function payloadUsesPortfolioInstrument(payload: {
  paymentMethod?: string;
  paymentBreakdown?: Array<{ method?: string }>;
  paymentInstruments?: Array<{ instrumentType?: string }>;
}): boolean {
  if (payload.paymentMethod === 'check' || payload.paymentMethod === 'bill_of_exchange') {
    return true;
  }
  if (
    payload.paymentBreakdown?.some(
      (split) => split.method === 'check' || split.method === 'bill_of_exchange'
    )
  ) {
    return true;
  }
  if (
    payload.paymentInstruments?.some(
      (inst) => inst.instrumentType === 'check' || inst.instrumentType === 'bill_of_exchange'
    )
  ) {
    return true;
  }
  return false;
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('babsaida_lang');
    return saved === 'ar' ? 'ar' : saved === 'en' ? 'en' : saved === 'es' ? 'es' : 'fr';
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('babsaida_theme');
    return saved === 'dark';
  });

  const [products, setProducts] = useState<Product[]>([]);
  const [summary, setSummary] = useState<InventorySummary>({
    totalReferences: 0,
    totalUnits: 0,
    totalSellingValue: 0,
    totalReferenceCost: 0,
  });
  const [settings, setSettings] = useState<ShopSettings>({
    customLogo: '',
    storeName: '',
    currency: 'MAD',
    facebookHandle: '',
    instagramHandle: '',
    whatsappPhone: '',
    companyAddress: '',
    companyMobile: '',
    companyPhone: '',
    companyWebsite: '',
    companyRc: '',
    companyIce: '',
    companyIf: '',
    companyCnss: '',
    printerMode: 'pdf_system',
    printerPaper: 'a4',
    printerName: '',
    printerLinked: false,
    savedPrinters: [],
    activePrinterId: '',
    publicAppUrl: '',
    autoBackupEnabled: true,
    autoBackupTime: '23:00',
    lastAutoBackupAt: '',
    tpeProvider: 'manual_tpe',
    tpeReaderId: '',
    tpeReaderLabel: '',
    tpeCurrency: 'EUR',
    tpeSerialBaudRate: 9600,
  });
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [metaStatus, setMetaStatus] = useState<MetaAuthStatus>({
    configured: false,
    callbackUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/auth/meta/callback`,
    connected: false,
    pages: [],
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [inventoryFilter, setInventoryFilter] = useState<'in_stock' | 'sold' | 'all'>('in_stock');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedColor, setSelectedColor] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [shareProduct, setShareProduct] = useState<Product | null>(null);
  const [qrCodeProduct, setQrCodeProduct] = useState<Product | null>(null);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [qrScannerInitialMode, setQrScannerInitialMode] = useState<QrScanMode>('view');
  const [qrScannerClientOnly, setQrScannerClientOnly] = useState(false);
  const [qrScannerLockedCustomer, setQrScannerLockedCustomer] = useState<Customer | null>(null);
  const [importExcelOpen, setImportExcelOpen] = useState(false);
  const [digitalFileData, setDigitalFileData] = useState<ProductDigitalFile | null>(null);
  const [digitalFileView, setDigitalFileView] = useState<'client' | 'management'>('client');
  const [digitalFileLockedClient, setDigitalFileLockedClient] = useState(false);
  const [clientPortalMode, setClientPortalMode] = useState<boolean>(() => {
    return (
      typeof window !== 'undefined' &&
      Boolean(extractQrParamFromLocation(window.location).qrCode)
    );
  });
  const [qrSnapshotExtras, setQrSnapshotExtras] = useState<{
    storeName?: string;
    whatsappPhone?: string;
  }>({});
  const [posModalOpen, setPosModalOpen] = useState(false);
  const [posModalInitialView, setPosModalInitialView] = useState<'caisse' | 'invoices'>('invoices');
  const [posInvoices, setPosInvoices] = useState<PosInvoice[]>([]);
  const [posSummary, setPosSummary] = useState<PosSummary>({
    totalInvoices: 0,
    totalFormalInvoices: 0,
    totalBlCount: 0,
    todayBlCount: 0,
    totalUnitsSold: 0,
    totalRevenueMad: 0,
    totalProfitMad: 0,
    nextBlSeq: 1,
  });
  const qrPosPickHandlerRef = useRef<((product: Product) => void) | null>(null);
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const lastRemoteLicenseSyncRef = useRef(0);
  const [appUpdateInfo, setAppUpdateInfo] = useState<AppUpdateCheckResult | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [applyingPwaUpdate, setApplyingPwaUpdate] = useState(false);
  const startupUpdateCheckedRef = useRef(false);
  const [authInfo, setAuthInfo] = useState<AuthSessionInfo | null>(null);
  const [userSwitcherOpen, setUserSwitcherOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState<boolean>(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingBackupZip, setExportingBackupZip] = useState(false);
  const [restoringBackupZip, setRestoringBackupZip] = useState(false);
  const autoBackupInFlightRef = useRef(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => loadSyncConfig());
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState('');
  const syncInFlightRef = useRef(false);
  const syncConfigRef = useRef(syncConfig);
  syncConfigRef.current = syncConfig;
  const [, setRatesVersion] = useState(0);
  const [toastMessage, setToastMessage] = useState('');
  const [toastTone, setToastTone] = useState<'success' | 'warning'>('success');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Module Navigation & Customers / Suppliers / Warehouses / Adjustments / Reports state
  const [activeTab, setActiveTab] = useState<'home' | 'inventory' | 'customers' | 'suppliers'>('home');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerSummary, setCustomerSummary] = useState<CustomerSummary>({
    totalCustomers: 0,
    totalPurchases: 0,
    totalRevenueMad: 0,
  });
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerCategory, setCustomerCategory] = useState<'all' | CustomerCategory>('all');
  const [customersLoading, setCustomersLoading] = useState(true);
  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [detailCustomer, setDetailCustomer] = useState<Customer | null>(null);
  const [detailStartAddPurchase, setDetailStartAddPurchase] = useState(false);
  const [detailInitialTab, setDetailInitialTab] = useState<'purchases' | 'gallery'>('purchases');
  const [exportingCustomers, setExportingCustomers] = useState(false);

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [warehousesModalOpen, setWarehousesModalOpen] = useState(false);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierSummary, setSupplierSummary] = useState<SupplierSummary>({
    totalSuppliers: 0,
    totalPurchases: 0,
    totalSpentMad: 0,
  });
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierCategory, setSupplierCategory] = useState<'all' | SupplierCategory>('all');
  const [suppliersLoading, setSuppliersLoading] = useState(true);
  const [supplierFormOpen, setSupplierFormOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [detailSupplier, setDetailSupplier] = useState<Supplier | null>(null);
  const [detailSupStartAdd, setDetailSupStartAdd] = useState(false);
  const [detailSupInitialTab, setDetailSupInitialTab] = useState<'purchases' | 'gallery'>('purchases');
  const [exportingSuppliers, setExportingSuppliers] = useState(false);

  const [reportsModalOpen, setReportsModalOpen] = useState(false);
  const [reportsInitialFilters, setReportsInitialFilters] = useState<Partial<ReportFilters>>({
    reportType: 'inventory',
  });

  const [exitSlips, setExitSlips] = useState<ExitSlip[]>([]);
  const [exitSlipsModalOpen, setExitSlipsModalOpen] = useState(false);
  const [cashVouchers, setCashVouchers] = useState<CashVoucher[]>([]);
  const [creditSlips, setCreditSlips] = useState<CreditSlip[]>([]);
  const [returnSlips, setReturnSlips] = useState<ReturnSlip[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [shipmentModalOpen, setShipmentModalOpen] = useState(false);
  const [shipmentInitialContext, setShipmentInitialContext] =
    useState<ShipmentInitialLinkContext | null>(null);

  const [paymentInstruments, setPaymentInstruments] = useState<PaymentInstrument[]>([]);
  const [portfolioSummary, setPortfolioSummary] = useState<PaymentPortfolioSummary>(
    EMPTY_PORTFOLIO_SUMMARY
  );
  const [portfolioModalOpen, setPortfolioModalOpen] = useState(false);
  const [portfolioInitialStatusFilter, setPortfolioInitialStatusFilter] = useState<
    'all' | 'urgent' | PaymentInstrumentStatus
  >('all');
  const [portfolioFocusedId, setPortfolioFocusedId] = useState<string | null>(null);
  const [seenPortfolioAlertIds, setSeenPortfolioAlertIds] = useState<Set<string>>(() =>
    loadSeenPortfolioAlertIds()
  );
  const startupPortfolioAlertShownRef = useRef(false);

  const showToast = useCallback((message: string, tone: 'success' | 'warning' = 'success') => {
    if (!message) return;
    setToastTone(tone);
    setToastMessage(message);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('');
    }, tone === 'warning' ? 7500 : 5500);
  }, []);

  const t = translations[lang];

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('babsaida_lang', lang);
  }, [lang]);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('babsaida_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('babsaida_theme', 'light');
    }
  }, [isDark]);

  const fetchSettings = useCallback(async () => {
    try {
      const data = await fetchSettingsApi();
      setSettings(data);
    } catch {
      // keep defaults
    } finally {
      setSettingsLoaded(true);
    }
  }, []);

  const refreshMetaStatus = useCallback(async () => {
    try {
      const status = await fetchMetaAuthStatusApi();
      setMetaStatus(status);
    } catch {
      // keep default unlinked state
    }
  }, []);

  const fetchProducts = useCallback(
    async (query: string) => {
      try {
        const data = await fetchProductsApi(query);
        setProducts(data.products);
        setSummary(data.summary);
        setError('');
      } catch (err) {
        if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
          setProducts([]);
          setError('');
        } else {
          setError(translations[lang].errorLoad);
        }
      } finally {
        setLoading(false);
      }
    },
    [lang]
  );

  const fetchPosSales = useCallback(async () => {
    try {
      const data = await fetchPosSalesApi();
      setPosInvoices(data.invoices);
      setPosSummary(data.summary);
    } catch {
      // keep existing invoices
    }
  }, []);

  const fetchWarehouses = useCallback(async () => {
    try {
      const data = await fetchWarehousesApi();
      setWarehouses(data.warehouses);
    } catch {
      // keep current warehouses
    }
  }, []);

  const fetchExitSlips = useCallback(async () => {
    try {
      const data = await fetchExitSlipsApi();
      setExitSlips(data.exitSlips);
    } catch {
      // keep existing
    }
  }, []);

  const fetchCashVouchers = useCallback(async () => {
    try {
      const data = await fetchCashVouchersApi();
      setCashVouchers(data.cashVouchers);
    } catch {
      // keep existing
    }
  }, []);

  const fetchCreditSlips = useCallback(async () => {
    try {
      const data = await fetchCreditSlipsApi();
      setCreditSlips(data.creditSlips);
    } catch {
      // keep existing
    }
  }, []);

  const fetchReturnSlips = useCallback(async () => {
    try {
      const data = await fetchReturnSlipsApi();
      setReturnSlips(data.returnSlips);
    } catch {
      // keep existing
    }
  }, []);

  const fetchShipments = useCallback(async () => {
    try {
      const data = await fetchShipmentsApi();
      setShipments(data.shipments);
    } catch {
      // keep existing
    }
  }, []);

  const fetchPaymentInstruments = useCallback(async () => {
    try {
      const data = await fetchPaymentInstrumentsApi();
      setPaymentInstruments(data.instruments);
      setPortfolioSummary(data.summary);
    } catch {
      // keep existing portfolio
    }
  }, []);

  const qrHandledOnMountRef = useRef(false);

  const effectivePermissions = useMemo<UserPermissions>(() => {
    if (
      !authInfo ||
      !authInfo.multiUserActive ||
      authInfo.adminUnlocked ||
      authInfo.activeUser?.isAdmin
    ) {
      return createFullPermissions();
    }
    return normalizeUserPermissions(authInfo.activeUser?.permissions, false);
  }, [authInfo]);

  const portfolioAlertsSummary = useMemo(
    () => computePortfolioAlerts(paymentInstruments, seenPortfolioAlertIds),
    [paymentInstruments, seenPortfolioAlertIds]
  );

  const handleMarkPortfolioAlertsSeen = useCallback(() => {
    setSeenPortfolioAlertIds((prev) => {
      const next = new Set(prev);
      for (const alert of portfolioAlertsSummary.alerts) {
        next.add(alert.instrument.id);
      }
      saveSeenPortfolioAlertIds(next);
      return next;
    });
  }, [portfolioAlertsSummary.alerts]);

  const handleMarkSinglePortfolioAlertSeen = useCallback((instrumentId: string) => {
    setSeenPortfolioAlertIds((prev) => {
      if (prev.has(instrumentId)) return prev;
      const next = new Set(prev);
      next.add(instrumentId);
      saveSeenPortfolioAlertIds(next);
      return next;
    });
  }, []);

  const handleCreatePaymentInstrument = useCallback(
    async (payload: PaymentInstrumentPayload) => {
      const res = await createPaymentInstrumentApi(payload);
      setPortfolioSummary(res.summary);
      await fetchPaymentInstruments();
    },
    [fetchPaymentInstruments]
  );

  const handleUpdatePaymentInstrument = useCallback(
    async (id: string, payload: Partial<PaymentInstrumentPayload>) => {
      const res = await updatePaymentInstrumentApi(id, payload);
      setPortfolioSummary(res.summary);
      await fetchPaymentInstruments();
    },
    [fetchPaymentInstruments]
  );

  const handleDeletePaymentInstrument = useCallback(
    async (id: string) => {
      const res = await deletePaymentInstrumentApi(id);
      setPortfolioSummary(res.summary);
      await fetchPaymentInstruments();
    },
    [fetchPaymentInstruments]
  );

  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await fetchAuthStatusApi();
      setAuthInfo(status);
    } catch {
      // keep existing auth state
    }
  }, []);

  useEffect(() => {
    void refreshAuthStatus();
    setUnauthorizedListener(() => {
      void refreshAuthStatus();
    });
    setLicenseExpiredListener(() => {
      void refreshAuthStatus();
      setLicenseModalOpen(true);
      showToast(translations[lang].licenseRequiredActionToast, 'warning');
    });
    return () => {
      setUnauthorizedListener(null);
      setLicenseExpiredListener(null);
    };
  }, [lang, refreshAuthStatus, showToast]);

  const remoteLicenseUrl = authInfo?.license?.remoteUrl || '';
  useEffect(() => {
    if (!remoteLicenseUrl || clientPortalMode) return;
    const runCheck = () => {
      const now = Date.now();
      if (now - lastRemoteLicenseSyncRef.current < 300_000) return;
      lastRemoteLicenseSyncRef.current = now;
      void syncRemoteLicenseApi()
        .then((res) => {
          if (res?.auth) setAuthInfo(res.auth);
        })
        .catch(() => {
          // keep cached license status when offline
        });
    };
    runCheck();
    const onOnline = () => {
      lastRemoteLicenseSyncRef.current = 0;
      runCheck();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [clientPortalMode, remoteLicenseUrl]);

  useEffect(() => {
    void fetchSettings();
    void refreshMetaStatus();
    void fetchPosSales();
    void fetchWarehouses();
    void fetchExitSlips();
    void fetchCashVouchers();
    void fetchCreditSlips();
    void fetchReturnSlips();
    void fetchShipments();
    void fetchPaymentInstruments();
    void fetchExchangeRatesApi().then(() => setRatesVersion((v) => v + 1));
  }, [
    fetchSettings,
    refreshMetaStatus,
    fetchPosSales,
    fetchWarehouses,
    fetchExitSlips,
    fetchCashVouchers,
    fetchCreditSlips,
    fetchReturnSlips,
    fetchShipments,
    fetchPaymentInstruments,
  ]);

  useEffect(() => {
    if (clientPortalMode || startupPortfolioAlertShownRef.current) return;
    if (
      (authInfo?.multiUserActive || authInfo?.adminConfigured) &&
      !authInfo?.authenticated
    ) {
      return;
    }
    if (!effectivePermissions.visibleSections.portfolio) return;
    if (portfolioAlertsSummary.unreadAlerts.length === 0 || portfolioAlertsSummary.urgentCount <= 0) {
      return;
    }
    startupPortfolioAlertShownRef.current = true;
    showToast(
      `${formatNumber(portfolioAlertsSummary.urgentCount, lang)} ${t.portfolioNotificationsStartupAlert}`,
      'warning'
    );
  }, [
    authInfo?.adminConfigured,
    authInfo?.authenticated,
    authInfo?.multiUserActive,
    clientPortalMode,
    effectivePermissions.visibleSections.portfolio,
    lang,
    portfolioAlertsSummary.unreadAlerts.length,
    portfolioAlertsSummary.urgentCount,
    showToast,
    t.portfolioNotificationsStartupAlert,
  ]);

  useEffect(() => {
    if (qrHandledOnMountRef.current) return;
    const { qrCode } = extractQrParamFromLocation(window.location);
    if (!qrCode) return;

    qrHandledOnMountRef.current = true;
    setClientPortalMode(true);
    const fullHref = window.location.href;
    const snapExtras = extractSnapshotExtrasFromQrInput(fullHref);
    if (snapExtras.storeName || snapExtras.whatsappPhone) {
      setQrSnapshotExtras(snapExtras);
    }
    void lookupProductByQrApi(fullHref, true)
      .then((file) => {
        setDigitalFileLockedClient(true);
        setDigitalFileView('client');
        setDigitalFileData(file);
      })
      .catch(() => {
        showToast(translations[lang].qrScannerNotFound);
      });
  }, [lang, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchProducts(searchQuery);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQuery, fetchProducts]);

  const fetchCustomers = useCallback(
    async (query: string, category: 'all' | CustomerCategory) => {
      try {
        const data = await fetchCustomersApi(query, category);
        setCustomers(data.customers);
        setCustomerSummary(data.summary);
        setDetailCustomer((prev) =>
          prev ? data.customers.find((c) => c.id === prev.id) || prev : null
        );
      } catch {
        // keep current customers
      } finally {
        setCustomersLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchCustomers(customerSearch, customerCategory);
    }, 150);
    return () => clearTimeout(timer);
  }, [customerSearch, customerCategory, fetchCustomers]);

  const fetchSuppliers = useCallback(
    async (query: string, category: 'all' | SupplierCategory) => {
      try {
        const data = await fetchSuppliersApi(query, category);
        setSuppliers(data.suppliers);
        setSupplierSummary(data.summary);
        setDetailSupplier((prev) =>
          prev ? data.suppliers.find((s) => s.id === prev.id) || prev : null
        );
      } catch {
        // keep current suppliers
      } finally {
        setSuppliersLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSuppliers(supplierSearch, supplierCategory);
    }, 150);
    return () => clearTimeout(timer);
  }, [supplierSearch, supplierCategory, fetchSuppliers]);

  const refreshAllBusinessData = useCallback(async () => {
    await Promise.all([
      fetchSettings(),
      fetchProducts(searchQuery),
      fetchCustomers(customerSearch, customerCategory),
      fetchSuppliers(supplierSearch, supplierCategory),
      fetchWarehouses(),
      fetchPosSales(),
      fetchExitSlips(),
      fetchCashVouchers(),
      fetchCreditSlips(),
      fetchReturnSlips(),
      fetchShipments(),
      fetchPaymentInstruments(),
    ]);
  }, [
    customerCategory,
    customerSearch,
    fetchCashVouchers,
    fetchCreditSlips,
    fetchCustomers,
    fetchExitSlips,
    fetchPaymentInstruments,
    fetchPosSales,
    fetchProducts,
    fetchReturnSlips,
    fetchSettings,
    fetchShipments,
    fetchSuppliers,
    fetchWarehouses,
    searchQuery,
    supplierCategory,
    supplierSearch,
  ]);

  useEffect(() => {
    if (activeTab === 'inventory' && !effectivePermissions.visibleSections.inventory) {
      setActiveTab('home');
    } else if (activeTab === 'customers' && !effectivePermissions.visibleSections.customers) {
      setActiveTab('home');
    } else if (activeTab === 'suppliers' && !effectivePermissions.visibleSections.suppliers) {
      setActiveTab('home');
    }
  }, [activeTab, effectivePermissions.visibleSections]);

  useEffect(() => {
    if (clientPortalMode || !settingsLoaded || startupUpdateCheckedRef.current) return;
    startupUpdateCheckedRef.current = true;
    const timer = setTimeout(() => {
      void checkForAppUpdate({
        lang,
        publicAppUrl: settings.publicAppUrl,
        pwaWaiting: isPwaUpdateWaiting(),
      }).then((res) => {
        if (
          res.status === 'available' &&
          !isUpdateVersionDismissed(res.remoteVersion || 'pwa')
        ) {
          setAppUpdateInfo(res);
          setUpdateModalOpen(true);
        }
      });
    }, 2500);
    return () => clearTimeout(timer);
  }, [clientPortalMode, lang, settings.publicAppUrl, settingsLoaded]);

  useEffect(() => {
    if (clientPortalMode) return;
    const onPwaUpdateReady = () => {
      void checkForAppUpdate({
        lang,
        publicAppUrl: settings.publicAppUrl,
        pwaWaiting: true,
      }).then((res) => {
        if (
          res.status === 'available' &&
          !isUpdateVersionDismissed(res.remoteVersion || 'pwa')
        ) {
          setAppUpdateInfo(res);
          setUpdateModalOpen(true);
        }
      });
    };
    window.addEventListener('app-pwa-update-ready', onPwaUpdateReady);
    return () => window.removeEventListener('app-pwa-update-ready', onPwaUpdateReady);
  }, [clientPortalMode, lang, settings.publicAppUrl]);

  const handleSaveWarehouse = async (payload: WarehousePayload, editingId?: string) => {
    await saveWarehouseApi(payload, editingId);
    showToast(t.warehouseSavedToast);
    await Promise.all([fetchWarehouses(), fetchProducts(searchQuery)]);
  };

  const handleDeleteWarehouse = async (warehouseId: string) => {
    await deleteWarehouseApi(warehouseId);
    showToast(t.warehouseDeletedToast);
    await Promise.all([fetchWarehouses(), fetchProducts(searchQuery)]);
  };

  const handleSaveSupplier = async (payload: SupplierPayload, editingId?: string) => {
    const saved = await saveSupplierApi(payload, editingId);
    if (detailSupplier?.id === saved.id) {
      setDetailSupplier(saved);
    }
    showToast(t.supplierSavedToast);
    await fetchSuppliers(supplierSearch, supplierCategory);
  };

  const handleDeleteSupplier = async (supplierId: string) => {
    await deleteSupplierApi(supplierId);
    if (detailSupplier?.id === supplierId) {
      setDetailSupplier(null);
    }
    showToast(t.supplierDeletedToast);
    await Promise.all([
      fetchSuppliers(supplierSearch, supplierCategory),
      fetchPaymentInstruments(),
    ]);
  };

  const handleSaveSupplierPurchase = async (
    supplierId: string,
    payload: SupplierPurchasePayload,
    editingPurchaseId?: string
  ) => {
    const updated = await saveSupplierPurchaseApi(supplierId, payload, editingPurchaseId);
    setDetailSupplier(updated);
    const hasInstrument = payloadUsesPortfolioInstrument(payload);
    showToast(
      hasInstrument
        ? `${t.supplierPurchaseSavedToast} · ${t.portfolioAutoAddedToast}`
        : t.supplierPurchaseSavedToast
    );
    await Promise.all([
      fetchSuppliers(supplierSearch, supplierCategory),
      fetchPaymentInstruments(),
    ]);
  };

  const handleDeleteSupplierPurchase = async (supplierId: string, purchaseId: string) => {
    const updated = await deleteSupplierPurchaseApi(supplierId, purchaseId);
    setDetailSupplier(updated);
    await Promise.all([
      fetchSuppliers(supplierSearch, supplierCategory),
      fetchPaymentInstruments(),
    ]);
  };

  const handleSaveSupplierGalleryImages = async (
    supplierId: string,
    items: SupplierGalleryPayload[]
  ) => {
    const { supplier: updated } = await saveSupplierGalleryImagesApi(supplierId, items);
    setDetailSupplier(updated);
    showToast(t.supplierGallerySavedToast);
    await fetchSuppliers(supplierSearch, supplierCategory);
  };

  const handleDeleteSupplierGalleryImage = async (supplierId: string, imageId: string) => {
    const updated = await deleteSupplierGalleryImageApi(supplierId, imageId);
    setDetailSupplier(updated);
    await fetchSuppliers(supplierSearch, supplierCategory);
  };

  const handleExportSuppliersExcel = async (singleSupplier?: Supplier) => {
    if (exportingSuppliers) return;
    setExportingSuppliers(true);
    try {
      const dateStamp = new Date().toISOString().slice(0, 10);
      const label = singleSupplier ? singleSupplier.code.toLowerCase() : 'tous';
      const filename = `fournisseurs-approvisionnements-${label}-${dateStamp}.xlsx`;
      let targetList: Supplier[];
      if (singleSupplier) {
        targetList = [singleSupplier];
      } else if (supplierSearch.trim() || supplierCategory !== 'all') {
        try {
          const full = await fetchSuppliersApi('', 'all');
          targetList = full.suppliers;
        } catch {
          targetList = suppliers;
        }
      } else {
        targetList = suppliers;
      }
      const xlsxBlob = buildSuppliersExcelBlob(targetList, settings.currency, lang);
      await saveOrShareBlob(
        xlsxBlob,
        filename,
        singleSupplier ? `${singleSupplier.code} — ${singleSupplier.name}` : t.supplierExportExcel
      );
    } finally {
      setExportingSuppliers(false);
    }
  };

  const openReportsHub = useCallback((filters: Partial<ReportFilters>) => {
    setReportsInitialFilters({ ...filters });
    setReportsModalOpen(true);
  }, []);

  const handleMarkInvoicePrinted = useCallback(
    async (invoiceId: string) => {
      try {
        await markInvoicePrintedApi(invoiceId);
        await fetchPosSales();
      } catch {
        // ignore if already printed locally
      }
    },
    [fetchPosSales]
  );

  const localizedProducts = useMemo(
    () => products.map((p) => localizeProduct(p, lang)),
    [products, lang]
  );

  const localizedWarehouses = useMemo(
    () => warehouses.map((w) => localizeWarehouse(w, lang)),
    [warehouses, lang]
  );

  const activeDetailProduct = useMemo(() => {
    if (!detailProduct) return null;
    return (
      localizedProducts.find((p) => p.id === detailProduct.id) ||
      localizeProduct(detailProduct, lang)
    );
  }, [detailProduct, localizedProducts, lang]);

  const activeShareProduct = useMemo(() => {
    if (!shareProduct) return null;
    return (
      localizedProducts.find((p) => p.id === shareProduct.id) ||
      localizeProduct(shareProduct, lang)
    );
  }, [shareProduct, localizedProducts, lang]);

  const activeQrCodeProduct = useMemo(() => {
    if (!qrCodeProduct) return null;
    return (
      localizedProducts.find((p) => p.id === qrCodeProduct.id) ||
      localizeProduct(qrCodeProduct, lang)
    );
  }, [qrCodeProduct, localizedProducts, lang]);

  const handleChangeLang = useCallback(
    (nextLang: Language) => {
      if (nextLang === lang) return;
      setSelectedCategory((prevCat) => {
        if (prevCat === 'all') return 'all';
        const matched = products.find((p) => localizeProduct(p, lang).category === prevCat);
        if (!matched) return 'all';
        return localizeProduct(matched, nextLang).category || 'all';
      });
      setSelectedColor((prevColor) => {
        if (prevColor === 'all') return 'all';
        const matched = products.find((p) => localizeProduct(p, lang).color === prevColor);
        if (!matched) return 'all';
        return localizeProduct(matched, nextLang).color || 'all';
      });
      setLang(nextLang);
    },
    [lang, products]
  );

  const handlePrintInvoice = useCallback(
    async (invoice: PosInvoice, isCopy: boolean) => {
      const spec = buildReportSpec(
        {
          reportType: 'invoice_single',
          invoiceId: invoice.id,
          isCopy,
        },
        {
          products: localizedProducts,
          warehouses: localizedWarehouses,
          customers,
          suppliers,
          invoices: posInvoices.some((i) => i.id === invoice.id)
            ? posInvoices
            : [invoice, ...posInvoices],
          storeName: settings.storeName || qrSnapshotExtras.storeName || '',
          currency: settings.currency,
          lang,
          shopSettings: settings,
        }
      );
      const docRef = invoice.blNumber || invoice.invoiceNumber;
      const outcome = await executeReportOutput({
        mode: 'print',
        spec,
        filename: `${docRef.toLowerCase()}${isCopy ? '-copie' : ''}.pdf`,
        lang,
      });
      await handleMarkInvoicePrinted(invoice.id);
      if (outcome === 'pdf_fallback') {
        showToast(t.reportPrintBlockedPdfToast);
      } else {
        showToast(`${t.invoicePrintedToast} ${docRef}`);
      }
    },
    [
      localizedProducts,
      localizedWarehouses,
      customers,
      suppliers,
      posInvoices,
      settings,
      qrSnapshotExtras.storeName,
      lang,
      handleMarkInvoicePrinted,
      showToast,
      t.reportPrintBlockedPdfToast,
      t.invoicePrintedToast,
    ]
  );

  const handleSaveCustomer = async (payload: CustomerPayload, editingId?: string) => {
    const saved = await saveCustomerApi(payload, editingId);
    if (detailCustomer?.id === saved.id) {
      setDetailCustomer(saved);
    }
    showToast(t.customerSavedToast);
    await fetchCustomers(customerSearch, customerCategory);
  };

  const handleCreateCustomerForPos = useCallback(
    async (payload: CustomerPayload): Promise<Customer> => {
      const saved = await saveCustomerApi(payload);
      showToast(t.customerSavedToast);
      await fetchCustomers(customerSearch, customerCategory);
      return saved;
    },
    [customerCategory, customerSearch, fetchCustomers, showToast, t.customerSavedToast]
  );

  const handleUpdateBlSequence = useCallback(
    async (nextSeqOrLabel: number | string) => {
      const res = await setNextBlSequenceApi(nextSeqOrLabel);
      await fetchPosSales();
      return res;
    },
    [fetchPosSales]
  );

  const handleCreateExitSlip = useCallback(
    async (payload: ExitSlipPayload): Promise<ExitSlip> => {
      const res = await createExitSlipApi(payload);
      await Promise.all([fetchExitSlips(), fetchProducts(searchQuery), fetchWarehouses()]);
      showToast(`${t.bsSavedToast} ${res.exitSlip.bsNumber}`);
      return res.exitSlip;
    },
    [fetchExitSlips, fetchProducts, fetchWarehouses, searchQuery, showToast, t.bsSavedToast]
  );

  const handleDeleteExitSlip = useCallback(
    async (id: string) => {
      await deleteExitSlipApi(id);
      await fetchExitSlips();
    },
    [fetchExitSlips]
  );

  const handleCreateCashVoucher = useCallback(
    async (payload: CashVoucherPayload): Promise<CashVoucher> => {
      const res = await createCashVoucherApi(payload);
      await fetchCashVouchers();
      showToast(`${t.cashVoucherSavedToast} ${res.cashVoucher.bcssNumber}`);
      return res.cashVoucher;
    },
    [fetchCashVouchers, showToast, t.cashVoucherSavedToast]
  );

  const handleDeleteCashVoucher = useCallback(
    async (id: string) => {
      await deleteCashVoucherApi(id);
      await fetchCashVouchers();
    },
    [fetchCashVouchers]
  );

  const handleCreateCreditSlip = useCallback(
    async (payload: CreditSlipPayload): Promise<CreditSlip> => {
      const res = await createCreditSlipApi(payload);
      await Promise.all([
        fetchCreditSlips(),
        fetchProducts(searchQuery),
        fetchCustomers(customerSearch, customerCategory),
      ]);
      showToast(`${t.creditSlipSavedToast} ${res.creditSlip.bcrtNumber}`);
      return res.creditSlip;
    },
    [
      fetchCreditSlips,
      fetchProducts,
      fetchCustomers,
      searchQuery,
      customerSearch,
      customerCategory,
      showToast,
      t.creditSlipSavedToast,
    ]
  );

  const handleDeleteCreditSlip = useCallback(
    async (id: string) => {
      await deleteCreditSlipApi(id);
      await Promise.all([
        fetchCreditSlips(),
        fetchProducts(searchQuery),
        fetchCustomers(customerSearch, customerCategory),
      ]);
    },
    [fetchCreditSlips, fetchProducts, fetchCustomers, searchQuery, customerSearch, customerCategory]
  );

  const handleCreateReturnSlip = useCallback(
    async (payload: ReturnSlipPayload): Promise<ReturnSlip> => {
      const res = await createReturnSlipApi(payload);
      await Promise.all([
        fetchReturnSlips(),
        fetchProducts(searchQuery),
        fetchPosSales(),
        fetchCreditSlips(),
        fetchCustomers(customerSearch, customerCategory),
      ]);
      showToast(`${t.returnSavedToast} ${res.returnSlip.returnNumber}`);
      return res.returnSlip;
    },
    [
      fetchReturnSlips,
      fetchProducts,
      fetchPosSales,
      fetchCreditSlips,
      fetchCustomers,
      searchQuery,
      customerSearch,
      customerCategory,
      showToast,
      t.returnSavedToast,
    ]
  );

  const handleDeleteReturnSlip = useCallback(
    async (id: string) => {
      await deleteReturnSlipApi(id);
      await Promise.all([
        fetchReturnSlips(),
        fetchProducts(searchQuery),
        fetchCreditSlips(),
        fetchCustomers(customerSearch, customerCategory),
      ]);
    },
    [fetchReturnSlips, fetchProducts, fetchCreditSlips, fetchCustomers, searchQuery, customerSearch, customerCategory]
  );

  const openShipmentModal = useCallback((ctx?: ShipmentInitialLinkContext | null) => {
    setShipmentInitialContext(ctx || null);
    setShipmentModalOpen(true);
  }, []);

  const handleCreateShipment = useCallback(
    async (payload: ShipmentPayload): Promise<Shipment | null> => {
      const res = await createShipmentApi(payload);
      await fetchShipments();
      showToast(`${t.shipmentsSavedToast} ${res.shipment.shipmentNumber}`);
      return res.shipment;
    },
    [fetchShipments, showToast, t.shipmentsSavedToast]
  );

  const handleUpdateShipment = useCallback(
    async (id: string, payload: Partial<ShipmentPayload>): Promise<Shipment | null> => {
      const res = await updateShipmentApi(id, payload);
      await fetchShipments();
      showToast(t.shipmentsUpdatedToast);
      return res.shipment;
    },
    [fetchShipments, showToast, t.shipmentsUpdatedToast]
  );

  const handleDeleteShipment = useCallback(
    async (id: string) => {
      await deleteShipmentApi(id);
      await fetchShipments();
      showToast(t.shipmentsDeletedToast);
    },
    [fetchShipments, showToast, t.shipmentsDeletedToast]
  );

  const handlePrintPosTicket = useCallback(
    async (invoice: PosInvoice) => {
      if (settings.printerMode === 'thermal_bt' && isBluetoothPrinterConnected()) {
        await printThermalTicketBluetooth(
          invoice,
          settings.storeName || '',
          settings.currency,
          lang,
          settings.printerPaper || 'roll_80',
          true,
          settings
        );
        await handleMarkInvoicePrinted(invoice.id);
        showToast(`${t.invoicePrintedToast} ${invoice.invoiceNumber}`);
        return;
      }
      await handlePrintInvoice(invoice, false);
    },
    [
      handleMarkInvoicePrinted,
      handlePrintInvoice,
      lang,
      settings,
      showToast,
      t.invoicePrintedToast,
    ]
  );

  const handleDeleteCustomer = async (customerId: string) => {
    await deleteCustomerApi(customerId);
    if (detailCustomer?.id === customerId) {
      setDetailCustomer(null);
    }
    await Promise.all([
      fetchCustomers(customerSearch, customerCategory),
      fetchPaymentInstruments(),
    ]);
  };

  const handleSavePurchase = async (
    customerId: string,
    payload: CustomerPurchasePayload,
    editingPurchaseId?: string
  ) => {
    const updatedCustomer = await saveCustomerPurchaseApi(
      customerId,
      payload,
      editingPurchaseId
    );
    setDetailCustomer(updatedCustomer);
    const hasInstrument = payloadUsesPortfolioInstrument(payload);
    showToast(
      hasInstrument
        ? `${t.purchaseSavedToast} · ${t.portfolioAutoAddedToast}`
        : t.purchaseSavedToast
    );
    await Promise.all([
      fetchCustomers(customerSearch, customerCategory),
      fetchPaymentInstruments(),
    ]);
  };

  const handleDeletePurchase = async (customerId: string, purchaseId: string) => {
    const updatedCustomer = await deleteCustomerPurchaseApi(customerId, purchaseId);
    setDetailCustomer(updatedCustomer);
    await Promise.all([
      fetchCustomers(customerSearch, customerCategory),
      fetchPaymentInstruments(),
    ]);
  };

  const handleSaveGalleryImages = async (customerId: string, items: CustomerGalleryPayload[]) => {
    const snap =
      detailCustomer?.id === customerId
        ? detailCustomer
        : customers.find((c) => c.id === customerId);
    const { customer: updatedCustomer } = await saveCustomerGalleryImagesApi(
      customerId,
      items,
      snap
    );
    setDetailCustomer(updatedCustomer);
    showToast(t.customerGallerySavedToast);
    await fetchCustomers(customerSearch, customerCategory);
  };

  const handleDeleteGalleryImage = async (customerId: string, imageId: string) => {
    const updatedCustomer = await deleteCustomerGalleryImageApi(customerId, imageId);
    setDetailCustomer(updatedCustomer);
    await fetchCustomers(customerSearch, customerCategory);
  };

  const handleExportCustomersExcel = async (singleCustomer?: Customer) => {
    if (exportingCustomers) return;
    setExportingCustomers(true);
    try {
      const dateStamp = new Date().toISOString().slice(0, 10);
      const label = singleCustomer ? singleCustomer.code.toLowerCase() : 'tous';
      const filename = `clients-ventes-${label}-${dateStamp}.xlsx`;
      let xlsxBlob: Blob | null = null;

      try {
        const params = new URLSearchParams({ lang });
        if (singleCustomer) params.set('customerId', singleCustomer.id);
        const res = await apiFetch(`/api/export/customers/excel?${params.toString()}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const buf = await res.arrayBuffer();
          const bytes = new Uint8Array(buf);
          if (bytes.length > 100 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
            xlsxBlob = new Blob([buf], {
              type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
          }
        }
      } catch {
        // Fallback to client-side XLSX generation
      }

      if (!xlsxBlob) {
        let targetList: Customer[];
        if (singleCustomer) {
          targetList = [singleCustomer];
        } else if (customerSearch.trim() || customerCategory !== 'all') {
          try {
            const full = await fetchCustomersApi('', 'all');
            targetList = full.customers;
          } catch {
            targetList = customers;
          }
        } else {
          targetList = customers;
        }
        xlsxBlob = buildCustomersExcelBlob(targetList, settings.currency, lang);
      }

      await saveOrShareBlob(
        xlsxBlob,
        filename,
        singleCustomer ? `${singleCustomer.code} — ${singleCustomer.name}` : t.exportAllCustomersExcel
      );
    } finally {
      setExportingCustomers(false);
    }
  };

  const handleSaveProduct = async (payload: ProductPayload, editingId?: string) => {
    const savedProduct = await saveProductApi(payload, editingId);
    await fetchProducts(searchQuery);
    if (!editingId && savedProduct) {
      setQrCodeProduct(savedProduct);
      showToast(`${t.qrGeneratedToast} (${savedProduct.code})`);
    }
    if (editingId && digitalFileData?.product.id === editingId) {
      try {
        const refreshed = await fetchProductDigitalFileApi(editingId, false);
        setDigitalFileData(refreshed);
      } catch {
        // ignore
      }
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    await deleteProductApi(productId);
    setPendingDeleteId(null);
    if (detailProduct?.id === productId) {
      setDetailProduct(null);
    }
    if (digitalFileData?.product.id === productId) {
      setDigitalFileData(null);
    }
    await fetchProducts(searchQuery);
  };

  const openDigitalFileForProduct = useCallback(
    async (productId: string, view: 'client' | 'management' = 'management') => {
      try {
        const file = await fetchProductDigitalFileApi(productId, false);
        setDigitalFileLockedClient(false);
        setDigitalFileView(view);
        setDigitalFileData(file);
      } catch {
        showToast(t.qrScannerNotFound);
      }
    },
    [showToast, t.qrScannerNotFound]
  );

  const handleRecordPosSale = useCallback(
    async (payload: PosSalePayload): Promise<PosInvoice | null> => {
      const result = await createPosSaleApi(payload);
      await Promise.all([
        fetchProducts(searchQuery),
        fetchPosSales(),
        fetchCustomers(customerSearch, customerCategory),
        fetchPaymentInstruments(),
      ]);
      const matchedOpenProduct =
        digitalFileData?.product.id &&
        (digitalFileData.product.id === payload.productId ||
          payload.items?.some((it) => it.productId === digitalFileData.product.id));
      if (matchedOpenProduct) {
        setDigitalFileData(result.digitalFile);
      }
      const hasInstrument = payloadUsesPortfolioInstrument(payload);
      showToast(
        hasInstrument
          ? `${t.qrScannerSoldSuccess} ${result.invoice.invoiceNumber} · ${t.portfolioAutoAddedToast}`
          : `${t.qrScannerSoldSuccess} ${result.invoice.invoiceNumber}`
      );
      return result.invoice;
    },
    [
      fetchProducts,
      searchQuery,
      fetchPosSales,
      fetchCustomers,
      fetchPaymentInstruments,
      customerSearch,
      customerCategory,
      digitalFileData?.product.id,
      showToast,
      t.qrScannerSoldSuccess,
      t.portfolioAutoAddedToast,
    ]
  );

  const handleExecuteQrSale = useCallback(
    async (payload: PosSalePayload) => {
      const result = await createPosSaleApi({
        ...payload,
        source: payload.source || 'qr_scan',
      });
      await Promise.all([
        fetchProducts(searchQuery),
        fetchPosSales(),
        fetchCustomers(customerSearch, customerCategory),
        fetchPaymentInstruments(),
      ]);
      const matchedOpenProduct =
        digitalFileData?.product.id &&
        (digitalFileData.product.id === payload.productId ||
          payload.items?.some((it) => it.productId === digitalFileData.product.id));
      if (matchedOpenProduct) {
        setDigitalFileData(result.digitalFile);
      }
      const hasInstrument = payloadUsesPortfolioInstrument(payload);
      showToast(
        hasInstrument
          ? `${t.qrScannerSoldSuccess} ${result.invoice.invoiceNumber} · ${t.portfolioAutoAddedToast}`
          : `${t.qrScannerSoldSuccess} ${result.invoice.invoiceNumber}`
      );
      return {
        invoice: result.invoice,
        digitalFile: result.digitalFile,
      };
    },
    [
      fetchProducts,
      searchQuery,
      fetchPosSales,
      fetchCustomers,
      fetchPaymentInstruments,
      customerSearch,
      customerCategory,
      digitalFileData?.product.id,
      showToast,
      t.qrScannerSoldSuccess,
      t.portfolioAutoAddedToast,
    ]
  );

  const handleImportProductsExcel = useCallback(
    async (items: ProductPayload[], mode: ExcelImportMode) => {
      const result = await importProductsExcelApi(items, mode);
      await fetchProducts(searchQuery);
      showToast(
        `${t.importExcelSuccessToast} +${result.addedCount} / ~${result.updatedCount}`
      );
    },
    [fetchProducts, searchQuery, showToast, t.importExcelSuccessToast]
  );

  const handleCancelPosInvoice = useCallback(
    async (invoiceId: string) => {
      await deletePosSaleApi(invoiceId);
      await Promise.all([
        fetchProducts(searchQuery),
        fetchPosSales(),
        fetchCustomers(customerSearch, customerCategory),
        fetchPaymentInstruments(),
      ]);
      if (digitalFileData) {
        try {
          const refreshed = await fetchProductDigitalFileApi(digitalFileData.product.id, false);
          setDigitalFileData(refreshed);
        } catch {
          // ignore
        }
      }
      showToast(t.posInvoiceCanceledToast);
    },
    [
      fetchProducts,
      searchQuery,
      fetchPosSales,
      fetchCustomers,
      fetchPaymentInstruments,
      customerSearch,
      customerCategory,
      digitalFileData,
      showToast,
      t.posInvoiceCanceledToast,
    ]
  );

  const handleSaveSettings = async (nextSettings: ShopSettings) => {
    const updated = await saveSettingsApi(nextSettings);
    setSettings(updated);
  };

  const handleDownloadBackupZip = useCallback(
    async (isAuto = false) => {
      if (isAuto) {
        if (autoBackupInFlightRef.current) return;
        autoBackupInFlightRef.current = true;
      } else if (exportingBackupZip) {
        return;
      } else {
        setExportingBackupZip(true);
      }

      try {
        const { blob, filename, settings: localUpdatedSettings } = await exportFullBackupZipApi({
          lang,
          theme: isDark ? 'dark' : 'light',
          isAuto,
        });
        const delivery = await downloadZipToDownloads(blob, filename, {
          shareTitle: t.downloadFileButton,
          silentAuto: isAuto,
        });

        if (isAuto) {
          const nowIso = new Date().toISOString();
          const nowDate = new Date();
          const todayKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
          localStorage.setItem('babsaida_last_auto_backup_date', todayKey);
          localStorage.setItem('babsaida_last_auto_backup_at', nowIso);
          if (localUpdatedSettings) {
            setSettings(localUpdatedSettings);
          } else {
            setSettings((prev) => ({ ...prev, lastAutoBackupAt: nowIso }));
          }
          showToast(t.backupAutoDownloadedToast);
        } else if (delivery === 'folder') {
          const folderInfo = await getBackupFolderDisplay();
          showToast(
            `${t.backupFolderSavedToCustomToast} ${folderInfo.fullPath || folderInfo.name || filename}`
          );
        } else {
          showToast(t.backupDownloadedToast);
        }
      } finally {
        if (isAuto) {
          autoBackupInFlightRef.current = false;
        } else {
          setExportingBackupZip(false);
        }
      }
    },
    [
      exportingBackupZip,
      isDark,
      lang,
      showToast,
      t.backupAutoDownloadedToast,
      t.backupDownloadedToast,
      t.backupFolderSavedToCustomToast,
      t.downloadFileButton,
    ]
  );

  const handleRestoreBackupZip = useCallback(
    async (file: File) => {
      setRestoringBackupZip(true);
      try {
        const buffer = await file.arrayBuffer();
        const restored = await restoreFullBackupZipApi(buffer);

        if (
          restored.uiPreferences?.lang === 'ar' ||
          restored.uiPreferences?.lang === 'en' ||
          restored.uiPreferences?.lang === 'es' ||
          restored.uiPreferences?.lang === 'fr'
        ) {
          setLang(restored.uiPreferences.lang);
        }
        if (restored.uiPreferences?.theme === 'dark' || restored.uiPreferences?.theme === 'light') {
          setIsDark(restored.uiPreferences.theme === 'dark');
        }

        setDetailProduct(null);
        setDetailCustomer(null);
        setDetailSupplier(null);
        setDigitalFileData(null);
        setSettings(restored.settings);

        const nextAuth = await fetchAuthStatusApi();
        setAuthInfo(nextAuth);

        const needsAuthBeforeDataFetch =
          !isLocalOfflineMode() &&
          (nextAuth.multiUserActive || nextAuth.adminConfigured) &&
          !nextAuth.authenticated;

        if (needsAuthBeforeDataFetch) {
          await fetchSettings();
        } else {
          await Promise.all([
            fetchSettings(),
            fetchProducts(searchQuery),
            fetchCustomers(customerSearch, customerCategory),
            fetchSuppliers(supplierSearch, supplierCategory),
            fetchWarehouses(),
            fetchPosSales(),
            fetchExitSlips(),
            fetchCashVouchers(),
            fetchCreditSlips(),
            fetchReturnSlips(),
            fetchShipments(),
            fetchPaymentInstruments(),
          ]);
        }

        showToast(t.backupRestoredToast);
      } finally {
        setRestoringBackupZip(false);
      }
    },
    [
      customerCategory,
      customerSearch,
      fetchCashVouchers,
      fetchCreditSlips,
      fetchCustomers,
      fetchExitSlips,
      fetchPaymentInstruments,
      fetchPosSales,
      fetchProducts,
      fetchReturnSlips,
      fetchSettings,
      fetchShipments,
      fetchSuppliers,
      fetchWarehouses,
      searchQuery,
      showToast,
      supplierCategory,
      supplierSearch,
      t.backupRestoredToast,
    ]
  );

  const handleMergeBackupZip = useCallback(
    async (file: File) => {
      setRestoringBackupZip(true);
      try {
        const buffer = await file.arrayBuffer();
        const merged = await mergeFullBackupZipApi(buffer);
        setSettings(merged.settings);
        const nextAuth = await fetchAuthStatusApi();
        setAuthInfo(nextAuth);
        const needsAuthBeforeDataFetch =
          !isLocalOfflineMode() &&
          (nextAuth.multiUserActive || nextAuth.adminConfigured) &&
          !nextAuth.authenticated;
        if (needsAuthBeforeDataFetch) {
          await fetchSettings();
        } else {
          await refreshAllBusinessData();
        }
        showToast(
          `${t.backupMergeSuccessToast} +${merged.stats.added} / ~${merged.stats.updated}`
        );
      } finally {
        setRestoringBackupZip(false);
      }
    },
    [fetchSettings, refreshAllBusinessData, showToast, t.backupMergeSuccessToast]
  );

  const handleSyncNow = useCallback(
    async (overrideConfig?: SyncConfig, manual = false) => {
      const cfg = overrideConfig || syncConfigRef.current;
      if (!cfg || cfg.mode === 'off') return;
      if (syncInFlightRef.current) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (
        !isLocalOfflineMode() &&
        (authInfo?.multiUserActive || authInfo?.adminConfigured) &&
        !authInfo?.authenticated
      ) {
        return;
      }

      syncInFlightRef.current = true;
      setSyncing(true);
      if (manual) setSyncError('');

      try {
        const result = await runBidirectionalSync(cfg, {
          collectLocal: collectSyncSnapshotApi,
          applyMerged: applyMergedSyncPayloadApi,
        });
        setSyncConfig(result.config);
        setSyncError('');
        if (result.settings) {
          setSettings(result.settings);
        }
        if (result.changedLocally) {
          await refreshAllBusinessData();
        }
        if (manual) {
          showToast(
            `${t.syncSuccessToast} (+${result.stats.added} / ~${result.stats.updated})`
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'SYNC_FAILED';
        setSyncError(msg);
        if (manual) {
          showToast(msg, 'warning');
        }
      } finally {
        syncInFlightRef.current = false;
        setSyncing(false);
      }
    },
    [
      authInfo?.adminConfigured,
      authInfo?.authenticated,
      authInfo?.multiUserActive,
      refreshAllBusinessData,
      showToast,
      t.syncSuccessToast,
    ]
  );

  // Automatic multi-device background synchronization (Cloud / Wi-Fi LAN)
  useEffect(() => {
    if (!settingsLoaded || clientPortalMode) return;
    if (syncConfig.mode === 'off' || !syncConfig.autoSync) return;

    const startupTimer = setTimeout(() => {
      void handleSyncNow(undefined, false);
    }, 1500);

    const intervalMs = Math.max(15_000, (syncConfig.syncIntervalSec || 45) * 1000);
    const intervalTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void handleSyncNow(undefined, false);
      }
    }, intervalMs);

    let mutationDebounce: ReturnType<typeof setTimeout> | null = null;
    const unsubscribeMutated = subscribeAnyDataMutated(() => {
      if (mutationDebounce) clearTimeout(mutationDebounce);
      mutationDebounce = setTimeout(() => {
        void handleSyncNow(undefined, false);
      }, 2500);
    });

    const onReconnectOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void handleSyncNow(undefined, false);
      }
    };
    window.addEventListener('online', onReconnectOrFocus);
    document.addEventListener('visibilitychange', onReconnectOrFocus);

    return () => {
      clearTimeout(startupTimer);
      clearInterval(intervalTimer);
      if (mutationDebounce) clearTimeout(mutationDebounce);
      unsubscribeMutated();
      window.removeEventListener('online', onReconnectOrFocus);
      document.removeEventListener('visibilitychange', onReconnectOrFocus);
    };
  }, [
    clientPortalMode,
    handleSyncNow,
    settingsLoaded,
    syncConfig.autoSync,
    syncConfig.mode,
    syncConfig.syncIntervalSec,
  ]);

  // Live SSE listener when connected to PC / Web / LAN server so remote & mobile edits appear immediately
  useEffect(() => {
    if (!settingsLoaded || clientPortalMode || isLocalOfflineMode()) return;
    if (
      (authInfo?.multiUserActive || authInfo?.adminConfigured) &&
      !authInfo?.authenticated
    ) {
      return;
    }

    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const es = new EventSource('/api/sync/events');
    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data || '{}') as { connected?: boolean };
        if (parsed.connected) return;
      } catch {
        // ignore parse issues
      }
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        void refreshAllBusinessData();
      }, 600);
    };

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      es.close();
    };
  }, [
    authInfo?.adminConfigured,
    authInfo?.authenticated,
    authInfo?.multiUserActive,
    clientPortalMode,
    refreshAllBusinessData,
    settingsLoaded,
  ]);

  // Automatic 24-hour full ZIP backup scheduler (saves to Downloads at configured local time)
  useEffect(() => {
    if (!settingsLoaded || clientPortalMode) return;
    if (settings.autoBackupEnabled === false) return;
    if (
      (authInfo?.multiUserActive || authInfo?.adminConfigured) &&
      (!authInfo.authenticated || !effectivePermissions.visibleSections.settings)
    ) {
      return;
    }

    const toLocalDateKey = (d: Date) => {
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    };

    const checkAndRunAutoBackup = () => {
      if (autoBackupInFlightRef.current) return;
      const now = new Date();
      const targetTime = normalizeBackupTime(settings.autoBackupTime);
      const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      if (nowHHMM < targetTime) return;

      const todayKey = toLocalDateKey(now);
      const storedDateKey = localStorage.getItem('babsaida_last_auto_backup_date') || '';
      const lastIso = settings.lastAutoBackupAt || localStorage.getItem('babsaida_last_auto_backup_at') || '';
      const lastDateKey = lastIso
        ? (() => {
            const parsed = new Date(lastIso);
            return Number.isNaN(parsed.getTime()) ? '' : toLocalDateKey(parsed);
          })()
        : '';

      if (storedDateKey === todayKey || lastDateKey === todayKey) {
        return;
      }

      void handleDownloadBackupZip(true);
    };

    checkAndRunAutoBackup();
    const timer = setInterval(checkAndRunAutoBackup, 30_000);
    return () => clearInterval(timer);
  }, [
    authInfo?.adminConfigured,
    authInfo?.authenticated,
    authInfo?.multiUserActive,
    clientPortalMode,
    effectivePermissions.visibleSections.settings,
    handleDownloadBackupZip,
    settings.autoBackupEnabled,
    settings.autoBackupTime,
    settings.lastAutoBackupAt,
    settingsLoaded,
  ]);

  const handleExportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const filename = `gestion-antiquites-${new Date().toISOString().slice(0, 10)}.xlsx`;
      let xlsxBlob: Blob | null = null;

      try {
        const res = await apiFetch(`/api/export/excel?lang=${lang}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const buf = await res.arrayBuffer();
          const bytes = new Uint8Array(buf);
          // Verify valid ZIP/XLSX magic signature ("PK")
          if (bytes.length > 100 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
            xlsxBlob = new Blob([buf], {
              type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            });
          }
        }
      } catch {
        // Fallback to client-side generation below
      }

      if (!xlsxBlob) {
        let allProducts = products;
        let allSummary = summary;
        if (searchQuery.trim()) {
          try {
            const fullData = await fetchProductsApi('');
            allProducts = fullData.products;
            allSummary = fullData.summary;
          } catch {
            // use current list
          }
        }
        xlsxBlob = buildExcelBlob(
          allProducts.map((p) => localizeProduct(p, lang)),
          allSummary,
          settings.currency,
          lang
        );
      }

      await saveOrShareBlob(xlsxBlob, filename, t.exportExcel);
    } finally {
      setExporting(false);
    }
  };

  const availableCategories = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const p of localizedProducts) {
      const val = (p.category || '').trim();
      if (!val) continue;
      const key = val.toLocaleLowerCase();
      if (!byKey.has(key)) byKey.set(key, val);
    }
    return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b));
  }, [localizedProducts]);

  const availableColors = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const p of localizedProducts) {
      const val = (p.color || '').trim();
      if (!val) continue;
      const key = val.toLocaleLowerCase();
      if (!byKey.has(key)) byKey.set(key, val);
    }
    return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b));
  }, [localizedProducts]);

  const inStockCount = localizedProducts.filter((p) => (Number(p.quantity) || 0) > 0).length;
  const soldCount = localizedProducts.filter((p) => (Number(p.quantity) || 0) <= 0).length;
  const hasAttributeFilters =
    selectedWarehouseId !== 'all' || selectedCategory !== 'all' || selectedColor !== 'all';

  const displayedProducts = localizedProducts.filter((p) => {
    if (inventoryFilter === 'in_stock' && (Number(p.quantity) || 0) <= 0) return false;
    if (inventoryFilter === 'sold' && (Number(p.quantity) || 0) > 0) return false;
    if (selectedWarehouseId !== 'all' && (p.warehouseId || '') !== selectedWarehouseId) return false;
    if (
      selectedCategory !== 'all' &&
      (p.category || '').trim().toLocaleLowerCase() !== selectedCategory.trim().toLocaleLowerCase()
    ) {
      return false;
    }
    if (
      selectedColor !== 'all' &&
      (p.color || '').trim().toLocaleLowerCase() !== selectedColor.trim().toLocaleLowerCase()
    ) {
      return false;
    }
    return true;
  });

  if (clientPortalMode) {
    const portalStoreName = (settings.storeName || qrSnapshotExtras.storeName || '').trim() || t.brandName;
    return (
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="flex min-h-dvh flex-col items-center justify-center bg-[#F7FAF8] p-5 text-[#0B1F16] dark:bg-[#08130E] dark:text-[#F2F9F5]"
      >
        <div className="w-full max-w-md space-y-5 rounded-3xl border border-[#DCE7E0] bg-white p-6 text-center shadow-lg dark:border-[#1E3A2D] dark:bg-[#0F2119]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[#DCE7E0] bg-[#ECF7F1] text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#132B20] dark:text-[#34D399]">
            {settings.customLogo ? (
              <img src={settings.customLogo} alt={portalStoreName} className="h-full w-full object-cover" />
            ) : (
              <QrCode className="h-8 w-8" />
            )}
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-bold">{portalStoreName}</h1>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#115E3B] dark:text-[#34D399]">
              {t.clientPortalTitle}
            </p>
            <p className="text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
              {t.clientPortalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setQrScannerLockedCustomer(null);
              setQrScannerInitialMode('view');
              setQrScannerClientOnly(true);
              setQrScannerOpen(true);
            }}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-5 text-sm font-bold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
          >
            <QrCode className="h-5 w-5" />
            <span>{t.clientPortalScanButton}</span>
          </button>
        </div>

        <QrScannerModal
          isOpen={qrScannerOpen}
          lang={lang}
          currency={settings.currency}
          storeName={settings.storeName || qrSnapshotExtras.storeName || ''}
          initialMode="view"
          clientOnly
          onClose={() => {
            setQrScannerOpen(false);
            setQrScannerClientOnly(false);
          }}
          onLookupQr={lookupProductByQrApi}
          onExecuteQrSale={handleExecuteQrSale}
          onOpenDigitalFile={(file) => {
            setQrScannerOpen(false);
            setDigitalFileLockedClient(true);
            setDigitalFileView('client');
            setDigitalFileData(file);
          }}
        />

        <ProductDigitalFileModal
          digitalFile={digitalFileData}
          initialView="client"
          lockedToClient
          lang={lang}
          currency={settings.currency}
          storeName={settings.storeName || qrSnapshotExtras.storeName || ''}
          whatsappPhone={settings.whatsappPhone || qrSnapshotExtras.whatsappPhone || ''}
          publicAppUrl={settings.publicAppUrl}
          customers={[]}
          onClose={() => setDigitalFileData(null)}
          onEditProduct={() => undefined}
          onRecordSale={handleRecordPosSale}
          onCancelInvoice={handleCancelPosInvoice}
          onOpenClientQrScanner={() => {
            setDigitalFileData(null);
            setQrScannerLockedCustomer(null);
            setQrScannerInitialMode('view');
            setQrScannerClientOnly(true);
            setQrScannerOpen(true);
          }}
          onNotify={showToast}
        />

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 z-[90] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-[#10B981]/40 bg-[#115E3B] px-4 py-3 text-xs font-semibold text-white shadow-xl"
          >
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#F7FAF8] text-[#0B1F16] dark:bg-[#08130E] dark:text-[#F2F9F5]">
      <Header
        lang={lang}
        currency={settings.currency}
        customLogo={settings.customLogo}
        storeName={settings.storeName}
        authInfo={authInfo}
        syncMode={syncConfig.mode}
        syncing={syncing}
        syncHasError={Boolean(syncError)}
        portfolioAlerts={
          effectivePermissions.visibleSections.portfolio !== false
            ? portfolioAlertsSummary.alerts
            : []
        }
        portfolioUnreadCount={
          effectivePermissions.visibleSections.portfolio !== false
            ? portfolioAlertsSummary.unreadAlerts.length
            : 0
        }
        onOpenPortfolioAll={
          effectivePermissions.visibleSections.portfolio !== false
            ? () => {
                setPortfolioFocusedId(null);
                setPortfolioInitialStatusFilter('all');
                setPortfolioModalOpen(true);
              }
            : undefined
        }
        onOpenPortfolioAlert={
          effectivePermissions.visibleSections.portfolio !== false
            ? (inst) => {
                handleMarkSinglePortfolioAlertSeen(inst.id);
                setPortfolioFocusedId(inst.id);
                setPortfolioInitialStatusFilter('all');
                setPortfolioModalOpen(true);
              }
            : undefined
        }
        onMarkPortfolioAlertsSeen={
          effectivePermissions.visibleSections.portfolio !== false
            ? handleMarkPortfolioAlertsSeen
            : undefined
        }
        onGoHome={() => setActiveTab('home')}
        onOpenLogoSettings={() => setLogoModalOpen(true)}
        onOpenUserSwitcher={() => setUserSwitcherOpen(true)}
        onOpenSyncModal={() => setSyncModalOpen(true)}
      />

      <main
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className={`mx-auto max-w-7xl px-4 pt-5 sm:px-6 ${
          activeTab === 'home' ? 'pb-10' : 'pb-28 sm:pb-12'
        }`}
      >
        {activeTab === 'home' ? (
          <LauncherHome
            lang={lang}
            totalProducts={summary.totalReferences}
            totalCustomers={customerSummary.totalCustomers}
            totalSuppliers={supplierSummary.totalSuppliers}
            totalInvoices={posSummary.totalInvoices}
            totalShipments={shipments.length}
            portfolioPendingCount={portfolioSummary.pendingCount}
            portfolioUrgentCount={portfolioAlertsSummary.urgentCount}
            visibleSections={effectivePermissions.visibleSections}
            onOpenInventory={() => setActiveTab('inventory')}
            onOpenAddProduct={() => {
              setEditingProduct(null);
              setFormOpen(true);
            }}
            onOpenCaisse={() => {
              setPosModalInitialView('caisse');
              setPosModalOpen(true);
            }}
            onOpenInvoices={() => {
              setPosModalInitialView('invoices');
              setPosModalOpen(true);
            }}
            onOpenPortfolio={(urgentOnly) => {
              setPortfolioFocusedId(null);
              setPortfolioInitialStatusFilter(urgentOnly ? 'urgent' : 'all');
              setPortfolioModalOpen(true);
            }}
            onOpenShipments={() => openShipmentModal(null)}
            onOpenQrScanner={() => {
              setQrScannerLockedCustomer(null);
              setQrScannerInitialMode('view');
              setQrScannerClientOnly(false);
              setQrScannerOpen(true);
            }}
            onOpenCustomers={() => setActiveTab('customers')}
            onOpenSuppliers={() => setActiveTab('suppliers')}
            onOpenReports={() => openReportsHub({ reportType: 'inventory' })}
            onOpenCalculator={() => setCalculatorOpen(true)}
            onOpenSettings={() => setLogoModalOpen(true)}
            onOpenGuide={() => setGuideOpen(true)}
          />
        ) : (
          <>
            {/* Top Module Switcher & Back-to-Launcher Bar */}
            {activeTab === 'inventory' ? (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('home')}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-bold text-[#115E3B] transition-colors hover:bg-[#ECF7F1] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399] dark:hover:bg-[#162E23]"
                  >
                    {lang === 'ar' ? (
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    ) : (
                      <ArrowLeft className="h-4 w-4 shrink-0" />
                    )}
                    <LayoutGrid className="h-4 w-4 shrink-0" />
                    <span>{t.launcherBackHome}</span>
                  </button>

                  <div className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#115E3B] px-4 text-sm font-bold text-white dark:bg-[#10B981] dark:text-[#052E1C]">
                    <Package className="h-4 w-4 shrink-0" />
                    <span>{t.tabInventory}</span>
                    <span className="tabular-nums opacity-80">
                      ({formatNumber(summary.totalReferences, lang)})
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(effectivePermissions.visibleSections.shipments ||
                    effectivePermissions.canManageShipments) && (
                    <button
                      type="button"
                      onClick={() => openShipmentModal(null)}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-bold text-[#0B1F16] transition-colors hover:bg-[#ECF7F1] whitespace-nowrap dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5] dark:hover:bg-[#162E23]"
                    >
                      <Truck className="h-4 w-4 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                      <span className="truncate">{t.shipmentsTileTitle}</span>
                      <span className="tabular-nums opacity-75">
                        ({formatNumber(shipments.length, lang)})
                      </span>
                    </button>
                  )}

                  {effectivePermissions.canManageExitSlips && (
                    <button
                      type="button"
                      onClick={() => setExitSlipsModalOpen(true)}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-bold text-[#0B1F16] transition-colors hover:bg-[#ECF7F1] whitespace-nowrap dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5] dark:hover:bg-[#162E23]"
                    >
                      <ArrowRightLeft className="h-4 w-4 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                      <span className="truncate">{t.bsNavButton}</span>
                      <span className="tabular-nums opacity-75">
                        ({formatNumber(exitSlips.length, lang)})
                      </span>
                    </button>
                  )}

                  {effectivePermissions.visibleSections.warehouses && (
                    <button
                      type="button"
                      onClick={() => setWarehousesModalOpen(true)}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-bold text-[#0B1F16] transition-colors hover:bg-[#ECF7F1] whitespace-nowrap dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5] dark:hover:bg-[#162E23]"
                    >
                      <WarehouseIcon className="h-4 w-4 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                      <span className="truncate">{t.warehousesNavLabel}</span>
                      <span className="tabular-nums opacity-75">
                        ({formatNumber(warehouses.length, lang)})
                      </span>
                    </button>
                  )}
                </div>
              </div>
            ) : activeTab === 'suppliers' ? (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-bold text-[#115E3B] transition-colors hover:bg-[#ECF7F1] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399] dark:hover:bg-[#162E23]"
                >
                  {lang === 'ar' ? (
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  ) : (
                    <ArrowLeft className="h-4 w-4 shrink-0" />
                  )}
                  <LayoutGrid className="h-4 w-4 shrink-0" />
                  <span>{t.launcherBackHome}</span>
                </button>

                <div className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#115E3B] px-4 text-sm font-bold text-white dark:bg-[#10B981] dark:text-[#052E1C]">
                  <Truck className="h-4 w-4 shrink-0" />
                  <span>{t.suppliersNavLabel}</span>
                  <span className="tabular-nums opacity-80">
                    ({formatNumber(supplierSummary.totalSuppliers, lang)})
                  </span>
                </div>
              </div>
            ) : (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-bold text-[#115E3B] transition-colors hover:bg-[#ECF7F1] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399] dark:hover:bg-[#162E23]"
                >
                  {lang === 'ar' ? (
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  ) : (
                    <ArrowLeft className="h-4 w-4 shrink-0" />
                  )}
                  <LayoutGrid className="h-4 w-4 shrink-0" />
                  <span>{t.launcherBackHome}</span>
                </button>

                <div className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#115E3B] px-4 text-sm font-bold text-white dark:bg-[#10B981] dark:text-[#052E1C]">
                  <Users className="h-4 w-4 shrink-0" />
                  <span>{t.tabCustomers}</span>
                  <span className="tabular-nums opacity-80">
                    ({formatNumber(customerSummary.totalCustomers, lang)})
                  </span>
                </div>
              </div>
            )}

        {activeTab === 'customers' ? (
          <CustomersView
            lang={lang}
            currency={settings.currency}
            customers={customers}
            summary={customerSummary}
            loading={customersLoading}
            searchQuery={customerSearch}
            onChangeSearch={setCustomerSearch}
            selectedCategory={customerCategory}
            onChangeCategory={setCustomerCategory}
            exporting={exportingCustomers}
            onExportAllExcel={() => void handleExportCustomersExcel()}
            onExportSingleExcel={(cust) => void handleExportCustomersExcel(cust)}
            onAddCustomer={() => {
              setEditingCustomer(null);
              setCustomerFormOpen(true);
            }}
            onEditCustomer={(cust) => {
              setEditingCustomer(cust);
              setCustomerFormOpen(true);
            }}
            onViewCustomer={(cust, startAddPurchase = false, initialTab = 'purchases') => {
              setDetailStartAddPurchase(startAddPurchase);
              setDetailInitialTab(initialTab);
              setDetailCustomer(cust);
            }}
            onDeleteCustomer={handleDeleteCustomer}
            onPrintCustomersList={() =>
              openReportsHub({
                reportType: 'customers',
              })
            }
          />
        ) : activeTab === 'suppliers' ? (
          <SuppliersView
            lang={lang}
            currency={settings.currency}
            suppliers={suppliers}
            summary={supplierSummary}
            loading={suppliersLoading}
            searchQuery={supplierSearch}
            onChangeSearch={setSupplierSearch}
            selectedCategory={supplierCategory}
            onChangeCategory={setSupplierCategory}
            exporting={exportingSuppliers}
            onExportAllExcel={() => void handleExportSuppliersExcel()}
            onExportSingleExcel={(sup) => void handleExportSuppliersExcel(sup)}
            onAddSupplier={() => {
              setEditingSupplier(null);
              setSupplierFormOpen(true);
            }}
            onEditSupplier={(sup) => {
              setEditingSupplier(sup);
              setSupplierFormOpen(true);
            }}
            onViewSupplier={(sup, startAdd = false, initialTab = 'purchases') => {
              setDetailSupStartAdd(startAdd);
              setDetailSupInitialTab(initialTab);
              setDetailSupplier(sup);
            }}
            onDeleteSupplier={handleDeleteSupplier}
            onPrintSuppliersList={() =>
              openReportsHub({
                reportType: 'suppliers',
              })
            }
          />
        ) : (
          <>
            {/* KPI Summary Strip: Total Items & Global Monetary Value */}
        <section className="mb-5 grid grid-cols-2 gap-3 sm:gap-4">
          <div className="rounded-2xl border border-[#DCE7E0] bg-white p-4 sm:p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <p className="text-xs font-medium text-[#335947] dark:text-[#9EC0AE]">
              {t.totalArticlesLabel}
            </p>
            <p className="tabular-nums mt-1.5 font-display text-2xl font-bold text-[#0B1F16] sm:text-3xl dark:text-[#F2F9F5]">
              {formatNumber(summary.totalUnits, lang)}
            </p>
            <p className="tabular-nums mt-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
              {formatNumber(summary.totalReferences, lang)} {t.referencesUnit}
            </p>
          </div>

          <div className="rounded-2xl border border-[#DCE7E0] bg-white p-4 sm:p-5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <p className="text-xs font-medium text-[#335947] dark:text-[#9EC0AE]">
              {t.globalValueLabel}
            </p>
            <p className="tabular-nums mt-1.5 font-display text-2xl font-bold text-[#115E3B] sm:text-3xl dark:text-[#34D399]">
              {formatCurrency(summary.totalSellingValue, settings.currency, lang)}
            </p>
            {effectivePermissions.canViewPurchasePrices && (
              <p className="tabular-nums mt-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
                {t.costBasisPrefix} {formatCurrency(summary.totalReferenceCost, settings.currency, lang)}
              </p>
            )}
          </div>
        </section>

        {/* Search & Action Toolbar */}
        <section className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className={`pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[#335947] dark:text-[#9EC0AE] ${
                lang === 'ar' ? 'right-3.5' : 'left-3.5'
              }`}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className={`min-h-[48px] w-full rounded-2xl border border-[#DCE7E0] bg-white py-2.5 text-sm text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] ${
                lang === 'ar' ? 'pl-11 pr-10' : 'pl-10 pr-11'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.clearSearch}
                className={`absolute top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23] ${
                  lang === 'ar' ? 'left-2' : 'right-2'
                }`}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            {effectivePermissions.canManageProducts && (
              <button
                type="button"
                onClick={() => setImportExcelOpen(true)}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#DCE7E0] bg-white px-4 text-sm font-semibold text-[#115E3B] transition-colors hover:bg-[#ECF7F1] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399] dark:hover:bg-[#162E23]"
              >
                <Download className="h-4 w-4" />
                <span>{t.importExcelButton}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={exporting}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#DCE7E0] bg-white px-4 text-sm font-semibold text-[#115E3B] transition-colors hover:bg-[#ECF7F1] disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399] dark:hover:bg-[#162E23]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{t.exportExcel}</span>
            </button>

            {effectivePermissions.canManageProducts && (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setFormOpen(true);
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#115E3B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0D4A2E] whitespace-nowrap shrink-0 dark:bg-[#10B981] dark:text-[#052E1C] dark:hover:bg-[#059669]"
              >
                <Plus className="h-4 w-4" />
                <span>{t.addProduct}</span>
              </button>
            )}
          </div>
        </section>

        {/* Inventory Stock Status Filter (En stock / Vendus / Tous) + Attribute Filters + Reports */}
        <section className="mb-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex rounded-xl border border-[#DCE7E0] bg-white p-1 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
              <button
                type="button"
                onClick={() => setInventoryFilter('in_stock')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  inventoryFilter === 'in_stock'
                    ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]'
                }`}
              >
                {t.inventoryFilterInStock}{' '}
                <span className="tabular-nums opacity-80">({formatNumber(inStockCount, lang)})</span>
              </button>
              <button
                type="button"
                onClick={() => setInventoryFilter('sold')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  inventoryFilter === 'sold'
                    ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]'
                }`}
              >
                {t.inventoryFilterSold}{' '}
                <span className="tabular-nums opacity-80">({formatNumber(soldCount, lang)})</span>
              </button>
              <button
                type="button"
                onClick={() => setInventoryFilter('all')}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  inventoryFilter === 'all'
                    ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]'
                }`}
              >
                {t.inventoryFilterAll}{' '}
                <span className="tabular-nums opacity-80">({formatNumber(products.length, lang)})</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  openReportsHub({
                    reportType: 'products',
                    warehouseId: selectedWarehouseId !== 'all' ? selectedWarehouseId : undefined,
                    category: selectedCategory !== 'all' ? selectedCategory : undefined,
                  })
                }
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]"
              >
                <Printer className="h-4 w-4" />
                <span>{t.reportPrintNow}</span>
              </button>
            </div>
          </div>

          {/* Warehouse / Category / Color Attribute Filters */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#DCE7E0] bg-white p-2.5 dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <select
              value={selectedWarehouseId}
              onChange={(e) => setSelectedWarehouseId(e.target.value)}
              aria-label={t.productWarehouseLabel}
              className="min-h-[38px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-medium text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
            >
              <option value="all">{t.productAllWarehouses}</option>
              {localizedWarehouses.map((wh) => (
                <option key={wh.id} value={wh.id}>
                  {wh.code} — {wh.name}
                </option>
              ))}
            </select>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label={t.productCategoryLabel}
              className="min-h-[38px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-medium text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
            >
              <option value="all">{t.productAllCategories}</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              aria-label={t.productColorLabel}
              className="min-h-[38px] rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs font-medium text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]"
            >
              <option value="all">{t.productAllColors}</option>
              {availableColors.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>

            {hasAttributeFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelectedWarehouseId('all');
                  setSelectedCategory('all');
                  setSelectedColor('all');
                }}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:text-[#34D399]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.purchasesFilterReset}</span>
              </button>
            )}
          </div>
        </section>

        {/* States */}
        {error && (
          <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-80 rounded-2xl border border-[#DCE7E0] bg-white p-4 opacity-70 dark:border-[#1E3A2D] dark:bg-[#0F2119]"
              />
            ))}
          </div>
        ) : displayedProducts.length === 0 ? (
          <div className="rounded-3xl border border-[#DCE7E0] bg-white px-6 py-14 text-center dark:border-[#1E3A2D] dark:bg-[#0F2119]">
            <h2 className="font-display text-xl font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              {t.emptyTitle}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#335947] dark:text-[#9EC0AE]">
              {t.emptyDescription}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {(searchQuery || inventoryFilter !== 'all' || hasAttributeFilters) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setInventoryFilter('all');
                    setSelectedWarehouseId('all');
                    setSelectedCategory('all');
                    setSelectedColor('all');
                  }}
                  className="min-h-[44px] rounded-xl border border-[#DCE7E0] px-4 text-sm font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:text-[#34D399]"
                >
                  {t.resetFilter}
                </button>
              )}
              {effectivePermissions.canManageProducts && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    setFormOpen(true);
                  }}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#115E3B] px-5 text-sm font-semibold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t.addProduct}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Product Grid: Detailed Product Cards */
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {displayedProducts.map((product) => {
              const primaryPhoto = product.photos[0]?.imageData;
              const videoCount = product.photos.filter((p) => isVideoMedia(p.imageData)).length;
              const isDeletingThis = pendingDeleteId === product.id;

              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-[#DCE7E0] bg-white transition-colors hover:border-[#115E3B]/40 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:hover:border-[#10B981]/50"
                >
                  {/* Unique code displayed right ABOVE the image */}
                  <div className="flex items-center justify-between border-b border-[#DCE7E0] bg-[#F7FAF8] px-4 py-2 dark:border-[#1E3A2D] dark:bg-[#0B1913]">
                    <span className="font-mono-code text-sm font-bold tracking-wider text-[#115E3B] dark:text-[#34D399]">
                      {product.code}
                    </span>
                    <span className="tabular-nums flex items-center gap-1.5 text-xs text-[#335947] dark:text-[#9EC0AE]">
                      {videoCount > 0 && (
                        <Video className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
                      )}
                      {product.photos.length > 0
                        ? `${product.photos.length} ${t.mediaLabel}${product.photos.length > 1 && (lang === 'fr' || lang === 'es') ? 's' : ''}`
                        : '0'}
                      {' · '}
                      {product.addedDate}
                    </span>
                  </div>

                  {/* Clickable Media area -> opens full detailed product sheet */}
                  <button
                    type="button"
                    onClick={() => setDetailProduct(product)}
                    className="group relative aspect-[4/3] w-full overflow-hidden bg-[#E8F2EC] text-left focus-visible:outline-2 focus-visible:outline-[#115E3B] dark:bg-[#091611]"
                  >
                    {primaryPhoto ? (
                      isVideoMedia(primaryPhoto) ? (
                        <div className="relative h-full w-full bg-black">
                          <video
                            src={primaryPhoto}
                            muted
                            playsInline
                            preload="auto"
                            onLoadedData={(e) => {
                              const v = e.currentTarget;
                              if (v.currentTime === 0) {
                                try {
                                  v.currentTime = 0.05;
                                } catch {
                                  // ignore
                                }
                              }
                            }}
                            className="h-full w-full object-cover"
                          />
                          <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/65 text-white ring-2 ring-white/80">
                              <Play className="h-5 w-5 fill-white" />
                            </span>
                          </span>
                        </div>
                      ) : (
                        <img
                          src={primaryPhoto}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      )
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center text-[#335947] dark:text-[#9EC0AE]">
                        <ImageIcon className="mb-1.5 h-8 w-8 opacity-45" />
                        <span className="text-xs">{product.code}</span>
                      </div>
                    )}
                  </button>

                  {/* Product Summary Body */}
                  <div className="flex flex-1 flex-col p-4">
                    <button
                      type="button"
                      onClick={() => setDetailProduct(product)}
                      className="text-start focus:outline-none"
                    >
                      <h3 className="font-display text-lg font-bold leading-snug text-[#0B1F16] hover:text-[#115E3B] dark:text-[#F2F9F5] dark:hover:text-[#34D399]">
                        {product.name}
                      </h3>
                    </button>

                    {product.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                        {product.description}
                      </p>
                    )}

                    {/* Clean unboxed metadata separators */}
                    <div className="tabular-nums mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#335947] dark:text-[#9EC0AE]">
                      <span>
                        {formatNumber(product.lengthCm, lang)} × {formatNumber(product.widthCm, lang)} ×{' '}
                        {formatNumber(product.heightCm, lang)} {t.cmUnit}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {formatNumber(product.piecesCount, lang)} {t.piecesUnit}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          product.quantity <= 0
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : undefined
                        }
                      >
                        {product.quantity <= 0
                          ? t.digitalStatusSold
                          : `${t.quantityLabel.replace(/^5\.\s*/, '')} : ${formatNumber(product.quantity, lang)}`}
                      </span>
                      {product.category && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{product.category}</span>
                        </>
                      )}
                      {product.color && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{product.color}</span>
                        </>
                      )}
                      {product.warehouseName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{product.warehouseName}</span>
                        </>
                      )}
                      {product.supplier && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{product.supplier}</span>
                        </>
                      )}
                    </div>

                    {/* Price row */}
                    <div className="mt-4 flex items-baseline justify-between border-t border-[#DCE7E0] pt-3 dark:border-[#1E3A2D]">
                      <div>
                        <span className="block text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                          {t.sellingPriceLabel.replace(/^8\.\s*/, '')}
                        </span>
                        <span className="tabular-nums text-lg font-bold text-[#115E3B] dark:text-[#34D399]">
                          {formatCurrency(product.sellingPrice, settings.currency, lang)}
                        </span>
                      </div>

                      {effectivePermissions.canViewPurchasePrices && (
                        <div className="text-end">
                          <span className="block text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                            {t.referencePriceLabel.replace(/^6\.\s*/, '')}
                          </span>
                          <span className="tabular-nums text-xs font-medium text-[#0B1F16] dark:text-[#D1E7DA]">
                            {formatCurrency(product.referencePrice, settings.currency, lang)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Inline Delete Confirm or Action Buttons */}
                    {isDeletingThis ? (
                      <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-2 dark:border-red-900/60 dark:bg-red-950/40">
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="min-h-[38px] flex-1 rounded-lg bg-white text-xs font-semibold text-[#0B1F16] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(product.id)}
                          className="min-h-[38px] flex-1 rounded-lg bg-red-600 text-xs font-semibold text-white"
                        >
                          {t.delete}
                        </button>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailProduct(product)}
                          className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-[#ECF7F1] px-2 text-xs font-semibold text-[#115E3B] hover:bg-[#DCF0E4] dark:bg-[#132B20] dark:text-[#34D399]"
                          title={t.viewDetails}
                        >
                          <span className="truncate">{t.viewDetails.split(' ')[0]}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setQrCodeProduct(product)}
                          aria-label={t.qrLabelButton}
                          title={t.qrLabelButton}
                          className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[#DCE7E0] text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:text-[#34D399] dark:hover:bg-[#162E23]"
                        >
                          <QrCode className="h-4 w-4" />
                        </button>

                        {effectivePermissions.canManageProducts && (
                          <button
                            type="button"
                            onClick={() => {
                              const raw = products.find((p) => p.id === product.id) || product;
                              setEditingProduct(raw);
                              setFormOpen(true);
                            }}
                            aria-label={t.edit}
                            title={t.edit}
                            className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[#DCE7E0] text-[#0B1F16] hover:bg-[#F7FAF8] dark:border-[#1E3A2D] dark:text-[#F2F9F5] dark:hover:bg-[#162E23]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setShareProduct(product)}
                          aria-label={t.share}
                          title={t.share}
                          className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[#DCE7E0] text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:text-[#34D399] dark:hover:bg-[#162E23]"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>

                        {effectivePermissions.canDeleteRecords && (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(product.id)}
                            aria-label={t.delete}
                            title={t.delete}
                            className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl border border-[#DCE7E0] text-red-600 hover:bg-red-50 dark:border-[#1E3A2D] dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
          </>
        )}
          </>
        )}
      </main>

      {/* Mobile Sticky Bottom Action Bar (Thumb Zone) */}
      {activeTab !== 'home' && (
      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="pb-safe fixed bottom-0 left-0 right-0 z-30 border-t border-[#DCE7E0] bg-white/95 px-4 pt-2.5 backdrop-blur-md sm:hidden dark:border-[#1E3A2D] dark:bg-[#0A1812]/95"
      >
        {activeTab === 'customers' ? (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleExportCustomersExcel()}
              disabled={exportingCustomers || customerSummary.totalCustomers === 0}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-4 text-xs font-semibold text-[#115E3B] disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#102119] dark:text-[#34D399]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{t.exportExcel}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingCustomer(null);
                setCustomerFormOpen(true);
              }}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-4 text-sm font-semibold text-white whitespace-nowrap dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              <UserPlus className="h-4 w-4" />
              <span>{t.addCustomer}</span>
            </button>
          </div>
        ) : activeTab === 'suppliers' ? (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleExportSuppliersExcel()}
              disabled={exportingSuppliers || supplierSummary.totalSuppliers === 0}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-4 text-xs font-semibold text-[#115E3B] disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#102119] dark:text-[#34D399]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{t.exportExcel}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingSupplier(null);
                setSupplierFormOpen(true);
              }}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-4 text-sm font-semibold text-white whitespace-nowrap dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              <Truck className="h-4 w-4" />
              <span>{t.newSupplierButton}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            {effectivePermissions.canManageProducts && (
              <button
                type="button"
                onClick={() => setImportExcelOpen(true)}
                aria-label={t.importExcelButton}
                title={t.importExcelButton}
                className="flex min-h-[46px] items-center justify-center gap-1 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-2.5 text-xs font-semibold text-[#115E3B] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#102119] dark:text-[#34D399]"
              >
                <Download className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleExportExcel()}
              disabled={exporting}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-2.5 text-xs font-semibold text-[#115E3B] disabled:opacity-60 whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#102119] dark:text-[#34D399]"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>{t.exportExcel}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQrScannerLockedCustomer(null);
                setQrScannerInitialMode('view');
                setQrScannerClientOnly(false);
                setQrScannerOpen(true);
              }}
              aria-label={t.qrScanButtonLabel}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-[#115E3B]/35 bg-[#ECF7F1] px-2.5 text-xs font-bold text-[#115E3B] whitespace-nowrap shrink-0 dark:border-[#10B981]/40 dark:bg-[#132B20] dark:text-[#34D399]"
            >
              <QrCode className="h-4 w-4" />
              <span>QR</span>
            </button>

            {effectivePermissions.canManageProducts && (
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setFormOpen(true);
                }}
                className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#115E3B] px-3 text-sm font-semibold text-white whitespace-nowrap dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <Plus className="h-4 w-4" />
                <span>{t.addProduct}</span>
              </button>
            )}
          </div>
        )}
      </div>
      )}

      {/* Modals */}
      <ProductFormModal
        isOpen={formOpen}
        lang={lang}
        currency={settings.currency}
        editingProduct={editingProduct}
        warehouses={localizedWarehouses}
        suppliers={suppliers}
        existingCategories={availableCategories}
        existingColors={availableColors}
        onClose={() => {
          setFormOpen(false);
          setEditingProduct(null);
        }}
        onSubmit={handleSaveProduct}
      />

      <ProductDetailSheet
        product={activeDetailProduct}
        lang={lang}
        currency={settings.currency}
        shipments={shipments}
        shopSettings={settings}
        canManageShipments={effectivePermissions.canManageShipments}
        canManageProducts={effectivePermissions.canManageProducts}
        canDeleteRecords={effectivePermissions.canDeleteRecords}
        canViewPurchasePrices={effectivePermissions.canViewPurchasePrices}
        onClose={() => setDetailProduct(null)}
        onEdit={(prod) => {
          const raw = products.find((p) => p.id === prod.id) || prod;
          setEditingProduct(raw);
          setFormOpen(true);
        }}
        onDelete={handleDeleteProduct}
        onShare={(prod) => setShareProduct(prod)}
        onOpenQrLabel={(prod) => setQrCodeProduct(prod)}
        onOpenDigitalFile={(prod) => void openDigitalFileForProduct(prod.id, 'management')}
        onShipProduct={(prod) => openShipmentModal({ linkType: 'product', product: prod })}
        onPrintProductReport={(prod) =>
          openReportsHub({
            reportType: 'product_single',
            productId: prod.id,
          })
        }
      />

      <ShareModal
        product={activeShareProduct}
        lang={lang}
        currency={settings.currency}
        metaStatus={metaStatus}
        facebookHandle={settings.facebookHandle}
        instagramHandle={settings.instagramHandle}
        onRefreshMetaStatus={refreshMetaStatus}
        onSaveHandles={async (next) => {
          await handleSaveSettings({
            ...settings,
            facebookHandle: next.facebookHandle,
            instagramHandle: next.instagramHandle,
          });
        }}
        onNotify={showToast}
        onClose={() => setShareProduct(null)}
      />

      {authInfo && !clientPortalMode && (
        <AuthGateModal
          isOpen={Boolean(
            (authInfo.multiUserActive || authInfo.adminConfigured) && !authInfo.authenticated
          )}
          mode="gate"
          lang={lang}
          onChangeLang={handleChangeLang}
          storeName={settings.storeName}
          authInfo={authInfo}
          onAuthenticated={async (next) => {
            setAuthInfo(next);
            await refreshAllBusinessData();
          }}
          onOpenSettings={() => setLogoModalOpen(true)}
        />
      )}

      {authInfo && !clientPortalMode && (
        <AuthGateModal
          isOpen={userSwitcherOpen}
          mode="switcher"
          lang={lang}
          onChangeLang={handleChangeLang}
          storeName={settings.storeName}
          authInfo={authInfo}
          onAuthenticated={async (next) => {
            setAuthInfo(next);
            setUserSwitcherOpen(false);
            await refreshAllBusinessData();
          }}
          onOpenSettings={() => {
            setUserSwitcherOpen(false);
            setLogoModalOpen(true);
          }}
          onClose={() => setUserSwitcherOpen(false)}
        />
      )}

      {authInfo?.license && !clientPortalMode && (
        <LicenseGateModal
          isOpen={
            Boolean(
              authInfo.license.enforcementActive &&
                (authInfo.license.status === 'expired' || authInfo.license.status === 'suspended')
            ) || licenseModalOpen
          }
          locked={Boolean(
            authInfo.license.enforcementActive &&
              (authInfo.license.status === 'expired' || authInfo.license.status === 'suspended')
          )}
          lang={lang}
          storeName={settings.storeName}
          authInfo={authInfo}
          onUpdated={async (next) => {
            setAuthInfo(next);
            await refreshAllBusinessData();
          }}
          onClose={() => setLicenseModalOpen(false)}
        />
      )}

      <LogoModal
        isOpen={logoModalOpen}
        lang={lang}
        isDark={isDark}
        customLogo={settings.customLogo}
        storeName={settings.storeName}
        currency={settings.currency}
        facebookHandle={settings.facebookHandle}
        instagramHandle={settings.instagramHandle}
        whatsappPhone={settings.whatsappPhone}
        companyAddress={settings.companyAddress}
        companyMobile={settings.companyMobile}
        companyPhone={settings.companyPhone}
        companyWebsite={settings.companyWebsite}
        companyRc={settings.companyRc}
        companyIce={settings.companyIce}
        companyIf={settings.companyIf}
        companyCnss={settings.companyCnss}
        printerMode={settings.printerMode}
        printerPaper={settings.printerPaper}
        printerName={settings.printerName}
        printerLinked={settings.printerLinked}
        savedPrinters={settings.savedPrinters || []}
        activePrinterId={settings.activePrinterId || ''}
        publicAppUrl={settings.publicAppUrl}
        autoBackupEnabled={settings.autoBackupEnabled !== false}
        autoBackupTime={settings.autoBackupTime || '23:00'}
        lastAutoBackupAt={settings.lastAutoBackupAt || ''}
        tpeProvider={settings.tpeProvider || 'manual_tpe'}
        tpeReaderId={settings.tpeReaderId || ''}
        tpeReaderLabel={settings.tpeReaderLabel || ''}
        tpeCurrency={settings.tpeCurrency || 'EUR'}
        tpeSerialBaudRate={settings.tpeSerialBaudRate || 9600}
        metaStatus={metaStatus}
        authInfo={authInfo || undefined}
        warehouses={localizedWarehouses}
        onRefreshAuth={async () => {
          await refreshAuthStatus();
          await refreshAllBusinessData();
        }}
        onRefreshMetaStatus={refreshMetaStatus}
        onNotify={showToast}
        onOpenGuide={() => setGuideOpen(true)}
        onChangeLang={handleChangeLang}
        onToggleLanguage={() =>
          handleChangeLang(
            lang === 'fr' ? 'en' : lang === 'en' ? 'es' : lang === 'es' ? 'ar' : 'fr'
          )
        }
        onToggleTheme={() => setIsDark((d) => !d)}
        exportingBackupZip={exportingBackupZip}
        restoringBackupZip={restoringBackupZip}
        onDownloadBackupZip={() => handleDownloadBackupZip(false)}
        onRestoreBackupZip={handleRestoreBackupZip}
        onMergeBackupZip={handleMergeBackupZip}
        onOpenSyncModal={() => setSyncModalOpen(true)}
        onOpenLicenseModal={() => setLicenseModalOpen(true)}
        onOpenUpdateModal={(info) => {
          setAppUpdateInfo(info);
          setUpdateModalOpen(true);
        }}
        onClose={() => setLogoModalOpen(false)}
        onSave={handleSaveSettings}
      />

      <SyncCenterModal
        isOpen={syncModalOpen}
        lang={lang}
        syncConfig={syncConfig}
        syncing={syncing}
        lastError={syncError}
        onClose={() => setSyncModalOpen(false)}
        onUpdateConfig={(next) => {
          setSyncConfig(next);
          setSyncError('');
        }}
        onSyncNow={(overrideCfg) => handleSyncNow(overrideCfg, true)}
        onExportZip={() => handleDownloadBackupZip(false)}
        onMergeZipFile={handleMergeBackupZip}
        onNotify={(msg) => showToast(msg)}
      />

      <AppUpdateModal
        isOpen={updateModalOpen}
        lang={lang}
        updateInfo={appUpdateInfo}
        applyingPwa={applyingPwaUpdate}
        onApplyPwaUpdate={async () => {
          setApplyingPwaUpdate(true);
          try {
            await applyPwaUpdateNow();
          } finally {
            setApplyingPwaUpdate(false);
          }
        }}
        onDismiss={() => {
          if (appUpdateInfo) {
            dismissUpdateVersionForSession(appUpdateInfo.remoteVersion || 'pwa');
          }
          setUpdateModalOpen(false);
        }}
      />

      <OfflineIndicator lang={lang} />

      <InitialSetupModal
        isOpen={setupOpen}
        lang={lang}
        onChangeLang={handleChangeLang}
        settings={settings}
        metaStatus={metaStatus}
        onRefreshMetaStatus={refreshMetaStatus}
        onSaveSettings={(next) =>
          handleSaveSettings({
            whatsappPhone: settings.whatsappPhone,
            ...next,
          })
        }
        onNotify={showToast}
        onOpenGuide={() => setGuideOpen(true)}
        onClose={() => setSetupOpen(false)}
      />

      <GuideModal
        isOpen={guideOpen}
        lang={lang}
        onClose={() => setGuideOpen(false)}
        onQuickAction={(action) => {
          setSetupOpen(false);
          if (action === 'add-product') {
            setActiveTab('inventory');
            setEditingProduct(null);
            setFormOpen(true);
          } else if (action === 'open-settings') {
            setLogoModalOpen(true);
          } else if (action === 'open-calculator') {
            setCalculatorOpen(true);
          } else if (action === 'open-qr-scanner') {
            setQrScannerLockedCustomer(null);
            setQrScannerInitialMode('view');
            setQrScannerClientOnly(false);
            setQrScannerOpen(true);
          } else if (action === 'open-caisse') {
            setPosModalInitialView('caisse');
            setPosModalOpen(true);
          } else if (action === 'open-reports') {
            openReportsHub({ reportType: 'inventory' });
          }
        }}
      />

      <CustomerFormModal
        isOpen={customerFormOpen}
        lang={lang}
        editingCustomer={editingCustomer}
        onClose={() => {
          setCustomerFormOpen(false);
          setEditingCustomer(null);
        }}
        onSubmit={handleSaveCustomer}
      />

      <CustomerDetailModal
        customer={detailCustomer}
        lang={lang}
        currency={settings.currency}
        products={localizedProducts}
        shipments={shipments}
        invoices={posInvoices}
        shopSettings={settings}
        canManageShipments={effectivePermissions.canManageShipments}
        initialAddPurchase={detailStartAddPurchase}
        initialTab={detailInitialTab}
        onClose={() => {
          setDetailCustomer(null);
          setDetailStartAddPurchase(false);
          setDetailInitialTab('purchases');
        }}
        onEditProfile={(cust) => {
          setEditingCustomer(cust);
          setCustomerFormOpen(true);
        }}
        onExportCustomerExcel={(cust) => void handleExportCustomersExcel(cust)}
        onSavePurchase={handleSavePurchase}
        onCreateMultiSale={handleRecordPosSale}
        onPrintInvoice={handlePrintInvoice}
        onDeletePurchase={handleDeletePurchase}
        onSaveGalleryImages={handleSaveGalleryImages}
        onDeleteGalleryImage={handleDeleteGalleryImage}
        onOpenQrSellForCustomer={(cust) => {
          setQrScannerLockedCustomer(cust);
          setQrScannerInitialMode('sell');
          setQrScannerClientOnly(false);
          setQrScannerOpen(true);
        }}
        onShipInvoice={(inv) => openShipmentModal({ linkType: 'bl', invoice: inv })}
        onOpenShipments={() => openShipmentModal(null)}
      />

      <SupplierFormModal
        isOpen={supplierFormOpen}
        lang={lang}
        editingSupplier={editingSupplier}
        onClose={() => {
          setSupplierFormOpen(false);
          setEditingSupplier(null);
        }}
        onSubmit={handleSaveSupplier}
      />

      <SupplierDetailModal
        supplier={detailSupplier}
        lang={lang}
        currency={settings.currency}
        storeName={settings.storeName}
        products={localizedProducts}
        warehouses={localizedWarehouses}
        initialAddPurchase={detailSupStartAdd}
        initialTab={detailSupInitialTab}
        onClose={() => {
          setDetailSupplier(null);
          setDetailSupStartAdd(false);
          setDetailSupInitialTab('purchases');
        }}
        onEditProfile={(sup) => {
          setEditingSupplier(sup);
          setSupplierFormOpen(true);
        }}
        onExportSupplierExcel={(sup) => void handleExportSuppliersExcel(sup)}
        onSavePurchase={handleSaveSupplierPurchase}
        onDeletePurchase={handleDeleteSupplierPurchase}
        onSaveGalleryImages={handleSaveSupplierGalleryImages}
        onDeleteGalleryImage={handleDeleteSupplierGalleryImage}
      />

      <WarehousesModal
        isOpen={warehousesModalOpen}
        lang={lang}
        currency={settings.currency}
        warehouses={localizedWarehouses}
        products={localizedProducts}
        onClose={() => setWarehousesModalOpen(false)}
        onSaveWarehouse={handleSaveWarehouse}
        onDeleteWarehouse={handleDeleteWarehouse}
        onPrintWarehouseReport={(whId) =>
          openReportsHub({
            reportType: 'warehouses',
            warehouseId: whId,
          })
        }
      />

      <ReportsPrintModal
        isOpen={reportsModalOpen}
        lang={lang}
        currency={settings.currency}
        storeName={settings.storeName || ''}
        shopSettings={settings}
        initialFilters={reportsInitialFilters}
        products={localizedProducts}
        warehouses={localizedWarehouses}
        customers={customers}
        suppliers={suppliers}
        invoices={posInvoices}
        shipments={shipments}
        onClose={() => setReportsModalOpen(false)}
        onMarkInvoicePrinted={handleMarkInvoicePrinted}
        onNotify={showToast}
      />

      <CalculatorModal
        isOpen={calculatorOpen}
        lang={lang}
        currency={settings.currency}
        onClose={() => setCalculatorOpen(false)}
      />

      <QrScannerModal
        isOpen={qrScannerOpen}
        lang={lang}
        currency={settings.currency}
        storeName={settings.storeName || qrSnapshotExtras.storeName || ''}
        shopSettings={settings}
        initialMode={qrScannerInitialMode}
        clientOnly={qrScannerClientOnly}
        customers={customers}
        lockedCustomer={qrScannerLockedCustomer}
        onClose={() => {
          qrPosPickHandlerRef.current = null;
          setQrScannerOpen(false);
          setQrScannerLockedCustomer(null);
          setQrScannerInitialMode('view');
          setQrScannerClientOnly(false);
        }}
        onLookupQr={lookupProductByQrApi}
        onExecuteQrSale={handleExecuteQrSale}
        onPickProductForPos={(digitalFile) => {
          qrPosPickHandlerRef.current?.(localizeProduct(digitalFile.product, lang));
        }}
        onPrintInvoice={handlePrintInvoice}
        canManageShipments={effectivePermissions.canManageShipments}
        onShipInvoice={(inv) => openShipmentModal({ linkType: 'bl', invoice: inv })}
        onOpenDigitalFile={(file, view) => {
          qrPosPickHandlerRef.current = null;
          const keepClientLock = qrScannerClientOnly;
          setQrScannerOpen(false);
          setQrScannerClientOnly(false);
          setDigitalFileLockedClient(keepClientLock);
          setDigitalFileView(keepClientLock ? 'client' : view);
          setDigitalFileData(file);
        }}
      />

      <ImportProductsExcelModal
        isOpen={importExcelOpen}
        lang={lang}
        currency={settings.currency}
        onClose={() => setImportExcelOpen(false)}
        onImport={handleImportProductsExcel}
      />

      <QrCodeDisplayModal
        product={activeQrCodeProduct}
        lang={lang}
        currency={settings.currency}
        storeName={settings.storeName}
        whatsappPhone={settings.whatsappPhone}
        publicAppUrl={settings.publicAppUrl}
        printerMode={settings.printerMode}
        printerPaper={settings.printerPaper}
        printerName={settings.printerName}
        printerLinked={settings.printerLinked}
        onSavePrinterSettings={async (next) => {
          await handleSaveSettings({
            ...settings,
            ...next,
          });
        }}
        onClose={() => setQrCodeProduct(null)}
        onOpenDigitalFile={(prod) => {
          setQrCodeProduct(null);
          void openDigitalFileForProduct(prod.id, 'management');
        }}
        onNotify={showToast}
      />

      <ProductDigitalFileModal
        digitalFile={digitalFileData}
        initialView={digitalFileView}
        lockedToClient={digitalFileLockedClient}
        lang={lang}
        currency={settings.currency}
        storeName={settings.storeName || qrSnapshotExtras.storeName || ''}
        whatsappPhone={settings.whatsappPhone || qrSnapshotExtras.whatsappPhone || ''}
        publicAppUrl={settings.publicAppUrl}
        shopSettings={settings}
        customers={customers}
        onClose={() => {
          setDigitalFileData(null);
          setDigitalFileLockedClient(false);
        }}
        onEditProduct={(prod) => {
          const raw = products.find((p) => p.id === prod.id) || prod;
          setDigitalFileData(null);
          setDigitalFileLockedClient(false);
          setEditingProduct(raw);
          setFormOpen(true);
        }}
        onRecordSale={handleRecordPosSale}
        onCancelInvoice={handleCancelPosInvoice}
        onPrintInvoice={handlePrintInvoice}
        onPrintProductReport={(prod) =>
          openReportsHub({
            reportType: 'product_single',
            productId: prod.id,
          })
        }
        onOpenClientQrScanner={() => {
          setDigitalFileData(null);
          setQrScannerLockedCustomer(null);
          setQrScannerInitialMode('view');
          setQrScannerClientOnly(true);
          setQrScannerOpen(true);
        }}
        onNotify={showToast}
        shipments={shipments}
        canManageShipments={effectivePermissions.canManageShipments}
        onShipProduct={(prod) => {
          setDigitalFileData(null);
          setDigitalFileLockedClient(false);
          openShipmentModal({ linkType: 'product', product: prod });
        }}
      />

      <PosSalesModal
        isOpen={posModalOpen}
        initialView={posModalInitialView}
        lang={lang}
        currency={settings.currency}
        storeName={settings.storeName}
        shopSettings={settings}
        products={localizedProducts}
        customers={customers}
        warehouses={localizedWarehouses}
        invoices={posInvoices}
        summary={posSummary}
        permissions={effectivePermissions}
        onClose={() => setPosModalOpen(false)}
        onCreateSale={handleRecordPosSale}
        onCancelInvoice={handleCancelPosInvoice}
        onUpdateBlSequence={handleUpdateBlSequence}
        onCreateCustomer={handleCreateCustomerForPos}
        onPickProductViaQr={(onSelect) => {
          qrPosPickHandlerRef.current = onSelect;
          setQrScannerLockedCustomer(null);
          setQrScannerInitialMode('pos_pick');
          setQrScannerClientOnly(false);
          setQrScannerOpen(true);
        }}
        onPrintInvoice={handlePrintInvoice}
        onPrintPosTicket={handlePrintPosTicket}
        onOpenProductDigitalFile={(productId) => {
          setPosModalOpen(false);
          void openDigitalFileForProduct(productId, 'management');
        }}
        onPrintAggregateInvoices={(filters) =>
          openReportsHub({
            reportType: 'invoices_aggregate',
            startDate: filters.startDate,
            endDate: filters.endDate,
            customerId: filters.customerId,
            productId: filters.productId,
            category: filters.category,
          })
        }
        onPrintSalesReport={(filters) =>
          openReportsHub({
            reportType: 'sales',
            startDate: filters.startDate,
            endDate: filters.endDate,
            customerId: filters.customerId,
            productId: filters.productId,
            category: filters.category,
          })
        }
        onNotify={showToast}
        cashVouchers={cashVouchers}
        creditSlips={creditSlips}
        returnSlips={returnSlips}
        onCreateCashVoucher={handleCreateCashVoucher}
        onDeleteCashVoucher={handleDeleteCashVoucher}
        onCreateCreditSlip={handleCreateCreditSlip}
        onDeleteCreditSlip={handleDeleteCreditSlip}
        onCreateReturnSlip={handleCreateReturnSlip}
        onDeleteReturnSlip={handleDeleteReturnSlip}
        shipments={shipments}
        onOpenShipments={() => openShipmentModal(null)}
        onShipInvoice={(inv) => openShipmentModal({ linkType: 'bl', invoice: inv })}
      />

      <ShipmentModal
        isOpen={shipmentModalOpen}
        lang={lang}
        shopSettings={settings}
        products={localizedProducts}
        invoices={posInvoices}
        customers={customers}
        shipments={shipments}
        canManageShipments={effectivePermissions.canManageShipments}
        canDeleteRecords={effectivePermissions.canDeleteRecords}
        initialLinkContext={shipmentInitialContext}
        onClose={() => {
          setShipmentModalOpen(false);
          setShipmentInitialContext(null);
        }}
        onCreateShipment={handleCreateShipment}
        onUpdateShipment={handleUpdateShipment}
        onDeleteShipment={handleDeleteShipment}
        onNotify={showToast}
      />

      <ExitSlipModal
        isOpen={exitSlipsModalOpen}
        lang={lang}
        shopSettings={settings}
        exitSlips={exitSlips}
        products={localizedProducts}
        warehouses={localizedWarehouses}
        permissions={effectivePermissions}
        onClose={() => setExitSlipsModalOpen(false)}
        onCreateExitSlip={handleCreateExitSlip}
        onDeleteExitSlip={handleDeleteExitSlip}
        onNotify={showToast}
      />

      <PaymentPortfolioModal
        isOpen={portfolioModalOpen}
        lang={lang}
        currency={settings.currency}
        storeName={settings.storeName}
        instruments={paymentInstruments}
        summary={portfolioSummary}
        customers={customers}
        suppliers={suppliers}
        initialStatusFilter={portfolioInitialStatusFilter}
        focusedInstrumentId={portfolioFocusedId}
        canDelete={effectivePermissions.canDeleteRecords}
        onClose={() => {
          setPortfolioModalOpen(false);
          setPortfolioFocusedId(null);
        }}
        onCreate={handleCreatePaymentInstrument}
        onUpdate={handleUpdatePaymentInstrument}
        onDelete={handleDeletePaymentInstrument}
        onNotify={showToast}
      />

      {/* Global Confirmation & Credit Alert Toast */}
      {toastMessage && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          role={toastTone === 'warning' ? 'alert' : 'status'}
          aria-live={toastTone === 'warning' ? 'assertive' : 'polite'}
          className={`fixed bottom-20 left-1/2 z-[90] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xl sm:bottom-6 ${
            toastTone === 'warning'
              ? 'border-amber-400 bg-amber-600 text-white dark:border-amber-500/60 dark:bg-amber-600 dark:text-white'
              : 'border-[#10B981]/40 bg-[#115E3B] text-white dark:border-[#34D399]/40 dark:bg-[#10B981] dark:text-[#052E1C]'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {toastTone === 'warning' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span className="leading-snug">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage('')}
            aria-label={t.close}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-white/15 dark:hover:bg-black/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
