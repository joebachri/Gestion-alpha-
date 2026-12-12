import JSZip from 'jszip';
import type {
  AppFullBackupManifest,
  AppFullBackupPayload,
  AppUserBackupRecord,
  BackupAdminSecurity,
  Branch,
  CashVoucher,
  CreditSlip,
  Customer,
  EntrySlip,
  ExitSlip,
  InventoryAdjustment,
  PaymentInstrument,
  PosInvoice,
  Product,
  ProductHistoryEvent,
  PurchaseOrder,
  ReturnSlip,
  SalesQuote,
  Shipment,
  ShopSettings,
  Supplier,
  Warehouse,
} from '../types';

export const BACKUP_FORMAT_ID = 'gestion-antiquites-full-backup' as const;
export const BACKUP_FORMAT_VERSION = 1;

export function normalizeBackupTime(raw?: string): string {
  const trimmed = (raw || '').trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (!match) return '23:00';
  const hh = Number.parseInt(match[1], 10);
  const mm = Number.parseInt(match[2], 10);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return '23:00';
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function buildBackupFilename(date = new Date(), prefix = 'sauvegarde-gestion-antiquites'): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${prefix}-${yyyy}-${mm}-${dd}_${hh}-${min}.zip`;
}

export function createBackupManifest(
  data: Omit<AppFullBackupPayload, 'manifest'>,
  exportedAt = new Date().toISOString()
): AppFullBackupManifest {
  const customerPurchasesCount = data.customers.reduce(
    (sum, c) => sum + (Array.isArray(c.purchases) ? c.purchases.length : 0),
    0
  );
  const customerCreditTxCount = data.customers.reduce(
    (sum, c) => sum + (Array.isArray(c.creditTransactions) ? c.creditTransactions.length : 0),
    0
  );
  const supplierPurchasesCount = data.suppliers.reduce(
    (sum, s) => sum + (Array.isArray(s.purchases) ? s.purchases.length : 0),
    0
  );

  return {
    format: BACKUP_FORMAT_ID,
    version: BACKUP_FORMAT_VERSION,
    exportedAt,
    appName: data.settings.storeName?.trim() || 'Gestion Antiquités',
    counts: {
      products: data.products.length,
      productHistory: data.productHistory.length,
      warehouses: data.warehouses.length,
      suppliers: data.suppliers.length,
      supplierPurchases: supplierPurchasesCount,
      customers: data.customers.length,
      customerPurchases: customerPurchasesCount,
      customerCreditTransactions: customerCreditTxCount,
      salesInvoices: data.salesInvoices.length,
      paymentInstruments: data.paymentInstruments.length,
      inventoryAdjustments: data.inventoryAdjustments.length,
      purchaseOrders: (data.purchaseOrders || []).length,
      entrySlips: (data.entrySlips || []).length,
      exitSlips: (data.exitSlips || []).length,
      cashVouchers: (data.cashVouchers || []).length,
      creditSlips: (data.creditSlips || []).length,
      salesQuotes: (data.salesQuotes || []).length,
      returnSlips: (data.returnSlips || []).length,
      shipments: (data.shipments || []).length,
      branches: (data.branches || []).length,
      users: (data.users || []).length,
    },
  };
}

export function buildBackupZip(payload: AppFullBackupPayload): JSZip {
  const zip = new JSZip();

  zip.file('manifest.json', JSON.stringify(payload.manifest, null, 2));
  zip.file('backup-data.json', JSON.stringify(payload));

  const customerPurchases = payload.customers.flatMap((c) =>
    (c.purchases || []).map((p) => ({
      customerCode: c.code,
      customerName: c.name,
      ...p,
    }))
  );
  const supplierPurchases = payload.suppliers.flatMap((s) =>
    (s.purchases || []).map((p) => ({
      supplierCode: s.code,
      supplierName: s.name,
      ...p,
    }))
  );

  zip.file(
    'data/stocks.json',
    JSON.stringify(
      {
        products: payload.products,
        productHistory: payload.productHistory,
        warehouses: payload.warehouses,
        inventoryAdjustments: payload.inventoryAdjustments,
        entrySlips: payload.entrySlips || [],
        exitSlips: payload.exitSlips || [],
      },
      null,
      2
    )
  );
  zip.file(
    'data/ventes.json',
    JSON.stringify(
      {
        salesInvoices: payload.salesInvoices,
        creditSlips: payload.creditSlips || [],
        salesQuotes: payload.salesQuotes || [],
        returnSlips: payload.returnSlips || [],
        shipments: payload.shipments || [],
      },
      null,
      2
    )
  );
  zip.file(
    'data/achats.json',
    JSON.stringify(
      {
        customerPurchases,
        supplierPurchases,
        purchaseOrders: payload.purchaseOrders || [],
      },
      null,
      2
    )
  );
  zip.file(
    'data/caisse.json',
    JSON.stringify(
      {
        cashVouchers: payload.cashVouchers || [],
      },
      null,
      2
    )
  );
  zip.file('data/clients.json', JSON.stringify({ customers: payload.customers }, null, 2));
  zip.file('data/fournisseurs.json', JSON.stringify({ suppliers: payload.suppliers }, null, 2));
  zip.file(
    'data/portefeuille.json',
    JSON.stringify(
      {
        paymentInstruments: payload.paymentInstruments,
        customerCreditWallets: payload.customers
          .filter(
            (c) =>
              c.creditEnabled ||
              (c.creditLimitMad || 0) > 0 ||
              (c.creditTransactions?.length || 0) > 0 ||
              Boolean(c.collateralCheckNumber)
          )
          .map((c) => ({
            customerId: c.id,
            customerCode: c.code,
            customerName: c.name,
            creditEnabled: Boolean(c.creditEnabled),
            creditLimitMad: c.creditLimitMad || 0,
            creditAlertThresholdPct: c.creditAlertThresholdPct || 80,
            creditConditions: c.creditConditions || '',
            collateralCheckNumber: c.collateralCheckNumber || '',
            collateralBankName: c.collateralBankName || '',
            collateralHolderName: c.collateralHolderName || '',
            collateralAmountMad: c.collateralAmountMad || 0,
            collateralIssueDate: c.collateralIssueDate || '',
            collateralDueDate: c.collateralDueDate || '',
            collateralNotes: c.collateralNotes || '',
            creditTransactions: c.creditTransactions || [],
          })),
      },
      null,
      2
    )
  );
  zip.file(
    'data/administration.json',
    JSON.stringify(
      {
        branches: payload.branches || [],
        users: payload.users || [],
        ...(payload.adminSecurity ? { adminSecurity: payload.adminSecurity } : {}),
      },
      null,
      2
    )
  );
  zip.file(
    'data/parametres.json',
    JSON.stringify(
      {
        settings: payload.settings,
        rawShopSettings: payload.rawShopSettings,
        metaConnections: payload.metaConnections || [],
        uiPreferences: payload.uiPreferences || {},
      },
      null,
      2
    )
  );

  const readmeLines = [
    'Gestion Antiquités — Sauvegarde Complète (ZIP)',
    `Exporté le : ${payload.manifest.exportedAt}`,
    `Boutique : ${payload.manifest.appName}`,
    '',
    'Contenu de la sauvegarde :',
    `- Produits / Stocks : ${payload.manifest.counts.products}`,
    `- Historique produits : ${payload.manifest.counts.productHistory}`,
    `- Entrepôts : ${payload.manifest.counts.warehouses}`,
    `- Succursales : ${payload.manifest.counts.branches ?? 0}`,
    `- Utilisateurs : ${payload.manifest.counts.users ?? 0}`,
    `- Ajustements stock : ${payload.manifest.counts.inventoryAdjustments}`,
    `- Clients : ${payload.manifest.counts.customers} (${payload.manifest.counts.customerPurchases} achats, ${payload.manifest.counts.customerCreditTransactions} opérations crédit)`,
    `- Fournisseurs : ${payload.manifest.counts.suppliers} (${payload.manifest.counts.supplierPurchases} approvisionnements)`,
    `- Factures & Ventes POS (BL) : ${payload.manifest.counts.salesInvoices}`,
    `- Bons de commande (BC) : ${payload.manifest.counts.purchaseOrders ?? 0}`,
    `- Bons d'entrée (BE) : ${payload.manifest.counts.entrySlips ?? 0}`,
    `- Bons de sortie (BS) : ${payload.manifest.counts.exitSlips ?? 0}`,
    `- Bons de caisse (BCSS) : ${payload.manifest.counts.cashVouchers ?? 0}`,
    `- Bons de crédit (BCRT) : ${payload.manifest.counts.creditSlips ?? 0}`,
    `- Devis (D) : ${payload.manifest.counts.salesQuotes ?? 0}`,
    `- Retours / Avoirs : ${payload.manifest.counts.returnSlips ?? 0}`,
    `- Expéditions (EXP) : ${payload.manifest.counts.shipments ?? 0}`,
    `- Portefeuille effets : ${payload.manifest.counts.paymentInstruments}`,
    '',
    'Restauration :',
    'Ouvrez Paramètres -> Sauvegarde & Restauration -> Importer le fichier (.zip) et sélectionnez ce fichier ZIP.',
  ];
  zip.file('README.txt', readmeLines.join('\n'));

  return zip;
}

