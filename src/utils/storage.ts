import type {
  AdjustmentType,
  AppFullBackupManifest,
  AppFullBackupPayload,
  AppUser,
  AppUserBackupRecord,
  AppUserPayload,
  AuthSessionInfo,
  BackupAdminSecurity,
  Branch,
  BranchPayload,
  CardTerminalDetails,
  CashVoucher,
  CashVoucherPayload,
  CreditSlip,
  CreditSlipPayload,
  Customer,
  CustomerCategory,
  CustomerCreditTransaction,
  CustomerCreditTransactionPayload,
  CustomerGalleryImage,
  CustomerGalleryPayload,
  CustomerImageSource,
  CustomerPayload,
  CustomerPurchase,
  CustomerPurchasePayload,
  CustomerSummary,
  EntrySlip,
  EntrySlipPayload,
  ExcelImportMode,
  ExcelImportResult,
  ExitSlip,
  ExitSlipPayload,
  InventoryAdjustment,
  InventoryAdjustmentPayload,
  InventorySummary,
  Language,
  LicenseInfo,
  LicensePlanKind,
  LicenseStatusKind,
  PaymentInstrument,
  PaymentInstrumentDirection,
  PaymentInstrumentPartyRole,
  PaymentInstrumentPayload,
  PaymentInstrumentSourceType,
  PaymentInstrumentStatus,
  PaymentInstrumentType,
  PaymentPortfolioSummary,
  PosInvoice,
  PosInvoiceItem,
  PosPaymentSplit,
  PosSaleInstrumentInput,
  PosSalePayload,
  PosSummary,
  Product,
  ProductDigitalFile,
  ProductHistoryEvent,
  ProductHistoryEventType,
  ProductPayload,
  ProductPhoto,
  PurchaseOrder,
  PurchaseOrderPayload,
  PurchasePaymentMethod,
  ReturnSlip,
  ReturnSlipPayload,
  ReturnSlipType,
  SalesQuote,
  SalesQuotePayload,
  SavedPrinterProfile,
  SecurityOverview,
  SecurityPolicy,
  Shipment,
  ShipmentItem,
  ShipmentPayload,
  ShippingCarrier,
  ShippingLinkType,
  ShippingStatus,
  ShopSettings,
  Supplier,
  SupplierCategory,
  SupplierGalleryImage,
  SupplierGalleryPayload,
  SupplierPayload,
  SupplierPurchase,
  SupplierPurchasePayload,
  SupplierSummary,
  SyncDeletionTombstone,
  SyncEntityCollectionKey,
  SyncMergeStats,
  TpeProviderKind,
  UserGender,
  UserPermissions,
  Warehouse,
  WarehousePayload,
} from '../types';
import {
  computeVendorPublicKeyFingerprintWeb,
  getBuiltInLicenseRemoteUrl,
  getBuiltInTrialDays,
  getBuiltInVendorPublicKey,
  getDefaultAppEdition,
  isSafeHttpLicenseUrl,
  normalizeVendorPublicKeyStorageString,
  parseVendorUnlockCode,
  sanitizeEditionLabel,
  verifyVendorLicenseCodeWeb,
  verifyVendorUnlockCodeWeb,
} from './vendorRecoveryCrypto';
import {
  buildBackupFilename,
  createBackupManifest,
  generateBackupZipBlob,
  normalizeBackupTime,
  parseBackupZip,
} from './backup';
import { mergeAppPayloadsBidirectional, normalizeTombstones } from './syncMerge';
import {
  extractSeqFromMonthlyNumber,
  generateMonthlyDocNumber,
  getYYMM,
} from './docNumbers';
import { extractPrefixLetter } from './image';
import { createFullPermissions, normalizeUserPermissions } from './permissions';
import { populateBilingualProductFields } from './productTranslation';
import { deriveScryptHex } from './scrypt';
import { sanitizeCardTerminalDetails, sanitizePaymentTransferDetails } from './paymentDetails';
import lanternImg from '../assets/images/antique_copper_lantern_1794787509666.jpg';
import chestImg from '../assets/images/antique_berber_chest_1794787509355.jpg';
import ceramicImg from '../assets/images/antique_fez_ceramic_1794787509914.jpg';
import teaServiceImg from '../assets/images/antique_silver_tea_service_1794787510384.jpg';

const DB_NAME = 'gestion_antiquites_db';
const DB_VERSION = 8;
const STORE_PRODUCTS = 'products';
const STORE_SETTINGS = 'settings';
const STORE_CUSTOMERS = 'customers';
const STORE_INVOICES = 'sales_invoices';
const STORE_HISTORY = 'product_history';
const STORE_WAREHOUSES = 'warehouses';
const STORE_SUPPLIERS = 'suppliers';
const STORE_ADJUSTMENTS = 'inventory_adjustments';
const STORE_PAYMENT_INSTRUMENTS = 'payment_instruments';
const STORE_PURCHASE_ORDERS = 'purchase_orders';
const STORE_ENTRY_SLIPS = 'entry_slips';
const STORE_EXIT_SLIPS = 'exit_slips';
const STORE_CASH_VOUCHERS = 'cash_vouchers';
const STORE_CREDIT_SLIPS = 'credit_slips';
const STORE_SALES_QUOTES = 'sales_quotes';
const STORE_RETURN_SLIPS = 'return_slips';
const STORE_SHIPMENTS = 'shipments';
const STORE_BRANCHES = 'branches';
const STORE_USERS = 'users';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_PRODUCTS)) {
        db.createObjectStore(STORE_PRODUCTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_CUSTOMERS)) {
        db.createObjectStore(STORE_CUSTOMERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_INVOICES)) {
        db.createObjectStore(STORE_INVOICES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        db.createObjectStore(STORE_HISTORY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_WAREHOUSES)) {
        db.createObjectStore(STORE_WAREHOUSES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SUPPLIERS)) {
        db.createObjectStore(STORE_SUPPLIERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ADJUSTMENTS)) {
        db.createObjectStore(STORE_ADJUSTMENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PAYMENT_INSTRUMENTS)) {
        db.createObjectStore(STORE_PAYMENT_INSTRUMENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PURCHASE_ORDERS)) {
        db.createObjectStore(STORE_PURCHASE_ORDERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_ENTRY_SLIPS)) {
        db.createObjectStore(STORE_ENTRY_SLIPS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_EXIT_SLIPS)) {
        db.createObjectStore(STORE_EXIT_SLIPS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CASH_VOUCHERS)) {
        db.createObjectStore(STORE_CASH_VOUCHERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CREDIT_SLIPS)) {
        db.createObjectStore(STORE_CREDIT_SLIPS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SALES_QUOTES)) {
        db.createObjectStore(STORE_SALES_QUOTES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_RETURN_SLIPS)) {
        db.createObjectStore(STORE_RETURN_SLIPS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SHIPMENTS)) {
        db.createObjectStore(STORE_SHIPMENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BRANCHES)) {
        db.createObjectStore(STORE_BRANCHES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_USERS)) {
        db.createObjectStore(STORE_USERS, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result || []) as T[]);
    req.onerror = () => reject(req.error);
  });
}

function getFromStore<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

const STORE_TO_SYNC_ENTITY: Record<string, SyncEntityCollectionKey | undefined> = {
  [STORE_PRODUCTS]: 'products',
  [STORE_HISTORY]: 'productHistory',
  [STORE_WAREHOUSES]: 'warehouses',
  [STORE_BRANCHES]: 'branches',
  [STORE_USERS]: 'users',
  [STORE_SUPPLIERS]: 'suppliers',
  [STORE_CUSTOMERS]: 'customers',
  [STORE_INVOICES]: 'salesInvoices',
  [STORE_PAYMENT_INSTRUMENTS]: 'paymentInstruments',
  [STORE_ADJUSTMENTS]: 'inventoryAdjustments',
  [STORE_PURCHASE_ORDERS]: 'purchaseOrders',
  [STORE_ENTRY_SLIPS]: 'entrySlips',
  [STORE_EXIT_SLIPS]: 'exitSlips',
  [STORE_CASH_VOUCHERS]: 'cashVouchers',
  [STORE_CREDIT_SLIPS]: 'creditSlips',
  [STORE_SALES_QUOTES]: 'salesQuotes',
  [STORE_RETURN_SLIPS]: 'returnSlips',
  [STORE_SHIPMENTS]: 'shipments',
};

let suppressLocalSyncMutationEvents = false;
const localDataMutatedListeners = new Set<() => void>();

export function subscribeLocalDataMutated(listener: () => void): () => void {
  localDataMutatedListeners.add(listener);
  return () => {
    localDataMutatedListeners.delete(listener);
  };
}

export function emitLocalDataMutated(): void {
  if (suppressLocalSyncMutationEvents) return;
  for (const listener of localDataMutatedListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

async function appendLocalTombstone(
  db: IDBDatabase,
  entity: SyncEntityCollectionKey,
  id: string
): Promise<void> {
  if (!id) return;
  const existingRow = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'sync_tombstones_json'
  );
  let list: SyncDeletionTombstone[] = [];
  if (existingRow?.value) {
    try {
      list = JSON.parse(existingRow.value) as SyncDeletionTombstone[];
    } catch {
      list = [];
    }
  }
  const next = normalizeTombstones([
    ...list,
    { entity, id, deletedAt: new Date().toISOString() },
  ]);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readwrite');
    tx.objectStore(STORE_SETTINGS).put({
      key: 'sync_tombstones_json',
      value: JSON.stringify(next),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function putInStore<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => {
      if (storeName !== STORE_SETTINGS) {
        emitLocalDataMutated();
      } else {
        const key = (value as { key?: unknown })?.key;
        if (
          typeof key === 'string' &&
          !key.startsWith('sync_') &&
          key !== 'lastAutoBackupAt' &&
          key !== 'seeded'
        ) {
          emitLocalDataMutated();
        }
      }
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}

function deleteFromStore(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => {
      const entity = STORE_TO_SYNC_ENTITY[storeName];
      if (entity && !suppressLocalSyncMutationEvents) {
        void appendLocalTombstone(db, entity, key)
          .catch(() => undefined)
          .finally(() => emitLocalDataMutated());
      } else if (storeName !== STORE_SETTINGS) {
        emitLocalDataMutated();
      }
      resolve();
    };
    tx.onerror = () => reject(tx.error);
  });
}

function buildPhotoCode(productCode: string, index: number): string {
  return index === 0 ? productCode : `${productCode}-${index + 1}`;
}

function computeNextCode(products: Product[], name: string, excludeId?: string): string {
  const prefix = extractPrefixLetter(name);
  let maxNum = 0;
  for (const item of products) {
    if (excludeId && item.id === excludeId) continue;
    if (!item.code.startsWith(prefix)) continue;
    const suffix = item.code.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      const n = Number.parseInt(suffix, 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

function computeSummary(products: Product[]): InventorySummary {
  let activeReferences = 0;
  let totalUnits = 0;
  let totalSellingValue = 0;
  let totalReferenceCost = 0;

  for (const item of products) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (qty > 0) activeReferences += 1;
    totalUnits += qty;
    totalSellingValue += qty * (Number(item.sellingPrice) || 0);
    totalReferenceCost += qty * ((Number(item.referencePrice) || 0) + (Number(item.expenses) || 0));
  }

  return {
    totalReferences: activeReferences,
    totalUnits,
    totalSellingValue,
    totalReferenceCost,
  };
}

let localAuthState = {
  authenticated: false,
  userId: '',
  userName: '',
  isAdmin: false,
  adminUnlocked: false,
  branchId: '',
  branchName: '',
};

function getLocalAuditStamp(): {
  createdByUserId?: string;
  createdByUserName?: string;
  branchId?: string;
  branchName?: string;
} {
  if (
    !localAuthState.userId &&
    !localAuthState.userName &&
    !localAuthState.branchId &&
    !localAuthState.branchName
  ) {
    return {};
  }
  return {
    createdByUserId: localAuthState.userId || undefined,
    createdByUserName: localAuthState.userName || undefined,
    branchId: localAuthState.branchId || undefined,
    branchName: localAuthState.branchName || undefined,
  };
}

async function appendHistoryEvent(
  db: IDBDatabase,
  event: Omit<ProductHistoryEvent, 'id'>
): Promise<void> {
  const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  await putInStore<ProductHistoryEvent>(db, STORE_HISTORY, {
    id,
    ...getLocalAuditStamp(),
    ...event,
  });
}

function normalizeProductRecord(p: Product): Product {
  const needsBilingual =
    !p.nameFr ||
    !p.nameEn ||
    !p.nameEs ||
    !p.nameAr ||
    (Boolean(p.description) &&
      (!p.descriptionFr || !p.descriptionEn || !p.descriptionEs || !p.descriptionAr)) ||
    (Boolean(p.category) &&
      (!p.categoryFr || !p.categoryEn || !p.categoryEs || !p.categoryAr)) ||
    (Boolean(p.color) && (!p.colorFr || !p.colorEn || !p.colorEs || !p.colorAr));

  const bilingual = needsBilingual
    ? populateBilingualProductFields({
        name: p.name || '',
        nameFr: p.nameFr || '',
        nameEn: p.nameEn || '',
        nameEs: p.nameEs || '',
        nameAr: p.nameAr || '',
        description: p.description || '',
        descriptionFr: p.descriptionFr || '',
        descriptionEn: p.descriptionEn || '',
        descriptionEs: p.descriptionEs || '',
        descriptionAr: p.descriptionAr || '',
        category: p.category || '',
        categoryFr: p.categoryFr || '',
        categoryEn: p.categoryEn || '',
        categoryEs: p.categoryEs || '',
        categoryAr: p.categoryAr || '',
        color: p.color || '',
        colorFr: p.colorFr || '',
        colorEn: p.colorEn || '',
        colorEs: p.colorEs || '',
        colorAr: p.colorAr || '',
        sellingPrice: p.sellingPrice || 0,
      })
    : p;

  return {
    ...p,
    qrToken: p.qrToken || `GA-QR-${p.code}`,
    nameFr: bilingual.nameFr || p.nameFr || '',
    nameEn: bilingual.nameEn || p.nameEn || '',
    nameEs: bilingual.nameEs || p.nameEs || '',
    nameAr: bilingual.nameAr || p.nameAr || '',
    descriptionFr: bilingual.descriptionFr || p.descriptionFr || '',
    descriptionEn: bilingual.descriptionEn || p.descriptionEn || '',
    descriptionEs: bilingual.descriptionEs || p.descriptionEs || '',
    descriptionAr: bilingual.descriptionAr || p.descriptionAr || '',
    category: p.category || '',
    categoryFr: bilingual.categoryFr || p.categoryFr || '',
    categoryEn: bilingual.categoryEn || p.categoryEn || '',
    categoryEs: bilingual.categoryEs || p.categoryEs || '',
    categoryAr: bilingual.categoryAr || p.categoryAr || '',
    color: p.color || '',
    colorFr: bilingual.colorFr || p.colorFr || '',
    colorEn: bilingual.colorEn || p.colorEn || '',
    colorEs: bilingual.colorEs || p.colorEs || '',
    colorAr: bilingual.colorAr || p.colorAr || '',
    warehouseId: p.warehouseId || '',
    warehouseName: p.warehouseName || '',
    supplierId: p.supplierId || '',
    supplier: p.supplier || '',
  };
}

async function ensureDefaultLocalWarehouse(db: IDBDatabase): Promise<Warehouse> {
  const all = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const def = all.find((w) => w.isDefault) || all[0];
  if (def) return def;
  const now = new Date().toISOString();
  const created: Warehouse = {
    id: crypto.randomUUID ? crypto.randomUUID() : `wh-${Date.now()}`,
    code: 'WH0001',
    name: 'Magasin Principal',
    location: 'Fès',
    address: '',
    phone: '',
    managerName: '',
    notes: '',
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  };
  await putInStore(db, STORE_WAREHOUSES, created);
  return created;
}

async function ensureSeeded(db: IDBDatabase): Promise<void> {
  const seeded = await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'seeded');
  if (seeded?.value === '1') return;

  const existing = await getAllFromStore<Product>(db, STORE_PRODUCTS);
  if (existing.length > 0) {
    await putInStore(db, STORE_SETTINGS, { key: 'seeded', value: '1' });
    return;
  }

  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const seeds: Array<{
    name: string;
    description: string;
    supplier: string;
    lengthCm: number;
    widthCm: number;
    heightCm: number;
    thicknessCm: number;
    piecesCount: number;
    quantity: number;
    referencePrice: number;
    expenses: number;
    sellingPrice: number;
    image: string;
  }> = [
    {
      name: 'Lanterne Fassi en Cuivre Cisélé',
      description:
        "Lanterne octogonale ancienne en laiton et cuivre ajouré à motifs géométriques traditionnels de Fès, patine authentique d'époque.",
      supplier: 'Atelier Dinanderie Fès',
      lengthCm: 28,
      widthCm: 28,
      heightCm: 62,
      thicknessCm: 0.4,
      piecesCount: 1,
      quantity: 2,
      referencePrice: 1800,
      expenses: 250,
      sellingPrice: 3200,
      image: lanternImg,
    },
    {
      name: 'Coffre Berbère en Bois de Cèdre Sculpté',
      description:
        'Coffre de mariage ancien du Moyen-Atlas en bois de cèdre massif sculpté à la main, ferrures et moraillon en laiton oxydé.',
      supplier: 'Artisanat Moyen-Atlas',
      lengthCm: 94,
      widthCm: 48,
      heightCm: 52,
      thicknessCm: 2.5,
      piecesCount: 1,
      quantity: 1,
      referencePrice: 4500,
      expenses: 600,
      sellingPrice: 7800,
      image: chestImg,
    },
    {
      name: 'Plat Ancien en Céramique de Fès',
      description:
        'Grand plat décoratif ancien de Fès émaillé vert émeraude et bleu de cobalt, motif floral étoilé peint à la main.',
      supplier: 'Poterie Traditionnelle Fès',
      lengthCm: 42,
      widthCm: 42,
      heightCm: 8,
      thicknessCm: 1.2,
      piecesCount: 1,
      quantity: 3,
      referencePrice: 950,
      expenses: 120,
      sellingPrice: 1750,
      image: ceramicImg,
    },
    {
      name: 'Service à Thé Royal en Argent Ciselé',
      description:
        "Théière ancienne gravée à la main sur plateau circulaire ciselé en maillechort argenté, accompagnée de son sucrier d'époque.",
      supplier: 'Orfèvrerie Bab Guissa',
      lengthCm: 46,
      widthCm: 46,
      heightCm: 29,
      thicknessCm: 0.3,
      piecesCount: 3,
      quantity: 1,
      referencePrice: 2600,
      expenses: 300,
      sellingPrice: 4600,
      image: teaServiceImg,
    },
  ];

  const defWh = await ensureDefaultLocalWarehouse(db);
  const createdList: Product[] = [];
  for (const s of seeds) {
    const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    const code = computeNextCode(createdList, s.name);
    const product: Product = {
      id,
      code,
      qrToken: `GA-QR-${code}`,
      name: s.name,
      description: s.description,
      category: '',
      color: '',
      warehouseId: defWh.id,
      warehouseName: defWh.name,
      supplierId: '',
      supplier: s.supplier,
      lengthCm: s.lengthCm,
      widthCm: s.widthCm,
      heightCm: s.heightCm,
      thicknessCm: s.thicknessCm,
      piecesCount: s.piecesCount,
      quantity: s.quantity,
      referencePrice: s.referencePrice,
      expenses: s.expenses,
      sellingPrice: s.sellingPrice,
      addedDate: today,
      createdAt: now,
      updatedAt: now,
      photos: [
        {
          id: crypto.randomUUID ? crypto.randomUUID() : `${id}-p0`,
          productId: id,
          photoCode: buildPhotoCode(code, 0),
          imageData: s.image,
          sortOrder: 0,
          createdAt: now,
        },
      ],
    };
    createdList.push(product);
    await putInStore(db, STORE_PRODUCTS, product);
    await appendHistoryEvent(db, {
      productId: id,
      eventType: 'created',
      summary: `${code}`,
      details: s.supplier || '',
      quantityDelta: s.quantity,
      quantityAfter: s.quantity,
      createdAt: now,
    });
  }

  await putInStore(db, STORE_SETTINGS, { key: 'seeded', value: '1' });
  await putInStore(db, STORE_SETTINGS, { key: 'currency', value: 'MAD' });
  await putInStore(db, STORE_SETTINGS, { key: 'customLogo', value: '' });
  await putInStore(db, STORE_SETTINGS, { key: 'storeName', value: '' });
  await putInStore(db, STORE_SETTINGS, { key: 'whatsappPhone', value: '' });
}

export async function localListProducts(
  query: string
): Promise<{ products: Product[]; summary: InventorySummary }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  await ensureSeeded(db);
  const all = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const q = query.trim().toLowerCase();
  const filtered = q
    ? all.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.nameFr || '').toLowerCase().includes(q) ||
          (p.nameEn || '').toLowerCase().includes(q) ||
          (p.nameEs || '').toLowerCase().includes(q) ||
          (p.nameAr || '').toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          (p.supplier || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.categoryFr || '').toLowerCase().includes(q) ||
          (p.categoryEn || '').toLowerCase().includes(q) ||
          (p.categoryEs || '').toLowerCase().includes(q) ||
          (p.categoryAr || '').toLowerCase().includes(q) ||
          (p.color || '').toLowerCase().includes(q) ||
          (p.colorFr || '').toLowerCase().includes(q) ||
          (p.colorEn || '').toLowerCase().includes(q) ||
          (p.colorEs || '').toLowerCase().includes(q) ||
          (p.colorAr || '').toLowerCase().includes(q) ||
          (p.warehouseName || '').toLowerCase().includes(q) ||
          (p.qrToken || '').toLowerCase().includes(q) ||
          p.photos.some((ph) => ph.photoCode.toLowerCase().includes(q))
      )
    : all;

  return {
    products: filtered,
    summary: computeSummary(all),
  };
}

export async function localNextCode(name: string, excludeId?: string): Promise<string> {
  const db = await openDb();
  await ensureSeeded(db);
  const all = await getAllFromStore<Product>(db, STORE_PRODUCTS);
  return computeNextCode(all, name, excludeId);
}

function sanitizeCustomCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9\-_/.]/g, '')
    .slice(0, 32);
}

function ensureUniqueCustomCode(
  all: Product[],
  candidate: string,
  excludeId?: string
): string {
  const base = sanitizeCustomCode(candidate);
  if (!base) return '';
  let next = base;
  let suffix = 2;
  while (
    all.some((p) => p.id !== excludeId && p.code.toUpperCase() === next.toUpperCase())
  ) {
    next = `${base}-${suffix}`;
    suffix += 1;
  }
  return next;
}

export async function localCreateProduct(payload: ProductPayload): Promise<Product> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  await ensureSeeded(db);
  const all = await getAllFromStore<Product>(db, STORE_PRODUCTS);
  const defWh = await ensureDefaultLocalWarehouse(db);
  const warehouses = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const suppliers = await getAllFromStore<Supplier>(db, STORE_SUPPLIERS);

  const now = new Date().toISOString();
  const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  const customCode = payload.code ? ensureUniqueCustomCode(all, payload.code) : '';
  const code = customCode || computeNextCode(all, payload.name);

  let supplierId = (payload.supplierId || '').trim();
  let supplier = (payload.supplier || '').trim();
  if (supplierId) {
    const matchedSup = suppliers.find((s) => s.id === supplierId);
    if (matchedSup && !supplier) supplier = matchedSup.name;
  }

  let warehouseId = (payload.warehouseId || '').trim() || defWh.id;
  const matchedWh = warehouses.find((w) => w.id === warehouseId);
  const warehouseName = matchedWh?.name || (payload.warehouseName || '').trim() || defWh.name;
  const initialQty = Math.max(0, payload.quantity ?? 1);

  const photos: ProductPhoto[] = (payload.photos || []).map((p, idx) => ({
    id: p.id || (crypto.randomUUID ? crypto.randomUUID() : `${id}-p${idx}`),
    productId: id,
    photoCode: buildPhotoCode(code, idx),
    imageData: p.imageData,
    sortOrder: idx,
    createdAt: now,
  }));

  const bilingual = populateBilingualProductFields(payload);

  const product: Product = {
    id,
    code,
    qrToken: `GA-QR-${code}`,
    name: bilingual.name.trim(),
    nameFr: bilingual.nameFr || '',
    nameEn: bilingual.nameEn || '',
    nameEs: bilingual.nameEs || '',
    nameAr: bilingual.nameAr || '',
    description: bilingual.description.trim(),
    descriptionFr: bilingual.descriptionFr || '',
    descriptionEn: bilingual.descriptionEn || '',
    descriptionEs: bilingual.descriptionEs || '',
    descriptionAr: bilingual.descriptionAr || '',
    category: (bilingual.category || '').trim(),
    categoryFr: bilingual.categoryFr || '',
    categoryEn: bilingual.categoryEn || '',
    categoryEs: bilingual.categoryEs || '',
    categoryAr: bilingual.categoryAr || '',
    color: (bilingual.color || '').trim(),
    colorFr: bilingual.colorFr || '',
    colorEn: bilingual.colorEn || '',
    colorEs: bilingual.colorEs || '',
    colorAr: bilingual.colorAr || '',
    warehouseId,
    warehouseName,
    supplierId,
    supplier,
    lengthCm: payload.lengthCm || 0,
    widthCm: payload.widthCm || 0,
    heightCm: payload.heightCm || 0,
    thicknessCm: payload.thicknessCm || 0,
    piecesCount: Math.max(1, payload.piecesCount || 1),
    quantity: initialQty,
    referencePrice: payload.referencePrice || 0,
    expenses: payload.expenses || 0,
    sellingPrice: payload.sellingPrice || 0,
    addedDate: payload.addedDate || now.slice(0, 10),
    createdAt: now,
    updatedAt: now,
    ...getLocalAuditStamp(),
    photos,
  };

  await putInStore(db, STORE_PRODUCTS, product);
  await appendHistoryEvent(db, {
    productId: id,
    eventType: 'created',
    summary: `${code}`,
    details: [warehouseName, supplier, product.color].filter(Boolean).join(' · '),
    quantityDelta: initialQty,
    quantityAfter: initialQty,
    createdAt: now,
  });
  return product;
}

export async function localUpdateProduct(id: string, payload: ProductPayload): Promise<Product> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  await ensureSeeded(db);
  const all = await getAllFromStore<Product>(db, STORE_PRODUCTS);
  const existing = all.find((p) => p.id === id);
  if (!existing) throw new Error('Product not found');

  const warehouses = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const suppliers = await getAllFromStore<Supplier>(db, STORE_SUPPLIERS);
  const defWh = await ensureDefaultLocalWarehouse(db);

  const now = new Date().toISOString();
  const explicitCode = payload.code ? sanitizeCustomCode(payload.code) : '';
  const isAutoFormatCode = /^[A-Z]\d{4}$/.test(existing.code);
  const shouldRegen =
    Boolean(payload.regenerateCode) ||
    (isAutoFormatCode && extractPrefixLetter(payload.name) !== extractPrefixLetter(existing.name));
  const code =
    explicitCode && explicitCode !== existing.code
      ? ensureUniqueCustomCode(all, explicitCode, id)
      : shouldRegen
        ? computeNextCode(all, payload.name, id)
        : existing.code;
  const qrToken = code !== existing.code ? `GA-QR-${code}` : existing.qrToken || `GA-QR-${code}`;

  const supplierId = (payload.supplierId ?? existing.supplierId ?? '').trim();
  let supplier = (payload.supplier ?? existing.supplier ?? '').trim();
  if (supplierId) {
    const matchedSup = suppliers.find((s) => s.id === supplierId);
    if (matchedSup && !supplier) supplier = matchedSup.name;
  }

  const warehouseId = (payload.warehouseId ?? existing.warehouseId ?? '').trim() || defWh.id;
  const matchedWh = warehouses.find((w) => w.id === warehouseId);
  const warehouseName =
    matchedWh?.name || (payload.warehouseName ?? existing.warehouseName ?? '').trim() || defWh.name;

  const nextQty = Math.max(0, payload.quantity ?? 1);
  const qtyDelta = nextQty - (Number(existing.quantity) || 0);

  const photos: ProductPhoto[] = (payload.photos || []).map((p, idx) => ({
    id: p.id || (crypto.randomUUID ? crypto.randomUUID() : `${id}-p${idx}`),
    productId: id,
    photoCode: buildPhotoCode(code, idx),
    imageData: p.imageData,
    sortOrder: idx,
    createdAt: now,
  }));

  const bilingual = populateBilingualProductFields({
    ...payload,
    category: payload.category ?? existing.category ?? '',
    color: payload.color ?? existing.color ?? '',
  });

  const updated: Product = {
    ...existing,
    code,
    qrToken,
    name: bilingual.name.trim(),
    nameFr: bilingual.nameFr || '',
    nameEn: bilingual.nameEn || '',
    nameEs: bilingual.nameEs || '',
    nameAr: bilingual.nameAr || '',
    description: bilingual.description.trim(),
    descriptionFr: bilingual.descriptionFr || '',
    descriptionEn: bilingual.descriptionEn || '',
    descriptionEs: bilingual.descriptionEs || '',
    descriptionAr: bilingual.descriptionAr || '',
    category: (bilingual.category ?? existing.category ?? '').trim(),
    categoryFr: bilingual.categoryFr || '',
    categoryEn: bilingual.categoryEn || '',
    categoryEs: bilingual.categoryEs || '',
    categoryAr: bilingual.categoryAr || '',
    color: (bilingual.color ?? existing.color ?? '').trim(),
    colorFr: bilingual.colorFr || '',
    colorEn: bilingual.colorEn || '',
    colorEs: bilingual.colorEs || '',
    colorAr: bilingual.colorAr || '',
    warehouseId,
    warehouseName,
    supplierId,
    supplier,
    lengthCm: payload.lengthCm || 0,
    widthCm: payload.widthCm || 0,
    heightCm: payload.heightCm || 0,
    thicknessCm: payload.thicknessCm || 0,
    piecesCount: Math.max(1, payload.piecesCount || 1),
    quantity: nextQty,
    referencePrice: payload.referencePrice || 0,
    expenses: payload.expenses || 0,
    sellingPrice: payload.sellingPrice || 0,
    addedDate: payload.addedDate || existing.addedDate,
    updatedAt: now,
    photos,
  };

  await putInStore(db, STORE_PRODUCTS, updated);
  await appendHistoryEvent(db, {
    productId: id,
    eventType: qtyDelta > 0 ? 'restocked' : 'updated',
    summary: qtyDelta > 0 ? `+${qtyDelta}` : `${code}`,
    details: qtyDelta !== 0 ? `${existing.quantity} → ${nextQty}` : '',
    quantityDelta: qtyDelta,
    quantityAfter: nextQty,
    createdAt: now,
  });
  return updated;
}

