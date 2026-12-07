import type {
  AppFullBackupPayload,
  AppUserBackupRecord,
  BackupAdminSecurity,
  Customer,
  ShopSettings,
  Supplier,
  SyncDeletionTombstone,
  SyncEntityCollectionKey,
  SyncMergeStats,
} from '../types';
import { createBackupManifest, normalizeBackupTime } from './backup';

const TOMBSTONE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_TOMBSTONES = 5000;

const LOCAL_DEVICE_ONLY_SETTING_KEYS = new Set([
  'admin_password_hash',
  'admin_password_salt',
  'admin_recovery_question',
  'admin_recovery_answer_hash',
  'admin_recovery_answer_salt',
  'admin_recovery_key_hash',
  'admin_recovery_key_salt',
  'security_policy',
  'security_policy_json',
  'vendor_install_id',
  'vendor_recovery_public_key',
  'vendor_app_edition',
  'vendor_support_whatsapp',
  'vendor_active_challenge_hash',
  'vendor_active_challenge_exp',
  'vendor_active_challenge_edition',
  'printerMode',
  'printerPaper',
  'printerName',
  'printerLinked',
  'savedPrinters',
  'activePrinterId',
  'printer_mode',
  'printer_paper',
  'printer_name',
  'printer_linked',
  'saved_printers',
  'active_printer_id',
  'lan_sync_enabled',
  'lan_sync_port',
  'lan_sync_token',
  'sync_tombstones_json',
  'sync_config_json',
  'server_last_auto_backup_at',
  'seeded',
]);

function parseTimeMs(value: unknown): number {
  if (typeof value !== 'string' || !value.trim()) return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

function getRecordTimestampMs(record: unknown): number {
  if (!record || typeof record !== 'object') return 0;
  const obj = record as Record<string, unknown>;
  return Math.max(
    parseTimeMs(obj.updatedAt),
    parseTimeMs(obj.printedAt),
    parseTimeMs(obj.deliveredAt),
    parseTimeMs(obj.createdAt),
    parseTimeMs(obj.addedDate)
  );
}

export function normalizeTombstones(
  list: SyncDeletionTombstone[] | undefined,
  nowMs = Date.now()
): SyncDeletionTombstone[] {
  if (!Array.isArray(list) || list.length === 0) return [];
  const map = new Map<string, SyncDeletionTombstone>();
  for (const item of list) {
    if (!item || typeof item.entity !== 'string' || typeof item.id !== 'string') continue;
    const id = item.id.trim();
    if (!id) continue;
    const ts = parseTimeMs(item.deletedAt);
    if (!ts || nowMs - ts > TOMBSTONE_RETENTION_MS) continue;
    const key = `${item.entity}:${id}`;
    const existing = map.get(key);
    if (!existing || ts > parseTimeMs(existing.deletedAt)) {
      map.set(key, {
        entity: item.entity,
        id,
        deletedAt: new Date(ts).toISOString(),
      });
    }
  }
  const merged = Array.from(map.values());
  merged.sort((a, b) => parseTimeMs(b.deletedAt) - parseTimeMs(a.deletedAt));
  return merged.slice(0, MAX_TOMBSTONES);
}

function mergeByIdWithTimestamps<T extends { id: string }>(
  localItems: T[] | undefined,
  remoteItems: T[] | undefined,
  entity: SyncEntityCollectionKey,
  tombstoneMap: Map<string, number>,
  stats: { added: number; updated: number; deleted: number },
  customConflictMerge?: (older: T, newer: T) => T
): T[] {
  const localMap = new Map<string, T>();
  for (const item of localItems || []) {
    if (item && typeof item.id === 'string' && item.id) {
      localMap.set(item.id, item);
    }
  }

  const remoteMap = new Map<string, T>();
  for (const item of remoteItems || []) {
    if (item && typeof item.id === 'string' && item.id) {
      remoteMap.set(item.id, item);
    }
  }

  const allIds = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);
  const result: T[] = [];

  for (const id of allIds) {
    const localRec = localMap.get(id);
    const remoteRec = remoteMap.get(id);
    const deletedMs = tombstoneMap.get(`${entity}:${id}`) || 0;

    if (localRec && remoteRec) {
      const localTs = getRecordTimestampMs(localRec);
      const remoteTs = getRecordTimestampMs(remoteRec);
      const latestTs = Math.max(localTs, remoteTs);
      if (deletedMs > latestTs && latestTs > 0) {
        stats.deleted += 1;
        continue;
      }
      const remoteIsNewer = remoteTs > localTs;
      const older = remoteIsNewer ? localRec : remoteRec;
      const newer = remoteIsNewer ? remoteRec : localRec;
      const resolved = customConflictMerge ? customConflictMerge(older, newer) : newer;
      if (remoteIsNewer) {
        stats.updated += 1;
      }
      result.push(resolved);
    } else if (localRec) {
      const localTs = getRecordTimestampMs(localRec);
      if (deletedMs > localTs && localTs > 0) {
        stats.deleted += 1;
        continue;
      }
      result.push(localRec);
    } else if (remoteRec) {
      const remoteTs = getRecordTimestampMs(remoteRec);
      if (deletedMs > remoteTs && remoteTs > 0) {
        continue;
      }
      stats.added += 1;
      result.push(remoteRec);
    }
  }

  return result;
}