export async function generateBackupZipUint8Array(
  payload: AppFullBackupPayload
): Promise<Uint8Array> {
  const zip = buildBackupZip(payload);
  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function generateBackupZipBlob(payload: AppFullBackupPayload): Promise<Blob> {
  const zip = buildBackupZip(payload);
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/zip',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeParsedBackupValue(input: unknown): unknown {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeParsedBackupValue(item));
  }
  if (typeof input === 'object') {
    const src = input as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(src)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = sanitizeParsedBackupValue(src[key]);
    }
    return clean;
  }
  return input;
}

const MAX_BACKUP_ZIP_ENTRIES = 100;
const MAX_BACKUP_JSON_TEXT_BYTES = 180 * 1024 * 1024;

async function readSafeBackupJsonEntry(entry: JSZip.JSZipObject): Promise<Record<string, unknown>> {
  const rawText = await entry.async('string');
  const text = rawText.replace(/^\uFEFF/, '');
  if (text.length > MAX_BACKUP_JSON_TEXT_BYTES) {
    throw new Error('INVALID_BACKUP_ARCHIVE');
  }
  const parsed = sanitizeParsedBackupValue(JSON.parse(text));
  return isObjectRecord(parsed) ? parsed : {};
}

export async function parseBackupZip(
  input: ArrayBuffer | Uint8Array
): Promise<AppFullBackupPayload> {
  if (input.byteLength > 260 * 1024 * 1024) {
    throw new Error('INVALID_BACKUP_ARCHIVE');
  }
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(input);
  } catch {
    throw new Error('INVALID_BACKUP_ARCHIVE');
  }

  if (Object.keys(zip.files).length > MAX_BACKUP_ZIP_ENTRIES) {
    throw new Error('INVALID_BACKUP_ARCHIVE');
  }

  const canonicalEntry = zip.file('backup-data.json');
  let rawData: unknown = null;

  if (canonicalEntry) {
    try {
      const rawText = await canonicalEntry.async('string');
      const text = rawText.replace(/^\uFEFF/, '');
      if (text.length > MAX_BACKUP_JSON_TEXT_BYTES) {
        throw new Error('INVALID_BACKUP_ARCHIVE');
      }
      rawData = sanitizeParsedBackupValue(JSON.parse(text));
    } catch {
      throw new Error('INVALID_BACKUP_ARCHIVE');
    }
  } else {
    // Fallback reconstruction from categorized files if backup-data.json was omitted
      const stocksEntry = zip.file('data/stocks.json');
      const ventesEntry = zip.file('data/ventes.json');
      const achatsEntry = zip.file('data/achats.json');
      const caisseEntry = zip.file('data/caisse.json');
      const clientsEntry = zip.file('data/clients.json');
      const fournisseursEntry = zip.file('data/fournisseurs.json');
      const portefeuilleEntry = zip.file('data/portefeuille.json');
      const parametresEntry = zip.file('data/parametres.json');
      const administrationEntry = zip.file('data/administration.json');
      const manifestEntry = zip.file('manifest.json');
      if (!stocksEntry && !clientsEntry && !ventesEntry) {
        throw new Error('INVALID_BACKUP_ARCHIVE');
      }
      try {
        const stocks = stocksEntry ? await readSafeBackupJsonEntry(stocksEntry) : {};
        const ventes = ventesEntry ? await readSafeBackupJsonEntry(ventesEntry) : {};
        const achats = achatsEntry ? await readSafeBackupJsonEntry(achatsEntry) : {};
        const caisse = caisseEntry ? await readSafeBackupJsonEntry(caisseEntry) : {};
        const clients = clientsEntry ? await readSafeBackupJsonEntry(clientsEntry) : {};
        const fournisseurs = fournisseursEntry
          ? await readSafeBackupJsonEntry(fournisseursEntry)
          : {};
        const portefeuille = portefeuilleEntry
          ? await readSafeBackupJsonEntry(portefeuilleEntry)
          : {};
        const parametres = parametresEntry ? await readSafeBackupJsonEntry(parametresEntry) : {};
        const administration = administrationEntry
          ? await readSafeBackupJsonEntry(administrationEntry)
          : {};
        const manifest = manifestEntry ? await readSafeBackupJsonEntry(manifestEntry) : undefined;
        rawData = {
          manifest,
          products: stocks.products || [],
          productHistory: stocks.productHistory || [],
          warehouses: stocks.warehouses || [],
          inventoryAdjustments: stocks.inventoryAdjustments || [],
          entrySlips: stocks.entrySlips || [],
          exitSlips: stocks.exitSlips || [],
          salesInvoices: ventes.salesInvoices || [],
          creditSlips: ventes.creditSlips || [],
          salesQuotes: ventes.salesQuotes || [],
          returnSlips: ventes.returnSlips || [],
          shipments: ventes.shipments || [],
          purchaseOrders: achats.purchaseOrders || [],
          cashVouchers: caisse.cashVouchers || [],
          customers: clients.customers || [],
          suppliers: fournisseurs.suppliers || [],
          paymentInstruments: portefeuille.paymentInstruments || [],
          branches: administration.branches || [],
          users: administration.users || [],
          adminSecurity: administration.adminSecurity,
          settings: parametres.settings || { customLogo: '', currency: 'MAD' },
          rawShopSettings: parametres.rawShopSettings || [],
          metaConnections: parametres.metaConnections || [],
          uiPreferences: parametres.uiPreferences,
        };
      } catch {
        throw new Error('INVALID_BACKUP_ARCHIVE');
      }
    }

  if (!isObjectRecord(rawData)) {
    throw new Error('INVALID_BACKUP_ARCHIVE');
  }

  const manifestObj = isObjectRecord(rawData.manifest) ? rawData.manifest : null;
  if (manifestObj && manifestObj.format && manifestObj.format !== BACKUP_FORMAT_ID) {
    throw new Error('INVALID_BACKUP_ARCHIVE');
  }

  if (!Array.isArray(rawData.products) && !Array.isArray(rawData.customers)) {
    throw new Error('INVALID_BACKUP_ARCHIVE');
  }

  const products = (Array.isArray(rawData.products) ? rawData.products : []) as Product[];
  const productHistory = (
    Array.isArray(rawData.productHistory) ? rawData.productHistory : []
  ) as ProductHistoryEvent[];
  const warehouses = (Array.isArray(rawData.warehouses) ? rawData.warehouses : []) as Warehouse[];
  const suppliers = (Array.isArray(rawData.suppliers) ? rawData.suppliers : []) as Supplier[];
  const customers = (Array.isArray(rawData.customers) ? rawData.customers : []) as Customer[];
  const salesInvoices = (
    Array.isArray(rawData.salesInvoices) ? rawData.salesInvoices : []
  ) as PosInvoice[];
  const paymentInstruments = (
    Array.isArray(rawData.paymentInstruments) ? rawData.paymentInstruments : []
  ) as PaymentInstrument[];
  const inventoryAdjustments = (
    Array.isArray(rawData.inventoryAdjustments) ? rawData.inventoryAdjustments : []
  ) as InventoryAdjustment[];
  const purchaseOrders = (
    Array.isArray(rawData.purchaseOrders) ? rawData.purchaseOrders : []
  ) as PurchaseOrder[];
  const entrySlips = (
    Array.isArray(rawData.entrySlips) ? rawData.entrySlips : []
  ) as EntrySlip[];
  const exitSlips = (
    Array.isArray(rawData.exitSlips) ? rawData.exitSlips : []
  ) as ExitSlip[];
  const cashVouchers = (
    Array.isArray(rawData.cashVouchers) ? rawData.cashVouchers : []
  ) as CashVoucher[];
  const creditSlips = (
    Array.isArray(rawData.creditSlips) ? rawData.creditSlips : []
  ) as CreditSlip[];
  const salesQuotes = (
    Array.isArray(rawData.salesQuotes) ? rawData.salesQuotes : []
  ) as SalesQuote[];
  const returnSlips = (
    Array.isArray(rawData.returnSlips) ? rawData.returnSlips : []
  ) as ReturnSlip[];
  const shipments = (
    Array.isArray(rawData.shipments) ? rawData.shipments : []
  ) as Shipment[];
  const branches = (Array.isArray(rawData.branches) ? rawData.branches : []) as Branch[];
  const users = (Array.isArray(rawData.users) ? rawData.users : []) as AppUserBackupRecord[];
  const rawSettingsObj = isObjectRecord(rawData.settings) ? rawData.settings : {};
  const settings: ShopSettings = {
    customLogo: typeof rawSettingsObj.customLogo === 'string' ? rawSettingsObj.customLogo : '',
    storeName: typeof rawSettingsObj.storeName === 'string' ? rawSettingsObj.storeName : '',
    currency:
      typeof rawSettingsObj.currency === 'string' && rawSettingsObj.currency.trim()
        ? rawSettingsObj.currency.trim()
        : 'MAD',
    facebookHandle:
      typeof rawSettingsObj.facebookHandle === 'string' ? rawSettingsObj.facebookHandle : '',
    instagramHandle:
      typeof rawSettingsObj.instagramHandle === 'string' ? rawSettingsObj.instagramHandle : '',
    whatsappPhone:
      typeof rawSettingsObj.whatsappPhone === 'string' ? rawSettingsObj.whatsappPhone : '',
    companyAddress:
      typeof rawSettingsObj.companyAddress === 'string' ? rawSettingsObj.companyAddress : '',
    companyMobile:
      typeof rawSettingsObj.companyMobile === 'string' ? rawSettingsObj.companyMobile : '',
    companyPhone:
      typeof rawSettingsObj.companyPhone === 'string' ? rawSettingsObj.companyPhone : '',
    companyWebsite:
      typeof rawSettingsObj.companyWebsite === 'string' ? rawSettingsObj.companyWebsite : '',
    companyRc: typeof rawSettingsObj.companyRc === 'string' ? rawSettingsObj.companyRc : '',
    companyIce: typeof rawSettingsObj.companyIce === 'string' ? rawSettingsObj.companyIce : '',
    companyIf: typeof rawSettingsObj.companyIf === 'string' ? rawSettingsObj.companyIf : '',
    companyCnss: typeof rawSettingsObj.companyCnss === 'string' ? rawSettingsObj.companyCnss : '',
    printerMode:
      typeof rawSettingsObj.printerMode === 'string'
        ? (rawSettingsObj.printerMode as ShopSettings['printerMode'])
        : 'pdf_system',
    printerPaper:
      typeof rawSettingsObj.printerPaper === 'string'
        ? (rawSettingsObj.printerPaper as ShopSettings['printerPaper'])
        : 'a4',
    printerName: typeof rawSettingsObj.printerName === 'string' ? rawSettingsObj.printerName : '',
    printerLinked: Boolean(rawSettingsObj.printerLinked),
    savedPrinters: Array.isArray(rawSettingsObj.savedPrinters)
      ? (rawSettingsObj.savedPrinters as ShopSettings['savedPrinters'])
      : [],
    activePrinterId:
      typeof rawSettingsObj.activePrinterId === 'string' ? rawSettingsObj.activePrinterId : '',
    publicAppUrl:
      typeof rawSettingsObj.publicAppUrl === 'string' ? rawSettingsObj.publicAppUrl : '',
    autoBackupEnabled: rawSettingsObj.autoBackupEnabled !== false,
    autoBackupTime: normalizeBackupTime(
      typeof rawSettingsObj.autoBackupTime === 'string' ? rawSettingsObj.autoBackupTime : '23:00'
    ),
    lastAutoBackupAt:
      typeof rawSettingsObj.lastAutoBackupAt === 'string' ? rawSettingsObj.lastAutoBackupAt : '',
  };

  const rawShopSettings = Array.isArray(rawData.rawShopSettings)
    ? rawData.rawShopSettings
        .filter((r): r is { key: string; value: string } =>
          Boolean(r && typeof r === 'object' && typeof (r as { key?: unknown }).key === 'string')
        )
        .map((r) => ({ key: String(r.key), value: String(r.value ?? '') }))
    : [];

  const metaConnections = Array.isArray(rawData.metaConnections)
    ? rawData.metaConnections
    : undefined;

  const rawUi = isObjectRecord(rawData.uiPreferences) ? rawData.uiPreferences : undefined;
  const uiPreferences = rawUi
    ? {
        lang:
          rawUi.lang === 'ar'
            ? ('ar' as const)
            : rawUi.lang === 'en'
              ? ('en' as const)
              : rawUi.lang === 'es'
                ? ('es' as const)
                : rawUi.lang === 'fr'
                  ? ('fr' as const)
                  : undefined,
        theme:
          rawUi.theme === 'dark'
            ? ('dark' as const)
            : rawUi.theme === 'light'
            ? ('light' as const)
            : undefined,
      }
    : undefined;

  const rawAdminSec = isObjectRecord(rawData.adminSecurity) ? rawData.adminSecurity : null;
  const adminSecHash =
    rawAdminSec && typeof rawAdminSec.passwordHash === 'string'
      ? rawAdminSec.passwordHash.trim().toLowerCase()
      : '';
  const adminSecSalt =
    rawAdminSec && typeof rawAdminSec.passwordSalt === 'string'
      ? rawAdminSec.passwordSalt.trim().toLowerCase()
      : '';
  const adminSecurity: BackupAdminSecurity | undefined =
    /^[a-f0-9]{64,}$/i.test(adminSecHash) && /^[a-f0-9]{16,}$/i.test(adminSecSalt)
      ? {
          passwordHash: adminSecHash,
          passwordSalt: adminSecSalt,
          recoveryQuestion:
            typeof rawAdminSec?.recoveryQuestion === 'string'
              ? rawAdminSec.recoveryQuestion.trim()
              : '',
          recoveryAnswerHash:
            typeof rawAdminSec?.recoveryAnswerHash === 'string'
              ? rawAdminSec.recoveryAnswerHash.trim().toLowerCase()
              : '',
          recoveryAnswerSalt:
            typeof rawAdminSec?.recoveryAnswerSalt === 'string'
              ? rawAdminSec.recoveryAnswerSalt.trim().toLowerCase()
              : '',
          recoveryKeyHash:
            typeof rawAdminSec?.recoveryKeyHash === 'string'
              ? rawAdminSec.recoveryKeyHash.trim().toLowerCase()
              : '',
          recoveryKeySalt:
            typeof rawAdminSec?.recoveryKeySalt === 'string'
              ? rawAdminSec.recoveryKeySalt.trim().toLowerCase()
              : '',
          updatedAt:
            typeof rawAdminSec?.updatedAt === 'string' ? rawAdminSec.updatedAt : '',
        }
      : undefined;

  const basePayload = {
    products,
    productHistory,
    warehouses,
    suppliers,
    customers,
    salesInvoices,
    paymentInstruments,
    inventoryAdjustments,
    purchaseOrders,
    entrySlips,
    exitSlips,
    cashVouchers,
    creditSlips,
    salesQuotes,
    returnSlips,
    shipments,
    branches,
    users,
    ...(adminSecurity ? { adminSecurity } : {}),
    settings,
    rawShopSettings,
    metaConnections,
    uiPreferences,
  };

  const manifest: AppFullBackupManifest = manifestObj
    ? createBackupManifest(
        basePayload,
        typeof manifestObj.exportedAt === 'string'
          ? manifestObj.exportedAt
          : new Date().toISOString()
      )
    : createBackupManifest(basePayload);

  return {
    manifest,
    ...basePayload,
  };
}