export async function localImportProducts(
  items: ProductPayload[],
  mode: ExcelImportMode = 'skip'
): Promise<ExcelImportResult> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  await ensureSeeded(db);
  const all = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  const warehouses = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const defWh = await ensureDefaultLocalWarehouse(db);
  const now = new Date().toISOString();

  let addedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;

  for (const rawItem of items) {
    const cleanCode = sanitizeCustomCode(rawItem.code || '');
    const cleanName = (rawItem.name || '').trim() || cleanCode;
    if (!cleanName) {
      skippedCount += 1;
      continue;
    }

    const rawWhName = (rawItem.warehouseName || '').trim();
    const matchedWh = rawWhName
      ? warehouses.find((w) => w.name.toLowerCase() === rawWhName.toLowerCase())
      : undefined;
    const resolvedWhId = matchedWh?.id || rawItem.warehouseId || defWh.id;
    const resolvedWhName = matchedWh?.name || rawWhName || defWh.name;

    const existing = cleanCode
      ? all.find((p) => p.code.toUpperCase() === cleanCode.toUpperCase())
      : undefined;

    if (existing) {
      if (mode === 'skip') {
        skippedCount += 1;
        continue;
      }

      const nextQty = Math.max(0, Math.floor(Number(rawItem.quantity ?? existing.quantity) || 0));
      const qtyDelta = nextQty - (Number(existing.quantity) || 0);
      const bilingual = populateBilingualProductFields({
        ...rawItem,
        name: cleanName,
        description: (rawItem.description ?? existing.description ?? '').trim(),
        category: (rawItem.category ?? existing.category ?? '').trim(),
        color: (rawItem.color ?? existing.color ?? '').trim(),
      });
      const updated: Product = {
        ...existing,
        name: bilingual.name,
        nameFr: bilingual.nameFr || '',
        nameEn: bilingual.nameEn || '',
        nameEs: bilingual.nameEs || '',
        nameAr: bilingual.nameAr || '',
        description: bilingual.description,
        descriptionFr: bilingual.descriptionFr || '',
        descriptionEn: bilingual.descriptionEn || '',
        descriptionEs: bilingual.descriptionEs || '',
        descriptionAr: bilingual.descriptionAr || '',
        category: (bilingual.category || '').trim(),
        categoryFr: bilingual.categoryFr || '',
        categoryEn: bilingual.categoryEn || '',
        categoryEs: bilingual.categoryEs || '',
        categoryAr: bilingual.categoryAr || '',
        color: (bilingual.color || '').trim(),
        colorFr: bilingual.colorFr || '',
        colorEn: bilingual.colorEn || '',
        colorEs: bilingual.colorEs || '',
        colorAr: bilingual.colorAr || '',
        warehouseId: resolvedWhId || existing.warehouseId,
        warehouseName: resolvedWhName || existing.warehouseName,
        supplier: (rawItem.supplier ?? existing.supplier ?? '').trim(),
        lengthCm: rawItem.lengthCm ?? existing.lengthCm,
        widthCm: rawItem.widthCm ?? existing.widthCm,
        heightCm: rawItem.heightCm ?? existing.heightCm,
        thicknessCm: rawItem.thicknessCm ?? existing.thicknessCm,
        piecesCount: Math.max(1, rawItem.piecesCount ?? existing.piecesCount),
        quantity: nextQty,
        referencePrice: rawItem.referencePrice ?? existing.referencePrice,
        expenses: rawItem.expenses ?? existing.expenses,
        sellingPrice: rawItem.sellingPrice ?? existing.sellingPrice,
        addedDate: rawItem.addedDate || existing.addedDate,
        updatedAt: now,
      };
      await putInStore(db, STORE_PRODUCTS, updated);
      const idx = all.findIndex((p) => p.id === existing.id);
      if (idx >= 0) all[idx] = updated;
      await appendHistoryEvent(db, {
        productId: existing.id,
        eventType: qtyDelta > 0 ? 'restocked' : 'updated',
        summary: `Excel (${existing.code})`,
        details: qtyDelta !== 0 ? `${existing.quantity} → ${nextQty}` : '',
        quantityDelta: qtyDelta,
        quantityAfter: nextQty,
        createdAt: now,
      });
      updatedCount += 1;
      continue;
    }

    const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    const finalCode = cleanCode || computeNextCode(all, cleanName);
    const initialQty = Math.max(0, Math.floor(Number(rawItem.quantity ?? 1) || 0));
    const supplier = (rawItem.supplier || '').trim();
    const bilingualCreated = populateBilingualProductFields({
      ...rawItem,
      name: cleanName,
      description: (rawItem.description || '').trim(),
      category: (rawItem.category || '').trim(),
      color: (rawItem.color || '').trim(),
    });
    const created: Product = {
      id,
      code: finalCode,
      qrToken: `GA-QR-${finalCode}`,
      name: bilingualCreated.name,
      nameFr: bilingualCreated.nameFr || '',
      nameEn: bilingualCreated.nameEn || '',
      nameEs: bilingualCreated.nameEs || '',
      nameAr: bilingualCreated.nameAr || '',
      description: bilingualCreated.description,
      descriptionFr: bilingualCreated.descriptionFr || '',
      descriptionEn: bilingualCreated.descriptionEn || '',
      descriptionEs: bilingualCreated.descriptionEs || '',
      descriptionAr: bilingualCreated.descriptionAr || '',
      category: (bilingualCreated.category || '').trim(),
      categoryFr: bilingualCreated.categoryFr || '',
      categoryEn: bilingualCreated.categoryEn || '',
      categoryEs: bilingualCreated.categoryEs || '',
      categoryAr: bilingualCreated.categoryAr || '',
      color: (bilingualCreated.color || '').trim(),
      colorFr: bilingualCreated.colorFr || '',
      colorEn: bilingualCreated.colorEn || '',
      colorEs: bilingualCreated.colorEs || '',
      colorAr: bilingualCreated.colorAr || '',
      warehouseId: resolvedWhId,
      warehouseName: resolvedWhName,
      supplierId: '',
      supplier,
      lengthCm: rawItem.lengthCm || 0,
      widthCm: rawItem.widthCm || 0,
      heightCm: rawItem.heightCm || 0,
      thicknessCm: rawItem.thicknessCm || 0,
      piecesCount: Math.max(1, rawItem.piecesCount || 1),
      quantity: initialQty,
      referencePrice: rawItem.referencePrice || 0,
      expenses: rawItem.expenses || 0,
      sellingPrice: rawItem.sellingPrice || 0,
      addedDate: rawItem.addedDate || now.slice(0, 10),
      createdAt: now,
      updatedAt: now,
      photos: [],
    };
    await putInStore(db, STORE_PRODUCTS, created);
    all.unshift(created);
    await appendHistoryEvent(db, {
      productId: id,
      eventType: 'created',
      summary: `Excel (${finalCode})`,
      details: supplier || resolvedWhName || '',
      quantityDelta: initialQty,
      quantityAfter: initialQty,
      createdAt: now,
    });
    addedCount += 1;
  }

  all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {
    addedCount,
    updatedCount,
    skippedCount,
    products: all,
    summary: computeSummary(all),
  };
}

export async function localDeleteProduct(id: string): Promise<void> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  await deleteFromStore(db, STORE_PRODUCTS, id);
}

export async function localGetSettings(): Promise<ShopSettings> {
  const db = await openDb();
  await ensureSeeded(db);
  const logo = await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'customLogo');
  const storeName = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'storeName'
  );
  const currency = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'currency'
  );
  const facebookHandle = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'facebookHandle'
  );
  const instagramHandle = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'instagramHandle'
  );
  const whatsappPhone = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'whatsappPhone'
  );
  const companyAddress = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'companyAddress'
  );
  const companyMobile = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'companyMobile'
  );
  const companyPhone = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'companyPhone'
  );
  const companyWebsite = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'companyWebsite'
  );
  const companyRc = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'companyRc'
  );
  const companyIce = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'companyIce'
  );
  const companyIf = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'companyIf'
  );
  const companyCnss = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'companyCnss'
  );
  const printerMode = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'printerMode'
  );
  const printerPaper = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'printerPaper'
  );
  const printerName = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'printerName'
  );
  const printerLinked = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'printerLinked'
  );
  const publicAppUrl = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'publicAppUrl'
  );
  const savedPrintersRaw = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'savedPrinters'
  );
  const activePrinterId = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'activePrinterId'
  );
  const autoBackupEnabled = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'autoBackupEnabled'
  );
  const autoBackupTime = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'autoBackupTime'
  );
  const lastAutoBackupAt = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'lastAutoBackupAt'
  );
  const tpeProvider = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'tpeProvider'
  );
  const tpeReaderId = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'tpeReaderId'
  );
  const tpeReaderLabel = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'tpeReaderLabel'
  );
  const tpeCurrency = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'tpeCurrency'
  );
  const tpeSerialBaudRate = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'tpeSerialBaudRate'
  );
  let savedPrinters: SavedPrinterProfile[] = [];
  if (savedPrintersRaw?.value) {
    try {
      const parsed = JSON.parse(savedPrintersRaw.value);
      if (Array.isArray(parsed)) savedPrinters = parsed;
    } catch {
      savedPrinters = [];
    }
  }
  const parsedBaud = Number(tpeSerialBaudRate?.value);
  return {
    customLogo: logo?.value ?? '',
    storeName: storeName?.value ?? '',
    currency: currency?.value || 'MAD',
    facebookHandle: facebookHandle?.value ?? '',
    instagramHandle: instagramHandle?.value ?? '',
    whatsappPhone: whatsappPhone?.value ?? '',
    companyAddress: companyAddress?.value ?? '',
    companyMobile: companyMobile?.value ?? '',
    companyPhone: companyPhone?.value ?? '',
    companyWebsite: companyWebsite?.value ?? '',
    companyRc: companyRc?.value ?? '',
    companyIce: companyIce?.value ?? '',
    companyIf: companyIf?.value ?? '',
    companyCnss: companyCnss?.value ?? '',
    printerMode: (printerMode?.value as ShopSettings['printerMode']) || 'pdf_system',
    printerPaper: (printerPaper?.value as ShopSettings['printerPaper']) || 'a4',
    printerName: printerName?.value ?? '',
    printerLinked: printerLinked?.value === '1',
    savedPrinters,
    activePrinterId: activePrinterId?.value ?? '',
    publicAppUrl: publicAppUrl?.value ?? '',
    autoBackupEnabled: autoBackupEnabled?.value !== '0',
    autoBackupTime: normalizeBackupTime(autoBackupTime?.value),
    lastAutoBackupAt: lastAutoBackupAt?.value ?? '',
    tpeProvider: (tpeProvider?.value as TpeProviderKind) || 'manual_tpe',
    tpeReaderId: tpeReaderId?.value ?? '',
    tpeReaderLabel: tpeReaderLabel?.value ?? '',
    tpeCurrency: tpeCurrency?.value || 'EUR',
    tpeSerialBaudRate: Number.isFinite(parsedBaud) && parsedBaud > 0 ? parsedBaud : 9600,
  };
}

export async function localSaveSettings(settings: ShopSettings): Promise<ShopSettings> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  await putInStore(db, STORE_SETTINGS, { key: 'customLogo', value: settings.customLogo ?? '' });
  if (typeof settings.storeName === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'storeName',
      value: settings.storeName.trim().slice(0, 80),
    });
  }
  await putInStore(db, STORE_SETTINGS, { key: 'currency', value: settings.currency || 'MAD' });
  if (typeof settings.facebookHandle === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'facebookHandle',
      value: settings.facebookHandle.trim(),
    });
  }
  if (typeof settings.instagramHandle === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'instagramHandle',
      value: settings.instagramHandle.trim(),
    });
  }
  if (typeof settings.whatsappPhone === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'whatsappPhone',
      value: settings.whatsappPhone.trim().slice(0, 40),
    });
  }
  if (typeof settings.companyAddress === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'companyAddress',
      value: settings.companyAddress.trim().slice(0, 240),
    });
  }
  if (typeof settings.companyMobile === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'companyMobile',
      value: settings.companyMobile.trim().slice(0, 40),
    });
  }
  if (typeof settings.companyPhone === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'companyPhone',
      value: settings.companyPhone.trim().slice(0, 40),
    });
  }
  if (typeof settings.companyWebsite === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'companyWebsite',
      value: settings.companyWebsite.trim().slice(0, 240),
    });
  }
  if (typeof settings.companyRc === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'companyRc',
      value: settings.companyRc.trim().slice(0, 60),
    });
  }
  if (typeof settings.companyIce === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'companyIce',
      value: settings.companyIce.trim().slice(0, 60),
    });
  }
  if (typeof settings.companyIf === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'companyIf',
      value: settings.companyIf.trim().slice(0, 60),
    });
  }
  if (typeof settings.companyCnss === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'companyCnss',
      value: settings.companyCnss.trim().slice(0, 60),
    });
  }
  if (settings.printerMode) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'printerMode',
      value: settings.printerMode,
    });
  }
  if (settings.printerPaper) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'printerPaper',
      value: settings.printerPaper,
    });
  }
  if (typeof settings.printerName === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'printerName',
      value: settings.printerName.trim().slice(0, 80),
    });
  }
  if (typeof settings.printerLinked === 'boolean') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'printerLinked',
      value: settings.printerLinked ? '1' : '0',
    });
  }
  if (Array.isArray(settings.savedPrinters)) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'savedPrinters',
      value: JSON.stringify(settings.savedPrinters),
    });
  }
  if (typeof settings.activePrinterId === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'activePrinterId',
      value: settings.activePrinterId.trim().slice(0, 64),
    });
  }
  if (typeof settings.publicAppUrl === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'publicAppUrl',
      value: settings.publicAppUrl.trim().replace(/\/+$/, '').slice(0, 240),
    });
  }
  if (typeof settings.autoBackupEnabled === 'boolean') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'autoBackupEnabled',
      value: settings.autoBackupEnabled ? '1' : '0',
    });
  }
  if (typeof settings.autoBackupTime === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'autoBackupTime',
      value: normalizeBackupTime(settings.autoBackupTime),
    });
  }
  if (typeof settings.lastAutoBackupAt === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'lastAutoBackupAt',
      value: settings.lastAutoBackupAt.trim().slice(0, 64),
    });
  }
  if (settings.tpeProvider) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'tpeProvider',
      value: settings.tpeProvider,
    });
  }
  if (typeof settings.tpeReaderId === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'tpeReaderId',
      value: settings.tpeReaderId.trim().slice(0, 120),
    });
  }
  if (typeof settings.tpeReaderLabel === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'tpeReaderLabel',
      value: settings.tpeReaderLabel.trim().slice(0, 120),
    });
  }
  if (typeof settings.tpeCurrency === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'tpeCurrency',
      value: settings.tpeCurrency.trim().toUpperCase().slice(0, 10) || 'EUR',
    });
  }
  if (typeof settings.tpeSerialBaudRate === 'number' && Number.isFinite(settings.tpeSerialBaudRate)) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'tpeSerialBaudRate',
      value: String(Math.max(1200, Math.round(settings.tpeSerialBaudRate))),
    });
  }
  return localGetSettings();
}

function computeNextCustomerCode(customers: Customer[]): string {
  let maxNum = 0;
  for (const c of customers) {
    if (c.code.startsWith('CL')) {
      const suffix = c.code.slice(2);
      if (/^\d+$/.test(suffix)) {
        const n = Number.parseInt(suffix, 10);
        if (n > maxNum) maxNum = n;
      }
    }
  }
  return `CL${String(maxNum + 1).padStart(4, '0')}`;
}

function computeCustomerSummary(customers: Customer[]): CustomerSummary {
  let totalPurchases = 0;
  let totalRevenueMad = 0;
  for (const cust of customers) {
    const purchases = cust.purchases || [];
    totalPurchases += purchases.length;
    for (const p of purchases) {
      totalRevenueMad += Number(p.totalPrice) || 0;
    }
  }
  return {
    totalCustomers: customers.length,
    totalPurchases,
    totalRevenueMad,
  };
}

export async function localListCustomers(
  query: string,
  category?: string
): Promise<{ customers: Customer[]; summary: CustomerSummary }> {
  const db = await openDb();
  const all = await getAllFromStore<Customer>(db, STORE_CUSTOMERS);
  all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const q = query.trim().toLowerCase();
  const cat = (category || '').trim().toLowerCase();

  const filtered = all.filter((c) => {
    if (cat && cat !== 'all' && c.category !== cat) return false;
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q) ||
      (c.facebookUrl || '').toLowerCase().includes(q) ||
      (c.instagramUrl || '').toLowerCase().includes(q) ||
      (c.websiteUrl || '').toLowerCase().includes(q) ||
      (c.purchases || []).some(
        (p) => p.productName.toLowerCase().includes(q) || p.productCode.toLowerCase().includes(q)
      )
    );
  });

  return {
    customers: filtered.map((c) => ({
      ...c,
      gallery: c.gallery || [],
      creditTransactions: c.creditTransactions || [],
    })),
    summary: computeCustomerSummary(all),
  };
}

export async function localCreateCustomer(payload: CustomerPayload): Promise<Customer> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const all = await getAllFromStore<Customer>(db, STORE_CUSTOMERS);
  const now = new Date().toISOString();
  const id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  const creditLimitMad = Math.max(0, Math.round((Number(payload.creditLimitMad) || 0) * 100) / 100);
  const rawThreshold = Math.round(Number(payload.creditAlertThresholdPct) || 80);
  const creditAlertThresholdPct =
    Number.isFinite(rawThreshold) && rawThreshold >= 50 && rawThreshold <= 99 ? rawThreshold : 80;
  const customer: Customer = {
    id,
    code: computeNextCustomerCode(all),
    name: payload.name.trim(),
    phone: payload.phone.trim(),
    address: payload.address.trim(),
    city: payload.city.trim(),
    category: (payload.category || 'regular') as CustomerCategory,
    notes: payload.notes.trim(),
    facebookUrl: (payload.facebookUrl || '').trim(),
    instagramUrl: (payload.instagramUrl || '').trim(),
    websiteUrl: (payload.websiteUrl || '').trim(),
    creditEnabled: Boolean(payload.creditEnabled) || creditLimitMad > 0,
    creditLimitMad,
    creditAlertThresholdPct,
    creditConditions: (payload.creditConditions || '').trim(),
    collateralCheckNumber: (payload.collateralCheckNumber || '').trim(),
    collateralBankName: (payload.collateralBankName || '').trim(),
    collateralHolderName: (payload.collateralHolderName || '').trim(),
    collateralAmountMad: Math.max(0, Math.round((Number(payload.collateralAmountMad) || 0) * 100) / 100),
    collateralIssueDate: (payload.collateralIssueDate || '').trim(),
    collateralDueDate: (payload.collateralDueDate || '').trim(),
    collateralNotes: (payload.collateralNotes || '').trim(),
    createdAt: now,
    updatedAt: now,
    purchases: [],
    gallery: [],
    creditTransactions: [],
  };
  await putInStore(db, STORE_CUSTOMERS, customer);
  return customer;
}

export async function localUpdateCustomer(id: string, payload: CustomerPayload): Promise<Customer> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getFromStore<Customer>(db, STORE_CUSTOMERS, id);
  if (!existing) throw new Error('Customer not found');
  const creditLimitMad =
    payload.creditLimitMad !== undefined
      ? Math.max(0, Math.round((Number(payload.creditLimitMad) || 0) * 100) / 100)
      : Number(existing.creditLimitMad) || 0;
  const rawThreshold =
    payload.creditAlertThresholdPct !== undefined
      ? Math.round(Number(payload.creditAlertThresholdPct) || 80)
      : Number(existing.creditAlertThresholdPct) || 80;
  const creditAlertThresholdPct =
    Number.isFinite(rawThreshold) && rawThreshold >= 50 && rawThreshold <= 99 ? rawThreshold : 80;
  const updated: Customer = {
    ...existing,
    name: payload.name.trim(),
    phone: payload.phone.trim(),
    address: payload.address.trim(),
    city: payload.city.trim(),
    category: (payload.category || 'regular') as CustomerCategory,
    notes: payload.notes.trim(),
    facebookUrl: (payload.facebookUrl || '').trim(),
    instagramUrl: (payload.instagramUrl || '').trim(),
    websiteUrl: (payload.websiteUrl || '').trim(),
    creditEnabled:
      payload.creditEnabled !== undefined
        ? Boolean(payload.creditEnabled) || creditLimitMad > 0
        : existing.creditEnabled || creditLimitMad > 0,
    creditLimitMad,
    creditAlertThresholdPct,
    creditConditions:
      payload.creditConditions !== undefined
        ? payload.creditConditions.trim()
        : existing.creditConditions || '',
    collateralCheckNumber:
      payload.collateralCheckNumber !== undefined
        ? payload.collateralCheckNumber.trim()
        : existing.collateralCheckNumber || '',
    collateralBankName:
      payload.collateralBankName !== undefined
        ? payload.collateralBankName.trim()
        : existing.collateralBankName || '',
    collateralHolderName:
      payload.collateralHolderName !== undefined
        ? payload.collateralHolderName.trim()
        : existing.collateralHolderName || '',
    collateralAmountMad:
      payload.collateralAmountMad !== undefined
        ? Math.max(0, Math.round((Number(payload.collateralAmountMad) || 0) * 100) / 100)
        : Number(existing.collateralAmountMad) || 0,
    collateralIssueDate:
      payload.collateralIssueDate !== undefined
        ? payload.collateralIssueDate.trim()
        : existing.collateralIssueDate || '',
    collateralDueDate:
      payload.collateralDueDate !== undefined
        ? payload.collateralDueDate.trim()
        : existing.collateralDueDate || '',
    collateralNotes:
      payload.collateralNotes !== undefined
        ? payload.collateralNotes.trim()
        : existing.collateralNotes || '',
    updatedAt: new Date().toISOString(),
  };
  await putInStore(db, STORE_CUSTOMERS, updated);
  return updated;
}

export async function localDeleteCustomer(id: string): Promise<void> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  await deleteFromStore(db, STORE_CUSTOMERS, id);
}

export async function localAddPurchase(
  customerId: string,
  payload: CustomerPurchasePayload
): Promise<Customer> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getFromStore<Customer>(db, STORE_CUSTOMERS, customerId);
  if (!existing) throw new Error('Customer not found');
  const now = new Date().toISOString();
  const qty = Math.max(1, Math.floor(Number(payload.quantity) || 1));
  const unitPrice = Math.max(0, Number(payload.unitPrice) || 0);
  const totalPrice = Math.round(qty * unitPrice * 100) / 100;
  const paymentMethod = (payload.paymentMethod || 'cash') as PurchasePaymentMethod;
  const creditAmount =
    paymentMethod === 'credit'
      ? totalPrice
      : Math.min(totalPrice, Math.max(0, Math.round((Number(payload.creditAmount) || 0) * 100) / 100));
  const sanitizedPaymentDetails = sanitizePaymentTransferDetails(
    payload.paymentDetails,
    paymentMethod
  );
  const sanitizedCardDetails =
    paymentMethod === 'card' ? sanitizeCardTerminalDetails(payload.cardDetails) : undefined;
  const purchase: CustomerPurchase = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    customerId,
    productId: payload.productId || '',
    productCode: payload.productCode.trim(),
    productName: payload.productName.trim(),
    quantity: qty,
    unitPrice,
    totalPrice,
    creditAmount,
    purchaseDate: payload.purchaseDate || now.slice(0, 10),
    paymentMethod,
    ...(sanitizedPaymentDetails ? { paymentDetails: sanitizedPaymentDetails } : {}),
    ...(sanitizedCardDetails ? { cardDetails: sanitizedCardDetails } : {}),
    ...(Array.isArray(payload.paymentInstruments) && payload.paymentInstruments.length > 0
      ? { paymentInstruments: payload.paymentInstruments }
      : {}),
    notes: payload.notes.trim(),
    createdAt: now,
  };
  const updated: Customer = {
    ...existing,
    updatedAt: now,
    purchases: [purchase, ...(existing.purchases || [])],
  };
  await putInStore(db, STORE_CUSTOMERS, updated);
  await syncLocalAutoPaymentInstruments(db, {
    sourceType: 'customer_purchase',
    sourceId: purchase.id,
    direction: 'incoming',
    partyRole: 'client',
    customerId: existing.id,
    customerName: existing.name,
    customerPhone: existing.phone,
    paymentMethod,
    totalAmount: totalPrice,
    providedInstruments: payload.paymentInstruments,
    defaultDate: purchase.purchaseDate,
    defaultReference: purchase.productCode || existing.code,
    defaultNotes: `${purchase.productName}${purchase.notes ? ` · ${purchase.notes}` : ''}`,
    now,
  });
  return updated;
}

export async function localUpdatePurchase(
  customerId: string,
  purchaseId: string,
  payload: CustomerPurchasePayload
): Promise<Customer> {
  const db = await openDb();
  const existing = await getFromStore<Customer>(db, STORE_CUSTOMERS, customerId);
  if (!existing) throw new Error('Customer not found');
  const now = new Date().toISOString();
  const qty = Math.max(1, Math.floor(Number(payload.quantity) || 1));
  const unitPrice = Math.max(0, Number(payload.unitPrice) || 0);
  const totalPrice = Math.round(qty * unitPrice * 100) / 100;
  const paymentMethod = (payload.paymentMethod || 'cash') as PurchasePaymentMethod;
  const creditAmount =
    paymentMethod === 'credit'
      ? totalPrice
      : Math.min(totalPrice, Math.max(0, Math.round((Number(payload.creditAmount) || 0) * 100) / 100));
  const sanitizedPaymentDetails = sanitizePaymentTransferDetails(
    payload.paymentDetails,
    paymentMethod
  );
  const sanitizedCardDetails =
    paymentMethod === 'card' ? sanitizeCardTerminalDetails(payload.cardDetails) : undefined;
  let updatedPurchaseDate = now.slice(0, 10);
  const purchases = (existing.purchases || []).map((p) => {
    if (p.id !== purchaseId) return p;
    updatedPurchaseDate = payload.purchaseDate || p.purchaseDate;
    return {
      ...p,
      productId: payload.productId || '',
      productCode: payload.productCode.trim(),
      productName: payload.productName.trim(),
      quantity: qty,
      unitPrice,
      totalPrice,
      creditAmount,
      purchaseDate: updatedPurchaseDate,
      paymentMethod,
      paymentDetails: sanitizedPaymentDetails,
      cardDetails: sanitizedCardDetails,
      paymentInstruments:
        Array.isArray(payload.paymentInstruments) && payload.paymentInstruments.length > 0
          ? payload.paymentInstruments
          : undefined,
      notes: payload.notes.trim(),
    };
  });
  const updated: Customer = {
    ...existing,
    updatedAt: now,
    purchases,
  };
  await putInStore(db, STORE_CUSTOMERS, updated);
  await syncLocalAutoPaymentInstruments(db, {
    sourceType: 'customer_purchase',
    sourceId: purchaseId,
    direction: 'incoming',
    partyRole: 'client',
    customerId: existing.id,
    customerName: existing.name,
    customerPhone: existing.phone,
    paymentMethod,
    totalAmount: totalPrice,
    providedInstruments: payload.paymentInstruments,
    defaultDate: updatedPurchaseDate,
    defaultReference: payload.productCode.trim() || existing.code,
    defaultNotes: `${payload.productName.trim()}${payload.notes.trim() ? ` · ${payload.notes.trim()}` : ''}`,
    now,
  });
  return updated;
}

export async function localDeletePurchase(
  customerId: string,
  purchaseId: string
): Promise<Customer> {
  const db = await openDb();
  const existing = await getFromStore<Customer>(db, STORE_CUSTOMERS, customerId);
  if (!existing) throw new Error('Customer not found');
  const updated: Customer = {
    ...existing,
    updatedAt: new Date().toISOString(),
    purchases: (existing.purchases || []).filter((p) => p.id !== purchaseId),
    gallery: existing.gallery || [],
  };
  await putInStore(db, STORE_CUSTOMERS, updated);
  await deleteLocalLinkedPaymentInstrumentsBySource(db, purchaseId);
  return updated;
}

export async function localAddCustomerCreditTransaction(
  customerId: string,
  payload: CustomerCreditTransactionPayload
): Promise<Customer> {
  const db = await openDb();
  const existing = await getFromStore<Customer>(db, STORE_CUSTOMERS, customerId);
  if (!existing) throw new Error('Customer not found');
  const now = new Date().toISOString();
  const amount = Math.round((Number(payload.amount) || 0) * 100) / 100;
  if (!(amount > 0)) throw new Error('Valid amount is required');
  const tx: CustomerCreditTransaction = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    customerId,
    txType: payload.txType === 'repayment' ? 'repayment' : 'loan',
    amount,
    txDate: (payload.txDate || '').trim() || now.slice(0, 10),
    paymentMethod: (payload.paymentMethod || 'cash') as PurchasePaymentMethod,
    reference: (payload.reference || '').trim(),
    notes: (payload.notes || '').trim(),
    createdAt: now,
  };
  const updated: Customer = {
    ...existing,
    updatedAt: now,
    creditTransactions: [tx, ...(existing.creditTransactions || [])],
  };
  await putInStore(db, STORE_CUSTOMERS, updated);
  await syncLocalAutoPaymentInstruments(db, {
    sourceType: 'customer_credit',
    sourceId: tx.id,
    direction: tx.txType === 'repayment' ? 'incoming' : 'outgoing',
    partyRole: tx.txType === 'repayment' ? 'client' : 'administration',
    customerId: existing.id,
    customerName: existing.name,
    customerPhone: existing.phone,
    paymentMethod: tx.paymentMethod,
    totalAmount: amount,
    providedInstruments: payload.paymentInstruments,
    defaultDate: tx.txDate,
    defaultReference: tx.reference || existing.code,
    defaultNotes: tx.notes,
    now,
  });
  return updated;
}

export async function localDeleteCustomerCreditTransaction(
  customerId: string,
  txId: string
): Promise<Customer> {
  const db = await openDb();
  const existing = await getFromStore<Customer>(db, STORE_CUSTOMERS, customerId);
  if (!existing) throw new Error('Customer not found');
  const updated: Customer = {
    ...existing,
    updatedAt: new Date().toISOString(),
    creditTransactions: (existing.creditTransactions || []).filter((tx) => tx.id !== txId),
  };
  await putInStore(db, STORE_CUSTOMERS, updated);
  await deleteLocalLinkedPaymentInstrumentsBySource(db, txId);
  return updated;
}

export async function localAddCustomerGalleryImages(
  customerId: string,
  items: CustomerGalleryPayload[]
): Promise<Customer> {
  const db = await openDb();
  const existing = await getFromStore<Customer>(db, STORE_CUSTOMERS, customerId);
  if (!existing) throw new Error('Customer not found');
  const now = new Date().toISOString();
  const newImages: CustomerGalleryImage[] = items
    .filter((item) =>
      Boolean(
        item.imageData &&
          (item.imageData.startsWith('data:image/') || item.imageData.startsWith('data:video/'))
      )
    )
    .map((item) => ({
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      customerId,
      title: (item.title || '').trim(),
      source: (item.source || 'upload') as CustomerImageSource,
      sourceUrl: (item.sourceUrl || '').trim(),
      imageData: String(item.imageData),
      createdAt: now,
    }));

  const updated: Customer = {
    ...existing,
    updatedAt: now,
    gallery: [...newImages, ...(existing.gallery || [])],
  };
  await putInStore(db, STORE_CUSTOMERS, updated);
  return updated;
}