function mergeSubItemsById<T extends { id: string }>(
  olderItems: T[] | undefined,
  newerItems: T[] | undefined
): T[] {
  const map = new Map<string, T>();
  for (const item of olderItems || []) {
    if (item?.id) map.set(item.id, item);
  }
  for (const item of newerItems || []) {
    if (!item?.id) continue;
    const prev = map.get(item.id);
    if (!prev || getRecordTimestampMs(item) >= getRecordTimestampMs(prev)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

function mergeCustomerConflict(older: Customer, newer: Customer): Customer {
  return {
    ...newer,
    purchases: mergeSubItemsById(older.purchases, newer.purchases),
    creditTransactions: mergeSubItemsById(older.creditTransactions, newer.creditTransactions),
    gallery: mergeSubItemsById(older.gallery, newer.gallery),
  };
}

function mergeSupplierConflict(older: Supplier, newer: Supplier): Supplier {
  return {
    ...newer,
    purchases: mergeSubItemsById(older.purchases, newer.purchases),
    gallery: mergeSubItemsById(older.gallery, newer.gallery),
  };
}

function mergeSettingsPreserveLocalDevice(
  localSettings: ShopSettings,
  remoteSettings: ShopSettings | undefined,
  preferRemoteShared: boolean
): ShopSettings {
  if (!remoteSettings) return localSettings;
  const pickShared = <K extends keyof ShopSettings>(key: K): ShopSettings[K] => {
    const localVal = localSettings[key];
    const remoteVal = remoteSettings[key];
    if (preferRemoteShared) {
      if (typeof remoteVal === 'string') {
        return (remoteVal.trim() ? remoteVal : localVal) as ShopSettings[K];
      }
      return (remoteVal !== undefined ? remoteVal : localVal) as ShopSettings[K];
    }
    if (typeof localVal === 'string') {
      return (localVal.trim() ? localVal : remoteVal) as ShopSettings[K];
    }
    return (localVal !== undefined ? localVal : remoteVal) as ShopSettings[K];
  };

  return {
    ...localSettings,
    customLogo: pickShared('customLogo') || '',
    storeName: pickShared('storeName') || '',
    currency: pickShared('currency') || 'MAD',
    facebookHandle: pickShared('facebookHandle') || '',
    instagramHandle: pickShared('instagramHandle') || '',
    whatsappPhone: pickShared('whatsappPhone') || '',
    companyAddress: pickShared('companyAddress') || '',
    companyMobile: pickShared('companyMobile') || '',
    companyPhone: pickShared('companyPhone') || '',
    companyWebsite: pickShared('companyWebsite') || '',
    companyRc: pickShared('companyRc') || '',
    companyIce: pickShared('companyIce') || '',
    companyIf: pickShared('companyIf') || '',
    companyCnss: pickShared('companyCnss') || '',
    publicAppUrl: pickShared('publicAppUrl') || '',
    autoBackupEnabled:
      typeof localSettings.autoBackupEnabled === 'boolean'
        ? localSettings.autoBackupEnabled
        : remoteSettings.autoBackupEnabled !== false,
    autoBackupTime: normalizeBackupTime(
      localSettings.autoBackupTime || remoteSettings.autoBackupTime
    ),
    // Keep this device's printer hardware configuration
    printerMode: localSettings.printerMode || 'pdf_system',
    printerPaper: localSettings.printerPaper || 'a4',
    printerName: localSettings.printerName || '',
    printerLinked: Boolean(localSettings.printerLinked),
    savedPrinters: localSettings.savedPrinters || [],
    activePrinterId: localSettings.activePrinterId || '',
    lastAutoBackupAt: localSettings.lastAutoBackupAt || '',
  };
}

function mergeRawShopSettings(
  localRaw: Array<{ key: string; value: string }>,
  remoteRaw: Array<{ key: string; value: string }> | undefined,
  preferRemoteShared: boolean
): Array<{ key: string; value: string }> {
  const map = new Map<string, string>();
  const primary = preferRemoteShared ? localRaw : remoteRaw || [];
  const secondary = preferRemoteShared ? remoteRaw || [] : localRaw;

  for (const entry of primary) {
    if (entry?.key && !LOCAL_DEVICE_ONLY_SETTING_KEYS.has(entry.key)) {
      map.set(entry.key, String(entry.value ?? ''));
    }
  }
  for (const entry of secondary) {
    if (entry?.key && !LOCAL_DEVICE_ONLY_SETTING_KEYS.has(entry.key)) {
      const val = String(entry.value ?? '');
      if (val || !map.has(entry.key)) {
        map.set(entry.key, val);
      }
    }
  }
  // Always keep local-device-only keys from local
  for (const entry of localRaw) {
    if (entry?.key && LOCAL_DEVICE_ONLY_SETTING_KEYS.has(entry.key)) {
      map.set(entry.key, String(entry.value ?? ''));
    }
  }

  return Array.from(map.entries()).map(([key, value]) => ({ key, value }));
}

export function mergeAppPayloadsBidirectional(
  localPayload: AppFullBackupPayload,
  remotePayload: AppFullBackupPayload,
  options?: {
    localTombstones?: SyncDeletionTombstone[];
    remoteTombstones?: SyncDeletionTombstone[];
    preferRemoteSettings?: boolean;
  }
): {
  mergedPayload: AppFullBackupPayload;
  mergedTombstones: SyncDeletionTombstone[];
  stats: SyncMergeStats;
} {
  const mergedTombstones = normalizeTombstones([
    ...(options?.localTombstones || []),
    ...(options?.remoteTombstones || []),
  ]);
  const tombstoneMap = new Map<string, number>();
  for (const tb of mergedTombstones) {
    tombstoneMap.set(`${tb.entity}:${tb.id}`, parseTimeMs(tb.deletedAt));
  }

  const stats = { added: 0, updated: 0, deleted: 0 };

  const products = mergeByIdWithTimestamps(
    localPayload.products,
    remotePayload.products,
    'products',
    tombstoneMap,
    stats
  );
  const productHistory = mergeByIdWithTimestamps(
    localPayload.productHistory,
    remotePayload.productHistory,
    'productHistory',
    tombstoneMap,
    stats
  );
  const warehouses = mergeByIdWithTimestamps(
    localPayload.warehouses,
    remotePayload.warehouses,
    'warehouses',
    tombstoneMap,
    stats
  );
  const branches = mergeByIdWithTimestamps(
    localPayload.branches,
    remotePayload.branches,
    'branches',
    tombstoneMap,
    stats
  );
  const rawMergedUsers = mergeByIdWithTimestamps(
    localPayload.users,
    remotePayload.users,
    'users',
    tombstoneMap,
    stats
  );
  // Prevent username collisions when two devices independently created the same username with different IDs
  const usersByUsername = new Map<string, AppUserBackupRecord>();
  const users: AppUserBackupRecord[] = [];
  for (const u of rawMergedUsers) {
    if (!u || typeof u !== 'object') continue;
    const normUsername = String(u.username || '').trim().toLowerCase();
    if (!normUsername) {
      users.push(u);
      continue;
    }
    const existing = usersByUsername.get(normUsername);
    if (!existing) {
      usersByUsername.set(normUsername, u);
      users.push(u);
    } else {
      const hasUsableCreds = (rec: AppUserBackupRecord) => {
        const h = String(rec.passwordHash || '').trim();
        const s = String(rec.passwordSalt || '').trim();
        return (
          rec.isActive !== false &&
          /^[a-f0-9]{64,}$/i.test(h) &&
          !/^0+$/i.test(h) &&
          /^[a-f0-9]{16,}$/i.test(s) &&
          !/^0+$/i.test(s)
        );
      };
      const existingHasCreds = hasUsableCreds(existing);
      const candidateHasCreds = hasUsableCreds(u);
      const candidateTs = getRecordTimestampMs(u);
      const existingTs = getRecordTimestampMs(existing);
      const remoteExportMsTie = parseTimeMs(remotePayload.manifest?.exportedAt);
      const localExportMsTie = parseTimeMs(localPayload.manifest?.exportedAt);
      const candidateFromRemote = (remotePayload.users || []).some((ru) => ru?.id === u.id);
      const replaceWithCandidate =
        (candidateHasCreds && !existingHasCreds) ||
        (candidateHasCreds === existingHasCreds &&
          (candidateTs > existingTs ||
            (candidateTs === existingTs &&
              candidateFromRemote &&
              remoteExportMsTie > localExportMsTie)));
      if (replaceWithCandidate) {
        const idx = users.indexOf(existing);
        if (idx >= 0) users[idx] = u;
        usersByUsername.set(normUsername, u);
      }
    }
  }
  const suppliers = mergeByIdWithTimestamps(
    localPayload.suppliers,
    remotePayload.suppliers,
    'suppliers',
    tombstoneMap,
    stats,
    mergeSupplierConflict
  );
  const customers = mergeByIdWithTimestamps(
    localPayload.customers,
    remotePayload.customers,
    'customers',
    tombstoneMap,
    stats,
    mergeCustomerConflict
  );
  const salesInvoices = mergeByIdWithTimestamps(
    localPayload.salesInvoices,
    remotePayload.salesInvoices,
    'salesInvoices',
    tombstoneMap,
    stats
  );
  const paymentInstruments = mergeByIdWithTimestamps(
    localPayload.paymentInstruments,
    remotePayload.paymentInstruments,
    'paymentInstruments',
    tombstoneMap,
    stats
  );
  const inventoryAdjustments = mergeByIdWithTimestamps(
    localPayload.inventoryAdjustments,
    remotePayload.inventoryAdjustments,
    'inventoryAdjustments',
    tombstoneMap,
    stats
  );
  const purchaseOrders = mergeByIdWithTimestamps(
    localPayload.purchaseOrders,
    remotePayload.purchaseOrders,
    'purchaseOrders',
    tombstoneMap,
    stats
  );
  const entrySlips = mergeByIdWithTimestamps(
    localPayload.entrySlips,
    remotePayload.entrySlips,
    'entrySlips',
    tombstoneMap,
    stats
  );
  const exitSlips = mergeByIdWithTimestamps(
    localPayload.exitSlips,
    remotePayload.exitSlips,
    'exitSlips',
    tombstoneMap,
    stats
  );
  const cashVouchers = mergeByIdWithTimestamps(
    localPayload.cashVouchers,
    remotePayload.cashVouchers,
    'cashVouchers',
    tombstoneMap,
    stats
  );
  const creditSlips = mergeByIdWithTimestamps(
    localPayload.creditSlips,
    remotePayload.creditSlips,
    'creditSlips',
    tombstoneMap,
    stats
  );
  const salesQuotes = mergeByIdWithTimestamps(
    localPayload.salesQuotes,
    remotePayload.salesQuotes,
    'salesQuotes',
    tombstoneMap,
    stats
  );
  const returnSlips = mergeByIdWithTimestamps(
    localPayload.returnSlips,
    remotePayload.returnSlips,
    'returnSlips',
    tombstoneMap,
    stats
  );
  const shipments = mergeByIdWithTimestamps(
    localPayload.shipments,
    remotePayload.shipments,
    'shipments',
    tombstoneMap,
    stats
  );

  const localExportMs = parseTimeMs(localPayload.manifest?.exportedAt);
  const remoteExportMs = parseTimeMs(remotePayload.manifest?.exportedAt);
  const preferRemoteSettings =
    options?.preferRemoteSettings !== undefined
      ? options.preferRemoteSettings
      : remoteExportMs > localExportMs;

  const settings = mergeSettingsPreserveLocalDevice(
    localPayload.settings,
    remotePayload.settings,
    preferRemoteSettings
  );
  const rawShopSettings = mergeRawShopSettings(
    localPayload.rawShopSettings || [],
    remotePayload.rawShopSettings,
    preferRemoteSettings
  );

  const isValidAdminSecurity = (sec?: BackupAdminSecurity): sec is BackupAdminSecurity =>
    Boolean(
      sec &&
        /^[a-f0-9]{64,}$/i.test(String(sec.passwordHash || '').trim()) &&
        /^[a-f0-9]{16,}$/i.test(String(sec.passwordSalt || '').trim())
    );
  const localAdminSec = isValidAdminSecurity(localPayload.adminSecurity)
    ? localPayload.adminSecurity
    : undefined;
  const remoteAdminSec = isValidAdminSecurity(remotePayload.adminSecurity)
    ? remotePayload.adminSecurity
    : undefined;
  let adminSecurity: BackupAdminSecurity | undefined;
  if (localAdminSec && remoteAdminSec) {
    const localSecTs = parseTimeMs(localAdminSec.updatedAt) || localExportMs;
    const remoteSecTs = parseTimeMs(remoteAdminSec.updatedAt) || remoteExportMs;
    adminSecurity = remoteSecTs > localSecTs ? remoteAdminSec : localAdminSec;
  } else {
    adminSecurity = localAdminSec || remoteAdminSec;
  }

  const baseData: Omit<AppFullBackupPayload, 'manifest'> = {
    products,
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
    metaConnections: localPayload.metaConnections || remotePayload.metaConnections,
    uiPreferences: localPayload.uiPreferences || remotePayload.uiPreferences,
  };

  const mergedPayload: AppFullBackupPayload = {
    manifest: createBackupManifest(baseData),
    ...baseData,
  };

  const totalRecords =
    products.length +
    customers.length +
    suppliers.length +
    salesInvoices.length +
    warehouses.length +
    paymentInstruments.length;

  return {
    mergedPayload,
    mergedTombstones,
    stats: {
      ...stats,
      totalRecords,
    },
  };
}