export async function localDeleteCustomerGalleryImage(
  customerId: string,
  imageId: string
): Promise<Customer> {
  const db = await openDb();
  const existing = await getFromStore<Customer>(db, STORE_CUSTOMERS, customerId);
  if (!existing) throw new Error('Customer not found');
  const updated: Customer = {
    ...existing,
    updatedAt: new Date().toISOString(),
    gallery: (existing.gallery || []).filter((img) => img.id !== imageId),
  };
  await putInStore(db, STORE_CUSTOMERS, updated);
  return updated;
}

function resolveQrTokenFromInput(rawInput: string): string {
  let token = (rawInput || '').trim();
  if (!token) return '';
  try {
    if (/^https?:\/\//i.test(token)) {
      const parsed = new URL(token);
      let qrParam =
        parsed.searchParams.get('qr') ||
        parsed.searchParams.get('code') ||
        parsed.searchParams.get('product');
      if (!qrParam && parsed.hash) {
        const qIdx = parsed.hash.indexOf('?');
        if (qIdx >= 0) {
          const hp = new URLSearchParams(parsed.hash.slice(qIdx));
          qrParam = hp.get('qr') || hp.get('code') || hp.get('product');
        }
      }
      if (qrParam) token = qrParam.trim();
    } else if (token.includes('?qr=')) {
      const idx = token.indexOf('?qr=');
      const qEnd = token.indexOf('#', idx);
      const queryPart = qEnd >= 0 ? token.slice(idx, qEnd) : token.slice(idx);
      const params = new URLSearchParams(queryPart);
      const qrParam = params.get('qr');
      if (qrParam) token = qrParam.trim();
    }
  } catch {
    // ignore URL parse error
  }
  if (token.toUpperCase().startsWith('GA-QR:')) {
    token = token.slice(6).trim();
  }
  return token.replace(/\/+$/, '');
}

async function buildLocalDigitalFile(db: IDBDatabase, rawProduct: Product): Promise<ProductDigitalFile> {
  const product = normalizeProductRecord(rawProduct);
  const allInvoices = await getAllFromStore<PosInvoice>(db, STORE_INVOICES);
  const invoices = allInvoices
    .filter(
      (inv) =>
        inv.productId === product.id ||
        (Array.isArray(inv.items) && inv.items.some((item) => item.productId === product.id))
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const allHistory = await getAllFromStore<ProductHistoryEvent>(db, STORE_HISTORY);
  let history = allHistory
    .filter((ev) => ev.productId === product.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (history.length === 0) {
    const fallbackEv: ProductHistoryEvent = {
      id: `${product.id}-init`,
      productId: product.id,
      eventType: 'created',
      summary: `${product.code}`,
      details: product.supplier || '',
      quantityDelta: product.quantity,
      quantityAfter: product.quantity,
      createdAt: product.createdAt,
    };
    history = [fallbackEv];
  }

  let totalUnitsSold = 0;
  let totalRevenueMad = 0;
  for (const inv of invoices) {
    const matched = (inv.items || []).filter((item) => item.productId === product.id);
    if (matched.length > 0) {
      for (const item of matched) {
        totalUnitsSold += Number(item.quantity) || 0;
        totalRevenueMad += Number(item.totalPrice) || 0;
      }
    } else if (inv.productId === product.id) {
      totalUnitsSold += Number(inv.quantity) || 0;
      totalRevenueMad += Number(inv.totalPrice) || 0;
    }
  }

  return {
    product,
    invoices,
    history,
    salesStats: {
      totalUnitsSold,
      totalRevenueMad,
      totalInvoices: invoices.length,
      lastSaleDate: invoices[0]?.saleDate || '',
    },
  };
}

export async function localGetProductDigitalFileByQr(
  qrInput: string,
  logScan = false
): Promise<ProductDigitalFile> {
  const db = await openDb();
  await ensureSeeded(db);
  const token = resolveQrTokenFromInput(qrInput);
  const stripped = token.toUpperCase().startsWith('GA-QR-') ? token.slice(6).trim() : token;
  const all = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  const found = all.find(
    (p) =>
      p.id === token ||
      (p.qrToken || '').toLowerCase() === token.toLowerCase() ||
      p.code.toLowerCase() === stripped.toLowerCase() ||
      p.photos.some((ph) => ph.photoCode.toLowerCase() === stripped.toLowerCase())
  );
  if (!found) throw new Error('Product not found for QR code');
  if (logScan) {
    await appendHistoryEvent(db, {
      productId: found.id,
      eventType: 'qr_scanned' as ProductHistoryEventType,
      summary: `QR (${found.code})`,
      details: '',
      quantityDelta: 0,
      quantityAfter: found.quantity,
      createdAt: new Date().toISOString(),
    });
  }
  return buildLocalDigitalFile(db, found);
}

export async function localGetProductDigitalFile(
  productId: string,
  logScan = false
): Promise<ProductDigitalFile> {
  const db = await openDb();
  await ensureSeeded(db);
  const found = await getFromStore<Product>(db, STORE_PRODUCTS, productId);
  if (!found) throw new Error('Product not found');
  if (logScan) {
    await appendHistoryEvent(db, {
      productId: found.id,
      eventType: 'qr_scanned' as ProductHistoryEventType,
      summary: `QR (${found.code})`,
      details: '',
      quantityDelta: 0,
      quantityAfter: found.quantity,
      createdAt: new Date().toISOString(),
    });
  }
  return buildLocalDigitalFile(db, found);
}

function formatLocalBlNumber(seq: number, dateStr?: string): string {
  return `BL${getYYMM(dateStr)}${String(Math.max(1, Math.floor(seq))).padStart(4, '0')}`;
}

function parseLocalBlSeq(raw: string | number | undefined): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1) {
    return Math.floor(raw);
  }
  if (typeof raw === 'string') {
    return extractSeqFromMonthlyNumber(raw, 'BL');
  }
  return null;
}

async function getLocalNextBlSeq(
  db: IDBDatabase,
  existingInvoices?: PosInvoice[],
  dateStr?: string
): Promise<number> {
  const row = await getFromStore<{ key: string; value: number }>(db, STORE_SETTINGS, 'next_bl_seq');
  if (row && Number.isFinite(Number(row.value)) && Number(row.value) >= 1) {
    return Math.floor(Number(row.value));
  }
  const yymm = getYYMM(dateStr);
  const all = existingInvoices || (await getAllFromStore<PosInvoice>(db, STORE_INVOICES));
  let maxNum = 0;
  for (const inv of all) {
    for (const candidate of [inv.invoiceNumber, inv.blNumber]) {
      if (!candidate) continue;
      if (candidate.startsWith(`BL${yymm}`)) {
        const n = extractSeqFromMonthlyNumber(candidate, 'BL');
        if (n && n > maxNum) maxNum = n;
      } else if (candidate.startsWith('BL-')) {
        const n = Number.parseInt(candidate.slice(3), 10);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
  }
  return maxNum + 1;
}

export async function localSetNextBlSequence(
  nextSeqOrLabel: number | string
): Promise<{ nextBlSeq: number; blNumber: string }> {
  const db = await openDb();
  const parsed = parseLocalBlSeq(nextSeqOrLabel) || 1;
  const nextBlSeq = Math.max(1, parsed);
  await putInStore(db, STORE_SETTINGS, { key: 'next_bl_seq', value: nextBlSeq });
  return { nextBlSeq, blNumber: formatLocalBlNumber(nextBlSeq) };
}

export async function localListPosSales(): Promise<{
  invoices: PosInvoice[];
  summary: PosSummary;
}> {
  const db = await openDb();
  await ensureSeeded(db);
  const invoices: PosInvoice[] = (await getAllFromStore<PosInvoice>(db, STORE_INVOICES)).map((inv) => {
    const cleanBreakdown: PosPaymentSplit[] = Array.isArray(inv.paymentBreakdown)
      ? inv.paymentBreakdown.map((split) => ({
          ...split,
          ...(split.transferDetails
            ? { transferDetails: sanitizePaymentTransferDetails(split.transferDetails, split.method) }
            : {}),
          ...(split.cardDetails
            ? { cardDetails: sanitizeCardTerminalDetails(split.cardDetails) }
            : {}),
        }))
      : [];
    const normalizedCardDetails =
      sanitizeCardTerminalDetails(inv.cardDetails) ||
      cleanBreakdown.find((b) => b.method === 'card' && b.cardDetails)?.cardDetails;
    return {
      ...inv,
      documentType: 'bl' as const,
      blNumber: inv.blNumber || inv.invoiceNumber,
      paymentBreakdown: cleanBreakdown,
      ...(normalizedCardDetails ? { cardDetails: normalizedCardDetails } : {}),
      printCount: Number(inv.printCount) || 0,
      items:
        Array.isArray(inv.items) && inv.items.length > 0
          ? inv.items
          : [
              {
                productId: inv.productId,
                productCode: inv.productCode,
                productName: inv.productName,
                category: inv.category || '',
                warehouseId: inv.warehouseId || '',
                warehouseName: inv.warehouseName || '',
                quantity: Number(inv.quantity) || 1,
                unitPrice: Number(inv.unitPrice) || 0,
                discountPercent: 0,
                totalPrice: Number(inv.totalPrice) || 0,
                purchasePrice: Number(inv.purchasePrice) || 0,
              },
            ],
    };
  });
  invoices.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const totalRevenueMad = invoices.reduce((s, inv) => s + (Number(inv.totalPrice) || 0), 0);
  const totalCostMad = invoices.reduce((s, inv) => {
    if (Array.isArray(inv.items) && inv.items.length > 0) {
      return (
        s +
        inv.items.reduce(
          (sum, item) => sum + (Number(item.purchasePrice) || 0) * (Number(item.quantity) || 1),
          0
        )
      );
    }
    return s + (Number(inv.purchasePrice) || 0) * (Number(inv.quantity) || 1);
  }, 0);
  const totalUnitsSold = invoices.reduce((s, inv) => s + (Number(inv.quantity) || 0), 0);
  const today = new Date().toISOString().slice(0, 10);
  const totalFormalInvoices = 0;
  const totalBlCount = invoices.length;
  const todayBlCount = invoices.filter(
    (inv) => (inv.saleDate || '').slice(0, 10) === today
  ).length;
  const nextBlSeq = await getLocalNextBlSeq(db, invoices);
  return {
    invoices,
    summary: {
      totalInvoices: invoices.length,
      totalFormalInvoices,
      totalBlCount,
      todayBlCount,
      totalUnitsSold,
      totalRevenueMad,
      totalProfitMad: totalRevenueMad - totalCostMad,
      nextBlSeq,
    },
  };
}

export async function localCreatePosSale(payload: PosSalePayload): Promise<{
  invoice: PosInvoice;
  digitalFile: ProductDigitalFile;
  summary: InventorySummary;
  nextBlSeq: number;
}> {
  const db = await openDb();
  await ensureSeeded(db);
  const allProducts = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  const rawLineItems =
    Array.isArray(payload.items) && payload.items.length > 0
      ? payload.items
      : payload.productId
        ? [{ productId: payload.productId, quantity: payload.quantity ?? 1, unitPrice: payload.unitPrice, discountPercent: 0 }]
        : [];
  if (rawLineItems.length === 0) throw new Error('At least one product is required');

  const resolved: Array<{
    product: Product;
    quantity: number;
    unitPrice: number;
    discountPercent: number;
    totalPrice: number;
    purchasePrice: number;
  }> = [];

  const neededByProduct = new Map<string, number>();
  for (const item of rawLineItems) {
    const prod = allProducts.find((p) => p.id === item.productId);
    if (!prod) throw new Error('Product not found');
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const totalNeeded = (neededByProduct.get(prod.id) || 0) + qty;
    if (prod.quantity < totalNeeded) throw new Error('OUT_OF_STOCK');
    neededByProduct.set(prod.id, totalNeeded);
    const unitPrice =
      typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice)
        ? Math.max(0, item.unitPrice)
        : prod.sellingPrice;
    const discountPercent =
      typeof item.discountPercent === 'number' && Number.isFinite(item.discountPercent)
        ? Math.max(0, Math.min(100, item.discountPercent))
        : 0;
    resolved.push({
      product: prod,
      quantity: qty,
      unitPrice,
      discountPercent,
      totalPrice: Math.round(qty * unitPrice * (1 - discountPercent / 100) * 100) / 100,
      purchasePrice: (Number(prod.referencePrice) || 0) + (Number(prod.expenses) || 0),
    });
  }

  const allInvoices = await getAllFromStore<PosInvoice>(db, STORE_INVOICES);
  const documentType = 'bl' as const;
  const saleDateStr = (payload.saleDate || new Date().toISOString().slice(0, 10)).trim();
  let nextBlSeq = await getLocalNextBlSeq(db, allInvoices, saleDateStr);
  let seqCandidate = parseLocalBlSeq(payload.blNumber) ?? nextBlSeq;
  while (
    allInvoices.some(
      (inv) =>
        inv.invoiceNumber === formatLocalBlNumber(seqCandidate, saleDateStr) ||
        inv.blNumber === formatLocalBlNumber(seqCandidate, saleDateStr)
    )
  ) {
    seqCandidate += 1;
  }
  const blNumber = formatLocalBlNumber(seqCandidate, saleDateStr);
  const invoiceNumber = blNumber;
  nextBlSeq = seqCandidate + 1;
  await putInStore(db, STORE_SETTINGS, { key: 'next_bl_seq', value: nextBlSeq });

  const now = new Date().toISOString();

  let customerName = (payload.customerName || '').trim();
  let customerAddress = (payload.customerAddress || '').trim();
  let customerPhone = (payload.customerPhone || '').trim();
  const customerId = (payload.customerId || '').trim();
  const customerRecord = customerId ? await getFromStore<Customer>(db, STORE_CUSTOMERS, customerId) : undefined;
  if (customerRecord) {
    if (!customerName) customerName = customerRecord.name;
    if (!customerPhone) customerPhone = customerRecord.phone;
    if (!customerAddress) {
      customerAddress = [customerRecord.address, customerRecord.city].filter(Boolean).join(', ');
    }
  }

  const updatedProductsMap = new Map<string, Product>();
  const newCustomerPurchases: CustomerPurchase[] = [];
  const payMethodForPurchases = (payload.paymentMethod || 'cash') as PurchasePaymentMethod;
  const cleanBreakdownForCredit = Array.isArray(payload.paymentBreakdown)
    ? payload.paymentBreakdown.filter((b) => Number(b.amount) > 0)
    : [];
  const totalSaleMad = Math.round(resolved.reduce((s, r) => s + r.totalPrice, 0) * 100) / 100;
  const creditSplitMad =
    payMethodForPurchases === 'credit'
      ? totalSaleMad
      : payMethodForPurchases === 'mixed'
        ? Math.round(
            cleanBreakdownForCredit
              .filter((b) => b.method === 'credit')
              .reduce((s, b) => s + (Number(b.amount) || 0), 0) * 100
          ) / 100
        : 0;
  let allocatedCreditSoFar = 0;

  for (let entryIdx = 0; entryIdx < resolved.length; entryIdx++) {
    const entry = resolved[entryIdx];
    const baseProd = updatedProductsMap.get(entry.product.id) || entry.product;
    const nextQty = Math.max(0, baseProd.quantity - entry.quantity);
    const updatedProduct: Product = {
      ...baseProd,
      quantity: nextQty,
      updatedAt: now,
    };
    updatedProductsMap.set(entry.product.id, updatedProduct);

    let itemCreditMad = 0;
    if (creditSplitMad > 0 && totalSaleMad > 0) {
      if (entryIdx === resolved.length - 1) {
        itemCreditMad = Math.max(
          0,
          Math.round((creditSplitMad - allocatedCreditSoFar) * 100) / 100
        );
      } else {
        itemCreditMad =
          Math.round(((entry.totalPrice / totalSaleMad) * creditSplitMad) * 100) / 100;
        allocatedCreditSoFar = Math.round((allocatedCreditSoFar + itemCreditMad) * 100) / 100;
      }
    }

    const sanitizedTopCardDetails: CardTerminalDetails | undefined =
      sanitizeCardTerminalDetails(payload.cardDetails) ||
      (Array.isArray(payload.paymentBreakdown)
        ? sanitizeCardTerminalDetails(
            payload.paymentBreakdown.find((b) => b.method === 'card' && b.cardDetails)?.cardDetails
          )
        : undefined);
    const sanitizedTopPaymentDetails = sanitizePaymentTransferDetails(
      payload.paymentDetails,
      payMethodForPurchases
    );

    if (customerRecord) {
      newCustomerPurchases.push({
        id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
        customerId,
        productId: entry.product.id,
        productCode: entry.product.code,
        productName: entry.product.name,
        quantity: entry.quantity,
        unitPrice: entry.unitPrice,
        totalPrice: entry.totalPrice,
        creditAmount: itemCreditMad,
        purchaseDate: payload.saleDate || now.slice(0, 10),
        paymentMethod: payMethodForPurchases,
        ...(sanitizedTopPaymentDetails ? { paymentDetails: sanitizedTopPaymentDetails } : {}),
        ...(sanitizedTopCardDetails ? { cardDetails: sanitizedTopCardDetails } : {}),
        notes: payload.notes ? `${invoiceNumber} · ${payload.notes}` : invoiceNumber,
        createdAt: now,
      });
    }

    await appendHistoryEvent(db, {
      productId: entry.product.id,
      eventType: 'sold',
      summary: `${invoiceNumber} (-${entry.quantity})`,
      details: customerName ? `${customerName} · ${entry.totalPrice} MAD` : `${entry.totalPrice} MAD`,
      quantityDelta: -entry.quantity,
      quantityAfter: nextQty,
      createdAt: now,
    });
    await appendHistoryEvent(db, {
      productId: entry.product.id,
      eventType: 'invoice_created',
      summary: `${invoiceNumber}`,
      details: `${entry.totalPrice} MAD`,
      quantityDelta: 0,
      quantityAfter: nextQty,
      createdAt: now,
    });
  }

  for (const updatedProd of updatedProductsMap.values()) {
    await putInStore(db, STORE_PRODUCTS, updatedProd);
  }

  if (customerRecord && newCustomerPurchases.length > 0) {
    await putInStore<Customer>(db, STORE_CUSTOMERS, {
      ...customerRecord,
      updatedAt: now,
      purchases: [...newCustomerPurchases, ...(customerRecord.purchases || [])],
    });
  }

  const invoiceItems: PosInvoiceItem[] = resolved.map((entry) => ({
    productId: entry.product.id,
    productCode: entry.product.code,
    productName: entry.product.name,
    category: entry.product.category || '',
    color: entry.product.color || '',
    warehouseId: entry.product.warehouseId || '',
    warehouseName: entry.product.warehouseName || '',
    supplier: entry.product.supplier || '',
    quantity: entry.quantity,
    unitPrice: entry.unitPrice,
    discountPercent: entry.discountPercent,
    totalPrice: entry.totalPrice,
    purchasePrice: entry.purchasePrice,
  }));

  const primaryProduct = resolved[0].product;
  const totalQuantity = invoiceItems.reduce((s, i) => s + i.quantity, 0);
  const grandTotalPrice = Math.round(invoiceItems.reduce((s, i) => s + i.totalPrice, 0) * 100) / 100;
  const avgUnitPrice = totalQuantity > 0 ? Math.round((grandTotalPrice / totalQuantity) * 100) / 100 : 0;
  const totalPurchaseCost = invoiceItems.reduce((s, i) => s + i.purchasePrice * i.quantity, 0);
  const avgPurchaseCost = totalQuantity > 0 ? Math.round((totalPurchaseCost / totalQuantity) * 100) / 100 : 0;
  const payMethod = (payload.paymentMethod || 'cash') as PurchasePaymentMethod;
  const rawTopCard = sanitizeCardTerminalDetails(payload.cardDetails);
  const rawTopTransfer = sanitizePaymentTransferDetails(payload.paymentDetails, payMethod);
  const rawBreakdown: PosPaymentSplit[] =
    Array.isArray(payload.paymentBreakdown) && payload.paymentBreakdown.length > 0
      ? payload.paymentBreakdown.filter((b) => Number(b.amount) > 0)
      : [{ method: payMethod === 'mixed' ? 'cash' : payMethod, amount: grandTotalPrice }];
  const cleanBreakdown: PosPaymentSplit[] = rawBreakdown.map((b) => {
    const cleanTransfer = sanitizePaymentTransferDetails(b.transferDetails, b.method);
    const cleanCard =
      b.method === 'card'
        ? sanitizeCardTerminalDetails(b.cardDetails) || rawTopCard
        : undefined;
    return {
      method: b.method,
      amount: Number(b.amount) || 0,
      ...(cleanTransfer ? { transferDetails: cleanTransfer } : {}),
      ...(cleanCard ? { cardDetails: cleanCard } : {}),
    };
  });
  const finalCardDetails =
    rawTopCard || cleanBreakdown.find((b) => b.method === 'card' && b.cardDetails)?.cardDetails;

  const invoice: PosInvoice = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    invoiceNumber,
    documentType,
    blNumber,
    productId: primaryProduct.id,
    productCode:
      invoiceItems.length === 1 ? primaryProduct.code : invoiceItems.map((i) => i.productCode).join(', '),
    productName:
      invoiceItems.length === 1
        ? primaryProduct.name
        : `${primaryProduct.name} (+${invoiceItems.length - 1})`,
    category: primaryProduct.category || '',
    warehouseId: primaryProduct.warehouseId || '',
    warehouseName: primaryProduct.warehouseName || '',
    items: invoiceItems,
    customerId,
    customerName,
    customerAddress,
    customerPhone,
    quantity: totalQuantity,
    unitPrice: avgUnitPrice,
    totalPrice: grandTotalPrice,
    purchasePrice: avgPurchaseCost,
    paymentMethod: payMethod,
    paymentBreakdown: cleanBreakdown,
    ...(rawTopTransfer ? { paymentDetails: rawTopTransfer } : {}),
    ...(finalCardDetails ? { cardDetails: finalCardDetails } : {}),
    saleDate: payload.saleDate || now.slice(0, 10),
    notes: (payload.notes || '').trim(),
    printCount: 0,
    createdAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_INVOICES, invoice);

  await syncLocalAutoPaymentInstruments(db, {
    sourceType: 'sale',
    sourceId: invoice.id,
    direction: 'incoming',
    partyRole: 'client',
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    blNumber: invoice.blNumber || invoice.invoiceNumber,
    customerId: invoice.customerId,
    customerName: invoice.customerName,
    customerPhone: invoice.customerPhone,
    paymentMethod: payMethod,
    totalAmount: grandTotalPrice,
    paymentBreakdown: cleanBreakdown,
    providedInstruments: payload.paymentInstruments,
    defaultDate: invoice.saleDate,
    defaultReference: invoice.blNumber || invoice.invoiceNumber,
    defaultNotes: invoice.notes,
    now,
  });

  const nextProducts = allProducts.map((p) => updatedProductsMap.get(p.id) || p);
  const primaryUpdated = updatedProductsMap.get(primaryProduct.id) || primaryProduct;
  return {
    invoice,
    digitalFile: await buildLocalDigitalFile(db, primaryUpdated),
    summary: computeSummary(nextProducts),
    nextBlSeq,
  };
}

export async function localConvertBlToInvoice(invoiceId: string): Promise<PosInvoice> {
  const db = await openDb();
  const inv = await getFromStore<PosInvoice>(db, STORE_INVOICES, invoiceId);
  if (!inv) throw new Error('BL not found');
  const normalized: PosInvoice = {
    ...inv,
    documentType: 'bl',
    blNumber: inv.blNumber || inv.invoiceNumber,
  };
  return normalized;
}

export async function localMarkInvoicePrinted(invoiceId: string): Promise<PosInvoice> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const inv = await getFromStore<PosInvoice>(db, STORE_INVOICES, invoiceId);
  if (!inv) throw new Error('Invoice not found');
  const updated: PosInvoice = {
    ...inv,
    printCount: (Number(inv.printCount) || 0) + 1,
  };
  await putInStore(db, STORE_INVOICES, updated);
  return updated;
}

export async function localDeletePosSale(invoiceId: string): Promise<void> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const inv = await getFromStore<PosInvoice>(db, STORE_INVOICES, invoiceId);
  if (!inv) return;
  await deleteFromStore(db, STORE_INVOICES, invoiceId);
  const items: PosInvoiceItem[] =
    Array.isArray(inv.items) && inv.items.length > 0
      ? inv.items
      : [
          {
            productId: inv.productId,
            productCode: inv.productCode,
            productName: inv.productName,
            quantity: Number(inv.quantity) || 1,
            unitPrice: Number(inv.unitPrice) || 0,
            totalPrice: Number(inv.totalPrice) || 0,
            purchasePrice: Number(inv.purchasePrice) || 0,
          },
        ];

  const now = new Date().toISOString();
  for (const item of items) {
    const product = await getFromStore<Product>(db, STORE_PRODUCTS, item.productId);
    if (product) {
      const qtyToRestore = Number(item.quantity) || 1;
      const restoredQty = (Number(product.quantity) || 0) + qtyToRestore;
      await putInStore(db, STORE_PRODUCTS, {
        ...product,
        quantity: restoredQty,
        updatedAt: now,
      });
      await appendHistoryEvent(db, {
        productId: product.id,
        eventType: 'restocked',
        summary: `${inv.invoiceNumber} (+${qtyToRestore})`,
        details: `+${qtyToRestore}`,
        quantityDelta: qtyToRestore,
        quantityAfter: restoredQty,
        createdAt: now,
      });
    }
  }
  await deleteLocalLinkedPaymentInstrumentsBySource(db, invoiceId, invoiceId);
}

async function deleteLocalLinkedPaymentInstrumentsBySource(
  db: IDBDatabase,
  sourceId: string,
  invoiceId?: string
): Promise<PaymentInstrument[]> {
  const allInst = await getAllFromStore<PaymentInstrument>(db, STORE_PAYMENT_INSTRUMENTS);
  const removed: PaymentInstrument[] = [];
  for (const inst of allInst) {
    if (inst.sourceId === sourceId || (invoiceId && inst.invoiceId === invoiceId)) {
      removed.push(inst);
      await deleteFromStore(db, STORE_PAYMENT_INSTRUMENTS, inst.id);
    }
  }
  return removed;
}

async function syncLocalAutoPaymentInstruments(
  db: IDBDatabase,
  opts: {
    sourceType: PaymentInstrumentSourceType;
    sourceId: string;
    direction: PaymentInstrumentDirection;
    partyRole: PaymentInstrumentPartyRole;
    invoiceId?: string;
    invoiceNumber?: string;
    blNumber?: string;
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    supplierId?: string;
    supplierName?: string;
    supplierPhone?: string;
    paymentMethod: PurchasePaymentMethod;
    totalAmount: number;
    paymentBreakdown?: PosPaymentSplit[];
    providedInstruments?: PosSaleInstrumentInput[];
    defaultDate: string;
    defaultReference?: string;
    defaultNotes?: string;
    now?: string;
  }
): Promise<void> {
  const now = opts.now || new Date().toISOString();
  const prevRemoved = await deleteLocalLinkedPaymentInstrumentsBySource(
    db,
    opts.sourceId,
    opts.invoiceId
  );

  const targetAmounts = new Map<'check' | 'bill_of_exchange', number>();
  if (opts.paymentMethod === 'check' || opts.paymentMethod === 'bill_of_exchange') {
    targetAmounts.set(
      opts.paymentMethod,
      Math.max(0, Math.round((Number(opts.totalAmount) || 0) * 100) / 100)
    );
  } else if (opts.paymentMethod === 'mixed' && Array.isArray(opts.paymentBreakdown)) {
    for (const entry of opts.paymentBreakdown) {
      if (
        (entry?.method === 'check' || entry?.method === 'bill_of_exchange') &&
        Number(entry.amount) > 0
      ) {
        const prevAmt = targetAmounts.get(entry.method) || 0;
        targetAmounts.set(
          entry.method,
          Math.round((prevAmt + Number(entry.amount)) * 100) / 100
        );
      }
    }
  }

  if (targetAmounts.size === 0) return;

  const storeNameRow = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'storeName'
  );
  const defaultAdminHolder =
    typeof storeNameRow?.value === 'string' && storeNameRow.value.trim()
      ? storeNameRow.value.trim()
      : 'Administration';
  const defaultHolder =
    opts.partyRole === 'administration'
      ? defaultAdminHolder
      : (opts.customerName || '').trim() || 'Client';
  const defaultPhone =
    opts.partyRole === 'administration'
      ? (opts.supplierPhone || '').trim()
      : (opts.customerPhone || '').trim();
  const providedList = Array.isArray(opts.providedInstruments) ? opts.providedInstruments : [];

  for (const [instType, expectedAmount] of targetAmounts.entries()) {
    const matching = providedList.filter((item) => item?.instrumentType === instType);
    const itemsToInsert: PosSaleInstrumentInput[] =
      matching.length > 0
        ? matching
        : [
            {
              instrumentType: instType,
              holderName: defaultHolder,
              customerPhone: defaultPhone,
              bankName: '',
              instrumentNumber: opts.blNumber || opts.defaultReference || '',
              amount: expectedAmount,
              blNumber: opts.blNumber || opts.defaultReference || '',
              receiptDate: opts.defaultDate,
              dueDate: opts.defaultDate,
              notes: opts.defaultNotes || '',
            },
          ];

    const perFallbackAmt =
      itemsToInsert.length > 0
        ? Math.round((expectedAmount / itemsToInsert.length) * 100) / 100
        : expectedAmount;

    for (let idx = 0; idx < itemsToInsert.length; idx++) {
      const rawItem = itemsToInsert[idx];
      const prevSameType = prevRemoved.find((r) => r.instrumentType === instType);
      const rawAmt = Number(rawItem.amount);
      const finalAmount =
        Number.isFinite(rawAmt) && rawAmt > 0 ? Math.round(rawAmt * 100) / 100 : perFallbackAmt;
      const receiptDate = (rawItem.receiptDate || '').trim() || opts.defaultDate;
      const dueDate = (rawItem.dueDate || '').trim() || receiptDate;
      const status: PaymentInstrumentStatus =
        rawItem.status || (idx === 0 && prevSameType ? prevSameType.status : 'pending');
      const phone = (rawItem.customerPhone || '').trim() || defaultPhone;

      const instrument: PaymentInstrument = {
        id: crypto.randomUUID ? crypto.randomUUID() : `pi-${Date.now()}-${Math.random()}`,
        instrumentType: instType,
        direction: opts.direction,
        partyRole: opts.partyRole,
        sourceType: opts.sourceType,
        sourceId: opts.sourceId,
        invoiceId: opts.invoiceId || '',
        invoiceNumber: opts.invoiceNumber || '',
        blNumber: (rawItem.blNumber || opts.blNumber || opts.defaultReference || '').trim(),
        customerId: opts.customerId || '',
        customerName: opts.customerName || '',
        customerPhone: opts.partyRole === 'client' ? phone : opts.customerPhone || '',
        supplierId: opts.supplierId || '',
        supplierName: opts.supplierName || '',
        supplierPhone: opts.partyRole === 'administration' ? phone : opts.supplierPhone || '',
        holderName: (rawItem.holderName || '').trim() || defaultHolder,
        bankName: (rawItem.bankName || '').trim(),
        instrumentNumber:
          (rawItem.instrumentNumber || '').trim() ||
          (opts.blNumber || opts.defaultReference || '').trim(),
        amount: finalAmount,
        receiptDate,
        dueDate,
        status,
        notes: (rawItem.notes || opts.defaultNotes || '').trim(),
        createdAt: now,
        updatedAt: now,
        ...getLocalAuditStamp(),
      };
      await putInStore(db, STORE_PAYMENT_INSTRUMENTS, instrument);
    }
  }
}

function computeLocalPortfolioSummary(instruments: PaymentInstrument[]): PaymentPortfolioSummary {
  const today = new Date().toISOString().slice(0, 10);
  const in7 = new Date();
  in7.setDate(in7.getDate() + 7);
  const in7Iso = in7.toISOString().slice(0, 10);
  let pendingCount = 0;
  let pendingAmountMad = 0;
  let dueSoonCount = 0;
  let dueSoonAmountMad = 0;
  let overdueCount = 0;
  let overdueAmountMad = 0;
  let dueTodayCount = 0;
  let dueTodayAmountMad = 0;
  let incomingPendingCount = 0;
  let incomingPendingAmountMad = 0;
  let outgoingPendingCount = 0;
  let outgoingPendingAmountMad = 0;
  let collectedCount = 0;
  let collectedAmountMad = 0;
  let bouncedCount = 0;
  let bouncedAmountMad = 0;

  for (const inst of instruments) {
    const amt = Number(inst.amount) || 0;
    if (inst.status === 'pending' || inst.status === 'deposited') {
      pendingCount += 1;
      pendingAmountMad += amt;
      if (inst.direction === 'outgoing' || inst.partyRole === 'administration') {
        outgoingPendingCount += 1;
        outgoingPendingAmountMad += amt;
      } else {
        incomingPendingCount += 1;
        incomingPendingAmountMad += amt;
      }
      const due = (inst.dueDate || inst.receiptDate || today).slice(0, 10);
      if (due < today) {
        overdueCount += 1;
        overdueAmountMad += amt;
      } else if (due === today) {
        dueTodayCount += 1;
        dueTodayAmountMad += amt;
      }
      if (due <= in7Iso) {
        dueSoonCount += 1;
        dueSoonAmountMad += amt;
      }
    } else if (inst.status === 'collected') {
      collectedCount += 1;
      collectedAmountMad += amt;
    } else if (inst.status === 'bounced') {
      bouncedCount += 1;
      bouncedAmountMad += amt;
    }
  }

  return {
    totalCount: instruments.length,
    pendingCount,
    pendingAmountMad: Math.round(pendingAmountMad * 100) / 100,
    dueSoonCount,
    dueSoonAmountMad: Math.round(dueSoonAmountMad * 100) / 100,
    overdueCount,
    overdueAmountMad: Math.round(overdueAmountMad * 100) / 100,
    dueTodayCount,
    dueTodayAmountMad: Math.round(dueTodayAmountMad * 100) / 100,
    incomingPendingCount,
    incomingPendingAmountMad: Math.round(incomingPendingAmountMad * 100) / 100,
    outgoingPendingCount,
    outgoingPendingAmountMad: Math.round(outgoingPendingAmountMad * 100) / 100,
    collectedCount,
    collectedAmountMad: Math.round(collectedAmountMad * 100) / 100,
    bouncedCount,
    bouncedAmountMad: Math.round(bouncedAmountMad * 100) / 100,
  };
}

export async function localListPaymentInstruments(): Promise<{
  instruments: PaymentInstrument[];
  summary: PaymentPortfolioSummary;
}> {
  const db = await openDb();
  await ensureSeeded(db);
  const instruments = await getAllFromStore<PaymentInstrument>(db, STORE_PAYMENT_INSTRUMENTS);
  instruments.sort(
    (a, b) =>
      (a.dueDate || '').localeCompare(b.dueDate || '') ||
      (b.receiptDate || '').localeCompare(a.receiptDate || '')
  );
  return { instruments, summary: computeLocalPortfolioSummary(instruments) };
}

export async function localCreatePaymentInstrument(
  payload: PaymentInstrumentPayload
): Promise<{ instrument: PaymentInstrument; summary: PaymentPortfolioSummary }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const now = new Date().toISOString();
  const recDate = (payload.receiptDate || '').trim() || now.slice(0, 10);
  const dueDate = (payload.dueDate || '').trim() || recDate;
  const partyRole: PaymentInstrumentPartyRole =
    payload.partyRole === 'administration' || payload.direction === 'outgoing'
      ? 'administration'
      : 'client';
  const direction: PaymentInstrumentDirection =
    payload.direction === 'outgoing' || partyRole === 'administration' ? 'outgoing' : 'incoming';
  const instrument: PaymentInstrument = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    instrumentType: payload.instrumentType,
    direction,
    partyRole,
    sourceType: payload.sourceType || 'manual',
    sourceId: (payload.sourceId || '').trim(),
    invoiceId: (payload.invoiceId || '').trim(),
    invoiceNumber: (payload.invoiceNumber || '').trim(),
    blNumber: (payload.blNumber || '').trim(),
    customerId: (payload.customerId || '').trim(),
    customerName: (payload.customerName || (partyRole === 'client' ? payload.holderName : '') || '').trim(),
    customerPhone: (payload.customerPhone || '').trim(),
    supplierId: (payload.supplierId || '').trim(),
    supplierName: (payload.supplierName || '').trim(),
    supplierPhone: (payload.supplierPhone || '').trim(),
    holderName: (payload.holderName || '').trim(),
    bankName: (payload.bankName || '').trim(),
    instrumentNumber: (payload.instrumentNumber || '').trim(),
    amount: Math.round((Number(payload.amount) || 0) * 100) / 100,
    receiptDate: recDate,
    dueDate,
    status: (payload.status || 'pending') as PaymentInstrumentStatus,
    notes: (payload.notes || '').trim(),
    createdAt: now,
    updatedAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_PAYMENT_INSTRUMENTS, instrument);
  const all = await getAllFromStore<PaymentInstrument>(db, STORE_PAYMENT_INSTRUMENTS);
  return { instrument, summary: computeLocalPortfolioSummary(all) };
}

export async function localUpdatePaymentInstrument(
  id: string,
  payload: Partial<PaymentInstrumentPayload>
): Promise<{ instrument: PaymentInstrument; summary: PaymentPortfolioSummary }> {
  const db = await openDb();
  const existing = await getFromStore<PaymentInstrument>(db, STORE_PAYMENT_INSTRUMENTS, id);
  if (!existing) throw new Error('Payment instrument not found');
  const nextPartyRole = payload.partyRole ?? existing.partyRole ?? 'client';
  const nextDirection =
    payload.direction ??
    (nextPartyRole === 'administration' ? 'outgoing' : existing.direction ?? 'incoming');
  const updated: PaymentInstrument = {
    ...existing,
    instrumentType: payload.instrumentType ?? existing.instrumentType,
    direction: nextDirection,
    partyRole: nextPartyRole,
    blNumber: payload.blNumber !== undefined ? payload.blNumber.trim() : existing.blNumber,
    customerName: payload.customerName !== undefined ? payload.customerName.trim() : existing.customerName,
    customerPhone: payload.customerPhone !== undefined ? payload.customerPhone.trim() : existing.customerPhone,
    supplierName: payload.supplierName !== undefined ? payload.supplierName.trim() : existing.supplierName,
    supplierPhone: payload.supplierPhone !== undefined ? payload.supplierPhone.trim() : existing.supplierPhone,
    holderName: payload.holderName !== undefined ? payload.holderName.trim() : existing.holderName,
    bankName: payload.bankName !== undefined ? payload.bankName.trim() : existing.bankName,
    instrumentNumber:
      payload.instrumentNumber !== undefined ? payload.instrumentNumber.trim() : existing.instrumentNumber,
    amount:
      typeof payload.amount === 'number' && Number.isFinite(payload.amount) && payload.amount > 0
        ? Math.round(payload.amount * 100) / 100
        : existing.amount,
    receiptDate: payload.receiptDate !== undefined ? payload.receiptDate.trim() : existing.receiptDate,
    dueDate: payload.dueDate !== undefined ? payload.dueDate.trim() : existing.dueDate,
    status: payload.status ?? existing.status,
    notes: payload.notes !== undefined ? payload.notes.trim() : existing.notes,
    updatedAt: new Date().toISOString(),
  };
  await putInStore(db, STORE_PAYMENT_INSTRUMENTS, updated);
  const all = await getAllFromStore<PaymentInstrument>(db, STORE_PAYMENT_INSTRUMENTS);
  return { instrument: updated, summary: computeLocalPortfolioSummary(all) };
}

export async function localDeletePaymentInstrument(
  id: string
): Promise<{ summary: PaymentPortfolioSummary }> {
  const db = await openDb();
  await deleteFromStore(db, STORE_PAYMENT_INSTRUMENTS, id);
  const all = await getAllFromStore<PaymentInstrument>(db, STORE_PAYMENT_INSTRUMENTS);
  return { summary: computeLocalPortfolioSummary(all) };
}

// Local Warehouses CRUD
function computeNextWarehouseCode(warehouses: Warehouse[]): string {
  let maxNum = 0;
  for (const w of warehouses) {
    if (w.code.startsWith('WH')) {
      const n = Number.parseInt(w.code.slice(2), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `WH${String(maxNum + 1).padStart(4, '0')}`;
}

export async function localListWarehouses(): Promise<{ warehouses: Warehouse[] }> {
  const db = await openDb();
  await ensureSeeded(db);
  await ensureDefaultLocalWarehouse(db);
  const all = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  all.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || a.createdAt.localeCompare(b.createdAt));
  return { warehouses: all };
}

export async function localCreateWarehouse(payload: WarehousePayload): Promise<Warehouse> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const all = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const now = new Date().toISOString();
  const id = crypto.randomUUID ? crypto.randomUUID() : `wh-${Date.now()}`;
  const isDefault = Boolean(payload.isDefault) || all.length === 0;
  if (isDefault) {
    for (const w of all) {
      if (w.isDefault) await putInStore(db, STORE_WAREHOUSES, { ...w, isDefault: false });
    }
  }
  const warehouse: Warehouse = {
    id,
    code: computeNextWarehouseCode(all),
    name: payload.name.trim(),
    location: payload.location.trim(),
    address: payload.address.trim(),
    phone: payload.phone.trim(),
    managerName: payload.managerName.trim(),
    notes: payload.notes.trim(),
    isDefault,
    createdAt: now,
    updatedAt: now,
  };
  await putInStore(db, STORE_WAREHOUSES, warehouse);
  return warehouse;
}

export async function localUpdateWarehouse(id: string, payload: WarehousePayload): Promise<Warehouse> {
  const db = await openDb();
  const all = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const existing = all.find((w) => w.id === id);
  if (!existing) throw new Error('Warehouse not found');
  const now = new Date().toISOString();
  const isDefault = payload.isDefault !== undefined ? Boolean(payload.isDefault) : existing.isDefault;
  if (isDefault) {
    for (const w of all) {
      if (w.id !== id && w.isDefault) {
        await putInStore(db, STORE_WAREHOUSES, { ...w, isDefault: false });
      }
    }
  }
  const updated: Warehouse = {
    ...existing,
    name: payload.name.trim(),
    location: payload.location.trim(),
    address: payload.address.trim(),
    phone: payload.phone.trim(),
    managerName: payload.managerName.trim(),
    notes: payload.notes.trim(),
    isDefault,
    updatedAt: now,
  };
  await putInStore(db, STORE_WAREHOUSES, updated);
  const allProducts = await getAllFromStore<Product>(db, STORE_PRODUCTS);
  for (const prod of allProducts) {
    if (prod.warehouseId === id) {
      await putInStore(db, STORE_PRODUCTS, { ...prod, warehouseName: updated.name });
    }
  }
  return updated;
}

export async function localDeleteWarehouse(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_WAREHOUSES, id);
  const defWh = await ensureDefaultLocalWarehouse(db);
  const allProducts = await getAllFromStore<Product>(db, STORE_PRODUCTS);
  for (const prod of allProducts) {
    if (prod.warehouseId === id) {
      await putInStore(db, STORE_PRODUCTS, {
        ...prod,
        warehouseId: defWh.id,
        warehouseName: defWh.name,
      });
    }
  }
}

// Local Suppliers CRUD
function computeNextSupplierCode(suppliers: Supplier[]): string {
  let maxNum = 0;
  for (const s of suppliers) {
    if (s.code.startsWith('FR')) {
      const n = Number.parseInt(s.code.slice(2), 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `FR${String(maxNum + 1).padStart(4, '0')}`;
}

function computeSupplierSummary(suppliers: Supplier[]): SupplierSummary {
  let totalPurchases = 0;
  let totalSpentMad = 0;
  for (const s of suppliers) {
    const purchases = s.purchases || [];
    totalPurchases += purchases.length;
    for (const p of purchases) {
      totalSpentMad += Number(p.totalCost) || 0;
    }
  }
  return {
    totalSuppliers: suppliers.length,
    totalPurchases,
    totalSpentMad,
  };
}

export async function localListSuppliers(
  query: string,
  category?: string
): Promise<{ suppliers: Supplier[]; summary: SupplierSummary }> {
  const db = await openDb();
  await ensureSeeded(db);
  const all = await getAllFromStore<Supplier>(db, STORE_SUPPLIERS);
  all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const q = query.trim().toLowerCase();
  const filtered = all.filter((s) => {
    if (category && category !== 'all' && s.category !== category) return false;
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.code.toLowerCase().includes(q) ||
      s.phone.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q) ||
      (s.purchases || []).some(
        (p) =>
          p.productName.toLowerCase().includes(q) ||
          (p.productCode || '').toLowerCase().includes(q)
      )
    );
  });

  return {
    suppliers: filtered.map((s) => ({ ...s, gallery: s.gallery || [] })),
    summary: computeSupplierSummary(all),
  };
}

export async function localCreateSupplier(payload: SupplierPayload): Promise<Supplier> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const all = await getAllFromStore<Supplier>(db, STORE_SUPPLIERS);
  const now = new Date().toISOString();
  const id = crypto.randomUUID ? crypto.randomUUID() : `sup-${Date.now()}`;
  const supplier: Supplier = {
    id,
    code: computeNextSupplierCode(all),
    name: payload.name.trim(),
    phone: payload.phone.trim(),
    address: payload.address.trim(),
    city: payload.city.trim(),
    category: (payload.category || 'artisan') as SupplierCategory,
    notes: payload.notes.trim(),
    facebookUrl: (payload.facebookUrl || '').trim(),
    instagramUrl: (payload.instagramUrl || '').trim(),
    websiteUrl: (payload.websiteUrl || '').trim(),
    createdAt: now,
    updatedAt: now,
    purchases: [],
    gallery: [],
  };
  await putInStore(db, STORE_SUPPLIERS, supplier);
  return supplier;
}

export async function localUpdateSupplier(id: string, payload: SupplierPayload): Promise<Supplier> {
  const db = await openDb();
  const existing = await getFromStore<Supplier>(db, STORE_SUPPLIERS, id);
  if (!existing) throw new Error('Supplier not found');
  const updated: Supplier = {
    ...existing,
    name: payload.name.trim(),
    phone: payload.phone.trim(),
    address: payload.address.trim(),
    city: payload.city.trim(),
    category: (payload.category || 'artisan') as SupplierCategory,
    notes: payload.notes.trim(),
    facebookUrl: (payload.facebookUrl || '').trim(),
    instagramUrl: (payload.instagramUrl || '').trim(),
    websiteUrl: (payload.websiteUrl || '').trim(),
    updatedAt: new Date().toISOString(),
  };
  await putInStore(db, STORE_SUPPLIERS, updated);
  return updated;
}

export async function localDeleteSupplier(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_SUPPLIERS, id);
}

function sanitizeLocalSupplierPaymentBreakdown(
  raw: PosPaymentSplit[] | undefined
): PosPaymentSplit[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const cleaned = raw
    .filter((entry) => entry && typeof entry.method === 'string' && Number(entry.amount) > 0)
    .map((entry) => {
      const td = sanitizePaymentTransferDetails(entry.transferDetails, entry.method);
      return {
        method: entry.method,
        amount: Math.round(Number(entry.amount) * 100) / 100,
        ...(td ? { transferDetails: td } : {}),
      };
    });
  return cleaned.length > 0 ? cleaned : undefined;
}

export async function localAddSupplierPurchase(
  supplierId: string,
  payload: SupplierPurchasePayload
): Promise<Supplier> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getFromStore<Supplier>(db, STORE_SUPPLIERS, supplierId);
  if (!existing) throw new Error('Supplier not found');
  const now = new Date().toISOString();
  const qty = Math.max(1, Math.floor(Number(payload.quantity) || 1));
  const unitCost = Math.max(0, Number(payload.unitCost) || 0);
  const payMethod = (payload.paymentMethod || 'cash') as PurchasePaymentMethod;
  const cleanBreakdown = sanitizeLocalSupplierPaymentBreakdown(payload.paymentBreakdown);
  const cleanDetails =
    sanitizePaymentTransferDetails(payload.paymentDetails, payMethod) ||
    cleanBreakdown?.find((b) => b.transferDetails)?.transferDetails;
  const purchase: SupplierPurchase = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    supplierId,
    productId: payload.productId || '',
    productCode: payload.productCode.trim(),
    productName: payload.productName.trim(),
    category: (payload.category || '').trim(),
    warehouseId: payload.warehouseId || '',
    warehouseName: (payload.warehouseName || '').trim(),
    quantity: qty,
    unitCost,
    totalCost: Math.round(qty * unitCost * 100) / 100,
    purchaseDate: payload.purchaseDate || now.slice(0, 10),
    paymentMethod: payMethod,
    ...(cleanBreakdown ? { paymentBreakdown: cleanBreakdown } : {}),
    ...(cleanDetails ? { paymentDetails: cleanDetails } : {}),
    ...(Array.isArray(payload.paymentInstruments) && payload.paymentInstruments.length > 0
      ? { paymentInstruments: payload.paymentInstruments }
      : {}),
    notes: payload.notes.trim(),
    createdAt: now,
  };
  const updated: Supplier = {
    ...existing,
    updatedAt: now,
    purchases: [purchase, ...(existing.purchases || [])],
  };
  await putInStore(db, STORE_SUPPLIERS, updated);
  await syncLocalAutoPaymentInstruments(db, {
    sourceType: 'supplier_purchase',
    sourceId: purchase.id,
    direction: 'outgoing',
    partyRole: 'administration',
    supplierId: existing.id,
    supplierName: existing.name,
    supplierPhone: existing.phone,
    paymentMethod: payMethod,
    totalAmount: purchase.totalCost,
    paymentBreakdown: cleanBreakdown,
    providedInstruments: payload.paymentInstruments,
    defaultDate: purchase.purchaseDate,
    defaultReference: purchase.productCode || existing.code,
    defaultNotes: `${purchase.productName}${purchase.notes ? ` · ${purchase.notes}` : ''}`,
    now,
  });
  return updated;
}

export async function localUpdateSupplierPurchase(
  supplierId: string,
  purchaseId: string,
  payload: SupplierPurchasePayload
): Promise<Supplier> {
  const db = await openDb();
  const existing = await getFromStore<Supplier>(db, STORE_SUPPLIERS, supplierId);
  if (!existing) throw new Error('Supplier not found');
  const now = new Date().toISOString();
  const qty = Math.max(1, Math.floor(Number(payload.quantity) || 1));
  const unitCost = Math.max(0, Number(payload.unitCost) || 0);
  const totalCost = Math.round(qty * unitCost * 100) / 100;
  const payMethod = (payload.paymentMethod || 'cash') as PurchasePaymentMethod;
  const cleanBreakdown = sanitizeLocalSupplierPaymentBreakdown(payload.paymentBreakdown);
  const cleanDetails =
    sanitizePaymentTransferDetails(payload.paymentDetails, payMethod) ||
    cleanBreakdown?.find((b) => b.transferDetails)?.transferDetails;
  let updatedPurchaseDate = now.slice(0, 10);
  const purchases = (existing.purchases || []).map((p) => {
    if (p.id !== purchaseId) return p;
    updatedPurchaseDate = payload.purchaseDate || p.purchaseDate;
    return {
      ...p,
      productId: payload.productId || '',
      productCode: payload.productCode.trim(),
      productName: payload.productName.trim(),
      category: (payload.category || '').trim(),
      warehouseId: payload.warehouseId || '',
      warehouseName: (payload.warehouseName || '').trim(),
      quantity: qty,
      unitCost,
      totalCost,
      purchaseDate: updatedPurchaseDate,
      paymentMethod: payMethod,
      paymentBreakdown: cleanBreakdown,
      paymentDetails: cleanDetails,
      paymentInstruments:
        Array.isArray(payload.paymentInstruments) && payload.paymentInstruments.length > 0
          ? payload.paymentInstruments
          : undefined,
      notes: payload.notes.trim(),
    };
  });
  const updated: Supplier = {
    ...existing,
    updatedAt: now,
    purchases,
  };
  await putInStore(db, STORE_SUPPLIERS, updated);
  await syncLocalAutoPaymentInstruments(db, {
    sourceType: 'supplier_purchase',
    sourceId: purchaseId,
    direction: 'outgoing',
    partyRole: 'administration',
    supplierId: existing.id,
    supplierName: existing.name,
    supplierPhone: existing.phone,
    paymentMethod: payMethod,
    totalAmount: totalCost,
    paymentBreakdown: cleanBreakdown,
    providedInstruments: payload.paymentInstruments,
    defaultDate: updatedPurchaseDate,
    defaultReference: payload.productCode.trim() || existing.code,
    defaultNotes: `${payload.productName.trim()}${payload.notes.trim() ? ` · ${payload.notes.trim()}` : ''}`,
    now,
  });
  return updated;
}

export async function localDeleteSupplierPurchase(
  supplierId: string,
  purchaseId: string
): Promise<Supplier> {
  const db = await openDb();
  const existing = await getFromStore<Supplier>(db, STORE_SUPPLIERS, supplierId);
  if (!existing) throw new Error('Supplier not found');
  const updated: Supplier = {
    ...existing,
    updatedAt: new Date().toISOString(),
    purchases: (existing.purchases || []).filter((p) => p.id !== purchaseId),
    gallery: existing.gallery || [],
  };
  await putInStore(db, STORE_SUPPLIERS, updated);
  await deleteLocalLinkedPaymentInstrumentsBySource(db, purchaseId);
  return updated;
}

export async function localAddSupplierGalleryImages(
  supplierId: string,
  items: SupplierGalleryPayload[]
): Promise<Supplier> {
  const db = await openDb();
  const existing = await getFromStore<Supplier>(db, STORE_SUPPLIERS, supplierId);
  if (!existing) throw new Error('Supplier not found');
  const now = new Date().toISOString();
  const newImages: SupplierGalleryImage[] = items
    .filter((item) =>
      Boolean(
        item.imageData &&
          (item.imageData.startsWith('data:image/') || item.imageData.startsWith('data:video/'))
      )
    )
    .map((item) => ({
      id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      supplierId,
      title: (item.title || '').trim(),
      source: (item.source || 'upload') as CustomerImageSource,
      sourceUrl: (item.sourceUrl || '').trim(),
      imageData: String(item.imageData),
      createdAt: now,
    }));

  const updated: Supplier = {
    ...existing,
    updatedAt: now,
    gallery: [...newImages, ...(existing.gallery || [])],
  };
  await putInStore(db, STORE_SUPPLIERS, updated);
  return updated;
}

export async function localDeleteSupplierGalleryImage(
  supplierId: string,
  imageId: string
): Promise<Supplier> {
  const db = await openDb();
  const existing = await getFromStore<Supplier>(db, STORE_SUPPLIERS, supplierId);
  if (!existing) throw new Error('Supplier not found');
  const updated: Supplier = {
    ...existing,
    updatedAt: new Date().toISOString(),
    gallery: (existing.gallery || []).filter((img) => img.id !== imageId),
  };
  await putInStore(db, STORE_SUPPLIERS, updated);
  return updated;
}

// Local Inventory Adjustments
export async function localListAdjustments(): Promise<{ adjustments: InventoryAdjustment[] }> {
  const db = await openDb();
  const all = await getAllFromStore<InventoryAdjustment>(db, STORE_ADJUSTMENTS);
  all.sort(
    (a, b) =>
      b.adjustmentDate.localeCompare(a.adjustmentDate) || b.createdAt.localeCompare(a.createdAt)
  );
  return { adjustments: all };
}

export async function localCreateAdjustment(
  payload: InventoryAdjustmentPayload
): Promise<{ adjustment: InventoryAdjustment; summary: InventorySummary }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const allProducts = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  const product = allProducts.find((p) => p.id === payload.productId);
  if (!product) throw new Error('Product not found');

  const warehouses = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const suppliers = await getAllFromStore<Supplier>(db, STORE_SUPPLIERS);
  const allAdj = await getAllFromStore<InventoryAdjustment>(db, STORE_ADJUSTMENTS);

  let maxAdj = 0;
  for (const a of allAdj) {
    if (a.referenceNumber.startsWith('ADJ-')) {
      const n = Number.parseInt(a.referenceNumber.slice(4), 10);
      if (Number.isFinite(n) && n > maxAdj) maxAdj = n;
    }
  }
  const refNumber = `ADJ-${String(maxAdj + 1).padStart(4, '0')}`;

  const rawDelta = Math.trunc(Number(payload.quantityDelta) || 0);
  if (rawDelta === 0) throw new Error('Non-zero quantity required');

  let signedDelta = rawDelta;
  if (
    payload.adjustmentType === 'deduction' ||
    payload.adjustmentType === 'damage' ||
    payload.adjustmentType === 'loss'
  ) {
    signedDelta = -Math.abs(rawDelta);
  } else if (payload.adjustmentType === 'restock') {
    signedDelta = Math.abs(rawDelta);
  }

  const qtyBefore = Number(product.quantity) || 0;
  const qtyAfter =
    payload.adjustmentType === 'transfer' ? qtyBefore : Math.max(0, qtyBefore + signedDelta);
  const effectiveDelta = payload.adjustmentType === 'transfer' ? 0 : qtyAfter - qtyBefore;

  const warehouseId = (payload.warehouseId || product.warehouseId || '').trim();
  const wh = warehouses.find((w) => w.id === warehouseId);
  const warehouseName = wh?.name || product.warehouseName || '';

  const targetWarehouseId = (payload.targetWarehouseId || '').trim();
  const targetWh = warehouses.find((w) => w.id === targetWarehouseId);
  const targetWarehouseName = targetWh?.name || '';

  const supplierId = (payload.supplierId || product.supplierId || '').trim();
  const sup = suppliers.find((s) => s.id === supplierId);
  const supplierName = sup?.name || product.supplier || '';

  const unitCost = (Number(product.referencePrice) || 0) + (Number(product.expenses) || 0);
  const now = new Date().toISOString();
  const adjustmentDate = (payload.adjustmentDate || now.slice(0, 10)).trim();

  const adjustment: InventoryAdjustment = {
    id: crypto.randomUUID ? crypto.randomUUID() : `adj-${Date.now()}`,
    referenceNumber: refNumber,
    adjustmentType: (payload.adjustmentType || 'deduction') as AdjustmentType,
    warehouseId,
    warehouseName,
    targetWarehouseId,
    targetWarehouseName,
    productId: product.id,
    productCode: product.code,
    productName: product.name,
    category: product.category || '',
    color: product.color || '',
    supplierId,
    supplierName,
    quantityBefore: qtyBefore,
    quantityDelta: payload.adjustmentType === 'transfer' ? Math.abs(rawDelta) : effectiveDelta,
    quantityAfter: qtyAfter,
    unitCost,
    totalValue: Math.round(Math.abs(rawDelta) * unitCost * 100) / 100,
    reason: (payload.reason || '').trim(),
    notes: (payload.notes || '').trim(),
    adjustmentDate,
    createdAt: now,
    ...getLocalAuditStamp(),
  };

  await putInStore(db, STORE_ADJUSTMENTS, adjustment);

  const updatedProduct: Product =
    payload.adjustmentType === 'transfer' && targetWarehouseId && targetWarehouseName
      ? {
          ...product,
          warehouseId: targetWarehouseId,
          warehouseName: targetWarehouseName,
          updatedAt: now,
        }
      : {
          ...product,
          quantity: qtyAfter,
          updatedAt: now,
        };

  await putInStore(db, STORE_PRODUCTS, updatedProduct);
  await appendHistoryEvent(db, {
    productId: product.id,
    eventType: payload.adjustmentType === 'transfer' ? 'transferred' : 'adjusted',
    summary:
      payload.adjustmentType === 'transfer'
        ? `${refNumber} (${targetWarehouseName})`
        : `${refNumber} (${effectiveDelta >= 0 ? `+${effectiveDelta}` : effectiveDelta})`,
    details: adjustment.reason || warehouseName,
    quantityDelta: effectiveDelta,
    quantityAfter: qtyAfter,
    createdAt: now,
  });

  const nextProducts = allProducts.map((p) => (p.id === updatedProduct.id ? updatedProduct : p));
  return {
    adjustment,
    summary: computeSummary(nextProducts),
  };
}

export async function localDeleteAdjustment(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_ADJUSTMENTS, id);
}

export async function localExportFullBackupZip(options?: {
  lang?: Language;
  theme?: 'light' | 'dark';
  isAuto?: boolean;
}): Promise<{ blob: Blob; filename: string; settings: ShopSettings }> {
  const db = await openDb();
  await ensureSeeded(db);

  if (options?.isAuto) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'lastAutoBackupAt',
      value: new Date().toISOString(),
    });
  }

  const [
    products,
    productHistory,
    warehouses,
    branches,
    users,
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
    rawShopSettingsAll,
    settings,
  ] = await Promise.all([
    getAllFromStore<Product>(db, STORE_PRODUCTS),
    getAllFromStore<ProductHistoryEvent>(db, STORE_HISTORY),
    getAllFromStore<Warehouse>(db, STORE_WAREHOUSES),
    getAllFromStore<Branch>(db, STORE_BRANCHES),
    getAllFromStore<AppUserBackupRecord>(db, STORE_USERS),
    getAllFromStore<Supplier>(db, STORE_SUPPLIERS),
    getAllFromStore<Customer>(db, STORE_CUSTOMERS),
    getAllFromStore<PosInvoice>(db, STORE_INVOICES),
    getAllFromStore<PaymentInstrument>(db, STORE_PAYMENT_INSTRUMENTS),
    getAllFromStore<InventoryAdjustment>(db, STORE_ADJUSTMENTS),
    getAllFromStore<PurchaseOrder>(db, STORE_PURCHASE_ORDERS),
    getAllFromStore<EntrySlip>(db, STORE_ENTRY_SLIPS),
    getAllFromStore<ExitSlip>(db, STORE_EXIT_SLIPS),
    getAllFromStore<CashVoucher>(db, STORE_CASH_VOUCHERS),
    getAllFromStore<CreditSlip>(db, STORE_CREDIT_SLIPS),
    getAllFromStore<SalesQuote>(db, STORE_SALES_QUOTES),
    getAllFromStore<ReturnSlip>(db, STORE_RETURN_SLIPS),
    getAllFromStore<Shipment>(db, STORE_SHIPMENTS),
    getAllFromStore<{ key: string; value: string }>(db, STORE_SETTINGS),
    localGetSettings(),
  ]);

  const LOCAL_SENSITIVE_SETTING_KEYS = new Set([
    'admin_password_hash',
    'admin_password_salt',
    'admin_recovery_question',
    'admin_recovery_answer_hash',
    'admin_recovery_answer_salt',
    'admin_recovery_key_hash',
    'admin_recovery_key_salt',
    'vendor_install_id',
    'vendor_active_challenge_hash',
    'vendor_active_challenge_exp',
    'vendor_active_challenge_edition',
    'license_trial_started_at',
    'license_trial_last_seen_at',
    'license_trial_days',
    'license_offline_token',
    'license_activated_at',
    'license_remote_url',
    'license_remote_status',
    'license_remote_plan',
    'license_remote_expires_at',
    'license_remote_message',
    'license_remote_checked_at',
    'license_remote_trial_days',
  ]);
  const rawShopSettings = rawShopSettingsAll.filter(
    (entry) => !LOCAL_SENSITIVE_SETTING_KEYS.has(entry.key)
  );
  const settingsMap = new Map(rawShopSettingsAll.map((entry) => [entry.key, entry.value || '']));
  const adminHash = (settingsMap.get('admin_password_hash') || '').trim().toLowerCase();
  const adminSalt = (settingsMap.get('admin_password_salt') || '').trim().toLowerCase();
  const adminSecurity: BackupAdminSecurity | undefined =
    /^[a-f0-9]{64,}$/i.test(adminHash) && /^[a-f0-9]{16,}$/i.test(adminSalt)
      ? {
          passwordHash: adminHash,
          passwordSalt: adminSalt,
          recoveryQuestion: (settingsMap.get('admin_recovery_question') || '').trim(),
          recoveryAnswerHash: (settingsMap.get('admin_recovery_answer_hash') || '')
            .trim()
            .toLowerCase(),
          recoveryAnswerSalt: (settingsMap.get('admin_recovery_answer_salt') || '')
            .trim()
            .toLowerCase(),
          recoveryKeyHash: (settingsMap.get('admin_recovery_key_hash') || '').trim().toLowerCase(),
          recoveryKeySalt: (settingsMap.get('admin_recovery_key_salt') || '').trim().toLowerCase(),
          updatedAt: new Date().toISOString(),
        }
      : undefined;

  const normalizedProducts = products.map(normalizeProductRecord);
  const baseData: Omit<AppFullBackupPayload, 'manifest'> = {
    products: normalizedProducts,
    productHistory,
    warehouses,
    branches,
    users,
    ...(adminSecurity ? { adminSecurity } : {}),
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
    settings,
    rawShopSettings,
    uiPreferences:
      options?.lang || options?.theme
        ? { lang: options.lang, theme: options.theme }
        : undefined,
  };

  const payload: AppFullBackupPayload = {
    manifest: createBackupManifest(baseData),
    ...baseData,
  };

  const blob = await generateBackupZipBlob(payload);
  return {
    blob,
    filename: buildBackupFilename(),
    settings,
  };
}

export async function localRestoreFullBackupZip(
  bytes: ArrayBuffer | Uint8Array
): Promise<{
  ok: true;
  manifest: AppFullBackupManifest;
  settings: ShopSettings;
  uiPreferences?: { lang?: Language; theme?: 'light' | 'dark' };
}> {
  const payload = await parseBackupZip(bytes);
  const db = await openDb();

  const storeNames = [
    STORE_PRODUCTS,
    STORE_HISTORY,
    STORE_WAREHOUSES,
    STORE_BRANCHES,
    STORE_USERS,
    STORE_SUPPLIERS,
    STORE_CUSTOMERS,
    STORE_INVOICES,
    STORE_PAYMENT_INSTRUMENTS,
    STORE_ADJUSTMENTS,
    STORE_PURCHASE_ORDERS,
    STORE_ENTRY_SLIPS,
    STORE_EXIT_SLIPS,
    STORE_CASH_VOUCHERS,
    STORE_CREDIT_SLIPS,
    STORE_SALES_QUOTES,
    STORE_RETURN_SLIPS,
    STORE_SHIPMENTS,
    STORE_SETTINGS,
  ];

  const LOCAL_PRESERVED_SECURITY_KEYS = [
    'admin_password_hash',
    'admin_password_salt',
    'admin_recovery_question',
    'admin_recovery_answer_hash',
    'admin_recovery_answer_salt',
    'admin_recovery_key_hash',
    'admin_recovery_key_salt',
    'vendor_install_id',
    'vendor_recovery_public_key',
    'vendor_app_edition',
    'vendor_support_whatsapp',
    'vendor_active_challenge_hash',
    'vendor_active_challenge_exp',
    'vendor_active_challenge_edition',
    'security_policy',
    'license_trial_started_at',
    'license_trial_last_seen_at',
    'license_trial_days',
    'license_offline_token',
    'license_activated_at',
    'license_remote_url',
    'license_remote_status',
    'license_remote_plan',
    'license_remote_expires_at',
    'license_remote_message',
    'license_remote_checked_at',
    'license_remote_trial_days',
  ] as const;
  const LOCAL_PRESERVED_SET = new Set<string>(LOCAL_PRESERVED_SECURITY_KEYS);
  const existingSettings = await getAllFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS
  );
  const preservedSecurityEntries = existingSettings.filter((entry) =>
    LOCAL_PRESERVED_SET.has(entry.key)
  );

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeNames, 'readwrite');
    for (const storeName of storeNames) {
      tx.objectStore(storeName).clear();
    }

    const productsStore = tx.objectStore(STORE_PRODUCTS);
    for (const p of payload.products || []) {
      productsStore.put(normalizeProductRecord(p));
    }

    const historyStore = tx.objectStore(STORE_HISTORY);
    for (const h of payload.productHistory || []) {
      historyStore.put(h);
    }

    const warehousesStore = tx.objectStore(STORE_WAREHOUSES);
    for (const w of payload.warehouses || []) {
      warehousesStore.put(w);
    }

    const branchesStore = tx.objectStore(STORE_BRANCHES);
    for (const b of payload.branches || []) {
      branchesStore.put(b);
    }

    const usersStore = tx.objectStore(STORE_USERS);
    for (const u of payload.users || []) {
      usersStore.put({
        ...u,
        passwordHash: String(u.passwordHash || '').trim().toLowerCase(),
        passwordSalt: String(u.passwordSalt || '').trim().toLowerCase(),
      });
    }

    const suppliersStore = tx.objectStore(STORE_SUPPLIERS);
    for (const sup of payload.suppliers || []) {
      suppliersStore.put(sup);
    }

    const customersStore = tx.objectStore(STORE_CUSTOMERS);
    for (const cust of payload.customers || []) {
      customersStore.put(cust);
    }

    const invoicesStore = tx.objectStore(STORE_INVOICES);
    for (const inv of payload.salesInvoices || []) {
      invoicesStore.put(inv);
    }

    const portfolioStore = tx.objectStore(STORE_PAYMENT_INSTRUMENTS);
    for (const inst of payload.paymentInstruments || []) {
      portfolioStore.put(inst);
    }

    const adjustmentsStore = tx.objectStore(STORE_ADJUSTMENTS);
    for (const adj of payload.inventoryAdjustments || []) {
      adjustmentsStore.put(adj);
    }

    const poStore = tx.objectStore(STORE_PURCHASE_ORDERS);
    for (const po of payload.purchaseOrders || []) {
      poStore.put(po);
    }
    const beStore = tx.objectStore(STORE_ENTRY_SLIPS);
    for (const be of payload.entrySlips || []) {
      beStore.put(be);
    }
    const bsStore = tx.objectStore(STORE_EXIT_SLIPS);
    for (const bs of payload.exitSlips || []) {
      bsStore.put(bs);
    }
    const bcssStore = tx.objectStore(STORE_CASH_VOUCHERS);
    for (const cv of payload.cashVouchers || []) {
      bcssStore.put(cv);
    }
    const bcrtStore = tx.objectStore(STORE_CREDIT_SLIPS);
    for (const cs of payload.creditSlips || []) {
      bcrtStore.put(cs);
    }
    const quoteStore = tx.objectStore(STORE_SALES_QUOTES);
    for (const q of payload.salesQuotes || []) {
      quoteStore.put(q);
    }
    const returnStore = tx.objectStore(STORE_RETURN_SLIPS);
    for (const ret of payload.returnSlips || []) {
      returnStore.put(ret);
    }
    const shipmentsStore = tx.objectStore(STORE_SHIPMENTS);
    for (const sh of payload.shipments || []) {
      shipmentsStore.put(sh);
    }

    const settingsStore = tx.objectStore(STORE_SETTINGS);
    for (const entry of payload.rawShopSettings || []) {
      if (!LOCAL_PRESERVED_SET.has(entry.key)) {
        settingsStore.put({ key: entry.key, value: entry.value ?? '' });
      }
    }
    const s = payload.settings;
    if (s) {
      settingsStore.put({ key: 'customLogo', value: s.customLogo ?? '' });
      settingsStore.put({ key: 'storeName', value: s.storeName ?? '' });
      settingsStore.put({ key: 'currency', value: s.currency || 'MAD' });
      settingsStore.put({ key: 'facebookHandle', value: s.facebookHandle ?? '' });
      settingsStore.put({ key: 'instagramHandle', value: s.instagramHandle ?? '' });
      settingsStore.put({ key: 'whatsappPhone', value: s.whatsappPhone ?? '' });
      settingsStore.put({ key: 'companyAddress', value: s.companyAddress ?? '' });
      settingsStore.put({ key: 'companyMobile', value: s.companyMobile ?? '' });
      settingsStore.put({ key: 'companyPhone', value: s.companyPhone ?? '' });
      settingsStore.put({ key: 'companyWebsite', value: s.companyWebsite ?? '' });
      settingsStore.put({ key: 'companyRc', value: s.companyRc ?? '' });
      settingsStore.put({ key: 'companyIce', value: s.companyIce ?? '' });
      settingsStore.put({ key: 'companyIf', value: s.companyIf ?? '' });
      settingsStore.put({ key: 'companyCnss', value: s.companyCnss ?? '' });
      settingsStore.put({ key: 'printerMode', value: s.printerMode || 'pdf_system' });
      settingsStore.put({ key: 'printerPaper', value: s.printerPaper || 'a4' });
      settingsStore.put({ key: 'printerName', value: s.printerName ?? '' });
      settingsStore.put({ key: 'printerLinked', value: s.printerLinked ? '1' : '0' });
      settingsStore.put({ key: 'savedPrinters', value: JSON.stringify(s.savedPrinters || []) });
      settingsStore.put({ key: 'activePrinterId', value: s.activePrinterId ?? '' });
      settingsStore.put({ key: 'publicAppUrl', value: s.publicAppUrl ?? '' });
      settingsStore.put({
        key: 'autoBackupEnabled',
        value: s.autoBackupEnabled !== false ? '1' : '0',
      });
      settingsStore.put({
        key: 'autoBackupTime',
        value: normalizeBackupTime(s.autoBackupTime),
      });
      settingsStore.put({
        key: 'lastAutoBackupAt',
        value: s.lastAutoBackupAt ?? '',
      });
    }
    for (const preserved of preservedSecurityEntries) {
      settingsStore.put({ key: preserved.key, value: preserved.value ?? '' });
    }
    const adminSec = payload.adminSecurity;
    if (
      adminSec &&
      /^[a-f0-9]{64,}$/i.test(String(adminSec.passwordHash || '').trim()) &&
      /^[a-f0-9]{16,}$/i.test(String(adminSec.passwordSalt || '').trim())
    ) {
      settingsStore.put({
        key: 'admin_password_hash',
        value: String(adminSec.passwordHash).trim().toLowerCase(),
      });
      settingsStore.put({
        key: 'admin_password_salt',
        value: String(adminSec.passwordSalt).trim().toLowerCase(),
      });
      settingsStore.put({
        key: 'admin_recovery_question',
        value: String(adminSec.recoveryQuestion || '').trim(),
      });
      settingsStore.put({
        key: 'admin_recovery_answer_hash',
        value: String(adminSec.recoveryAnswerHash || '').trim().toLowerCase(),
      });
      settingsStore.put({
        key: 'admin_recovery_answer_salt',
        value: String(adminSec.recoveryAnswerSalt || '').trim().toLowerCase(),
      });
      settingsStore.put({
        key: 'admin_recovery_key_hash',
        value: String(adminSec.recoveryKeyHash || '').trim().toLowerCase(),
      });
      settingsStore.put({
        key: 'admin_recovery_key_salt',
        value: String(adminSec.recoveryKeySalt || '').trim().toLowerCase(),
      });
    }
    settingsStore.put({ key: 'seeded', value: '1' });

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Restore failed'));
  });

  const restoredSettings = await localGetSettings();
  return {
    ok: true,
    manifest: payload.manifest,
    settings: restoredSettings,
    uiPreferences: payload.uiPreferences,
  };
}

// --- Local CRUD for BC, BE, BS, BCSS, BCRT, Devis, Return Slips ---

export async function localListPurchaseOrders(): Promise<{ purchaseOrders: PurchaseOrder[] }> {
  const db = await openDb();
  const rows = await getAllFromStore<PurchaseOrder>(db, STORE_PURCHASE_ORDERS);
  rows.sort((a, b) => (b.orderDate || '').localeCompare(a.orderDate || '') || b.createdAt.localeCompare(a.createdAt));
  return { purchaseOrders: rows };
}

export async function localCreatePurchaseOrder(
  payload: PurchaseOrderPayload
): Promise<{ purchaseOrder: PurchaseOrder }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getAllFromStore<PurchaseOrder>(db, STORE_PURCHASE_ORDERS);
  const now = new Date().toISOString();
  const orderDate = (payload.orderDate || now.slice(0, 10)).trim();
  const items = (payload.items || []).map((it) => {
    const qty = Math.max(1, Math.floor(Number(it.quantity) || 1));
    const unitPrice = Math.max(0, Math.round((Number(it.unitPrice) || 0) * 100) / 100);
    return {
      ...it,
      unit: it.unit || 'u',
      quantity: qty,
      unitPrice,
      totalPrice: Math.round(qty * unitPrice * 100) / 100,
    };
  });
  const subtotalLines = Math.round(items.reduce((s, x) => s + x.totalPrice, 0) * 100) / 100;
  const tvaRate = Number.isFinite(Number(payload.tvaRate)) ? Number(payload.tvaRate) : 20;
  const taxExtra = Math.max(0, Math.round((Number(payload.taxExtra) || 0) * 100) / 100);
  const shippingHandling = Math.max(0, Math.round((Number(payload.shippingHandling) || 0) * 100) / 100);
  const otherAmount = Math.max(0, Math.round((Number(payload.otherAmount) || 0) * 100) / 100);
  const totalTtc = Math.round((subtotalLines + taxExtra + shippingHandling + otherAmount) * 100) / 100;
  const tvaAmount = Math.round(totalTtc * (tvaRate / 100) * 100) / 100;
  const totalHt = Math.round((totalTtc - tvaAmount) * 100) / 100;

  let bcNumber = (payload.bcNumber || '').trim().toUpperCase();
  if (!bcNumber || existing.some((o) => o.bcNumber === bcNumber)) {
    bcNumber = generateMonthlyDocNumber(
      'BC',
      existing.map((o) => o.bcNumber),
      orderDate
    );
  }
  const purchaseOrder: PurchaseOrder = {
    id: crypto.randomUUID ? crypto.randomUUID() : `bc-${Date.now()}`,
    bcNumber,
    orderDate,
    supplierId: (payload.supplierId || '').trim(),
    supplierName: (payload.supplierName || '').trim(),
    devisNumber: (payload.devisNumber || '').trim(),
    shippedTo: (payload.shippedTo || '').trim(),
    paymentMethod: payload.paymentMethod || 'cash',
    items,
    totalHt,
    tvaRate,
    tvaAmount,
    taxExtra,
    shippingHandling,
    otherAmount,
    totalTtc,
    notes: (payload.notes || '').trim(),
    createdAt: now,
    updatedAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_PURCHASE_ORDERS, purchaseOrder);

  const legacyPay = String(purchaseOrder.paymentMethod);
  if (legacyPay === 'check' || legacyPay === 'bill_of_exchange') {
    const inst = payload.paymentInstrument;
    const instrument: PaymentInstrument = {
      id: crypto.randomUUID ? crypto.randomUUID() : `pi-${Date.now()}`,
      instrumentType: legacyPay as PaymentInstrumentType,
      invoiceId: purchaseOrder.id,
      invoiceNumber: purchaseOrder.bcNumber,
      blNumber: purchaseOrder.bcNumber,
      customerId: '',
      customerName: purchaseOrder.supplierName || 'Fournisseur',
      customerPhone: '',
      holderName: inst?.holderName?.trim() || purchaseOrder.supplierName || 'Fournisseur',
      bankName: inst?.bankName?.trim() || '',
      instrumentNumber: inst?.instrumentNumber?.trim() || '',
      amount: Number(inst?.amount) || purchaseOrder.totalTtc,
      receiptDate: inst?.receiptDate?.trim() || orderDate,
      dueDate: inst?.dueDate?.trim() || inst?.receiptDate?.trim() || orderDate,
      status: 'pending',
      notes: `BC fournisseur ${purchaseOrder.bcNumber}`,
      createdAt: now,
      updatedAt: now,
    };
    await putInStore(db, STORE_PAYMENT_INSTRUMENTS, instrument);
  }
  return { purchaseOrder };
}

export async function localDeletePurchaseOrder(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_PURCHASE_ORDERS, id);
  const allInst = await getAllFromStore<PaymentInstrument>(db, STORE_PAYMENT_INSTRUMENTS);
  for (const inst of allInst) {
    if (inst.invoiceId === id) {
      await deleteFromStore(db, STORE_PAYMENT_INSTRUMENTS, inst.id);
    }
  }
}

export async function localListEntrySlips(): Promise<{ entrySlips: EntrySlip[] }> {
  const db = await openDb();
  const rows = await getAllFromStore<EntrySlip>(db, STORE_ENTRY_SLIPS);
  rows.sort((a, b) => (b.entryDate || '').localeCompare(a.entryDate || '') || b.createdAt.localeCompare(a.createdAt));
  return { entrySlips: rows };
}

export async function localCreateEntrySlip(
  payload: EntrySlipPayload
): Promise<{ entrySlip: EntrySlip }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getAllFromStore<EntrySlip>(db, STORE_ENTRY_SLIPS);
  const now = new Date().toISOString();
  const entryDate = (payload.entryDate || now.slice(0, 10)).trim();
  let beNumber = (payload.beNumber || '').trim().toUpperCase();
  if (!beNumber || existing.some((e) => e.beNumber === beNumber)) {
    beNumber = generateMonthlyDocNumber('BE', existing.map((e) => e.beNumber), entryDate);
  }
  const quantity = Math.max(1, Math.floor(Number(payload.quantity) || 1));
  const unitCost = Math.max(0, Math.round((Number(payload.unitCost) || 0) * 100) / 100);
  const productId = (payload.productId || '').trim();
  let productCode = (payload.productCode || '').trim();
  let productName = (payload.productName || '').trim();
  if (productId) {
    const allProds = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
    const matched = allProds.find((p) => p.id === productId);
    if (matched) {
      if (!productCode) productCode = matched.code;
      if (!productName) productName = matched.name;
      if (payload.incrementStock) {
        const nextQty = Math.max(0, matched.quantity + quantity);
        await putInStore(db, STORE_PRODUCTS, {
          ...matched,
          quantity: nextQty,
          updatedAt: now,
        });
      }
    }
  }
  const entrySlip: EntrySlip = {
    id: crypto.randomUUID ? crypto.randomUUID() : `be-${Date.now()}`,
    beNumber,
    entryDate,
    supplierId: (payload.supplierId || '').trim(),
    supplierName: (payload.supplierName || '').trim(),
    devisNumber: (payload.devisNumber || '').trim(),
    bcNumber: (payload.bcNumber || '').trim(),
    warehouseId: (payload.warehouseId || '').trim(),
    warehouseName: (payload.warehouseName || '').trim(),
    productId,
    productCode,
    productName,
    quantity,
    unitCost,
    totalCost: Math.round(quantity * unitCost * 100) / 100,
    notes: (payload.notes || '').trim(),
    createdAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_ENTRY_SLIPS, entrySlip);
  return { entrySlip };
}

export async function localDeleteEntrySlip(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_ENTRY_SLIPS, id);
}

export async function localListExitSlips(): Promise<{ exitSlips: ExitSlip[] }> {
  const db = await openDb();
  const rows = await getAllFromStore<ExitSlip>(db, STORE_EXIT_SLIPS);
  rows.sort((a, b) => (b.exitDate || '').localeCompare(a.exitDate || '') || b.createdAt.localeCompare(a.createdAt));
  return { exitSlips: rows };
}

export async function localCreateExitSlip(
  payload: ExitSlipPayload
): Promise<{ exitSlip: ExitSlip; summary: InventorySummary }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const allProducts = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  const warehouses = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const existing = await getAllFromStore<ExitSlip>(db, STORE_EXIT_SLIPS);
  const now = new Date().toISOString();
  const exitDate = (payload.exitDate || now.slice(0, 10)).trim();

  const sourceWh = warehouses.find((w) => w.id === payload.sourceWarehouseId);
  const targetWh = warehouses.find((w) => w.id === payload.targetWarehouseId);
  let bsNumber = (payload.bsNumber || '').trim().toUpperCase();
  if (!bsNumber || existing.some((e) => e.bsNumber === bsNumber)) {
    bsNumber = generateMonthlyDocNumber('BS', existing.map((e) => e.bsNumber), exitDate);
  }

  for (const item of payload.items || []) {
    const prod = allProducts.find((p) => p.id === item.productId);
    if (!prod) throw new Error('Product not found');
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    if (prod.quantity < qty) throw new Error('OUT_OF_STOCK');
    if (targetWh) {
      await putInStore(db, STORE_PRODUCTS, {
        ...prod,
        warehouseId: targetWh.id,
        warehouseName: targetWh.name,
        updatedAt: now,
      });
    } else {
      await putInStore(db, STORE_PRODUCTS, {
        ...prod,
        quantity: Math.max(0, prod.quantity - qty),
        updatedAt: now,
      });
    }
  }

  const exitSlip: ExitSlip = {
    id: crypto.randomUUID ? crypto.randomUUID() : `bs-${Date.now()}`,
    bsNumber,
    exitDate,
    bcNumber: (payload.bcNumber || '').trim(),
    sourceWarehouseId: sourceWh?.id || payload.sourceWarehouseId || '',
    sourceWarehouseName: sourceWh?.name || '',
    targetWarehouseId: targetWh?.id || '',
    targetWarehouseName: targetWh?.name || (payload.clientLabel || '').trim(),
    clientLabel: (payload.clientLabel || (targetWh ? `Entrepôts ${targetWh.name}` : '')).trim(),
    items: payload.items || [],
    notes: (payload.notes || '').trim(),
    createdAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_EXIT_SLIPS, exitSlip);
  const refreshed = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  return { exitSlip, summary: computeSummary(refreshed) };
}

export async function localDeleteExitSlip(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_EXIT_SLIPS, id);
}

export async function localListCashVouchers(): Promise<{ cashVouchers: CashVoucher[] }> {
  const db = await openDb();
  const rows = await getAllFromStore<CashVoucher>(db, STORE_CASH_VOUCHERS);
  rows.sort((a, b) => (b.voucherDate || '').localeCompare(a.voucherDate || '') || b.createdAt.localeCompare(a.createdAt));
  return { cashVouchers: rows };
}

export async function localCreateCashVoucher(
  payload: CashVoucherPayload
): Promise<{ cashVoucher: CashVoucher }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getAllFromStore<CashVoucher>(db, STORE_CASH_VOUCHERS);
  const now = new Date().toISOString();
  const voucherDate = (payload.voucherDate || now.slice(0, 10)).trim();
  let bcssNumber = (payload.bcssNumber || '').trim().toUpperCase();
  if (!bcssNumber || existing.some((v) => v.bcssNumber === bcssNumber)) {
    bcssNumber = generateMonthlyDocNumber('BCSS', existing.map((v) => v.bcssNumber), voucherDate);
  }
  const items = (payload.items || []).map((it) => {
    const qty = Math.max(1, Math.floor(Number(it.quantity) || 1));
    const amount = Math.max(0, Math.round((Number(it.amount) || 0) * 100) / 100);
    return {
      quantity: qty,
      designation: it.designation.trim(),
      amount,
      total: Math.round(qty * amount * 100) / 100,
    };
  });
  const totalAmount = Math.round(items.reduce((s, x) => s + x.total, 0) * 100) / 100;
  const cashVoucher: CashVoucher = {
    id: crypto.randomUUID ? crypto.randomUUID() : `bcss-${Date.now()}`,
    bcssNumber,
    voucherDate,
    direction: payload.direction === 'in' ? 'in' : 'out',
    category: payload.category || 'other',
    items,
    totalAmount,
    notes: (payload.notes || '').trim(),
    createdAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_CASH_VOUCHERS, cashVoucher);
  return { cashVoucher };
}

export async function localDeleteCashVoucher(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_CASH_VOUCHERS, id);
}

export async function localListCreditSlips(): Promise<{ creditSlips: CreditSlip[] }> {
  const db = await openDb();
  const rows = await getAllFromStore<CreditSlip>(db, STORE_CREDIT_SLIPS);
  rows.sort((a, b) => (b.slipDate || '').localeCompare(a.slipDate || '') || b.createdAt.localeCompare(a.createdAt));
  return { creditSlips: rows };
}

export async function localCreateCreditSlip(
  payload: CreditSlipPayload
): Promise<{ creditSlip: CreditSlip; summary: InventorySummary }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const customer = await getFromStore<Customer>(db, STORE_CUSTOMERS, payload.customerId);
  if (!customer) throw new Error('Customer not found');

  const allProducts = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  const existingSlips = await getAllFromStore<CreditSlip>(db, STORE_CREDIT_SLIPS);
  const now = new Date().toISOString();
  const slipDate = (payload.slipDate || now.slice(0, 10)).trim();

  const resolvedItems = (payload.items || []).map((item) => {
    const prod = allProducts.find((p) => p.id === item.productId);
    if (!prod) throw new Error('Product not found');
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    if (prod.quantity < qty) throw new Error('OUT_OF_STOCK');
    const unitPrice = Math.max(0, Number(item.unitPrice) || prod.sellingPrice);
    return {
      product: prod,
      unit: (item.unit || 'u').trim(),
      quantity: qty,
      unitPrice,
      totalPrice: Math.round(qty * unitPrice * 100) / 100,
      purchasePrice: (Number(prod.referencePrice) || 0) + (Number(prod.expenses) || 0),
    };
  });

  for (const entry of resolvedItems) {
    await putInStore(db, STORE_PRODUCTS, {
      ...entry.product,
      quantity: Math.max(0, entry.product.quantity - entry.quantity),
      updatedAt: now,
    });
  }

  let bcrtNumber = (payload.bcrtNumber || '').trim().toUpperCase();
  if (!bcrtNumber || existingSlips.some((s) => s.bcrtNumber === bcrtNumber)) {
    bcrtNumber = generateMonthlyDocNumber('BCRT', existingSlips.map((s) => s.bcrtNumber), slipDate);
  }
  const totalAmount = Math.round(resolvedItems.reduce((s, x) => s + x.totalPrice, 0) * 100) / 100;
  const creditSlip: CreditSlip = {
    id: crypto.randomUUID ? crypto.randomUUID() : `bcrt-${Date.now()}`,
    bcrtNumber,
    slipDate,
    clientOrderNumber: (payload.clientOrderNumber || '').trim(),
    customerId: customer.id,
    customerName: customer.name,
    customerAddress: [customer.address, customer.city].filter(Boolean).join(', '),
    customerPhone: customer.phone || '',
    items: resolvedItems.map((e) => ({
      productId: e.product.id,
      productCode: e.product.code,
      productName: e.product.name,
      unit: e.unit,
      quantity: e.quantity,
      returnedQuantity: 0,
      unitPrice: e.unitPrice,
      totalPrice: e.totalPrice,
      purchasePrice: e.purchasePrice,
    })),
    totalAmount,
    returnedAmount: 0,
    convertedInvoiceId: '',
    convertedInvoiceNumber: '',
    notes: (payload.notes || '').trim(),
    createdAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_CREDIT_SLIPS, creditSlip);

  const txRow: CustomerCreditTransaction = {
    id: crypto.randomUUID ? crypto.randomUUID() : `ctx-${Date.now()}`,
    customerId: customer.id,
    txType: 'loan',
    amount: totalAmount,
    txDate: slipDate,
    paymentMethod: 'credit',
    reference: bcrtNumber,
    notes: payload.notes || `Bon de crédit ${bcrtNumber}`,
    createdAt: now,
  };
  await putInStore<Customer>(db, STORE_CUSTOMERS, {
    ...customer,
    updatedAt: now,
    creditTransactions: [txRow, ...(customer.creditTransactions || [])],
  });

  const refreshed = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  return { creditSlip, summary: computeSummary(refreshed) };
}

export async function localConvertCreditSlipsToInvoice(payload: {
  customerId: string;
  creditSlipIds?: string[];
  startDate?: string;
  endDate?: string;
  paymentMethod?: PurchasePaymentMethod;
  saleDate?: string;
  notes?: string;
}): Promise<{ invoice: PosInvoice; creditSlips: CreditSlip[] }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const customer = await getFromStore<Customer>(db, STORE_CUSTOMERS, payload.customerId);
  if (!customer) throw new Error('Customer not found');
  const allSlips = await getAllFromStore<CreditSlip>(db, STORE_CREDIT_SLIPS);
  const allInvoices = await getAllFromStore<PosInvoice>(db, STORE_INVOICES);
  const idSet = payload.creditSlipIds?.length ? new Set(payload.creditSlipIds) : null;

  const eligible = allSlips.filter((s) => {
    if (s.customerId !== payload.customerId || s.convertedInvoiceId) return false;
    if (idSet && !idSet.has(s.id)) return false;
    if (payload.startDate && s.slipDate < payload.startDate) return false;
    if (payload.endDate && s.slipDate > payload.endDate) return false;
    return Math.max(0, s.totalAmount - s.returnedAmount) > 0;
  });
  if (eligible.length === 0) throw new Error('NO_ELIGIBLE_CREDIT_SLIPS');

  const invoiceItems: PosInvoiceItem[] = [];
  for (const slip of eligible) {
    for (const item of slip.items) {
      const netQty = Math.max(0, item.quantity - (item.returnedQuantity || 0));
      if (netQty <= 0) continue;
      invoiceItems.push({
        productId: item.productId,
        productCode: item.productCode,
        productName: item.productName,
        quantity: netQty,
        unitPrice: item.unitPrice,
        discountPercent: 0,
        totalPrice: Math.round(netQty * item.unitPrice * 100) / 100,
        purchasePrice: item.purchasePrice,
      });
    }
  }
  if (invoiceItems.length === 0) throw new Error('ALL_ITEMS_RETURNED');

  const now = new Date().toISOString();
  const saleDate = (payload.saleDate || now.slice(0, 10)).trim();
  const invoiceNumber = generateMonthlyDocNumber(
    'BL',
    allInvoices.map((i) => i.invoiceNumber),
    saleDate
  );
  const totalQuantity = invoiceItems.reduce((s, i) => s + i.quantity, 0);
  const grandTotal = Math.round(invoiceItems.reduce((s, i) => s + i.totalPrice, 0) * 100) / 100;
  const totalCost = invoiceItems.reduce((s, i) => s + i.purchasePrice * i.quantity, 0);
  const invoice: PosInvoice = {
    id: crypto.randomUUID ? crypto.randomUUID() : `inv-${Date.now()}`,
    invoiceNumber,
    documentType: 'bl',
    blNumber: invoiceNumber,
    productId: invoiceItems[0].productId,
    productCode: invoiceItems.map((i) => i.productCode).join(', '),
    productName: invoiceItems.length === 1 ? invoiceItems[0].productName : `${invoiceItems[0].productName} (+${invoiceItems.length - 1})`,
    category: '',
    warehouseId: '',
    warehouseName: '',
    items: invoiceItems,
    customerId: customer.id,
    customerName: customer.name,
    customerAddress: [customer.address, customer.city].filter(Boolean).join(', '),
    customerPhone: customer.phone || '',
    quantity: totalQuantity,
    unitPrice: totalQuantity > 0 ? Math.round((grandTotal / totalQuantity) * 100) / 100 : 0,
    totalPrice: grandTotal,
    purchasePrice: totalQuantity > 0 ? Math.round((totalCost / totalQuantity) * 100) / 100 : 0,
    paymentMethod: payload.paymentMethod || 'credit',
    paymentBreakdown: [
      {
        method:
          payload.paymentMethod && payload.paymentMethod !== 'mixed'
            ? payload.paymentMethod
            : 'credit',
        amount: grandTotal,
      },
    ],
    convertedCreditSlipIds: eligible.map((s) => s.id),
    saleDate,
    notes: payload.notes || `Regroupement crédit: ${eligible.map((s) => s.bcrtNumber).join(', ')}`,
    printCount: 0,
    createdAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_INVOICES, invoice);

  for (const s of eligible) {
    await putInStore(db, STORE_CREDIT_SLIPS, {
      ...s,
      convertedInvoiceId: invoice.id,
      convertedInvoiceNumber: invoiceNumber,
    });
  }
  const updatedSlips = await getAllFromStore<CreditSlip>(db, STORE_CREDIT_SLIPS);
  return { invoice, creditSlips: updatedSlips };
}

export async function localDeleteCreditSlip(id: string): Promise<void> {
  const db = await openDb();
  const slip = await getFromStore<CreditSlip>(db, STORE_CREDIT_SLIPS, id);
  if (!slip) return;
  const now = new Date().toISOString();
  for (const item of slip.items || []) {
    const netRestore = Math.max(0, item.quantity - (item.returnedQuantity || 0));
    if (netRestore <= 0) continue;
    const prod = await getFromStore<Product>(db, STORE_PRODUCTS, item.productId);
    if (prod) {
      await putInStore(db, STORE_PRODUCTS, {
        ...prod,
        quantity: (Number(prod.quantity) || 0) + netRestore,
        updatedAt: now,
      });
    }
  }
  await deleteFromStore(db, STORE_CREDIT_SLIPS, id);
}

export async function localListSalesQuotes(): Promise<{ salesQuotes: SalesQuote[] }> {
  const db = await openDb();
  const rows = await getAllFromStore<SalesQuote>(db, STORE_SALES_QUOTES);
  rows.sort((a, b) => (b.quoteDate || '').localeCompare(a.quoteDate || '') || b.createdAt.localeCompare(a.createdAt));
  return { salesQuotes: rows };
}

export async function localCreateSalesQuote(
  payload: SalesQuotePayload
): Promise<{ salesQuote: SalesQuote }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getAllFromStore<SalesQuote>(db, STORE_SALES_QUOTES);
  const now = new Date().toISOString();
  const quoteDate = (payload.quoteDate || now.slice(0, 10)).trim();
  let quoteNumber = (payload.quoteNumber || '').trim().toUpperCase();
  if (!quoteNumber || existing.some((q) => q.quoteNumber === quoteNumber)) {
    quoteNumber = generateMonthlyDocNumber('D', existing.map((q) => q.quoteNumber), quoteDate);
  }
  const items = (payload.items || []).map((it) => {
    const qty = Math.max(1, Math.floor(Number(it.quantity) || 1));
    const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
    const discountPercent = Math.max(0, Math.min(100, Number(it.discountPercent) || 0));
    return {
      ...it,
      unit: it.unit || 'u',
      quantity: qty,
      unitPrice,
      discountPercent,
      totalPrice: Math.round(qty * unitPrice * (1 - discountPercent / 100) * 100) / 100,
    };
  });
  const totalPrice = Math.round(items.reduce((s, x) => s + x.totalPrice, 0) * 100) / 100;
  let customerName = (payload.customerName || '').trim();
  let customerAddress = (payload.customerAddress || '').trim();
  let customerPhone = (payload.customerPhone || '').trim();
  if (payload.customerId) {
    const cust = await getFromStore<Customer>(db, STORE_CUSTOMERS, payload.customerId);
    if (cust) {
      if (!customerName) customerName = cust.name;
      if (!customerPhone) customerPhone = cust.phone;
      if (!customerAddress) customerAddress = [cust.address, cust.city].filter(Boolean).join(', ');
    }
  }
  const salesQuote: SalesQuote = {
    id: crypto.randomUUID ? crypto.randomUUID() : `dev-${Date.now()}`,
    quoteNumber,
    quoteDate,
    customerId: (payload.customerId || '').trim(),
    customerName,
    customerAddress,
    customerPhone,
    items,
    totalPrice,
    notes: (payload.notes || '').trim(),
    createdAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_SALES_QUOTES, salesQuote);
  return { salesQuote };
}

export async function localDeleteSalesQuote(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_SALES_QUOTES, id);
}

export async function localListReturnSlips(): Promise<{ returnSlips: ReturnSlip[] }> {
  const db = await openDb();
  const rows = await getAllFromStore<ReturnSlip>(db, STORE_RETURN_SLIPS);
  rows.sort((a, b) => (b.returnDate || '').localeCompare(a.returnDate || '') || b.createdAt.localeCompare(a.createdAt));
  return { returnSlips: rows };
}

export async function localCreateReturnSlip(
  payload: ReturnSlipPayload
): Promise<{ returnSlip: ReturnSlip; summary: InventorySummary }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getAllFromStore<ReturnSlip>(db, STORE_RETURN_SLIPS);
  const allProducts = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  const returnType: ReturnSlipType =
    payload.returnType === 'retour_credit' ? 'retour_credit' : 'retour';
  const now = new Date().toISOString();
  const returnDate = (payload.returnDate || now.slice(0, 10)).trim();
  const prefix = returnType === 'retour_credit' ? 'BRC' : 'BR';
  const returnNumber = generateMonthlyDocNumber(
    prefix,
    existing.filter((r) => r.returnType === returnType).map((r) => r.returnNumber),
    returnDate
  );

  let sourceDocNumber = '';
  let customerId = '';
  let customerName = '';
  let customerAddress = '';
  let customerPhone = '';
  let creditSlip: CreditSlip | undefined;

  if (returnType === 'retour_credit') {
    creditSlip = await getFromStore<CreditSlip>(db, STORE_CREDIT_SLIPS, payload.sourceDocumentId);
    if (!creditSlip) throw new Error('Source BCRT not found');
    sourceDocNumber = creditSlip.bcrtNumber;
    customerId = creditSlip.customerId;
    customerName = creditSlip.customerName;
    customerAddress = creditSlip.customerAddress;
    customerPhone = creditSlip.customerPhone;
  } else {
    const inv = await getFromStore<PosInvoice>(db, STORE_INVOICES, payload.sourceDocumentId);
    if (!inv) throw new Error('Source document not found');
    sourceDocNumber = inv.invoiceNumber;
    customerId = inv.customerId;
    customerName = inv.customerName;
    customerAddress = inv.customerAddress || '';
    customerPhone = inv.customerPhone;
  }

  const items = (payload.items || []).map((it) => {
    const prod = allProducts.find((p) => p.id === it.productId);
    const qty = Math.max(1, Math.floor(Number(it.quantity) || 1));
    const unitPrice = Math.max(0, Number(it.unitPrice) || prod?.sellingPrice || 0);
    return {
      productId: it.productId,
      productCode: prod?.code || '',
      productName: prod?.name || '',
      unit: (it.unit || 'u').trim(),
      quantity: qty,
      unitPrice,
      totalPrice: Math.round(qty * unitPrice * 100) / 100,
    };
  });

  for (const item of items) {
    const prod = allProducts.find((p) => p.id === item.productId);
    if (prod) {
      await putInStore(db, STORE_PRODUCTS, {
        ...prod,
        quantity: (Number(prod.quantity) || 0) + item.quantity,
        updatedAt: now,
      });
    }
  }

  const totalAmount = Math.round(items.reduce((s, x) => s + x.totalPrice, 0) * 100) / 100;
  const returnSlip: ReturnSlip = {
    id: crypto.randomUUID ? crypto.randomUUID() : `ret-${Date.now()}`,
    returnNumber,
    returnType,
    returnDate,
    sourceDocumentId: payload.sourceDocumentId,
    sourceDocumentNumber: sourceDocNumber,
    customerId,
    customerName,
    customerAddress,
    customerPhone,
    items,
    totalAmount,
    notes: (payload.notes || '').trim(),
    createdAt: now,
    ...getLocalAuditStamp(),
  };
  await putInStore(db, STORE_RETURN_SLIPS, returnSlip);

  if (returnType === 'retour_credit' && creditSlip) {
    const nextItems = creditSlip.items.map((line) => {
      const m = items.find((i) => i.productId === line.productId);
      if (!m) return line;
      return {
        ...line,
        returnedQuantity: Math.min(line.quantity, (line.returnedQuantity || 0) + m.quantity),
      };
    });
    await putInStore(db, STORE_CREDIT_SLIPS, {
      ...creditSlip,
      items: nextItems,
      returnedAmount: Math.min(creditSlip.totalAmount, Math.round((creditSlip.returnedAmount + totalAmount) * 100) / 100),
    });
    if (customerId) {
      const cust = await getFromStore<Customer>(db, STORE_CUSTOMERS, customerId);
      if (cust) {
        const repTx: CustomerCreditTransaction = {
          id: crypto.randomUUID ? crypto.randomUUID() : `ctx-${Date.now()}`,
          customerId,
          txType: 'repayment',
          amount: totalAmount,
          txDate: returnDate,
          paymentMethod: 'other',
          reference: returnNumber,
          notes: `Retour crédit ${returnNumber} (${sourceDocNumber})`,
          createdAt: now,
        };
        await putInStore<Customer>(db, STORE_CUSTOMERS, {
          ...cust,
          updatedAt: now,
          creditTransactions: [repTx, ...(cust.creditTransactions || [])],
        });
      }
    }
  }

  const refreshed = (await getAllFromStore<Product>(db, STORE_PRODUCTS)).map(normalizeProductRecord);
  return { returnSlip, summary: computeSummary(refreshed) };
}

export async function localDeleteReturnSlip(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_RETURN_SLIPS, id);
}

// --- Local CRUD for Shipments (EXP) ---
const VALID_LOCAL_CARRIERS = new Set<ShippingCarrier>([
  'ctm',
  'cashplus',
  'chaabicash',
  'wafacash',
  'amana',
  'wafacash_amana',
  'public_transport',
  'transport_company',
  'other',
]);
const VALID_LOCAL_SHIPPING_STATUSES = new Set<ShippingStatus>([
  'preparing',
  'shipped',
  'delivered',
]);

export async function localListShipments(filters?: {
  invoiceId?: string;
  productId?: string;
  status?: string;
  carrier?: string;
}): Promise<{ shipments: Shipment[] }> {
  const db = await openDb();
  let rows = await getAllFromStore<Shipment>(db, STORE_SHIPMENTS);
  if (filters?.invoiceId) {
    rows = rows.filter((r) => r.invoiceId === filters.invoiceId);
  }
  if (filters?.productId) {
    rows = rows.filter((r) => r.items.some((it) => it.productId === filters.productId));
  }
  if (filters?.status) {
    rows = rows.filter((r) => r.status === filters.status);
  }
  if (filters?.carrier) {
    rows = rows.filter((r) => r.carrier === filters.carrier);
  }
  rows.sort(
    (a, b) =>
      (b.shippingDate || '').localeCompare(a.shippingDate || '') ||
      b.createdAt.localeCompare(a.createdAt)
  );
  return { shipments: rows };
}

export async function localCreateShipment(
  payload: ShipmentPayload
): Promise<{ shipment: Shipment }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getAllFromStore<Shipment>(db, STORE_SHIPMENTS);
  const now = new Date().toISOString();
  const shippingDate = (payload.shippingDate || now.slice(0, 10)).trim();
  const carrier: ShippingCarrier = VALID_LOCAL_CARRIERS.has(payload.carrier)
    ? payload.carrier
    : 'ctm';
  const status: ShippingStatus =
    payload.status && VALID_LOCAL_SHIPPING_STATUSES.has(payload.status)
      ? payload.status
      : 'preparing';
  const linkType: ShippingLinkType = payload.linkType === 'product' ? 'product' : 'bl';

  let invoiceId = (payload.invoiceId || '').trim();
  let blNumber = (payload.blNumber || '').trim();
  let customerId = (payload.customerId || '').trim();
  let recipientName = (payload.recipientName || '').trim();
  let recipientAddress = (payload.recipientAddress || '').trim();
  let recipientPhone = (payload.recipientPhone || '').trim();
  let items: ShipmentItem[] = Array.isArray(payload.items)
    ? payload.items
        .map((it) => ({
          productId: (it.productId || '').trim(),
          productCode: (it.productCode || '').trim(),
          productName: (it.productName || '').trim(),
          quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
        }))
        .filter((it) => Boolean(it.productId || it.productName))
    : [];

  if (linkType === 'bl' && invoiceId) {
    const inv = await getFromStore<PosInvoice>(db, STORE_INVOICES, invoiceId);
    if (inv) {
      blNumber = blNumber || inv.blNumber || inv.invoiceNumber;
      customerId = customerId || inv.customerId || '';
      if (!recipientName) recipientName = inv.customerName || '';
      if (!recipientPhone) recipientPhone = inv.customerPhone || '';
      if (!recipientAddress) recipientAddress = inv.customerAddress || '';
      if (items.length === 0) {
        items =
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
      }
    }
  }

  const shipmentNumber = generateMonthlyDocNumber(
    'EXP',
    existing.map((s) => s.shipmentNumber),
    shippingDate
  );

  const shipment: Shipment = {
    id: crypto.randomUUID ? crypto.randomUUID() : `exp-${Date.now()}`,
    shipmentNumber,
    shippingDate,
    carrier,
    carrierName: (payload.carrierName || '').trim(),
    trackingNumber: (payload.trackingNumber || '').trim(),
    status,
    linkType,
    invoiceId,
    blNumber,
    customerId,
    recipientName,
    recipientAddress,
    recipientPhone,
    items,
    includeProductQr: payload.includeProductQr !== false,
    notes: (payload.notes || '').trim(),
    createdAt: now,
    updatedAt: now,
    ...getLocalAuditStamp(),
  };

  await putInStore(db, STORE_SHIPMENTS, shipment);
  return { shipment };
}

export async function localUpdateShipment(
  id: string,
  payload: Partial<ShipmentPayload>
): Promise<{ shipment: Shipment }> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getFromStore<Shipment>(db, STORE_SHIPMENTS, id);
  if (!existing) throw new Error('Shipment not found');
  const now = new Date().toISOString();
  const updated: Shipment = {
    ...existing,
    shippingDate: payload.shippingDate?.trim() || existing.shippingDate,
    carrier:
      payload.carrier && VALID_LOCAL_CARRIERS.has(payload.carrier)
        ? payload.carrier
        : existing.carrier,
    carrierName:
      typeof payload.carrierName === 'string' ? payload.carrierName.trim() : existing.carrierName,
    trackingNumber:
      typeof payload.trackingNumber === 'string'
        ? payload.trackingNumber.trim()
        : existing.trackingNumber,
    status:
      payload.status && VALID_LOCAL_SHIPPING_STATUSES.has(payload.status)
        ? payload.status
        : existing.status,
    recipientName:
      typeof payload.recipientName === 'string' && payload.recipientName.trim()
        ? payload.recipientName.trim()
        : existing.recipientName,
    recipientAddress:
      typeof payload.recipientAddress === 'string'
        ? payload.recipientAddress.trim()
        : existing.recipientAddress,
    recipientPhone:
      typeof payload.recipientPhone === 'string'
        ? payload.recipientPhone.trim()
        : existing.recipientPhone,
    includeProductQr:
      typeof payload.includeProductQr === 'boolean'
        ? payload.includeProductQr
        : existing.includeProductQr !== false,
    notes: typeof payload.notes === 'string' ? payload.notes.trim() : existing.notes,
    items: Array.isArray(payload.items) ? payload.items : existing.items,
    updatedAt: now,
  };
  await putInStore(db, STORE_SHIPMENTS, updated);
  return { shipment: updated };
}

export async function localDeleteShipment(id: string): Promise<void> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  await deleteFromStore(db, STORE_SHIPMENTS, id);
}

// --- Local Multi-Branch, Multi-User & Admin Protection (Capacitor / Offline fallback) ---

async function hashLocalSecret(
  plain: string,
  saltHex?: string
): Promise<{ hash: string; salt: string }> {
  const saltBytes = saltHex
    ? new Uint8Array(saltHex.match(/.{1,2}/g)?.map((b) => parseInt(b, 16)) || [])
    : crypto.getRandomValues(new Uint8Array(16));
  const salt = Array.from(saltBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(plain),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  const hash = Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return { hash, salt };
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  const lowerA = a.toLowerCase();
  const lowerB = b.toLowerCase();
  let diff = 0;
  for (let i = 0; i < lowerA.length; i += 1) {
    diff |= lowerA.charCodeAt(i) ^ lowerB.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyLocalSecret(
  plain: string,
  expectedHash: string,
  salt: string
): Promise<boolean> {
  const normalizedHash = String(expectedHash || '').trim().toLowerCase();
  const normalizedSalt = String(salt || '').trim().toLowerCase();
  if (!plain || !normalizedHash || !normalizedSalt) return false;
  try {
    // 64 hex chars (32 bytes): PBKDF2-SHA256 (standard portable user/local hash)
    if (/^[a-f0-9]{64}$/.test(normalizedHash)) {
      if (!/^[a-f0-9]+$/.test(normalizedSalt) || normalizedSalt.length % 2 !== 0) {
        return false;
      }
      const derived = await hashLocalSecret(plain, normalizedSalt);
      return constantTimeHexEqual(derived.hash, normalizedHash);
    }
    // 128 hex chars (64 bytes): legacy Node scrypt hash exported from older desktop builds
    if (/^[a-f0-9]{128}$/.test(normalizedHash)) {
      const derivedScrypt = await deriveScryptHex(plain, normalizedSalt);
      return constantTimeHexEqual(derivedScrypt, normalizedHash);
    }
    return false;
  } catch {
    return false;
  }
}

function generateLocalRecoveryKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  return `GA-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

async function ensureDefaultLocalBranch(db: IDBDatabase): Promise<Branch> {
  const all = await getAllFromStore<Branch>(db, STORE_BRANCHES);
  const def = all.find((b) => b.isDefault && b.isActive) || all.find((b) => b.isActive) || all[0];
  if (def) return def;
  const defWh = await ensureDefaultLocalWarehouse(db);
  const now = new Date().toISOString();
  const created: Branch = {
    id: crypto.randomUUID ? crypto.randomUUID() : `suc-${Date.now()}`,
    code: 'SUC0001',
    name: 'Succursale Principale',
    address: '',
    phone: '',
    managerName: '',
    warehouseId: defWh.id,
    warehouseName: defWh.name,
    notes: '',
    isActive: true,
    isDefault: true,
    createdAt: now,
    updatedAt: now,
  };
  await putInStore(db, STORE_BRANCHES, created);
  return created;
}

async function getOrCreateLocalVendorInstallId(db: IDBDatabase): Promise<string> {
  const existing = (
    await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'vendor_install_id')
  )?.value
    ?.trim()
    .toUpperCase();
  if (existing && /^[A-Z0-9-]{8,32}$/.test(existing)) {
    return existing;
  }
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  const installId = `GA-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
  await putInStore(db, STORE_SETTINGS, { key: 'vendor_install_id', value: installId });
  return installId;
}

async function getLocalEffectiveVendorInfo(db: IDBDatabase): Promise<{
  publicKeyRaw: string;
  normalizedPublicKey: string;
  pinnedByEnv: boolean;
  fingerprint: string;
  edition: string;
  installId: string;
  supportWhatsapp: string;
}> {
  const builtIn = getBuiltInVendorPublicKey();
  const storedPub =
    (
      await getFromStore<{ key: string; value: string }>(
        db,
        STORE_SETTINGS,
        'vendor_recovery_public_key'
      )
    )?.value || '';
  const rawCandidate = builtIn || storedPub;
  const normalizedPublicKey = normalizeVendorPublicKeyStorageString(rawCandidate) || '';
  const fingerprint = normalizedPublicKey
    ? await computeVendorPublicKeyFingerprintWeb(normalizedPublicKey)
    : '';
  const storedEdition =
    (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'vendor_app_edition'))
      ?.value || '';
  const edition = storedEdition.trim()
    ? sanitizeEditionLabel(storedEdition)
    : getDefaultAppEdition();
  const supportWhatsapp = (
    (
      await getFromStore<{ key: string; value: string }>(
        db,
        STORE_SETTINGS,
        'vendor_support_whatsapp'
      )
    )?.value || ''
  ).trim();
  const installId = await getOrCreateLocalVendorInstallId(db);
  return {
    publicKeyRaw: rawCandidate,
    normalizedPublicKey,
    pinnedByEnv: Boolean(builtIn),
    fingerprint,
    edition,
    installId,
    supportWhatsapp,
  };
}

async function sha256HexLocal(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function safeEqualHexLocal(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

const LICENSE_LOCAL_MIRROR_KEY = 'ga_license_mirror_v1';

interface LocalLicenseMirror {
  trialStartedAt?: string;
  lastSeenAt?: string;
  offlineToken?: string;
  activatedAt?: string;
}

function readLocalLicenseMirror(): LocalLicenseMirror {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(LICENSE_LOCAL_MIRROR_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as LocalLicenseMirror;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalLicenseMirror(next: LocalLicenseMirror): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LICENSE_LOCAL_MIRROR_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

async function getLocalSettingValue(db: IDBDatabase, key: string): Promise<string> {
  const rec = await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, key);
  return typeof rec?.value === 'string' ? rec.value : '';
}

async function getLocalEffectiveLicenseRemoteInfo(
  db: IDBDatabase
): Promise<{ url: string; pinnedByEnv: boolean }> {
  const builtIn = getBuiltInLicenseRemoteUrl();
  if (builtIn) return { url: builtIn, pinnedByEnv: true };
  const stored = (await getLocalSettingValue(db, 'license_remote_url')).trim();
  return {
    url: stored && isSafeHttpLicenseUrl(stored) ? stored.replace(/\/+$/, '') : '',
    pinnedByEnv: false,
  };
}

async function getLocalEffectiveTrialDays(db: IDBDatabase): Promise<number> {
  const builtIn = getBuiltInTrialDays();
  const remoteDays = Number((await getLocalSettingValue(db, 'license_remote_trial_days')) || '0');
  if (Number.isFinite(remoteDays) && remoteDays >= 1 && remoteDays <= 365) {
    return Math.round(remoteDays);
  }
  const stored = Number((await getLocalSettingValue(db, 'license_trial_days')) || '0');
  if (Number.isFinite(stored) && stored >= 1 && stored <= 365) {
    return Math.round(stored);
  }
  return builtIn;
}

async function evaluateLocalLicenseState(
  db: IDBDatabase,
  externalNowMs?: number
): Promise<LicenseInfo> {
  const vendorInfo = await getLocalEffectiveVendorInfo(db);
  const remoteUrlInfo = await getLocalEffectiveLicenseRemoteInfo(db);
  const trialDays = await getLocalEffectiveTrialDays(db);
  const mirror = readLocalLicenseMirror();

  const wallNowMs =
    externalNowMs && Number.isFinite(externalNowMs) ? externalNowMs : Date.now();

  const idbStartRaw = (await getLocalSettingValue(db, 'license_trial_started_at')).trim();
  const mirrorStartRaw = (mirror.trialStartedAt || '').trim();
  const idbStartMs = idbStartRaw && !Number.isNaN(Date.parse(idbStartRaw)) ? Date.parse(idbStartRaw) : 0;
  const mirrorStartMs =
    mirrorStartRaw && !Number.isNaN(Date.parse(mirrorStartRaw)) ? Date.parse(mirrorStartRaw) : 0;

  let trialStartedMs = wallNowMs;
  if (idbStartMs > 0 && mirrorStartMs > 0) {
    trialStartedMs = Math.min(idbStartMs, mirrorStartMs);
  } else if (idbStartMs > 0) {
    trialStartedMs = idbStartMs;
  } else if (mirrorStartMs > 0) {
    trialStartedMs = mirrorStartMs;
  }
  const trialStartedIso = new Date(trialStartedMs).toISOString();
  if (idbStartRaw !== trialStartedIso) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'license_trial_started_at',
      value: trialStartedIso,
    });
  }

  const idbLastRaw = (await getLocalSettingValue(db, 'license_trial_last_seen_at')).trim();
  const mirrorLastRaw = (mirror.lastSeenAt || '').trim();
  const idbLastMs = idbLastRaw && !Number.isNaN(Date.parse(idbLastRaw)) ? Date.parse(idbLastRaw) : 0;
  const mirrorLastMs =
    mirrorLastRaw && !Number.isNaN(Date.parse(mirrorLastRaw)) ? Date.parse(mirrorLastRaw) : 0;
  const lastSeenMs = Math.max(idbLastMs, mirrorLastMs);
  const clockTampered = lastSeenMs > 0 && wallNowMs < lastSeenMs - 3_600_000;
  const effectiveNowMs = Math.max(wallNowMs, lastSeenMs, trialStartedMs);
  const effectiveNowIso = new Date(effectiveNowMs).toISOString();

  if (effectiveNowMs > idbLastMs + 30_000 || !idbLastRaw) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'license_trial_last_seen_at',
      value: effectiveNowIso,
    });
  }

  const storedOfflineToken =
    (await getLocalSettingValue(db, 'license_offline_token')).trim() ||
    (mirror.offlineToken || '').trim();
  const activatedAtStored =
    (await getLocalSettingValue(db, 'license_activated_at')).trim() ||
    (mirror.activatedAt || '').trim();

  if (storedOfflineToken && !(await getLocalSettingValue(db, 'license_offline_token')).trim()) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'license_offline_token',
      value: storedOfflineToken,
    });
  }

  writeLocalLicenseMirror({
    trialStartedAt: trialStartedIso,
    lastSeenAt: effectiveNowIso,
    offlineToken: storedOfflineToken || undefined,
    activatedAt: activatedAtStored || undefined,
  });

  const effectiveNowUnix = Math.floor(effectiveNowMs / 1000);
  const enforcementActive = Boolean(vendorInfo.normalizedPublicKey || remoteUrlInfo.url);
  const baseTrialEndsMs = trialStartedMs + trialDays * 86_400_000;

  const remoteStatusRaw = (await getLocalSettingValue(db, 'license_remote_status'))
    .trim()
    .toLowerCase();
  const remoteStatus: LicenseInfo['remoteStatus'] =
    remoteStatusRaw === 'active' ||
    remoteStatusRaw === 'trial' ||
    remoteStatusRaw === 'suspended' ||
    remoteStatusRaw === 'expired' ||
    remoteStatusRaw === 'unreachable'
      ? remoteStatusRaw
      : '';
  const remotePlanRaw = (await getLocalSettingValue(db, 'license_remote_plan')).trim().toUpperCase();
  const remoteExpiresAt = (await getLocalSettingValue(db, 'license_remote_expires_at')).trim();
  const remoteMessage = (await getLocalSettingValue(db, 'license_remote_message')).trim();
  const remoteLastCheckedAt = (await getLocalSettingValue(db, 'license_remote_checked_at')).trim();

  let offlineCheck: Awaited<ReturnType<typeof verifyVendorLicenseCodeWeb>> | null = null;
  if (storedOfflineToken && vendorInfo.normalizedPublicKey) {
    offlineCheck = await verifyVendorLicenseCodeWeb({
      publicKeyInput: vendorInfo.normalizedPublicKey,
      edition: vendorInfo.edition,
      installId: vendorInfo.installId,
      licenseCode: storedOfflineToken,
      nowUnix: effectiveNowUnix,
    });
  }

  if (enforcementActive && remoteStatus === 'suspended') {
    return {
      enforcementActive,
      status: 'suspended',
      plan: 'TRIAL',
      mode: remoteUrlInfo.url ? (offlineCheck?.ok ? 'combined' : 'online_remote') : 'trial',
      installId: vendorInfo.installId,
      edition: vendorInfo.edition,
      trialDays,
      trialStartedAt: trialStartedIso,
      trialEndsAt: new Date(baseTrialEndsMs).toISOString(),
      daysRemaining: 0,
      hoursRemaining: 0,
      expiresAt: '',
      activatedAt: activatedAtStored,
      remoteUrl: remoteUrlInfo.url,
      remoteUrlPinnedByEnv: remoteUrlInfo.pinnedByEnv,
      remoteStatus,
      remoteMessage,
      remoteLastCheckedAt,
      clockTampered,
      supportWhatsapp: vendorInfo.supportWhatsapp,
      publicKeyConfigured: Boolean(vendorInfo.normalizedPublicKey),
    };
  }

  if (offlineCheck?.ok && (offlineCheck.parsed.plan === 'FULL' || offlineCheck.parsed.plan === 'SUB')) {
    const expMs = offlineCheck.parsed.exp > 0 ? offlineCheck.parsed.exp * 1000 : 0;
    const remMs = expMs > 0 ? Math.max(0, expMs - effectiveNowMs) : 0;
    return {
      enforcementActive,
      status: offlineCheck.parsed.plan === 'FULL' ? 'licensed_full' : 'licensed_sub',
      plan: offlineCheck.parsed.plan,
      mode: remoteUrlInfo.url ? 'combined' : 'offline_code',
      installId: vendorInfo.installId,
      edition: vendorInfo.edition,
      trialDays,
      trialStartedAt: trialStartedIso,
      trialEndsAt: new Date(baseTrialEndsMs).toISOString(),
      daysRemaining: offlineCheck.parsed.plan === 'FULL' ? 9999 : Math.ceil(remMs / 86_400_000),
      hoursRemaining: offlineCheck.parsed.plan === 'FULL' ? 99999 : Math.ceil(remMs / 3_600_000),
      expiresAt: expMs > 0 ? new Date(expMs).toISOString() : '',
      activatedAt: activatedAtStored || new Date(offlineCheck.parsed.issued * 1000).toISOString(),
      licenseNonce: offlineCheck.parsed.nonce,
      remoteUrl: remoteUrlInfo.url,
      remoteUrlPinnedByEnv: remoteUrlInfo.pinnedByEnv,
      remoteStatus,
      remoteMessage,
      remoteLastCheckedAt,
      clockTampered,
      supportWhatsapp: vendorInfo.supportWhatsapp,
      publicKeyConfigured: Boolean(vendorInfo.normalizedPublicKey),
    };
  }

  if (remoteUrlInfo.url && remoteStatus === 'active') {
    const remoteExpMs =
      remoteExpiresAt && !Number.isNaN(Date.parse(remoteExpiresAt)) ? Date.parse(remoteExpiresAt) : 0;
    const checkedMs =
      remoteLastCheckedAt && !Number.isNaN(Date.parse(remoteLastCheckedAt))
        ? Date.parse(remoteLastCheckedAt)
        : effectiveNowMs;
    const graceValid = effectiveNowMs - checkedMs <= 7 * 86_400_000;
    const notExpired = !remoteExpMs || effectiveNowMs < remoteExpMs;
    if (graceValid && notExpired) {
      const plan: LicensePlanKind = remotePlanRaw === 'SUB' || remoteExpMs > 0 ? 'SUB' : 'FULL';
      const remMs = remoteExpMs > 0 ? Math.max(0, remoteExpMs - effectiveNowMs) : 0;
      return {
        enforcementActive,
        status: plan === 'FULL' ? 'licensed_full' : 'licensed_sub',
        plan,
        mode: 'online_remote',
        installId: vendorInfo.installId,
        edition: vendorInfo.edition,
        trialDays,
        trialStartedAt: trialStartedIso,
        trialEndsAt: new Date(baseTrialEndsMs).toISOString(),
        daysRemaining: plan === 'FULL' ? 9999 : Math.ceil(remMs / 86_400_000),
        hoursRemaining: plan === 'FULL' ? 99999 : Math.ceil(remMs / 3_600_000),
        expiresAt: remoteExpMs > 0 ? new Date(remoteExpMs).toISOString() : '',
        activatedAt: activatedAtStored || remoteLastCheckedAt || new Date(effectiveNowMs).toISOString(),
        remoteUrl: remoteUrlInfo.url,
        remoteUrlPinnedByEnv: remoteUrlInfo.pinnedByEnv,
        remoteStatus,
        remoteMessage,
        remoteLastCheckedAt,
        clockTampered,
        supportWhatsapp: vendorInfo.supportWhatsapp,
        publicKeyConfigured: Boolean(vendorInfo.normalizedPublicKey),
      };
    }
  }

  const extMs =
    offlineCheck?.ok && offlineCheck.parsed.plan === 'TRIAL_EXT'
      ? offlineCheck.parsed.exp * 1000
      : 0;
  const effectiveTrialEndsMs = Math.max(baseTrialEndsMs, extMs);
  const remainingMs = Math.max(0, effectiveTrialEndsMs - effectiveNowMs);
  const trialExpired = remoteStatus === 'expired' || clockTampered || remainingMs <= 0;

  let status: LicenseStatusKind;
  if (!enforcementActive) {
    status = 'unconfigured';
  } else if (trialExpired) {
    status = 'expired';
  } else {
    status = 'trial';
  }

  return {
    enforcementActive,
    status,
    plan: extMs > baseTrialEndsMs ? 'TRIAL_EXT' : 'TRIAL',
    mode: remoteUrlInfo.url && vendorInfo.normalizedPublicKey ? 'combined' : 'trial',
    installId: vendorInfo.installId,
    edition: vendorInfo.edition,
    trialDays,
    trialStartedAt: trialStartedIso,
    trialEndsAt: new Date(effectiveTrialEndsMs).toISOString(),
    daysRemaining: trialExpired ? 0 : Math.max(1, Math.ceil(remainingMs / 86_400_000)),
    hoursRemaining: trialExpired ? 0 : Math.max(1, Math.ceil(remainingMs / 3_600_000)),
    expiresAt: new Date(effectiveTrialEndsMs).toISOString(),
    activatedAt: '',
    remoteUrl: remoteUrlInfo.url,
    remoteUrlPinnedByEnv: remoteUrlInfo.pinnedByEnv,
    remoteStatus,
    remoteMessage,
    remoteLastCheckedAt,
    clockTampered,
    supportWhatsapp: vendorInfo.supportWhatsapp,
    publicKeyConfigured: Boolean(vendorInfo.normalizedPublicKey),
  };
}

async function assertLocalLicenseWritable(db: IDBDatabase): Promise<void> {
  const license = await evaluateLocalLicenseState(db);
  if (license.enforcementActive && (license.status === 'suspended' || license.status === 'expired')) {
    const code = license.status === 'suspended' ? 'LICENSE_SUSPENDED' : 'LICENSE_EXPIRED';
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ga-license-expired', { detail: { code } }));
    }
    throw new Error(code);
  }
}

export async function localGetLicenseStatus(): Promise<{ ok: true; license: LicenseInfo }> {
  const db = await openDb();
  const license = await evaluateLocalLicenseState(db);
  return { ok: true, license };
}

export async function localActivateLicense(
  licenseCode: string
): Promise<{ ok: true; license: LicenseInfo; auth: AuthSessionInfo }> {
  const db = await openDb();
  const vendorInfo = await getLocalEffectiveVendorInfo(db);
  if (!vendorInfo.normalizedPublicKey) {
    throw new Error('VENDOR_RECOVERY_NOT_CONFIGURED');
  }
  const compact = String(licenseCode || '').replace(/\s+/g, '').trim();
  const preState = await evaluateLocalLicenseState(db);
  const nowUnix = Math.floor(
    Math.max(Date.now(), Date.parse(preState.trialStartedAt) || Date.now()) / 1000
  );
  const verification = await verifyVendorLicenseCodeWeb({
    publicKeyInput: vendorInfo.normalizedPublicKey,
    edition: vendorInfo.edition,
    installId: vendorInfo.installId,
    licenseCode: compact,
    nowUnix,
  });

  if (!verification.ok) {
    const errMap: Record<typeof verification.reason, string> = {
      FORMAT: 'LICENSE_INVALID_FORMAT',
      NO_KEY: 'VENDOR_RECOVERY_NOT_CONFIGURED',
      EDITION_MISMATCH: 'LICENSE_WRONG_EDITION',
      INSTALL_MISMATCH: 'LICENSE_WRONG_DEVICE',
      EXPIRED: 'LICENSE_CODE_EXPIRED',
      INVALID_SIGNATURE: 'LICENSE_INVALID_SIGNATURE',
    };
    throw new Error(errMap[verification.reason]);
  }

  const nowIso = new Date().toISOString();
  await putInStore(db, STORE_SETTINGS, { key: 'license_offline_token', value: compact });
  await putInStore(db, STORE_SETTINGS, { key: 'license_activated_at', value: nowIso });
  if ((await getLocalSettingValue(db, 'license_remote_status')) === 'expired') {
    await putInStore(db, STORE_SETTINGS, { key: 'license_remote_status', value: '' });
  }
  const mirror = readLocalLicenseMirror();
  writeLocalLicenseMirror({
    ...mirror,
    offlineToken: compact,
    activatedAt: nowIso,
  });

  const license = await evaluateLocalLicenseState(db);
  return { ok: true, license, auth: await localGetAuthStatus() };
}

export async function localSyncRemoteLicense(): Promise<{
  ok: true;
  reachable: boolean;
  license: LicenseInfo;
  auth: AuthSessionInfo;
}> {
  const db = await openDb();
  const remoteUrlInfo = await getLocalEffectiveLicenseRemoteInfo(db);
  if (!remoteUrlInfo.url) {
    const license = await evaluateLocalLicenseState(db);
    return { ok: true, reachable: false, license, auth: await localGetAuthStatus() };
  }

  const vendorInfo = await getLocalEffectiveVendorInfo(db);
  try {
    const targetUrl = new URL(remoteUrlInfo.url);
    if (!targetUrl.pathname.endsWith('.json')) {
      targetUrl.searchParams.set('installId', vendorInfo.installId);
      targetUrl.searchParams.set('edition', vendorInfo.edition);
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    }).finally(() => window.clearTimeout(timer));

    if (!resp.ok) {
      await putInStore(db, STORE_SETTINGS, { key: 'license_remote_status', value: 'unreachable' });
      await putInStore(db, STORE_SETTINGS, {
        key: 'license_remote_checked_at',
        value: new Date().toISOString(),
      });
      const license = await evaluateLocalLicenseState(db);
      return { ok: true, reachable: false, license, auth: await localGetAuthStatus() };
    }

    const headerDate = resp.headers.get('date');
    let serverNowMs = Date.now();
    if (headerDate && !Number.isNaN(Date.parse(headerDate))) {
      serverNowMs = Date.parse(headerDate);
    }

    const json = (await resp.json()) as Record<string, unknown>;
    let entry: Record<string, unknown> = json;
    if (json && typeof json.clients === 'object' && json.clients !== null) {
      const clientsMap = json.clients as Record<string, unknown>;
      const match =
        (clientsMap[vendorInfo.installId] as Record<string, unknown> | undefined) ||
        (clientsMap[vendorInfo.installId.toLowerCase()] as Record<string, unknown> | undefined) ||
        (clientsMap['*'] as Record<string, unknown> | undefined);
      entry = match && typeof match === 'object' ? match : { status: 'trial' };
    }

    if (typeof json.serverTime === 'string' && !Number.isNaN(Date.parse(json.serverTime))) {
      serverNowMs = Date.parse(json.serverTime);
    }

    const rawDefaultTrial = Number(json.defaultTrialDays ?? entry.trialDays ?? 0);
    if (Number.isFinite(rawDefaultTrial) && rawDefaultTrial >= 1 && rawDefaultTrial <= 365) {
      await putInStore(db, STORE_SETTINGS, {
        key: 'license_remote_trial_days',
        value: String(Math.round(rawDefaultTrial)),
      });
    }

    const rawStatus = String(entry.status || 'trial').trim().toLowerCase();
    const mappedStatus =
      rawStatus === 'active' ||
      rawStatus === 'suspended' ||
      rawStatus === 'expired' ||
      rawStatus === 'trial'
        ? rawStatus
        : 'trial';
    const rawPlan = String(entry.plan || (mappedStatus === 'active' ? 'FULL' : 'TRIAL'))
      .trim()
      .toUpperCase();
    const rawExpires = typeof entry.expiresAt === 'string' ? entry.expiresAt.trim() : '';
    const rawMessage = typeof entry.message === 'string' ? entry.message.trim().slice(0, 300) : '';
    const remoteCode = typeof entry.licenseCode === 'string' ? entry.licenseCode.trim() : '';

    await putInStore(db, STORE_SETTINGS, { key: 'license_remote_status', value: mappedStatus });
    await putInStore(db, STORE_SETTINGS, { key: 'license_remote_plan', value: rawPlan });
    await putInStore(db, STORE_SETTINGS, { key: 'license_remote_expires_at', value: rawExpires });
    await putInStore(db, STORE_SETTINGS, { key: 'license_remote_message', value: rawMessage });
    await putInStore(db, STORE_SETTINGS, {
      key: 'license_remote_checked_at',
      value: new Date(serverNowMs).toISOString(),
    });

    if (remoteCode && vendorInfo.normalizedPublicKey) {
      const verified = await verifyVendorLicenseCodeWeb({
        publicKeyInput: vendorInfo.normalizedPublicKey,
        edition: vendorInfo.edition,
        installId: vendorInfo.installId,
        licenseCode: remoteCode,
        nowUnix: Math.floor(serverNowMs / 1000),
      });
      if (verified.ok) {
        const nowIso = new Date(serverNowMs).toISOString();
        await putInStore(db, STORE_SETTINGS, { key: 'license_offline_token', value: remoteCode });
        await putInStore(db, STORE_SETTINGS, { key: 'license_activated_at', value: nowIso });
        const mirror = readLocalLicenseMirror();
        writeLocalLicenseMirror({
          ...mirror,
          offlineToken: remoteCode,
          activatedAt: nowIso,
        });
      }
    }

    const license = await evaluateLocalLicenseState(db, serverNowMs);
    return { ok: true, reachable: true, license, auth: await localGetAuthStatus() };
  } catch {
    await putInStore(db, STORE_SETTINGS, { key: 'license_remote_status', value: 'unreachable' });
    await putInStore(db, STORE_SETTINGS, {
      key: 'license_remote_checked_at',
      value: new Date().toISOString(),
    });
    const license = await evaluateLocalLicenseState(db);
    return { ok: true, reachable: false, license, auth: await localGetAuthStatus() };
  }
}

export async function localGetAuthStatus(): Promise<AuthSessionInfo> {
  const db = await openDb();
  const defBranch = await ensureDefaultLocalBranch(db);
  const branches = (await getAllFromStore<Branch>(db, STORE_BRANCHES))
    .filter((b) => b.isActive)
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  const usersRaw = (await getAllFromStore<AppUserBackupRecord>(db, STORE_USERS)).filter(
    (u) => u.isActive
  );
  const adminHash = (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_password_hash'))?.value || '';
  const recoveryQuestion = (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_recovery_question'))?.value || '';
  const adminConfigured = Boolean(adminHash);
  const vendorInfo = await getLocalEffectiveVendorInfo(db);
  const license = await evaluateLocalLicenseState(db);

  let activeUser: AppUser | null = null;
  if (localAuthState.authenticated && localAuthState.userId) {
    if (localAuthState.userId === 'admin') {
      activeUser = {
        id: 'admin',
        username: 'admin',
        fullName: localAuthState.userName || 'Administrateur',
        gender: 'male',
        isAdmin: true,
        isActive: true,
        defaultBranchId: localAuthState.branchId || defBranch.id,
        permissions: createFullPermissions(),
        createdAt: '',
        updatedAt: '',
      };
    } else {
      const matched = usersRaw.find((u) => u.id === localAuthState.userId);
      if (matched) {
        activeUser = {
          id: matched.id,
          username: matched.username,
          fullName: matched.fullName,
          gender: matched.gender,
          isAdmin: matched.isAdmin,
          isActive: matched.isActive,
          defaultBranchId: matched.defaultBranchId,
          permissions: normalizeUserPermissions(matched.permissions, matched.isAdmin),
          createdAt: matched.createdAt,
          updatedAt: matched.updatedAt,
        };
      }
    }
  }

  return {
    adminConfigured,
    adminRecoveryQuestion: recoveryQuestion,
    vendorRecoveryConfigured: Boolean(vendorInfo.normalizedPublicKey),
    vendorPublicKeyPinnedByEnv: vendorInfo.pinnedByEnv,
    vendorPublicKeyFingerprint: vendorInfo.fingerprint,
    vendorAppEdition: vendorInfo.edition,
    vendorInstallId: vendorInfo.installId,
    vendorSupportWhatsapp: vendorInfo.supportWhatsapp,
    license,
    multiUserActive: usersRaw.length > 0,
    authenticated: localAuthState.authenticated,
    adminUnlocked: localAuthState.adminUnlocked || !adminConfigured,
    activeUser,
    activeBranchId: localAuthState.branchId || defBranch.id,
    activeBranchName: localAuthState.branchName || defBranch.name,
    branches,
    usersSummary: usersRaw.map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      gender: u.gender,
      defaultBranchId: u.defaultBranchId || defBranch.id,
      isAdmin: u.isAdmin,
    })),
  };
}

export async function localAdminSetup(payload: {
  password: string;
  recoveryQuestion: string;
  recoveryAnswer: string;
}): Promise<{ ok: true; token: string; recoveryKey: string; auth: AuthSessionInfo }> {
  const db = await openDb();
  const defBranch = await ensureDefaultLocalBranch(db);
  const pwd = await hashLocalSecret(payload.password);
  const ans = await hashLocalSecret(payload.recoveryAnswer.trim().toLowerCase());
  const recoveryKey = generateLocalRecoveryKey();
  const rKeyHash = await hashLocalSecret(recoveryKey.toUpperCase());

  await putInStore(db, STORE_SETTINGS, { key: 'admin_password_hash', value: pwd.hash });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_password_salt', value: pwd.salt });
  await putInStore(db, STORE_SETTINGS, {
    key: 'admin_recovery_question',
    value: payload.recoveryQuestion.trim(),
  });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_answer_hash', value: ans.hash });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_answer_salt', value: ans.salt });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_key_hash', value: rKeyHash.hash });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_key_salt', value: rKeyHash.salt });

  localAuthState = {
    authenticated: true,
    userId: localAuthState.userId || 'admin',
    userName: localAuthState.userName || 'Administrateur',
    isAdmin: localAuthState.userId ? localAuthState.isAdmin : true,
    adminUnlocked: true,
    branchId: localAuthState.branchId || defBranch.id,
    branchName: localAuthState.branchName || defBranch.name,
  };
  return {
    ok: true,
    token: 'local-session',
    recoveryKey,
    auth: await localGetAuthStatus(),
  };
}

export async function localAdminUnlock(
  password: string
): Promise<{ ok: true; token: string; auth: AuthSessionInfo }> {
  const db = await openDb();
  const hash = (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_password_hash'))?.value || '';
  const salt = (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_password_salt'))?.value || '';
  if (!(await verifyLocalSecret(password, hash, salt))) {
    throw new Error('INVALID_ADMIN_PASSWORD');
  }
  const defBranch = await ensureDefaultLocalBranch(db);
  localAuthState = {
    authenticated: true,
    userId: localAuthState.userId || 'admin',
    userName: localAuthState.userName || 'Administrateur',
    isAdmin: localAuthState.userId ? localAuthState.isAdmin : true,
    adminUnlocked: true,
    branchId: localAuthState.branchId || defBranch.id,
    branchName: localAuthState.branchName || defBranch.name,
  };
  return { ok: true, token: 'local-session', auth: await localGetAuthStatus() };
}

export async function localAdminLogin(
  password: string,
  branchId?: string
): Promise<{ ok: true; token: string; auth: AuthSessionInfo }> {
  const db = await openDb();
  const hash = (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_password_hash'))?.value || '';
  const salt = (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_password_salt'))?.value || '';
  if (!(await verifyLocalSecret(password, hash, salt))) {
    throw new Error('INVALID_ADMIN_PASSWORD');
  }
  const defBranch = await ensureDefaultLocalBranch(db);
  const branches = await getAllFromStore<Branch>(db, STORE_BRANCHES);
  const target = (branchId && branches.find((b) => b.id === branchId && b.isActive)) || defBranch;
  localAuthState = {
    authenticated: true,
    userId: 'admin',
    userName: 'Administrateur',
    isAdmin: true,
    adminUnlocked: true,
    branchId: target.id,
    branchName: target.name,
  };
  return { ok: true, token: 'local-session', auth: await localGetAuthStatus() };
}

export async function localAdminLock(): Promise<{ ok: true; token: string; auth: AuthSessionInfo }> {
  localAuthState = { ...localAuthState, adminUnlocked: false };
  return { ok: true, token: 'local-session', auth: await localGetAuthStatus() };
}

export async function localAdminRecover(payload: {
  method: 'security_question' | 'recovery_key';
  answer?: string;
  recoveryKey?: string;
  newPassword: string;
}): Promise<{ ok: true; token: string; recoveryKey: string; auth: AuthSessionInfo }> {
  const db = await openDb();
  const ok =
    payload.method === 'recovery_key'
      ? await verifyLocalSecret(
          (payload.recoveryKey || '').trim().toUpperCase(),
          (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_recovery_key_hash'))?.value || '',
          (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_recovery_key_salt'))?.value || ''
        )
      : await verifyLocalSecret(
          (payload.answer || '').trim().toLowerCase(),
          (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_recovery_answer_hash'))?.value || '',
          (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_recovery_answer_salt'))?.value || ''
        );
  if (!ok) throw new Error('INVALID_RECOVERY_PROOF');

  const pwd = await hashLocalSecret(payload.newPassword);
  const newRecoveryKey = generateLocalRecoveryKey();
  const keyHash = await hashLocalSecret(newRecoveryKey.toUpperCase());
  await putInStore(db, STORE_SETTINGS, { key: 'admin_password_hash', value: pwd.hash });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_password_salt', value: pwd.salt });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_key_hash', value: keyHash.hash });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_key_salt', value: keyHash.salt });

  const defBranch = await ensureDefaultLocalBranch(db);
  localAuthState = {
    authenticated: true,
    userId: localAuthState.userId || 'admin',
    userName: localAuthState.userName || 'Administrateur',
    isAdmin: localAuthState.userId ? localAuthState.isAdmin : true,
    adminUnlocked: true,
    branchId: localAuthState.branchId || defBranch.id,
    branchName: localAuthState.branchName || defBranch.name,
  };
  return { ok: true, token: 'local-session', recoveryKey: newRecoveryKey, auth: await localGetAuthStatus() };
}

export async function localAdminUpdate(payload: {
  currentPassword?: string;
  newPassword?: string;
  recoveryQuestion?: string;
  recoveryAnswer?: string;
  regenerateRecoveryKey?: boolean;
}): Promise<{ ok: true; recoveryKey?: string; auth: AuthSessionInfo }> {
  const db = await openDb();
  if (payload.currentPassword) {
    const hash = (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_password_hash'))?.value || '';
    const salt = (await getFromStore<{ key: string; value: string }>(db, STORE_SETTINGS, 'admin_password_salt'))?.value || '';
    if (hash && !(await verifyLocalSecret(payload.currentPassword, hash, salt))) {
      throw new Error('INVALID_ADMIN_PASSWORD');
    }
  }
  if (payload.newPassword && payload.newPassword.length >= 4) {
    const pwd = await hashLocalSecret(payload.newPassword);
    await putInStore(db, STORE_SETTINGS, { key: 'admin_password_hash', value: pwd.hash });
    await putInStore(db, STORE_SETTINGS, { key: 'admin_password_salt', value: pwd.salt });
  }
  if (payload.recoveryQuestion?.trim()) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'admin_recovery_question',
      value: payload.recoveryQuestion.trim(),
    });
  }
  if (payload.recoveryAnswer?.trim()) {
    const ans = await hashLocalSecret(payload.recoveryAnswer.trim().toLowerCase());
    await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_answer_hash', value: ans.hash });
    await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_answer_salt', value: ans.salt });
  }
  let recoveryKey: string | undefined;
  if (payload.regenerateRecoveryKey) {
    recoveryKey = generateLocalRecoveryKey();
    const keyHash = await hashLocalSecret(recoveryKey.toUpperCase());
    await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_key_hash', value: keyHash.hash });
    await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_key_salt', value: keyHash.salt });
  }
  return { ok: true, recoveryKey, auth: await localGetAuthStatus() };
}

export async function localLoginUser(payload: {
  userId?: string;
  username?: string;
  password: string;
  branchId?: string;
}): Promise<{ ok: true; token: string; auth: AuthSessionInfo }> {
  const db = await openDb();
  const users = await getAllFromStore<AppUserBackupRecord>(db, STORE_USERS);
  const needle = (payload.username || '').trim().toLowerCase();
  const matched = payload.userId
    ? users.find((u) => u.id === payload.userId && u.isActive)
    : users.find(
        (u) =>
          u.isActive &&
          (u.username.trim().toLowerCase() === needle || u.fullName.trim().toLowerCase() === needle)
      );
  if (
    !matched ||
    !(await verifyLocalSecret(payload.password, matched.passwordHash || '', matched.passwordSalt || ''))
  ) {
    throw new Error('INVALID_CREDENTIALS');
  }
  if (String(matched.passwordHash || '').trim().length !== 64) {
    try {
      const portable = await hashLocalSecret(payload.password);
      await putInStore(db, STORE_USERS, {
        ...matched,
        passwordHash: portable.hash,
        passwordSalt: portable.salt,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      // Non-fatal: login still succeeds
    }
  }
  const defBranch = await ensureDefaultLocalBranch(db);
  const branches = await getAllFromStore<Branch>(db, STORE_BRANCHES);
  const targetBranch =
    branches.find((b) => b.id === (payload.branchId || matched.defaultBranchId) && b.isActive) ||
    defBranch;
  localAuthState = {
    authenticated: true,
    userId: matched.id,
    userName: matched.fullName,
    isAdmin: matched.isAdmin,
    adminUnlocked: false,
    branchId: targetBranch.id,
    branchName: targetBranch.name,
  };
  return { ok: true, token: 'local-session', auth: await localGetAuthStatus() };
}

export async function localLogoutUser(): Promise<{ ok: true; auth: AuthSessionInfo }> {
  const db = await openDb();
  const defBranch = await ensureDefaultLocalBranch(db);
  localAuthState = {
    authenticated: false,
    userId: '',
    userName: '',
    isAdmin: false,
    adminUnlocked: false,
    branchId: defBranch.id,
    branchName: defBranch.name,
  };
  return { ok: true, auth: await localGetAuthStatus() };
}

export async function localCollectSyncSnapshot(): Promise<{
  payload: AppFullBackupPayload;
  tombstones: SyncDeletionTombstone[];
}> {
  const db = await openDb();
  await ensureSeeded(db);

  const [
    products,
    productHistory,
    warehouses,
    branches,
    users,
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
    rawShopSettingsAll,
    settings,
  ] = await Promise.all([
    getAllFromStore<Product>(db, STORE_PRODUCTS),
    getAllFromStore<ProductHistoryEvent>(db, STORE_HISTORY),
    getAllFromStore<Warehouse>(db, STORE_WAREHOUSES),
    getAllFromStore<Branch>(db, STORE_BRANCHES),
    getAllFromStore<AppUserBackupRecord>(db, STORE_USERS),
    getAllFromStore<Supplier>(db, STORE_SUPPLIERS),
    getAllFromStore<Customer>(db, STORE_CUSTOMERS),
    getAllFromStore<PosInvoice>(db, STORE_INVOICES),
    getAllFromStore<PaymentInstrument>(db, STORE_PAYMENT_INSTRUMENTS),
    getAllFromStore<InventoryAdjustment>(db, STORE_ADJUSTMENTS),
    getAllFromStore<PurchaseOrder>(db, STORE_PURCHASE_ORDERS),
    getAllFromStore<EntrySlip>(db, STORE_ENTRY_SLIPS),
    getAllFromStore<ExitSlip>(db, STORE_EXIT_SLIPS),
    getAllFromStore<CashVoucher>(db, STORE_CASH_VOUCHERS),
    getAllFromStore<CreditSlip>(db, STORE_CREDIT_SLIPS),
    getAllFromStore<SalesQuote>(db, STORE_SALES_QUOTES),
    getAllFromStore<ReturnSlip>(db, STORE_RETURN_SLIPS),
    getAllFromStore<Shipment>(db, STORE_SHIPMENTS),
    getAllFromStore<{ key: string; value: string }>(db, STORE_SETTINGS),
    localGetSettings(),
  ]);

  const tombstoneEntry = rawShopSettingsAll.find((e) => e.key === 'sync_tombstones_json');
  let tombstones: SyncDeletionTombstone[] = [];
  if (tombstoneEntry?.value) {
    try {
      tombstones = normalizeTombstones(JSON.parse(tombstoneEntry.value) as SyncDeletionTombstone[]);
    } catch {
      tombstones = [];
    }
  }

  const LOCAL_SENSITIVE_SETTING_KEYS = new Set([
    'admin_password_hash',
    'admin_password_salt',
    'admin_recovery_question',
    'admin_recovery_answer_hash',
    'admin_recovery_answer_salt',
    'admin_recovery_key_hash',
    'admin_recovery_key_salt',
    'vendor_install_id',
    'vendor_active_challenge_hash',
    'vendor_active_challenge_exp',
    'vendor_active_challenge_edition',
    'license_trial_started_at',
    'license_trial_last_seen_at',
    'license_trial_days',
    'license_offline_token',
    'license_activated_at',
    'license_remote_url',
    'license_remote_status',
    'license_remote_plan',
    'license_remote_expires_at',
    'license_remote_message',
    'license_remote_checked_at',
    'license_remote_trial_days',
    'sync_tombstones_json',
  ]);
  const rawShopSettings = rawShopSettingsAll.filter(
    (entry) => !LOCAL_SENSITIVE_SETTING_KEYS.has(entry.key)
  );
  const localSettingsMap = new Map(
    rawShopSettingsAll.map((entry) => [entry.key, entry.value || ''])
  );
  const localAdminHash = (localSettingsMap.get('admin_password_hash') || '').trim().toLowerCase();
  const localAdminSalt = (localSettingsMap.get('admin_password_salt') || '').trim().toLowerCase();
  const adminSecurity: BackupAdminSecurity | undefined =
    /^[a-f0-9]{64,}$/i.test(localAdminHash) && /^[a-f0-9]{16,}$/i.test(localAdminSalt)
      ? {
          passwordHash: localAdminHash,
          passwordSalt: localAdminSalt,
          recoveryQuestion: (localSettingsMap.get('admin_recovery_question') || '').trim(),
          recoveryAnswerHash: (localSettingsMap.get('admin_recovery_answer_hash') || '')
            .trim()
            .toLowerCase(),
          recoveryAnswerSalt: (localSettingsMap.get('admin_recovery_answer_salt') || '')
            .trim()
            .toLowerCase(),
          recoveryKeyHash: (localSettingsMap.get('admin_recovery_key_hash') || '')
            .trim()
            .toLowerCase(),
          recoveryKeySalt: (localSettingsMap.get('admin_recovery_key_salt') || '')
            .trim()
            .toLowerCase(),
          updatedAt: new Date().toISOString(),
        }
      : undefined;

  const baseData: Omit<AppFullBackupPayload, 'manifest'> = {
    products: products.map(normalizeProductRecord),
    productHistory,
    warehouses,
    branches,
    users,
    ...(adminSecurity ? { adminSecurity } : {}),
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
    settings,
    rawShopSettings,
  };

  return {
    payload: {
      manifest: createBackupManifest(baseData),
      ...baseData,
    },
    tombstones,
  };
}

export async function localApplyMergedSyncPayload(
  mergedPayload: AppFullBackupPayload,
  mergedTombstones: SyncDeletionTombstone[]
): Promise<ShopSettings> {
  const db = await openDb();
  const storeNames = [
    STORE_PRODUCTS,
    STORE_HISTORY,
    STORE_WAREHOUSES,
    STORE_BRANCHES,
    STORE_USERS,
    STORE_SUPPLIERS,
    STORE_CUSTOMERS,
    STORE_INVOICES,
    STORE_PAYMENT_INSTRUMENTS,
    STORE_ADJUSTMENTS,
    STORE_PURCHASE_ORDERS,
    STORE_ENTRY_SLIPS,
    STORE_EXIT_SLIPS,
    STORE_CASH_VOUCHERS,
    STORE_CREDIT_SLIPS,
    STORE_SALES_QUOTES,
    STORE_RETURN_SLIPS,
    STORE_SHIPMENTS,
    STORE_SETTINGS,
  ];

  const LOCAL_PRESERVED_SECURITY_KEYS = new Set([
    'admin_password_hash',
    'admin_password_salt',
    'admin_recovery_question',
    'admin_recovery_answer_hash',
    'admin_recovery_answer_salt',
    'admin_recovery_key_hash',
    'admin_recovery_key_salt',
    'vendor_install_id',
    'vendor_recovery_public_key',
    'vendor_app_edition',
    'vendor_support_whatsapp',
    'vendor_active_challenge_hash',
    'vendor_active_challenge_exp',
    'vendor_active_challenge_edition',
    'security_policy',
    'license_trial_started_at',
    'license_trial_last_seen_at',
    'license_trial_days',
    'license_offline_token',
    'license_activated_at',
    'license_remote_url',
    'license_remote_status',
    'license_remote_plan',
    'license_remote_expires_at',
    'license_remote_message',
    'license_remote_checked_at',
    'license_remote_trial_days',
  ]);
  const existingSettings = await getAllFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS
  );
  const preservedEntries = existingSettings.filter((entry) =>
    LOCAL_PRESERVED_SECURITY_KEYS.has(entry.key)
  );

  suppressLocalSyncMutationEvents = true;
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeNames, 'readwrite');
      for (const storeName of storeNames) {
        tx.objectStore(storeName).clear();
      }

      const productsStore = tx.objectStore(STORE_PRODUCTS);
      for (const p of mergedPayload.products || []) {
        productsStore.put(normalizeProductRecord(p));
      }
      const historyStore = tx.objectStore(STORE_HISTORY);
      for (const h of mergedPayload.productHistory || []) historyStore.put(h);
      const warehousesStore = tx.objectStore(STORE_WAREHOUSES);
      for (const w of mergedPayload.warehouses || []) warehousesStore.put(w);
      const branchesStore = tx.objectStore(STORE_BRANCHES);
      for (const b of mergedPayload.branches || []) branchesStore.put(b);
      const usersStore = tx.objectStore(STORE_USERS);
      for (const u of mergedPayload.users || []) {
        usersStore.put({
          ...u,
          passwordHash: String(u.passwordHash || '').trim().toLowerCase(),
          passwordSalt: String(u.passwordSalt || '').trim().toLowerCase(),
        });
      }
      const suppliersStore = tx.objectStore(STORE_SUPPLIERS);
      for (const sup of mergedPayload.suppliers || []) suppliersStore.put(sup);
      const customersStore = tx.objectStore(STORE_CUSTOMERS);
      for (const cust of mergedPayload.customers || []) customersStore.put(cust);
      const invoicesStore = tx.objectStore(STORE_INVOICES);
      for (const inv of mergedPayload.salesInvoices || []) invoicesStore.put(inv);
      const portfolioStore = tx.objectStore(STORE_PAYMENT_INSTRUMENTS);
      for (const inst of mergedPayload.paymentInstruments || []) portfolioStore.put(inst);
      const adjustmentsStore = tx.objectStore(STORE_ADJUSTMENTS);
      for (const adj of mergedPayload.inventoryAdjustments || []) adjustmentsStore.put(adj);
      const poStore = tx.objectStore(STORE_PURCHASE_ORDERS);
      for (const po of mergedPayload.purchaseOrders || []) poStore.put(po);
      const beStore = tx.objectStore(STORE_ENTRY_SLIPS);
      for (const be of mergedPayload.entrySlips || []) beStore.put(be);
      const bsStore = tx.objectStore(STORE_EXIT_SLIPS);
      for (const bs of mergedPayload.exitSlips || []) bsStore.put(bs);
      const bcssStore = tx.objectStore(STORE_CASH_VOUCHERS);
      for (const cv of mergedPayload.cashVouchers || []) bcssStore.put(cv);
      const bcrtStore = tx.objectStore(STORE_CREDIT_SLIPS);
      for (const cs of mergedPayload.creditSlips || []) bcrtStore.put(cs);
      const quoteStore = tx.objectStore(STORE_SALES_QUOTES);
      for (const q of mergedPayload.salesQuotes || []) quoteStore.put(q);
      const returnStore = tx.objectStore(STORE_RETURN_SLIPS);
      for (const ret of mergedPayload.returnSlips || []) returnStore.put(ret);
      const shipmentsStore = tx.objectStore(STORE_SHIPMENTS);
      for (const sh of mergedPayload.shipments || []) shipmentsStore.put(sh);

      const settingsStore = tx.objectStore(STORE_SETTINGS);
      for (const entry of mergedPayload.rawShopSettings || []) {
        if (!LOCAL_PRESERVED_SECURITY_KEYS.has(entry.key) && entry.key !== 'sync_tombstones_json') {
          settingsStore.put({ key: entry.key, value: entry.value ?? '' });
        }
      }
      const s = mergedPayload.settings;
      if (s) {
        settingsStore.put({ key: 'customLogo', value: s.customLogo ?? '' });
        settingsStore.put({ key: 'storeName', value: s.storeName ?? '' });
        settingsStore.put({ key: 'currency', value: s.currency || 'MAD' });
        settingsStore.put({ key: 'facebookHandle', value: s.facebookHandle ?? '' });
        settingsStore.put({ key: 'instagramHandle', value: s.instagramHandle ?? '' });
        settingsStore.put({ key: 'whatsappPhone', value: s.whatsappPhone ?? '' });
        settingsStore.put({ key: 'companyAddress', value: s.companyAddress ?? '' });
        settingsStore.put({ key: 'companyMobile', value: s.companyMobile ?? '' });
        settingsStore.put({ key: 'companyPhone', value: s.companyPhone ?? '' });
        settingsStore.put({ key: 'companyWebsite', value: s.companyWebsite ?? '' });
        settingsStore.put({ key: 'companyRc', value: s.companyRc ?? '' });
        settingsStore.put({ key: 'companyIce', value: s.companyIce ?? '' });
        settingsStore.put({ key: 'companyIf', value: s.companyIf ?? '' });
        settingsStore.put({ key: 'companyCnss', value: s.companyCnss ?? '' });
        settingsStore.put({ key: 'publicAppUrl', value: s.publicAppUrl ?? '' });
        settingsStore.put({
          key: 'autoBackupEnabled',
          value: s.autoBackupEnabled !== false ? '1' : '0',
        });
        settingsStore.put({
          key: 'autoBackupTime',
          value: normalizeBackupTime(s.autoBackupTime),
        });
      }
      for (const preserved of preservedEntries) {
        settingsStore.put({ key: preserved.key, value: preserved.value ?? '' });
      }
      const existingAdminHash = preservedEntries.find((e) => e.key === 'admin_password_hash')?.value || '';
      const existingAdminSalt = preservedEntries.find((e) => e.key === 'admin_password_salt')?.value || '';
      const localAdminAlreadyConfigured = Boolean(existingAdminHash && existingAdminSalt);
      const mergedAdminSec = mergedPayload.adminSecurity;
      if (
        !localAdminAlreadyConfigured &&
        mergedAdminSec &&
        /^[a-f0-9]{64,}$/i.test(String(mergedAdminSec.passwordHash || '').trim()) &&
        /^[a-f0-9]{16,}$/i.test(String(mergedAdminSec.passwordSalt || '').trim())
      ) {
        settingsStore.put({
          key: 'admin_password_hash',
          value: String(mergedAdminSec.passwordHash).trim().toLowerCase(),
        });
        settingsStore.put({
          key: 'admin_password_salt',
          value: String(mergedAdminSec.passwordSalt).trim().toLowerCase(),
        });
        settingsStore.put({
          key: 'admin_recovery_question',
          value: String(mergedAdminSec.recoveryQuestion || '').trim(),
        });
        settingsStore.put({
          key: 'admin_recovery_answer_hash',
          value: String(mergedAdminSec.recoveryAnswerHash || '').trim().toLowerCase(),
        });
        settingsStore.put({
          key: 'admin_recovery_answer_salt',
          value: String(mergedAdminSec.recoveryAnswerSalt || '').trim().toLowerCase(),
        });
        settingsStore.put({
          key: 'admin_recovery_key_hash',
          value: String(mergedAdminSec.recoveryKeyHash || '').trim().toLowerCase(),
        });
        settingsStore.put({
          key: 'admin_recovery_key_salt',
          value: String(mergedAdminSec.recoveryKeySalt || '').trim().toLowerCase(),
        });
      }
      settingsStore.put({
        key: 'sync_tombstones_json',
        value: JSON.stringify(normalizeTombstones(mergedTombstones)),
      });
      settingsStore.put({ key: 'seeded', value: '1' });

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Sync apply failed'));
    });
  } finally {
    suppressLocalSyncMutationEvents = false;
  }

  return localGetSettings();
}

export async function localMergeFullBackupZip(
  bytes: ArrayBuffer | Uint8Array
): Promise<{
  ok: true;
  manifest: AppFullBackupManifest;
  settings: ShopSettings;
  stats: SyncMergeStats;
}> {
  const remotePayload = await parseBackupZip(bytes);
  const local = await localCollectSyncSnapshot();
  const { mergedPayload, mergedTombstones, stats } = mergeAppPayloadsBidirectional(
    local.payload,
    remotePayload,
    {
      localTombstones: local.tombstones,
      remoteTombstones: [],
    }
  );
  const restoredSettings = await localApplyMergedSyncPayload(mergedPayload, mergedTombstones);
  return {
    ok: true,
    manifest: mergedPayload.manifest,
    settings: restoredSettings,
    stats,
  };
}


export async function localSwitchBranch(
  branchId: string
): Promise<{ ok: true; auth: AuthSessionInfo }> {
  const db = await openDb();
  const branch = await getFromStore<Branch>(db, STORE_BRANCHES, branchId);
  if (!branch || !branch.isActive) throw new Error('Branch not found');
  localAuthState = {
    ...localAuthState,
    branchId: branch.id,
    branchName: branch.name,
  };
  return { ok: true, auth: await localGetAuthStatus() };
}

export async function localListBranches(): Promise<{ branches: Branch[] }> {
  const db = await openDb();
  await ensureDefaultLocalBranch(db);
  const rows = await getAllFromStore<Branch>(db, STORE_BRANCHES);
  rows.sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.createdAt.localeCompare(b.createdAt));
  return { branches: rows };
}

export async function localCreateBranch(payload: BranchPayload): Promise<Branch> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const existing = await getAllFromStore<Branch>(db, STORE_BRANCHES);
  const warehouses = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const wh = payload.warehouseId ? warehouses.find((w) => w.id === payload.warehouseId) : undefined;
  const now = new Date().toISOString();
  if (payload.isDefault) {
    for (const b of existing) {
      if (b.isDefault) await putInStore(db, STORE_BRANCHES, { ...b, isDefault: false });
    }
  }
  const branch: Branch = {
    id: crypto.randomUUID ? crypto.randomUUID() : `suc-${Date.now()}`,
    code:
      payload.code?.trim().toUpperCase() ||
      `SUC${String(existing.length + 1).padStart(4, '0')}`,
    name: payload.name.trim(),
    address: (payload.address || '').trim(),
    phone: (payload.phone || '').trim(),
    managerName: (payload.managerName || '').trim(),
    warehouseId: wh?.id || '',
    warehouseName: wh?.name || '',
    notes: (payload.notes || '').trim(),
    isActive: payload.isActive !== false,
    isDefault: Boolean(payload.isDefault),
    createdAt: now,
    updatedAt: now,
  };
  await putInStore(db, STORE_BRANCHES, branch);
  return branch;
}

export async function localUpdateBranch(id: string, payload: BranchPayload): Promise<Branch> {
  const db = await openDb();
  const existing = await getAllFromStore<Branch>(db, STORE_BRANCHES);
  const target = existing.find((b) => b.id === id);
  if (!target) throw new Error('Branch not found');
  const warehouses = await getAllFromStore<Warehouse>(db, STORE_WAREHOUSES);
  const wh = payload.warehouseId ? warehouses.find((w) => w.id === payload.warehouseId) : undefined;
  if (payload.isDefault) {
    for (const b of existing) {
      if (b.id !== id && b.isDefault) {
        await putInStore(db, STORE_BRANCHES, { ...b, isDefault: false });
      }
    }
  }
  const updated: Branch = {
    ...target,
    name: payload.name.trim(),
    address: payload.address.trim(),
    phone: payload.phone.trim(),
    managerName: payload.managerName.trim(),
    warehouseId: wh?.id || '',
    warehouseName: wh?.name || '',
    notes: payload.notes.trim(),
    isDefault: payload.isDefault !== undefined ? payload.isDefault : target.isDefault,
    isActive:
      payload.isDefault || target.isDefault
        ? true
        : payload.isActive !== undefined
          ? payload.isActive
          : target.isActive,
    updatedAt: new Date().toISOString(),
  };
  await putInStore(db, STORE_BRANCHES, updated);
  return updated;
}

export async function localDeleteBranch(id: string): Promise<void> {
  const db = await openDb();
  const all = await getAllFromStore<Branch>(db, STORE_BRANCHES);
  if (all.length <= 1) throw new Error('CANNOT_DELETE_LAST_BRANCH');
  await deleteFromStore(db, STORE_BRANCHES, id);
  await ensureDefaultLocalBranch(db);
}

export async function localListUsers(): Promise<{ users: AppUser[] }> {
  const db = await openDb();
  const rows = await getAllFromStore<AppUserBackupRecord>(db, STORE_USERS);
  rows.sort((a, b) => Number(b.isAdmin) - Number(a.isAdmin) || a.createdAt.localeCompare(b.createdAt));
  return {
    users: rows.map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.fullName,
      gender: (u.gender === 'female' ? 'female' : 'male') as UserGender,
      isAdmin: u.isAdmin,
      isActive: u.isActive,
      defaultBranchId: u.defaultBranchId || '',
      permissions: normalizeUserPermissions(u.permissions, u.isAdmin),
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    })),
  };
}

export async function localCreateUser(payload: AppUserPayload): Promise<AppUser> {
  const db = await openDb();
  await assertLocalLicenseWritable(db);
  const defBranch = await ensureDefaultLocalBranch(db);
  const pwd = await hashLocalSecret(payload.password || '1234');
  const now = new Date().toISOString();
  const isAdmin = Boolean(payload.isAdmin);
  const record: AppUserBackupRecord = {
    id: crypto.randomUUID ? crypto.randomUUID() : `usr-${Date.now()}`,
    username:
      payload.username?.trim() ||
      payload.fullName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '.') ||
      `user${Date.now()}`,
    fullName: payload.fullName.trim(),
    gender: payload.gender === 'female' ? 'female' : 'male',
    isAdmin,
    isActive: payload.isActive !== false,
    defaultBranchId: payload.defaultBranchId || defBranch.id,
    permissions: normalizeUserPermissions(payload.permissions, isAdmin),
    passwordHash: pwd.hash,
    passwordSalt: pwd.salt,
    createdAt: now,
    updatedAt: now,
  };
  await putInStore(db, STORE_USERS, record);
  const { passwordHash: _ph, passwordSalt: _ps, ...clean } = record;
  return clean;
}

export async function localUpdateUser(id: string, payload: AppUserPayload): Promise<AppUser> {
  const db = await openDb();
  const existing = await getFromStore<AppUserBackupRecord>(db, STORE_USERS, id);
  if (!existing) throw new Error('User not found');
  const isAdmin = payload.isAdmin !== undefined ? Boolean(payload.isAdmin) : existing.isAdmin;
  let passwordHash = existing.passwordHash;
  let passwordSalt = existing.passwordSalt;
  if (payload.password && payload.password.length >= 4) {
    const pwd = await hashLocalSecret(payload.password);
    passwordHash = pwd.hash;
    passwordSalt = pwd.salt;
  }
  const updated: AppUserBackupRecord = {
    ...existing,
    username: payload.username?.trim() || existing.username,
    fullName: payload.fullName.trim() || existing.fullName,
    gender: payload.gender === 'female' ? 'female' : 'male',
    isAdmin,
    isActive: payload.isActive !== undefined ? payload.isActive : existing.isActive,
    defaultBranchId: payload.defaultBranchId ?? existing.defaultBranchId,
    permissions: normalizeUserPermissions(payload.permissions, isAdmin),
    passwordHash,
    passwordSalt,
    updatedAt: new Date().toISOString(),
  };
  await putInStore(db, STORE_USERS, updated);
  const { passwordHash: _ph, passwordSalt: _ps, ...clean } = updated;
  return clean;
}

export async function localDeleteUser(id: string): Promise<void> {
  const db = await openDb();
  await deleteFromStore(db, STORE_USERS, id);
}

const DEFAULT_LOCAL_SECURITY_POLICY: SecurityPolicy = {
  maxFailedAttempts: 5,
  lockoutMinutes: 15,
  sessionIdleMinutes: 120,
  blockSuspiciousProbes: true,
  requireStrongPasswords: false,
};

async function readLocalSecurityPolicy(db: IDBDatabase): Promise<SecurityPolicy> {
  const rec = await getFromStore<{ key: string; value: string }>(
    db,
    STORE_SETTINGS,
    'security_policy'
  );
  if (!rec?.value) return { ...DEFAULT_LOCAL_SECURITY_POLICY };
  try {
    const parsed = JSON.parse(rec.value) as Partial<SecurityPolicy>;
    return {
      maxFailedAttempts: Math.max(3, Math.min(20, Number(parsed.maxFailedAttempts) || 5)),
      lockoutMinutes: Math.max(1, Math.min(1440, Number(parsed.lockoutMinutes) || 15)),
      sessionIdleMinutes: Math.max(5, Math.min(10080, Number(parsed.sessionIdleMinutes) || 120)),
      blockSuspiciousProbes: parsed.blockSuspiciousProbes !== false,
      requireStrongPasswords: Boolean(parsed.requireStrongPasswords),
    };
  } catch {
    return { ...DEFAULT_LOCAL_SECURITY_POLICY };
  }
}

export async function localGetSecurityOverview(): Promise<SecurityOverview> {
  const db = await openDb();
  const policy = await readLocalSecurityPolicy(db);
  return {
    policy,
    lockedCount: 0,
    blockedCount24h: 0,
    activeSessionsCount: localAuthState.authenticated ? 1 : 0,
    lockouts: [],
    activeSessions: localAuthState.authenticated
      ? [
          {
            sessionIdPrefix: 'local',
            sessionType: localAuthState.adminUnlocked ? 'admin' : 'user',
            userName: localAuthState.userName || 'Administrateur',
            branchName: localAuthState.branchName || '',
            ipAddress: 'local',
            userAgent: 'Appareil local',
            createdAt: new Date().toISOString(),
            lastActiveAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + policy.sessionIdleMinutes * 60_000).toISOString(),
            isCurrent: true,
          },
        ]
      : [],
    recentEvents: [],
  };
}

export async function localUpdateSecurityPolicy(
  partial: Partial<SecurityPolicy>
): Promise<{ ok: true; policy: SecurityPolicy }> {
  const db = await openDb();
  const current = await readLocalSecurityPolicy(db);
  const next: SecurityPolicy = {
    maxFailedAttempts: Math.max(
      3,
      Math.min(20, Number(partial.maxFailedAttempts ?? current.maxFailedAttempts) || 5)
    ),
    lockoutMinutes: Math.max(
      1,
      Math.min(1440, Number(partial.lockoutMinutes ?? current.lockoutMinutes) || 15)
    ),
    sessionIdleMinutes: Math.max(
      5,
      Math.min(10080, Number(partial.sessionIdleMinutes ?? current.sessionIdleMinutes) || 120)
    ),
    blockSuspiciousProbes:
      partial.blockSuspiciousProbes !== undefined
        ? Boolean(partial.blockSuspiciousProbes)
        : current.blockSuspiciousProbes,
    requireStrongPasswords:
      partial.requireStrongPasswords !== undefined
        ? Boolean(partial.requireStrongPasswords)
        : current.requireStrongPasswords,
  };
  await putInStore(db, STORE_SETTINGS, { key: 'security_policy', value: JSON.stringify(next) });
  return { ok: true, policy: next };
}

export async function localClearSecurityLockouts(): Promise<{ ok: true }> {
  return { ok: true };
}

export async function localRevokeSecuritySessions(): Promise<{ ok: true; revoked: number }> {
  return { ok: true, revoked: 0 };
}

export async function localClearSecurityEvents(): Promise<{ ok: true }> {
  return { ok: true };
}

export async function localCreateVendorChallenge(): Promise<{
  ok: true;
  challengeCode: string;
  edition: string;
  installId: string;
  expiresAt: string;
}> {
  const db = await openDb();
  const adminHash =
    (
      await getFromStore<{ key: string; value: string }>(
        db,
        STORE_SETTINGS,
        'admin_password_hash'
      )
    )?.value || '';
  if (!adminHash) throw new Error('ADMIN_NOT_CONFIGURED');

  const vendorInfo = await getLocalEffectiveVendorInfo(db);
  if (!vendorInfo.normalizedPublicKey) {
    throw new Error('VENDOR_RECOVERY_NOT_CONFIGURED');
  }

  const nonceBytes = crypto.getRandomValues(new Uint8Array(8));
  const nonce = Array.from(nonceBytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  const exp = Math.floor(Date.now() / 1000) + 1800;
  const nonceHash = await sha256HexLocal(nonce);

  await putInStore(db, STORE_SETTINGS, { key: 'vendor_active_challenge_hash', value: nonceHash });
  await putInStore(db, STORE_SETTINGS, { key: 'vendor_active_challenge_exp', value: String(exp) });
  await putInStore(db, STORE_SETTINGS, {
    key: 'vendor_active_challenge_edition',
    value: vendorInfo.edition,
  });

  const challengeCode = `CH1.${vendorInfo.edition}.${vendorInfo.installId}.${nonce}.${exp}`;
  return {
    ok: true,
    challengeCode,
    edition: vendorInfo.edition,
    installId: vendorInfo.installId,
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}

export async function localVendorRecoverAdminPassword(payload: {
  unlockCode: string;
  newPassword: string;
}): Promise<{ ok: true; token: string; recoveryKey: string; auth: AuthSessionInfo }> {
  const db = await openDb();
  const adminHash =
    (
      await getFromStore<{ key: string; value: string }>(
        db,
        STORE_SETTINGS,
        'admin_password_hash'
      )
    )?.value || '';
  if (!adminHash) throw new Error('ADMIN_NOT_CONFIGURED');

  const vendorInfo = await getLocalEffectiveVendorInfo(db);
  if (!vendorInfo.normalizedPublicKey) {
    throw new Error('VENDOR_RECOVERY_NOT_CONFIGURED');
  }

  const newPassword = typeof payload.newPassword === 'string' ? payload.newPassword : '';
  const policy = await readLocalSecurityPolicy(db);
  if (newPassword.length < 4) throw new Error('PASSWORD_TOO_SHORT');
  if (newPassword.length > 256) throw new Error('PASSWORD_TOO_LONG');
  if (
    policy.requireStrongPasswords &&
    !(newPassword.length >= 8 && /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword))
  ) {
    throw new Error('WEAK_PASSWORD');
  }

  const storedHash =
    (
      await getFromStore<{ key: string; value: string }>(
        db,
        STORE_SETTINGS,
        'vendor_active_challenge_hash'
      )
    )?.value || '';
  const storedExp = Number(
    (
      await getFromStore<{ key: string; value: string }>(
        db,
        STORE_SETTINGS,
        'vendor_active_challenge_exp'
      )
    )?.value || '0'
  );
  const storedEdition = sanitizeEditionLabel(
    (
      await getFromStore<{ key: string; value: string }>(
        db,
        STORE_SETTINGS,
        'vendor_active_challenge_edition'
      )
    )?.value || vendorInfo.edition
  );

  const nowUnix = Math.floor(Date.now() / 1000);
  const parsedUnlock = parseVendorUnlockCode(payload.unlockCode || '');
  if (!parsedUnlock) {
    throw Object.assign(new Error('INVALID_VENDOR_UNLOCK_CODE'), { reason: 'format_invalid' });
  }
  if (!storedHash || !storedExp) {
    throw Object.assign(new Error('INVALID_VENDOR_UNLOCK_CODE'), { reason: 'challenge_missing' });
  }
  if (nowUnix > storedExp) {
    throw Object.assign(new Error('INVALID_VENDOR_UNLOCK_CODE'), { reason: 'challenge_expired' });
  }
  if (parsedUnlock.exp !== storedExp) {
    throw Object.assign(new Error('INVALID_VENDOR_UNLOCK_CODE'), { reason: 'challenge_mismatch' });
  }
  const candidateNonceHash = await sha256HexLocal(parsedUnlock.nonce);
  if (!safeEqualHexLocal(candidateNonceHash, storedHash)) {
    throw Object.assign(new Error('INVALID_VENDOR_UNLOCK_CODE'), { reason: 'challenge_mismatch' });
  }

  const verification = await verifyVendorUnlockCodeWeb({
    publicKeyInput: vendorInfo.normalizedPublicKey,
    edition: storedEdition,
    installId: vendorInfo.installId,
    unlockCode: payload.unlockCode || '',
  });
  if (!verification.ok) {
    throw Object.assign(new Error('INVALID_VENDOR_UNLOCK_CODE'), { reason: 'signature_mismatch' });
  }

  const pwd = await hashLocalSecret(newPassword);
  const newRecoveryKey = generateLocalRecoveryKey();
  const keyHash = await hashLocalSecret(newRecoveryKey.toUpperCase());

  await putInStore(db, STORE_SETTINGS, { key: 'admin_password_hash', value: pwd.hash });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_password_salt', value: pwd.salt });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_key_hash', value: keyHash.hash });
  await putInStore(db, STORE_SETTINGS, { key: 'admin_recovery_key_salt', value: keyHash.salt });
  await putInStore(db, STORE_SETTINGS, { key: 'vendor_active_challenge_hash', value: '' });
  await putInStore(db, STORE_SETTINGS, { key: 'vendor_active_challenge_exp', value: '' });
  await putInStore(db, STORE_SETTINGS, { key: 'vendor_active_challenge_edition', value: '' });

  const defBranch = await ensureDefaultLocalBranch(db);
  localAuthState = {
    authenticated: true,
    userId: localAuthState.userId || 'admin',
    userName: localAuthState.userName || 'Administrateur',
    isAdmin: localAuthState.userId ? localAuthState.isAdmin : true,
    adminUnlocked: true,
    branchId: localAuthState.branchId || defBranch.id,
    branchName: localAuthState.branchName || defBranch.name,
  };

  return {
    ok: true,
    token: 'local-session',
    recoveryKey: newRecoveryKey,
    auth: await localGetAuthStatus(),
  };
}

export async function localUpdateVendorConfig(payload: {
  currentPassword?: string;
  publicKey?: string;
  edition?: string;
  supportWhatsapp?: string;
  remoteLicenseUrl?: string;
  trialDays?: number;
}): Promise<{ ok: true; auth: AuthSessionInfo }> {
  const db = await openDb();
  const hash =
    (
      await getFromStore<{ key: string; value: string }>(
        db,
        STORE_SETTINGS,
        'admin_password_hash'
      )
    )?.value || '';
  const salt =
    (
      await getFromStore<{ key: string; value: string }>(
        db,
        STORE_SETTINGS,
        'admin_password_salt'
      )
    )?.value || '';
  if (hash && !(await verifyLocalSecret(payload.currentPassword || '', hash, salt))) {
    throw new Error('INVALID_ADMIN_PASSWORD');
  }

  const builtIn = getBuiltInVendorPublicKey();
  if (!builtIn && typeof payload.publicKey === 'string' && payload.publicKey.trim()) {
    const normalized = normalizeVendorPublicKeyStorageString(payload.publicKey);
    if (!normalized) {
      throw new Error('INVALID_VENDOR_PUBLIC_KEY');
    }
    await putInStore(db, STORE_SETTINGS, {
      key: 'vendor_recovery_public_key',
      value: normalized,
    });
  }

  if (typeof payload.edition === 'string' && payload.edition.trim()) {
    await putInStore(db, STORE_SETTINGS, {
      key: 'vendor_app_edition',
      value: sanitizeEditionLabel(payload.edition),
    });
  }
  if (typeof payload.supportWhatsapp === 'string') {
    await putInStore(db, STORE_SETTINGS, {
      key: 'vendor_support_whatsapp',
      value: payload.supportWhatsapp.trim().slice(0, 40),
    });
  }

  const remoteInfo = await getLocalEffectiveLicenseRemoteInfo(db);
  if (!remoteInfo.pinnedByEnv && typeof payload.remoteLicenseUrl === 'string') {
    const trimmedUrl = payload.remoteLicenseUrl.trim();
    if (!trimmedUrl) {
      await putInStore(db, STORE_SETTINGS, { key: 'license_remote_url', value: '' });
    } else if (!isSafeHttpLicenseUrl(trimmedUrl)) {
      throw new Error('INVALID_LICENSE_REMOTE_URL');
    } else {
      await putInStore(db, STORE_SETTINGS, {
        key: 'license_remote_url',
        value: trimmedUrl.replace(/\/+$/, ''),
      });
    }
  }

  if (payload.trialDays !== undefined) {
    const parsedDays = Number(payload.trialDays);
    if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 365) {
      throw new Error('INVALID_TRIAL_DAYS');
    }
    await putInStore(db, STORE_SETTINGS, {
      key: 'license_trial_days',
      value: String(Math.round(parsedDays)),
    });
  }

  return { ok: true, auth: await localGetAuthStatus() };
}
