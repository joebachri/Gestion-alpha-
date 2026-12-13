import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import dns from 'node:dns/promises';
import net from 'node:net';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import Database from 'better-sqlite3';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';
import { localizeProduct, populateBilingualProductFields } from './src/utils/productTranslation.ts';
import type {
  AppFullBackupPayload,
  AppUserBackupRecord,
  BackupAdminSecurity,
  Branch,
  LanSyncServerStatus,
  LicenseInfo,
  LicensePlanKind,
  LicenseStatusKind,
  SecurityActiveSession,
  SecurityEvent,
  SecurityLockoutEntry,
  SecurityOverview,
  SecurityPolicy,
  SecuritySeverity,
  Shipment,
  ShipmentItem,
  ShippingCarrier,
  ShippingLinkType,
  ShippingStatus,
  SyncDeletionTombstone,
  SyncEntityCollectionKey,
  SyncEnvelopePayload,
  UserGender,
  UserPermissions,
} from './src/types.ts';
import { createFullPermissions, normalizeUserPermissions } from './src/utils/permissions.ts';
import {
  extractSeqFromMonthlyNumber,
  generateMonthlyDocNumber,
  getYYMM,
} from './src/utils/docNumbers.ts';
import {
  buildBackupFilename,
  createBackupManifest,
  generateBackupZipUint8Array,
  normalizeBackupTime,
  parseBackupZip,
} from './src/utils/backup.ts';
import {
  mergeAppPayloadsBidirectional,
  normalizeTombstones,
} from './src/utils/syncMerge.ts';

interface ProductRow {
  id: string;
  code: string;
  qr_token: string;
  name: string;
  name_fr: string;
  name_en: string;
  name_es: string;
  name_ar: string;
  description: string;
  description_fr: string;
  description_en: string;
  description_es: string;
  description_ar: string;
  category: string;
  category_fr: string;
  category_en: string;
  category_es: string;
  category_ar: string;
  color: string;
  color_fr: string;
  color_en: string;
  color_es: string;
  color_ar: string;
  warehouse_id: string;
  warehouse_name: string;
  supplier_id: string;
  supplier: string;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  thickness_cm: number;
  pieces_count: number;
  quantity: number;
  reference_price: number;
  expenses: number;
  selling_price: number;
  added_date: string;
  created_at: string;
  updated_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface PhotoRow {
  id: string;
  product_id: string;
  photo_code: string;
  image_data: string;
  sort_order: number;
  created_at: string;
}

interface PhotoInput {
  id?: string;
  imageData: string;
}

interface ProductInput {
  code?: string;
  name: string;
  nameFr?: string;
  nameEn?: string;
  nameEs?: string;
  nameAr?: string;
  description?: string;
  descriptionFr?: string;
  descriptionEn?: string;
  descriptionEs?: string;
  descriptionAr?: string;
  category?: string;
  categoryFr?: string;
  categoryEn?: string;
  categoryEs?: string;
  categoryAr?: string;
  color?: string;
  colorFr?: string;
  colorEn?: string;
  colorEs?: string;
  colorAr?: string;
  warehouseId?: string;
  warehouseName?: string;
  supplierId?: string;
  supplier?: string;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  thicknessCm?: number;
  piecesCount?: number;
  quantity?: number;
  referencePrice?: number;
  expenses?: number;
  sellingPrice?: number;
  addedDate?: string;
  photos?: PhotoInput[];
  regenerateCode?: boolean;
  entryDate?: string;
  entryBeNumber?: string;
  entryBcNumber?: string;
  entryDevisNumber?: string;
  createEntrySlip?: boolean;
}

function sanitizeCustomProductCode(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9\-_/.]/g, '')
    .slice(0, 32);
}

function ensureUniqueProductCode(candidate: string, excludeProductId?: string): string {
  const base = sanitizeCustomProductCode(candidate);
  if (!base) return '';
  let next = base;
  let suffix = 2;
  while (true) {
    const existing = excludeProductId
      ? (db
          .prepare('SELECT id FROM products WHERE UPPER(code) = UPPER(?) AND id != ?')
          .get(next, excludeProductId) as { id: string } | undefined)
      : (db.prepare('SELECT id FROM products WHERE UPPER(code) = UPPER(?)').get(next) as
          | { id: string }
          | undefined);
    if (!existing) return next;
    next = `${base}-${suffix}`;
    suffix += 1;
  }
}

interface SalesInvoiceItem {
  productId: string;
  productCode: string;
  productName: string;
  category?: string;
  color?: string;
  warehouseId?: string;
  warehouseName?: string;
  supplier?: string;
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
  totalPrice: number;
  purchasePrice: number;
}

interface SalesInvoiceRow {
  id: string;
  invoice_number: string;
  document_type: string;
  bl_number: string;
  product_id: string;
  product_code: string;
  product_name: string;
  category: string;
  warehouse_id: string;
  warehouse_name: string;
  items_json: string;
  customer_id: string;
  customer_name: string;
  customer_address?: string;
  customer_phone: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  purchase_price: number;
  payment_method: string;
  payment_breakdown_json: string;
  payment_details_json?: string;
  card_details_json?: string;
  converted_credit_slip_ids_json?: string;
  sale_date: string;
  notes: string;
  print_count: number;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface PurchaseOrderRow {
  id: string;
  bc_number: string;
  order_date: string;
  supplier_id: string;
  supplier_name: string;
  devis_number: string;
  shipped_to: string;
  payment_method: string;
  items_json: string;
  total_ht: number;
  tva_rate: number;
  tva_amount: number;
  tax_extra: number;
  shipping_handling: number;
  other_amount: number;
  total_ttc: number;
  notes: string;
  created_at: string;
  updated_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface EntrySlipRow {
  id: string;
  be_number: string;
  entry_date: string;
  supplier_id: string;
  supplier_name: string;
  devis_number: string;
  bc_number: string;
  warehouse_id: string;
  warehouse_name: string;
  product_id: string;
  product_code: string;
  product_name: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  notes: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface ExitSlipRow {
  id: string;
  bs_number: string;
  exit_date: string;
  bc_number: string;
  source_warehouse_id: string;
  source_warehouse_name: string;
  target_warehouse_id: string;
  target_warehouse_name: string;
  client_label: string;
  items_json: string;
  notes: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface CashVoucherRow {
  id: string;
  bcss_number: string;
  voucher_date: string;
  direction: string;
  category: string;
  items_json: string;
  total_amount: number;
  notes: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface CreditSlipRow {
  id: string;
  bcrt_number: string;
  slip_date: string;
  client_order_number: string;
  customer_id: string;
  customer_name: string;
  customer_address: string;
  customer_phone: string;
  items_json: string;
  total_amount: number;
  returned_amount: number;
  converted_invoice_id: string;
  converted_invoice_number: string;
  notes: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface SalesQuoteRow {
  id: string;
  quote_number: string;
  quote_date: string;
  customer_id: string;
  customer_name: string;
  customer_address: string;
  customer_phone: string;
  items_json: string;
  total_price: number;
  notes: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface ReturnSlipRow {
  id: string;
  return_number: string;
  return_type: string;
  return_date: string;
  source_document_id: string;
  source_document_number: string;
  customer_id: string;
  customer_name: string;
  customer_address: string;
  customer_phone: string;
  items_json: string;
  total_amount: number;
  notes: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface ShipmentRow {
  id: string;
  shipment_number: string;
  shipping_date: string;
  carrier: string;
  carrier_name: string;
  tracking_number: string;
  status: string;
  link_type: string;
  invoice_id: string;
  bl_number: string;
  customer_id: string;
  recipient_name: string;
  recipient_address: string;
  recipient_phone: string;
  items_json: string;
  include_product_qr?: number;
  notes: string;
  created_at: string;
  updated_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface WarehouseRow {
  id: string;
  code: string;
  name: string;
  location: string;
  address: string;
  phone: string;
  manager_name: string;
  notes: string;
  is_default: number;
  created_at: string;
  updated_at: string;
}

interface SupplierRow {
  id: string;
  code: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  category: string;
  notes: string;
  facebook_url: string;
  instagram_url: string;
  website_url: string;
  created_at: string;
  updated_at: string;
}

interface SupplierPurchaseRow {
  id: string;
  supplier_id: string;
  product_id: string;
  product_code: string;
  product_name: string;
  category: string;
  warehouse_id: string;
  warehouse_name: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  purchase_date: string;
  payment_method: string;
  payment_breakdown_json?: string;
  payment_details_json?: string;
  notes: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface SupplierGalleryRow {
  id: string;
  supplier_id: string;
  title: string;
  source: string;
  source_url: string;
  image_data: string;
  created_at: string;
}

interface InventoryAdjustmentRow {
  id: string;
  reference_number: string;
  adjustment_type: string;
  warehouse_id: string;
  warehouse_name: string;
  target_warehouse_id: string;
  target_warehouse_name: string;
  product_id: string;
  product_code: string;
  product_name: string;
  category: string;
  color: string;
  supplier_id: string;
  supplier_name: string;
  quantity_before: number;
  quantity_delta: number;
  quantity_after: number;
  unit_cost: number;
  total_value: number;
  reason: string;
  notes: string;
  adjustment_date: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface ProductHistoryRow {
  id: string;
  product_id: string;
  event_type: string;
  summary: string;
  details: string;
  quantity_delta: number;
  quantity_after: number;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface PaymentInstrumentRow {
  id: string;
  instrument_type: string;
  direction?: string;
  party_role?: string;
  source_type?: string;
  source_id?: string;
  invoice_id: string;
  invoice_number: string;
  bl_number: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  supplier_id?: string;
  supplier_name?: string;
  supplier_phone?: string;
  holder_name: string;
  bank_name: string;
  instrument_number: string;
  amount: number;
  receipt_date: string;
  due_date: string;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface BranchRow {
  id: string;
  code: string;
  name: string;
  address: string;
  phone: string;
  manager_name: string;
  warehouse_id: string;
  warehouse_name: string;
  notes: string;
  is_active: number;
  is_default: number;
  created_at: string;
  updated_at: string;
}

interface AppUserRow {
  id: string;
  username: string;
  full_name: string;
  gender: string;
  password_hash: string;
  password_salt: string;
  is_admin: number;
  is_active: number;
  default_branch_id: string;
  permissions_json: string;
  created_at: string;
  updated_at: string;
}

interface AuthSessionRow {
  token: string;
  session_type: string;
  user_id: string;
  user_name: string;
  user_gender: string;
  is_admin: number;
  admin_unlocked: number;
  active_branch_id: string;
  active_branch_name: string;
  ip_address: string;
  user_agent: string;
  last_active_at: string;
  created_at: string;
  expires_at: string;
}

interface SecurityEventRow {
  id: string;
  event_type: string;
  severity: string;
  ip_address: string;
  user_agent: string;
  route_path: string;
  username: string;
  message: string;
  blocked: number;
  created_at: string;
}

const DATA_DIR = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.join(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
try {
  fs.chmodSync(DATA_DIR, 0o700);
} catch {
  // Ignore chmod error on filesystems without POSIX permissions
}
const DB_PATH = path.join(DATA_DIR, 'babsaida.db');

const db = new Database(DB_PATH);
try {
  fs.chmodSync(DB_PATH, 0o600);
} catch {
  // Ignore chmod error on filesystems without POSIX permissions
}
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    length_cm REAL NOT NULL DEFAULT 0,
    width_cm REAL NOT NULL DEFAULT 0,
    height_cm REAL NOT NULL DEFAULT 0,
    thickness_cm REAL NOT NULL DEFAULT 0,
    pieces_count INTEGER NOT NULL DEFAULT 1,
    quantity INTEGER NOT NULL DEFAULT 1,
    reference_price REAL NOT NULL DEFAULT 0,
    expenses REAL NOT NULL DEFAULT 0,
    selling_price REAL NOT NULL DEFAULT 0,
    added_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS product_photos (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    photo_code TEXT UNIQUE NOT NULL,
    image_data TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS shop_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS oauth_states (
    state TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS meta_connections (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    user_name TEXT NOT NULL DEFAULT '',
    user_picture TEXT NOT NULL DEFAULT '',
    user_access_token TEXT NOT NULL,
    pages_json TEXT NOT NULL DEFAULT '[]',
    selected_page_id TEXT NOT NULL DEFAULT '',
    selected_ig_id TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'regular',
    notes TEXT NOT NULL DEFAULT '',
    facebook_url TEXT NOT NULL DEFAULT '',
    instagram_url TEXT NOT NULL DEFAULT '',
    website_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customer_purchases (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL,
    product_id TEXT NOT NULL DEFAULT '',
    product_code TEXT NOT NULL DEFAULT '',
    product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL DEFAULT 0,
    total_price REAL NOT NULL DEFAULT 0,
    purchase_date TEXT NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'cash',
    payment_details_json TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS customer_gallery (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'upload',
    source_url TEXT NOT NULL DEFAULT '',
    image_data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS customer_credit_transactions (
    id TEXT PRIMARY KEY,
    customer_id TEXT NOT NULL,
    tx_type TEXT NOT NULL DEFAULT 'loan',
    amount REAL NOT NULL DEFAULT 0,
    tx_date TEXT NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'cash',
    reference TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_customer_credit_tx_cust ON customer_credit_transactions(customer_id);

  CREATE TABLE IF NOT EXISTS sales_invoices (
    id TEXT PRIMARY KEY,
    invoice_number TEXT UNIQUE NOT NULL,
    product_id TEXT NOT NULL,
    product_code TEXT NOT NULL DEFAULT '',
    product_name TEXT NOT NULL,
    customer_id TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL DEFAULT 0,
    total_price REAL NOT NULL DEFAULT 0,
    purchase_price REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'cash',
    sale_date TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payment_instruments (
    id TEXT PRIMARY KEY,
    instrument_type TEXT NOT NULL,
    invoice_id TEXT NOT NULL DEFAULT '',
    invoice_number TEXT NOT NULL DEFAULT '',
    bl_number TEXT NOT NULL DEFAULT '',
    customer_id TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    holder_name TEXT NOT NULL DEFAULT '',
    bank_name TEXT NOT NULL DEFAULT '',
    instrument_number TEXT NOT NULL DEFAULT '',
    amount REAL NOT NULL DEFAULT 0,
    receipt_date TEXT NOT NULL DEFAULT '',
    due_date TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_payment_instruments_due ON payment_instruments(due_date);
  CREATE INDEX IF NOT EXISTS idx_payment_instruments_receipt ON payment_instruments(receipt_date);
  CREATE INDEX IF NOT EXISTS idx_payment_instruments_invoice ON payment_instruments(invoice_id);

  CREATE TABLE IF NOT EXISTS product_history (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    quantity_delta INTEGER NOT NULL DEFAULT 0,
    quantity_after INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS warehouses (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    manager_name TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'artisan',
    notes TEXT NOT NULL DEFAULT '',
    facebook_url TEXT NOT NULL DEFAULT '',
    instagram_url TEXT NOT NULL DEFAULT '',
    website_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS supplier_purchases (
    id TEXT PRIMARY KEY,
    supplier_id TEXT NOT NULL,
    product_id TEXT NOT NULL DEFAULT '',
    product_code TEXT NOT NULL DEFAULT '',
    product_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    warehouse_id TEXT NOT NULL DEFAULT '',
    warehouse_name TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_cost REAL NOT NULL DEFAULT 0,
    total_cost REAL NOT NULL DEFAULT 0,
    purchase_date TEXT NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'cash',
    payment_breakdown_json TEXT NOT NULL DEFAULT '[]',
    payment_details_json TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS supplier_gallery (
    id TEXT PRIMARY KEY,
    supplier_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'upload',
    source_url TEXT NOT NULL DEFAULT '',
    image_data TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS inventory_adjustments (
    id TEXT PRIMARY KEY,
    reference_number TEXT UNIQUE NOT NULL,
    adjustment_type TEXT NOT NULL DEFAULT 'deduction',
    warehouse_id TEXT NOT NULL DEFAULT '',
    warehouse_name TEXT NOT NULL DEFAULT '',
    target_warehouse_id TEXT NOT NULL DEFAULT '',
    target_warehouse_name TEXT NOT NULL DEFAULT '',
    product_id TEXT NOT NULL,
    product_code TEXT NOT NULL DEFAULT '',
    product_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '',
    supplier_id TEXT NOT NULL DEFAULT '',
    supplier_name TEXT NOT NULL DEFAULT '',
    quantity_before INTEGER NOT NULL DEFAULT 0,
    quantity_delta INTEGER NOT NULL DEFAULT 0,
    quantity_after INTEGER NOT NULL DEFAULT 0,
    unit_cost REAL NOT NULL DEFAULT 0,
    total_value REAL NOT NULL DEFAULT 0,
    reason TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    adjustment_date TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS purchase_orders (
    id TEXT PRIMARY KEY,
    bc_number TEXT UNIQUE NOT NULL,
    order_date TEXT NOT NULL,
    supplier_id TEXT NOT NULL DEFAULT '',
    supplier_name TEXT NOT NULL DEFAULT '',
    devis_number TEXT NOT NULL DEFAULT '',
    shipped_to TEXT NOT NULL DEFAULT '',
    payment_method TEXT NOT NULL DEFAULT 'cash',
    items_json TEXT NOT NULL DEFAULT '[]',
    total_ht REAL NOT NULL DEFAULT 0,
    tva_rate REAL NOT NULL DEFAULT 20,
    tva_amount REAL NOT NULL DEFAULT 0,
    tax_extra REAL NOT NULL DEFAULT 0,
    shipping_handling REAL NOT NULL DEFAULT 0,
    other_amount REAL NOT NULL DEFAULT 0,
    total_ttc REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS entry_slips (
    id TEXT PRIMARY KEY,
    be_number TEXT UNIQUE NOT NULL,
    entry_date TEXT NOT NULL,
    supplier_id TEXT NOT NULL DEFAULT '',
    supplier_name TEXT NOT NULL DEFAULT '',
    devis_number TEXT NOT NULL DEFAULT '',
    bc_number TEXT NOT NULL DEFAULT '',
    warehouse_id TEXT NOT NULL DEFAULT '',
    warehouse_name TEXT NOT NULL DEFAULT '',
    product_id TEXT NOT NULL DEFAULT '',
    product_code TEXT NOT NULL DEFAULT '',
    product_name TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_cost REAL NOT NULL DEFAULT 0,
    total_cost REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS exit_slips (
    id TEXT PRIMARY KEY,
    bs_number TEXT UNIQUE NOT NULL,
    exit_date TEXT NOT NULL,
    bc_number TEXT NOT NULL DEFAULT '',
    source_warehouse_id TEXT NOT NULL DEFAULT '',
    source_warehouse_name TEXT NOT NULL DEFAULT '',
    target_warehouse_id TEXT NOT NULL DEFAULT '',
    target_warehouse_name TEXT NOT NULL DEFAULT '',
    client_label TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS cash_vouchers (
    id TEXT PRIMARY KEY,
    bcss_number TEXT UNIQUE NOT NULL,
    voucher_date TEXT NOT NULL,
    direction TEXT NOT NULL DEFAULT 'out',
    category TEXT NOT NULL DEFAULT 'other',
    items_json TEXT NOT NULL DEFAULT '[]',
    total_amount REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS credit_slips (
    id TEXT PRIMARY KEY,
    bcrt_number TEXT UNIQUE NOT NULL,
    slip_date TEXT NOT NULL,
    client_order_number TEXT NOT NULL DEFAULT '',
    customer_id TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL DEFAULT '',
    customer_address TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    total_amount REAL NOT NULL DEFAULT 0,
    returned_amount REAL NOT NULL DEFAULT 0,
    converted_invoice_id TEXT NOT NULL DEFAULT '',
    converted_invoice_number TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sales_quotes (
    id TEXT PRIMARY KEY,
    quote_number TEXT UNIQUE NOT NULL,
    quote_date TEXT NOT NULL,
    customer_id TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL DEFAULT '',
    customer_address TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    total_price REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS return_slips (
    id TEXT PRIMARY KEY,
    return_number TEXT UNIQUE NOT NULL,
    return_type TEXT NOT NULL DEFAULT 'retour',
    return_date TEXT NOT NULL,
    source_document_id TEXT NOT NULL DEFAULT '',
    source_document_number TEXT NOT NULL DEFAULT '',
    customer_id TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL DEFAULT '',
    customer_address TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    total_amount REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS shipments (
    id TEXT PRIMARY KEY,
    shipment_number TEXT UNIQUE NOT NULL,
    shipping_date TEXT NOT NULL,
    carrier TEXT NOT NULL DEFAULT 'ctm',
    carrier_name TEXT NOT NULL DEFAULT '',
    tracking_number TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'preparing',
    link_type TEXT NOT NULL DEFAULT 'bl',
    invoice_id TEXT NOT NULL DEFAULT '',
    bl_number TEXT NOT NULL DEFAULT '',
    customer_id TEXT NOT NULL DEFAULT '',
    recipient_name TEXT NOT NULL DEFAULT '',
    recipient_address TEXT NOT NULL DEFAULT '',
    recipient_phone TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS vendor_licenses (
    install_id TEXT PRIMARY KEY,
    client_name TEXT NOT NULL DEFAULT '',
    edition TEXT NOT NULL DEFAULT 'ALPHA',
    status TEXT NOT NULL DEFAULT 'trial',
    plan TEXT NOT NULL DEFAULT 'TRIAL',
    expires_at TEXT NOT NULL DEFAULT '',
    trial_days INTEGER NOT NULL DEFAULT 7,
    license_code TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS branches (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    manager_name TEXT NOT NULL DEFAULT '',
    warehouse_id TEXT NOT NULL DEFAULT '',
    warehouse_name TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    gender TEXT NOT NULL DEFAULT 'male',
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    default_branch_id TEXT NOT NULL DEFAULT '',
    permissions_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS auth_sessions (
    token TEXT PRIMARY KEY,
    session_type TEXT NOT NULL,
    user_id TEXT NOT NULL DEFAULT '',
    user_name TEXT NOT NULL DEFAULT '',
    user_gender TEXT NOT NULL DEFAULT 'male',
    is_admin INTEGER NOT NULL DEFAULT 0,
    admin_unlocked INTEGER NOT NULL DEFAULT 0,
    active_branch_id TEXT NOT NULL DEFAULT '',
    active_branch_name TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '',
    last_active_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS security_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'medium',
    ip_address TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '',
    route_path TEXT NOT NULL DEFAULT '',
    username TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL DEFAULT '',
    blocked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_security_events_created ON security_events(created_at DESC);
`);

const authSessionColumns = (
  db.prepare('PRAGMA table_info(auth_sessions)').all() as Array<{ name: string }>
).map((col) => col.name);
if (!authSessionColumns.includes('ip_address')) {
  db.exec("ALTER TABLE auth_sessions ADD COLUMN ip_address TEXT NOT NULL DEFAULT ''");
}
if (!authSessionColumns.includes('user_agent')) {
  db.exec("ALTER TABLE auth_sessions ADD COLUMN user_agent TEXT NOT NULL DEFAULT ''");
}
if (!authSessionColumns.includes('last_active_at')) {
  db.exec("ALTER TABLE auth_sessions ADD COLUMN last_active_at TEXT NOT NULL DEFAULT ''");
}

const productTableColumns = (
  db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>
).map((col) => col.name);
if (!productTableColumns.includes('supplier')) {
  db.exec("ALTER TABLE products ADD COLUMN supplier TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('qr_token')) {
  db.exec("ALTER TABLE products ADD COLUMN qr_token TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('category')) {
  db.exec("ALTER TABLE products ADD COLUMN category TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('color')) {
  db.exec("ALTER TABLE products ADD COLUMN color TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('warehouse_id')) {
  db.exec("ALTER TABLE products ADD COLUMN warehouse_id TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('warehouse_name')) {
  db.exec("ALTER TABLE products ADD COLUMN warehouse_name TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('supplier_id')) {
  db.exec("ALTER TABLE products ADD COLUMN supplier_id TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('name_fr')) {
  db.exec("ALTER TABLE products ADD COLUMN name_fr TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('name_en')) {
  db.exec("ALTER TABLE products ADD COLUMN name_en TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('name_es')) {
  db.exec("ALTER TABLE products ADD COLUMN name_es TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('name_ar')) {
  db.exec("ALTER TABLE products ADD COLUMN name_ar TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('description_fr')) {
  db.exec("ALTER TABLE products ADD COLUMN description_fr TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('description_en')) {
  db.exec("ALTER TABLE products ADD COLUMN description_en TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('description_es')) {
  db.exec("ALTER TABLE products ADD COLUMN description_es TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('description_ar')) {
  db.exec("ALTER TABLE products ADD COLUMN description_ar TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('category_fr')) {
  db.exec("ALTER TABLE products ADD COLUMN category_fr TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('category_en')) {
  db.exec("ALTER TABLE products ADD COLUMN category_en TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('category_es')) {
  db.exec("ALTER TABLE products ADD COLUMN category_es TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('category_ar')) {
  db.exec("ALTER TABLE products ADD COLUMN category_ar TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('color_fr')) {
  db.exec("ALTER TABLE products ADD COLUMN color_fr TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('color_en')) {
  db.exec("ALTER TABLE products ADD COLUMN color_en TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('color_es')) {
  db.exec("ALTER TABLE products ADD COLUMN color_es TEXT NOT NULL DEFAULT ''");
}
if (!productTableColumns.includes('color_ar')) {
  db.exec("ALTER TABLE products ADD COLUMN color_ar TEXT NOT NULL DEFAULT ''");
}
db.exec("UPDATE products SET qr_token = 'GA-QR-' || code WHERE qr_token = ''");

const salesInvoiceTableColumns = (
  db.prepare('PRAGMA table_info(sales_invoices)').all() as Array<{ name: string }>
).map((col) => col.name);
if (!salesInvoiceTableColumns.includes('items_json')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN items_json TEXT NOT NULL DEFAULT '[]'");
}
if (!salesInvoiceTableColumns.includes('category')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN category TEXT NOT NULL DEFAULT ''");
}
if (!salesInvoiceTableColumns.includes('warehouse_id')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN warehouse_id TEXT NOT NULL DEFAULT ''");
}
if (!salesInvoiceTableColumns.includes('warehouse_name')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN warehouse_name TEXT NOT NULL DEFAULT ''");
}
if (!salesInvoiceTableColumns.includes('print_count')) {
  db.exec('ALTER TABLE sales_invoices ADD COLUMN print_count INTEGER NOT NULL DEFAULT 0');
}
if (!salesInvoiceTableColumns.includes('document_type')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN document_type TEXT NOT NULL DEFAULT 'facture'");
}
if (!salesInvoiceTableColumns.includes('bl_number')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN bl_number TEXT NOT NULL DEFAULT ''");
}
if (!salesInvoiceTableColumns.includes('payment_breakdown_json')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN payment_breakdown_json TEXT NOT NULL DEFAULT '[]'");
}
if (!salesInvoiceTableColumns.includes('customer_address')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN customer_address TEXT NOT NULL DEFAULT ''");
}
if (!salesInvoiceTableColumns.includes('converted_credit_slip_ids_json')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN converted_credit_slip_ids_json TEXT NOT NULL DEFAULT '[]'");
}
if (!salesInvoiceTableColumns.includes('payment_details_json')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN payment_details_json TEXT NOT NULL DEFAULT ''");
}
if (!salesInvoiceTableColumns.includes('card_details_json')) {
  db.exec("ALTER TABLE sales_invoices ADD COLUMN card_details_json TEXT NOT NULL DEFAULT ''");
}

const customerTableColumns = (
  db.prepare('PRAGMA table_info(customers)').all() as Array<{ name: string }>
).map((col) => col.name);
if (!customerTableColumns.includes('facebook_url')) {
  db.exec("ALTER TABLE customers ADD COLUMN facebook_url TEXT NOT NULL DEFAULT ''");
}
if (!customerTableColumns.includes('instagram_url')) {
  db.exec("ALTER TABLE customers ADD COLUMN instagram_url TEXT NOT NULL DEFAULT ''");
}
if (!customerTableColumns.includes('website_url')) {
  db.exec("ALTER TABLE customers ADD COLUMN website_url TEXT NOT NULL DEFAULT ''");
}
if (!customerTableColumns.includes('credit_enabled')) {
  db.exec('ALTER TABLE customers ADD COLUMN credit_enabled INTEGER NOT NULL DEFAULT 0');
}
if (!customerTableColumns.includes('credit_limit_mad')) {
  db.exec('ALTER TABLE customers ADD COLUMN credit_limit_mad REAL NOT NULL DEFAULT 0');
}
if (!customerTableColumns.includes('credit_alert_threshold_pct')) {
  db.exec('ALTER TABLE customers ADD COLUMN credit_alert_threshold_pct INTEGER NOT NULL DEFAULT 80');
}
if (!customerTableColumns.includes('credit_conditions')) {
  db.exec("ALTER TABLE customers ADD COLUMN credit_conditions TEXT NOT NULL DEFAULT ''");
}
if (!customerTableColumns.includes('collateral_check_number')) {
  db.exec("ALTER TABLE customers ADD COLUMN collateral_check_number TEXT NOT NULL DEFAULT ''");
}
if (!customerTableColumns.includes('collateral_bank_name')) {
  db.exec("ALTER TABLE customers ADD COLUMN collateral_bank_name TEXT NOT NULL DEFAULT ''");
}
if (!customerTableColumns.includes('collateral_holder_name')) {
  db.exec("ALTER TABLE customers ADD COLUMN collateral_holder_name TEXT NOT NULL DEFAULT ''");
}
if (!customerTableColumns.includes('collateral_amount_mad')) {
  db.exec('ALTER TABLE customers ADD COLUMN collateral_amount_mad REAL NOT NULL DEFAULT 0');
}
if (!customerTableColumns.includes('collateral_issue_date')) {
  db.exec("ALTER TABLE customers ADD COLUMN collateral_issue_date TEXT NOT NULL DEFAULT ''");
}
if (!customerTableColumns.includes('collateral_due_date')) {
  db.exec("ALTER TABLE customers ADD COLUMN collateral_due_date TEXT NOT NULL DEFAULT ''");
}
if (!customerTableColumns.includes('collateral_notes')) {
  db.exec("ALTER TABLE customers ADD COLUMN collateral_notes TEXT NOT NULL DEFAULT ''");
}

const customerPurchaseColumns = (
  db.prepare('PRAGMA table_info(customer_purchases)').all() as Array<{ name: string }>
).map((col) => col.name);
if (!customerPurchaseColumns.includes('credit_amount')) {
  db.exec('ALTER TABLE customer_purchases ADD COLUMN credit_amount REAL NOT NULL DEFAULT 0');
}
if (!customerPurchaseColumns.includes('payment_details_json')) {
  db.exec("ALTER TABLE customer_purchases ADD COLUMN payment_details_json TEXT NOT NULL DEFAULT ''");
}
if (!customerPurchaseColumns.includes('card_details_json')) {
  db.exec("ALTER TABLE customer_purchases ADD COLUMN card_details_json TEXT NOT NULL DEFAULT ''");
}

const supplierPurchaseColumns = (
  db.prepare('PRAGMA table_info(supplier_purchases)').all() as Array<{ name: string }>
).map((col) => col.name);
if (!supplierPurchaseColumns.includes('payment_details_json')) {
  db.exec("ALTER TABLE supplier_purchases ADD COLUMN payment_details_json TEXT NOT NULL DEFAULT ''");
}
if (!supplierPurchaseColumns.includes('payment_breakdown_json')) {
  db.exec("ALTER TABLE supplier_purchases ADD COLUMN payment_breakdown_json TEXT NOT NULL DEFAULT '[]'");
}

const shipmentColumns = (
  db.prepare('PRAGMA table_info(shipments)').all() as Array<{ name: string }>
).map((col) => col.name);
if (!shipmentColumns.includes('include_product_qr')) {
  db.exec('ALTER TABLE shipments ADD COLUMN include_product_qr INTEGER NOT NULL DEFAULT 1');
}

const paymentInstrumentColumns = (
  db.prepare('PRAGMA table_info(payment_instruments)').all() as Array<{ name: string }>
).map((col) => col.name);
if (!paymentInstrumentColumns.includes('direction')) {
  db.exec("ALTER TABLE payment_instruments ADD COLUMN direction TEXT NOT NULL DEFAULT 'incoming'");
}
if (!paymentInstrumentColumns.includes('party_role')) {
  db.exec("ALTER TABLE payment_instruments ADD COLUMN party_role TEXT NOT NULL DEFAULT 'client'");
}
if (!paymentInstrumentColumns.includes('source_type')) {
  db.exec("ALTER TABLE payment_instruments ADD COLUMN source_type TEXT NOT NULL DEFAULT 'manual'");
}
if (!paymentInstrumentColumns.includes('source_id')) {
  db.exec("ALTER TABLE payment_instruments ADD COLUMN source_id TEXT NOT NULL DEFAULT ''");
}
if (!paymentInstrumentColumns.includes('supplier_id')) {
  db.exec("ALTER TABLE payment_instruments ADD COLUMN supplier_id TEXT NOT NULL DEFAULT ''");
}
if (!paymentInstrumentColumns.includes('supplier_name')) {
  db.exec("ALTER TABLE payment_instruments ADD COLUMN supplier_name TEXT NOT NULL DEFAULT ''");
}
if (!paymentInstrumentColumns.includes('supplier_phone')) {
  db.exec("ALTER TABLE payment_instruments ADD COLUMN supplier_phone TEXT NOT NULL DEFAULT ''");
}
db.exec('CREATE INDEX IF NOT EXISTS idx_payment_instruments_source ON payment_instruments(source_id)');

const AUDIT_TABLES = [
  'products',
  'product_history',
  'sales_invoices',
  'payment_instruments',
  'inventory_adjustments',
  'purchase_orders',
  'entry_slips',
  'exit_slips',
  'cash_vouchers',
  'credit_slips',
  'sales_quotes',
  'return_slips',
  'shipments',
  'customer_purchases',
  'customer_credit_transactions',
  'supplier_purchases',
] as const;

for (const table of AUDIT_TABLES) {
  const cols = (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map(
    (col) => col.name
  );
  if (!cols.includes('created_by_user_id')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN created_by_user_id TEXT NOT NULL DEFAULT ''`);
  }
  if (!cols.includes('created_by_user_name')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN created_by_user_name TEXT NOT NULL DEFAULT ''`);
  }
  if (!cols.includes('branch_id')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN branch_id TEXT NOT NULL DEFAULT ''`);
  }
  if (!cols.includes('branch_name')) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN branch_name TEXT NOT NULL DEFAULT ''`);
  }
}

interface AuditContext {
  authenticated: boolean;
  token: string;
  rawToken: string;
  userId: string;
  userName: string;
  gender: UserGender;
  branchId: string;
  branchName: string;
  isAdmin: boolean;
  adminUnlocked: boolean;
  permissions: UserPermissions | null;
}

const auditContextStorage = new AsyncLocalStorage<AuditContext>();

function getCurrentAudit(): AuditContext {
  return (
    auditContextStorage.getStore() || {
      authenticated: false,
      token: '',
      rawToken: '',
      userId: '',
      userName: '',
      gender: 'male',
      branchId: '',
      branchName: '',
      isAdmin: false,
      adminUnlocked: false,
      permissions: null,
    }
  );
}

function stampAudit(table: (typeof AUDIT_TABLES)[number], rowId: string): void {
  const audit = getCurrentAudit();
  if (!rowId) return;
  if (!audit.userId && !audit.userName && !audit.branchId && !audit.branchName) return;
  db.prepare(
    `UPDATE ${table}
     SET created_by_user_id = ?, created_by_user_name = ?, branch_id = ?, branch_name = ?
     WHERE id = ?`
  ).run(audit.userId || '', audit.userName || '', audit.branchId || '', audit.branchName || '', rowId);
}

const MAX_SECRET_LENGTH = 256;

function hashSecret(plain: string, saltHex?: string): { hash: string; salt: string } {
  if (plain.length > MAX_SECRET_LENGTH) {
    throw new Error('PASSWORD_TOO_LONG');
  }
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return { hash, salt };
}

function hashPortableUserSecret(
  plain: string,
  saltHex?: string
): { hash: string; salt: string } {
  if (plain.length > MAX_SECRET_LENGTH) {
    throw new Error('PASSWORD_TOO_LONG');
  }
  const cleanedSalt = typeof saltHex === 'string' ? saltHex.trim().toLowerCase() : '';
  const salt =
    /^[a-f0-9]+$/i.test(cleanedSalt) && cleanedSalt.length >= 16 && cleanedSalt.length % 2 === 0
      ? cleanedSalt
      : crypto.randomBytes(16).toString('hex');
  const saltBuf = Buffer.from(salt, 'hex');
  const hash = crypto.pbkdf2Sync(plain, saltBuf, 100_000, 32, 'sha256').toString('hex');
  return { hash, salt };
}

function verifySecret(plain: string, expectedHash: string, salt: string): boolean {
  const normalizedHash = String(expectedHash || '').trim();
  const normalizedSalt = String(salt || '').trim();
  if (!plain || !normalizedHash || !normalizedSalt || plain.length > MAX_SECRET_LENGTH) {
    return false;
  }
  try {
    const expectedBuf = Buffer.from(normalizedHash, 'hex');
    // 32-byte (64 hex chars) hashes are portable PBKDF2-SHA256 hashes generated by mobile/browser WebCrypto or desktop
    if (expectedBuf.length === 32 && /^[a-f0-9]{64}$/i.test(normalizedHash)) {
      if (!/^[a-f0-9]+$/i.test(normalizedSalt) || normalizedSalt.length % 2 !== 0) {
        return false;
      }
      const saltBuf = Buffer.from(normalizedSalt, 'hex');
      if (saltBuf.length === 0) return false;
      const derivedPbkdf2 = crypto.pbkdf2Sync(plain, saltBuf, 100_000, 32, 'sha256');
      return crypto.timingSafeEqual(derivedPbkdf2, expectedBuf);
    }
    // 64-byte (128 hex chars) hashes are legacy Node scrypt hashes
    if (expectedBuf.length === 64 && /^[a-f0-9]{128}$/i.test(normalizedHash)) {
      const derived = crypto.scryptSync(plain, normalizedSalt, 64);
      if (derived.length !== expectedBuf.length) return false;
      return crypto.timingSafeEqual(derived, expectedBuf);
    }
    return false;
  } catch {
    return false;
  }
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function normalizeRecoveryAnswer(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

function generateRecoveryKeyCode(): string {
  const raw = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `GA-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function getShopSetting(key: string): string {
  const row = db.prepare('SELECT value FROM shop_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? '';
}

function setShopSetting(key: string, value: string): void {
  db.prepare('INSERT OR REPLACE INTO shop_settings (key, value) VALUES (?, ?)').run(key, value);
}

function isAdminConfigured(): boolean {
  const hash = getShopSetting('admin_password_hash');
  const salt = getShopSetting('admin_password_salt');
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  return Boolean((hash && salt) || envPass);
}

declare const __VENDOR_RECOVERY_PUBLIC_KEY__: string;
declare const __DEFAULT_APP_EDITION__: string;
declare const __DEFAULT_TRIAL_DAYS__: string;
declare const __DEFAULT_LICENSE_REMOTE_URL__: string;

function sanitizeEditionLabelNode(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
  return cleaned || 'ALPHA';
}

function getBuiltInVendorPublicKeyNode(): string {
  const fromEnv = (process.env.VENDOR_RECOVERY_PUBLIC_KEY || '').trim();
  if (fromEnv) return fromEnv;
  if (typeof __VENDOR_RECOVERY_PUBLIC_KEY__ !== 'undefined') {
    return String(__VENDOR_RECOVERY_PUBLIC_KEY__ || '').trim();
  }
  return '';
}

function getDefaultAppEditionNode(): string {
  const fromEnv = (process.env.APP_EDITION_LABEL || '').trim();
  if (fromEnv) return sanitizeEditionLabelNode(fromEnv);
  if (typeof __DEFAULT_APP_EDITION__ !== 'undefined' && String(__DEFAULT_APP_EDITION__ || '').trim()) {
    return sanitizeEditionLabelNode(__DEFAULT_APP_EDITION__);
  }
  return 'ALPHA';
}

function parseVendorPublicKeyNode(rawInput: string): {
  keyObj: crypto.KeyObject;
  normalizedGapub: string;
  fingerprint: string;
} | null {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;
  try {
    let spkiBuf: Buffer;
    if (trimmed.includes('BEGIN PUBLIC KEY')) {
      const b64 = trimmed
        .replace(/-----BEGIN PUBLIC KEY-----/g, '')
        .replace(/-----END PUBLIC KEY-----/g, '')
        .replace(/\s+/g, '');
      spkiBuf = Buffer.from(b64, 'base64');
    } else {
      const clean = trimmed.startsWith('GAPUB1.')
        ? trimmed.slice('GAPUB1.'.length).trim()
        : trimmed;
      if (!/^[A-Za-z0-9_-]{60,220}$/.test(clean)) return null;
      spkiBuf = Buffer.from(clean, 'base64url');
    }
    if (spkiBuf.length < 40 || spkiBuf.length > 160) return null;
    const keyObj = crypto.createPublicKey({ key: spkiBuf, format: 'der', type: 'spki' });
    if (
      keyObj.type !== 'public' ||
      keyObj.asymmetricKeyType !== 'ec' ||
      keyObj.asymmetricKeyDetails?.namedCurve !== 'prime256v1'
    ) {
      return null;
    }
    const canonicalSpki = keyObj.export({ format: 'der', type: 'spki' }) as Buffer;
    const normalizedGapub = `GAPUB1.${canonicalSpki.toString('base64url')}`;
    const fingerprint = `SHA256:${crypto
      .createHash('sha256')
      .update(canonicalSpki)
      .digest('hex')
      .slice(0, 12)
      .toUpperCase()}`;
    return { keyObj, normalizedGapub, fingerprint };
  } catch {
    return null;
  }
}

function getEffectiveVendorPublicKeyInfo(): {
  parsed: ReturnType<typeof parseVendorPublicKeyNode>;
  pinnedByEnv: boolean;
} {
  const builtIn = getBuiltInVendorPublicKeyNode();
  if (builtIn) {
    const parsedBuiltIn = parseVendorPublicKeyNode(builtIn);
    if (parsedBuiltIn) {
      return { parsed: parsedBuiltIn, pinnedByEnv: true };
    }
  }
  const stored = getShopSetting('vendor_recovery_public_key');
  return {
    parsed: stored ? parseVendorPublicKeyNode(stored) : null,
    pinnedByEnv: false,
  };
}

function getEffectiveAppEditionNode(): string {
  const stored = getShopSetting('vendor_app_edition');
  if (stored.trim()) return sanitizeEditionLabelNode(stored);
  return getDefaultAppEditionNode();
}

function getOrCreateVendorInstallIdNode(): string {
  const existing = getShopSetting('vendor_install_id').trim().toUpperCase();
  if (/^[A-F0-9]{8,16}$/.test(existing)) return existing;
  const generated = crypto.randomBytes(4).toString('hex').toUpperCase();
  setShopSetting('vendor_install_id', generated);
  return generated;
}

function parseVendorUnlockCodeNode(rawCode: string): {
  nonce: string;
  exp: number;
  sigBuf: Buffer;
} | null {
  const cleaned = String(rawCode || '').replace(
    /[\u200B-\u200F\u202A-\u202E\uFEFF\u00A0]/g,
    ''
  );
  const embeddedMatch = cleaned.match(
    /OK1\.[A-Fa-f0-9]{12,32}\.\d+\.[A-Za-z0-9_-]{80,120}/i
  );
  const compact = (embeddedMatch ? embeddedMatch[0] : cleaned.replace(/\s+/g, '')).trim();
  const parts = compact.split('.');
  if (parts.length !== 4 || parts[0].toUpperCase() !== 'OK1') return null;
  const nonce = parts[1].toUpperCase();
  const exp = Number(parts[2]);
  const sigB64 = parts[3];
  if (!/^[A-F0-9]{12,32}$/.test(nonce)) return null;
  if (!Number.isInteger(exp) || exp <= 0) return null;
  if (!/^[A-Za-z0-9_-]{80,120}$/.test(sigB64)) return null;
  try {
    const sigBuf = Buffer.from(sigB64, 'base64url');
    if (sigBuf.length !== 64) return null;
    return { nonce, exp, sigBuf };
  } catch {
    return null;
  }
}

function getBuiltInTrialDaysNode(): number {
  const fromEnv = Number((process.env.LICENSE_TRIAL_DAYS || '').trim());
  if (Number.isFinite(fromEnv) && fromEnv >= 1 && fromEnv <= 365) {
    return Math.round(fromEnv);
  }
  const fromDefine =
    typeof __DEFAULT_TRIAL_DAYS__ !== 'undefined'
      ? Number(String(__DEFAULT_TRIAL_DAYS__ || '').trim())
      : NaN;
  if (Number.isFinite(fromDefine) && fromDefine >= 1 && fromDefine <= 365) {
    return Math.round(fromDefine);
  }
  return 7;
}

function isSafeHttpUrlNode(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isPrivateOrLoopbackIpNode(ipAddr: string): boolean {
  const clean = ipAddr.trim().toLowerCase();
  if (!clean) return true;
  if (clean === '::1' || clean === '0:0:0:0:0:0:0:1' || clean === '::') return true;
  if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) return true;
  const v4 = clean.startsWith('::ffff:') ? clean.slice(7) : clean;
  if (net.isIPv4(v4)) {
    const parts = v4.split('.').map((p) => Number(p));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

async function assertSafeOutboundLicenseUrlNode(rawUrl: string): Promise<URL> {
  if (!isSafeHttpUrlNode(rawUrl)) {
    throw new Error('INVALID_LICENSE_REMOTE_URL');
  }
  const parsed = new URL(rawUrl.trim());
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    isPrivateOrLoopbackIpNode(host)
  ) {
    throw new Error('BLOCKED_PRIVATE_LICENSE_URL');
  }
  const resolved = await dns.lookup(host, { all: true });
  if (!resolved.length || resolved.some((entry) => isPrivateOrLoopbackIpNode(entry.address))) {
    throw new Error('BLOCKED_PRIVATE_LICENSE_URL');
  }
  return parsed;
}

function getEffectiveLicenseRemoteUrlNode(): { url: string; pinnedByEnv: boolean } {
  const fromEnv = (process.env.LICENSE_REMOTE_URL || '').trim();
  if (fromEnv && isSafeHttpUrlNode(fromEnv)) {
    return { url: fromEnv.replace(/\/+$/, ''), pinnedByEnv: true };
  }
  const fromDefine =
    typeof __DEFAULT_LICENSE_REMOTE_URL__ !== 'undefined'
      ? String(__DEFAULT_LICENSE_REMOTE_URL__ || '').trim()
      : '';
  if (fromDefine && isSafeHttpUrlNode(fromDefine)) {
    return { url: fromDefine.replace(/\/+$/, ''), pinnedByEnv: true };
  }
  const stored = getShopSetting('license_remote_url').trim();
  return {
    url: stored && isSafeHttpUrlNode(stored) ? stored.replace(/\/+$/, '') : '',
    pinnedByEnv: false,
  };
}

interface ParsedServerLicenseToken {
  edition: string;
  targetId: string;
  plan: 'FULL' | 'SUB' | 'TRIAL_EXT';
  exp: number;
  issued: number;
  nonce: string;
  sigBuf: Buffer;
}

function parseVendorLicenseCodeNode(rawCode: string): ParsedServerLicenseToken | null {
  const compact = String(rawCode || '').replace(/\s+/g, '').trim();
  const parts = compact.split('.');
  if (parts.length !== 8 || parts[0].toUpperCase() !== 'LIC1') return null;

  const rawEdition = parts[1].trim();
  const edition = rawEdition === '*' ? '*' : sanitizeEditionLabelNode(rawEdition);
  const targetId = parts[2].trim().toUpperCase();
  const plan = parts[3].trim().toUpperCase();
  const exp = Number(parts[4]);
  const issued = Number(parts[5]);
  const nonce = parts[6].trim().toUpperCase();
  const sigB64 = parts[7];

  if (!edition) return null;
  if (!(targetId === '*' || /^[A-Z0-9][A-Z0-9-]{6,24}$/.test(targetId))) return null;
  if (plan !== 'FULL' && plan !== 'SUB' && plan !== 'TRIAL_EXT') return null;
  if (!Number.isInteger(exp) || exp < 0) return null;
  if (plan !== 'FULL' && exp <= 0) return null;
  if (!Number.isInteger(issued) || issued <= 0) return null;
  if (!/^[A-F0-9]{8,32}$/.test(nonce)) return null;
  if (!/^[A-Za-z0-9_-]{80,120}$/.test(sigB64)) return null;

  try {
    const sigBuf = Buffer.from(sigB64, 'base64url');
    if (sigBuf.length !== 64) return null;
    return { edition, targetId, plan, exp, issued, nonce, sigBuf };
  } catch {
    return null;
  }
}

function verifyVendorLicenseCodeNode(params: {
  publicKeyObj: crypto.KeyObject;
  edition: string;
  installId: string;
  licenseCode: string;
  nowUnix?: number;
}):
  | { ok: true; parsed: ParsedServerLicenseToken }
  | {
      ok: false;
      reason:
        | 'FORMAT'
        | 'EDITION_MISMATCH'
        | 'INSTALL_MISMATCH'
        | 'EXPIRED'
        | 'INVALID_SIGNATURE';
    } {
  const parsed = parseVendorLicenseCodeNode(params.licenseCode);
  if (!parsed) return { ok: false, reason: 'FORMAT' };

  const currentEdition = sanitizeEditionLabelNode(params.edition);
  if (parsed.edition !== '*' && parsed.edition !== currentEdition) {
    return { ok: false, reason: 'EDITION_MISMATCH' };
  }
  const currentInstall = params.installId.trim().toUpperCase();
  if (parsed.targetId !== '*' && parsed.targetId !== currentInstall) {
    return { ok: false, reason: 'INSTALL_MISMATCH' };
  }

  const canonicalMsg = `GA-LICENSE-V1|${parsed.edition}|${parsed.targetId}|${parsed.plan}|${parsed.exp}|${parsed.issued}|${parsed.nonce}`;
  let sigValid = false;
  try {
    sigValid = crypto.verify(
      'sha256',
      Buffer.from(canonicalMsg, 'utf8'),
      { key: params.publicKeyObj, dsaEncoding: 'ieee-p1363' },
      parsed.sigBuf
    );
  } catch {
    sigValid = false;
  }
  if (!sigValid) return { ok: false, reason: 'INVALID_SIGNATURE' };

  const nowUnix = params.nowUnix ?? Math.floor(Date.now() / 1000);
  if (parsed.exp > 0 && nowUnix > parsed.exp) {
    return { ok: false, reason: 'EXPIRED' };
  }
  return { ok: true, parsed };
}

function getEffectiveTrialDaysNode(): number {
  const builtIn = getBuiltInTrialDaysNode();
  const remoteDays = Number(getShopSetting('license_remote_trial_days') || '0');
  if (Number.isFinite(remoteDays) && remoteDays >= 1 && remoteDays <= 365) {
    return Math.round(remoteDays);
  }
  const stored = Number(getShopSetting('license_trial_days') || '0');
  if (Number.isFinite(stored) && stored >= 1 && stored <= 365) {
    return Math.round(stored);
  }
  return builtIn;
}

function evaluateServerLicenseState(externalNowMs?: number): LicenseInfo {
  const installId = getOrCreateVendorInstallIdNode();
  const edition = getEffectiveAppEditionNode();
  const vendorKeyInfo = getEffectiveVendorPublicKeyInfo();
  const remoteUrlInfo = getEffectiveLicenseRemoteUrlNode();
  const supportWhatsapp = getShopSetting('vendor_support_whatsapp');
  const trialDays = getEffectiveTrialDaysNode();

  const wallNowMs = externalNowMs && Number.isFinite(externalNowMs) ? externalNowMs : Date.now();
  let trialStartedRaw = getShopSetting('license_trial_started_at').trim();
  if (!trialStartedRaw || Number.isNaN(Date.parse(trialStartedRaw))) {
    trialStartedRaw = new Date(wallNowMs).toISOString();
    setShopSetting('license_trial_started_at', trialStartedRaw);
  }
  const trialStartedMs = Date.parse(trialStartedRaw);

  const lastSeenRaw = getShopSetting('license_trial_last_seen_at').trim();
  const lastSeenMs = lastSeenRaw && !Number.isNaN(Date.parse(lastSeenRaw)) ? Date.parse(lastSeenRaw) : 0;
  const clockTampered = lastSeenMs > 0 && wallNowMs < lastSeenMs - 3_600_000;
  const effectiveNowMs = Math.max(wallNowMs, lastSeenMs, trialStartedMs);
  if (effectiveNowMs > lastSeenMs + 30_000 || !lastSeenRaw) {
    setShopSetting('license_trial_last_seen_at', new Date(effectiveNowMs).toISOString());
  }
  const effectiveNowUnix = Math.floor(effectiveNowMs / 1000);

  const enforcementActive = Boolean(vendorKeyInfo.parsed || remoteUrlInfo.url);
  const baseTrialEndsMs = trialStartedMs + trialDays * 86_400_000;

  const remoteStatusRaw = getShopSetting('license_remote_status').trim().toLowerCase();
  const remoteStatus: LicenseInfo['remoteStatus'] =
    remoteStatusRaw === 'active' ||
    remoteStatusRaw === 'trial' ||
    remoteStatusRaw === 'suspended' ||
    remoteStatusRaw === 'expired' ||
    remoteStatusRaw === 'unreachable'
      ? remoteStatusRaw
      : '';
  const remotePlanRaw = getShopSetting('license_remote_plan').trim().toUpperCase();
  const remoteExpiresAt = getShopSetting('license_remote_expires_at').trim();
  const remoteMessage = getShopSetting('license_remote_message').trim();
  const remoteLastCheckedAt = getShopSetting('license_remote_checked_at').trim();

  const storedOfflineToken = getShopSetting('license_offline_token').trim();
  const activatedAtStored = getShopSetting('license_activated_at').trim();

  let offlineCheck: ReturnType<typeof verifyVendorLicenseCodeNode> | null = null;
  if (storedOfflineToken && vendorKeyInfo.parsed) {
    offlineCheck = verifyVendorLicenseCodeNode({
      publicKeyObj: vendorKeyInfo.parsed.keyObj,
      edition,
      installId,
      licenseCode: storedOfflineToken,
      nowUnix: effectiveNowUnix,
    });
  }

  // Remote suspension always overrides
  if (enforcementActive && remoteStatus === 'suspended') {
    return {
      enforcementActive,
      status: 'suspended',
      plan: 'TRIAL',
      mode: remoteUrlInfo.url ? (offlineCheck?.ok ? 'combined' : 'online_remote') : 'trial',
      installId,
      edition,
      trialDays,
      trialStartedAt: new Date(trialStartedMs).toISOString(),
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
      supportWhatsapp,
      publicKeyConfigured: Boolean(vendorKeyInfo.parsed),
    };
  }

  // Valid offline signed token (FULL or SUB)
  if (offlineCheck?.ok && (offlineCheck.parsed.plan === 'FULL' || offlineCheck.parsed.plan === 'SUB')) {
    const expMs = offlineCheck.parsed.exp > 0 ? offlineCheck.parsed.exp * 1000 : 0;
    const remMs = expMs > 0 ? Math.max(0, expMs - effectiveNowMs) : 0;
    return {
      enforcementActive,
      status: offlineCheck.parsed.plan === 'FULL' ? 'licensed_full' : 'licensed_sub',
      plan: offlineCheck.parsed.plan,
      mode: remoteUrlInfo.url ? 'combined' : 'offline_code',
      installId,
      edition,
      trialDays,
      trialStartedAt: new Date(trialStartedMs).toISOString(),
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
      supportWhatsapp,
      publicKeyConfigured: Boolean(vendorKeyInfo.parsed),
    };
  }

  // Online remote activation (honored if active and not expired, with 7-day offline cache grace)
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
        installId,
        edition,
        trialDays,
        trialStartedAt: new Date(trialStartedMs).toISOString(),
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
        supportWhatsapp,
        publicKeyConfigured: Boolean(vendorKeyInfo.parsed),
      };
    }
  }

  // Trial window (including optional signed TRIAL_EXT)
  const extMs =
    offlineCheck?.ok && offlineCheck.parsed.plan === 'TRIAL_EXT'
      ? offlineCheck.parsed.exp * 1000
      : 0;
  const effectiveTrialEndsMs = Math.max(baseTrialEndsMs, extMs);
  const remainingMs = Math.max(0, effectiveTrialEndsMs - effectiveNowMs);
  const trialExpired =
    remoteStatus === 'expired' || clockTampered || remainingMs <= 0;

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
    mode: remoteUrlInfo.url && vendorKeyInfo.parsed ? 'combined' : 'trial',
    installId,
    edition,
    trialDays,
    trialStartedAt: new Date(trialStartedMs).toISOString(),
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
    supportWhatsapp,
    publicKeyConfigured: Boolean(vendorKeyInfo.parsed),
  };
}

async function syncRemoteLicenseStatusNode(): Promise<{
  license: LicenseInfo;
  reachable: boolean;
}> {
  const remoteUrlInfo = getEffectiveLicenseRemoteUrlNode();
  if (!remoteUrlInfo.url) {
    return { license: evaluateServerLicenseState(), reachable: false };
  }

  const installId = getOrCreateVendorInstallIdNode();
  const edition = getEffectiveAppEditionNode();
  const vendorKeyInfo = getEffectiveVendorPublicKeyInfo();

  try {
    const targetUrl = await assertSafeOutboundLicenseUrlNode(remoteUrlInfo.url);
    if (!targetUrl.pathname.endsWith('.json')) {
      targetUrl.searchParams.set('installId', installId);
      targetUrl.searchParams.set('edition', edition);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const resp = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!resp.ok) {
      setShopSetting('license_remote_status', 'unreachable');
      setShopSetting('license_remote_checked_at', new Date().toISOString());
      return { license: evaluateServerLicenseState(), reachable: false };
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
        (clientsMap[installId] as Record<string, unknown> | undefined) ||
        (clientsMap[installId.toLowerCase()] as Record<string, unknown> | undefined) ||
        (clientsMap['*'] as Record<string, unknown> | undefined);
      entry = match && typeof match === 'object' ? match : { status: 'trial' };
    }

    if (typeof json.serverTime === 'string' && !Number.isNaN(Date.parse(json.serverTime))) {
      serverNowMs = Date.parse(json.serverTime);
    }

    const rawDefaultTrial = Number(json.defaultTrialDays ?? entry.trialDays ?? 0);
    if (Number.isFinite(rawDefaultTrial) && rawDefaultTrial >= 1 && rawDefaultTrial <= 365) {
      setShopSetting('license_remote_trial_days', String(Math.round(rawDefaultTrial)));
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

    const tx = db.transaction(() => {
      setShopSetting('license_remote_status', mappedStatus);
      setShopSetting('license_remote_plan', rawPlan);
      setShopSetting('license_remote_expires_at', rawExpires);
      setShopSetting('license_remote_message', rawMessage);
      setShopSetting('license_remote_checked_at', new Date(serverNowMs).toISOString());

      if (remoteCode && vendorKeyInfo.parsed) {
        const verified = verifyVendorLicenseCodeNode({
          publicKeyObj: vendorKeyInfo.parsed.keyObj,
          edition,
          installId,
          licenseCode: remoteCode,
          nowUnix: Math.floor(serverNowMs / 1000),
        });
        if (verified.ok) {
          setShopSetting('license_offline_token', remoteCode);
          setShopSetting('license_activated_at', new Date(serverNowMs).toISOString());
        }
      }
    });
    tx();

    return { license: evaluateServerLicenseState(serverNowMs), reachable: true };
  } catch {
    setShopSetting('license_remote_status', 'unreachable');
    setShopSetting('license_remote_checked_at', new Date().toISOString());
    return { license: evaluateServerLicenseState(), reachable: false };
  }
}

function verifyAdminPassword(candidate: string): boolean {
  const trimmed = String(candidate || '');
  if (!trimmed) return false;
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass && safeEqualStrings(trimmed, envPass)) return true;
  const hash = getShopSetting('admin_password_hash');
  const salt = getShopSetting('admin_password_salt');
  return verifySecret(trimmed, hash, salt);
}

function isMultiUserActive(): boolean {
  const cntRow = db
    .prepare('SELECT COUNT(*) as cnt FROM app_users WHERE is_active = 1')
    .get() as { cnt: number };
  return (Number(cntRow?.cnt) || 0) > 0;
}

function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

const DEFAULT_SECURITY_POLICY: SecurityPolicy = {
  maxFailedAttempts: 5,
  lockoutMinutes: 15,
  sessionIdleMinutes: 120,
  blockSuspiciousProbes: true,
  requireStrongPasswords: false,
};

function normalizeSecurityPolicy(raw: unknown): SecurityPolicy {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const clamp = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };
  return {
    maxFailedAttempts: clamp(obj.maxFailedAttempts, DEFAULT_SECURITY_POLICY.maxFailedAttempts, 3, 20),
    lockoutMinutes: clamp(obj.lockoutMinutes, DEFAULT_SECURITY_POLICY.lockoutMinutes, 1, 1440),
    sessionIdleMinutes: clamp(obj.sessionIdleMinutes, DEFAULT_SECURITY_POLICY.sessionIdleMinutes, 5, 1440),
    blockSuspiciousProbes:
      typeof obj.blockSuspiciousProbes === 'boolean'
        ? obj.blockSuspiciousProbes
        : DEFAULT_SECURITY_POLICY.blockSuspiciousProbes,
    requireStrongPasswords:
      typeof obj.requireStrongPasswords === 'boolean'
        ? obj.requireStrongPasswords
        : DEFAULT_SECURITY_POLICY.requireStrongPasswords,
  };
}

function getSecurityPolicy(): SecurityPolicy {
  const raw = getShopSetting('security_policy_json');
  if (!raw) return { ...DEFAULT_SECURITY_POLICY };
  try {
    return normalizeSecurityPolicy(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_SECURITY_POLICY };
  }
}

function saveSecurityPolicy(policy: SecurityPolicy): SecurityPolicy {
  const normalized = normalizeSecurityPolicy(policy);
  setShopSetting('security_policy_json', JSON.stringify(normalized));
  return normalized;
}

function isPasswordStrongEnough(password: string, requireStrong: boolean): boolean {
  if (password.length < 4) return false;
  if (!requireStrong) return true;
  return password.length >= 8 && /[A-Za-z\u0600-\u06FF]/.test(password) && /\d/.test(password);
}

function getClientIp(req: Request): string {
  const raw = String(req.ip || req.socket?.remoteAddress || 'unknown').trim();
  if (raw.startsWith('::ffff:')) return raw.slice(7);
  return raw || 'unknown';
}

function sanitizeUntrustedObject(
  input: unknown,
  onForbiddenKey?: () => void
): unknown {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeUntrustedObject(item, onForbiddenKey));
  }
  if (typeof input === 'object') {
    const src = input as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(src)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        onForbiddenKey?.();
        continue;
      }
      clean[key] = sanitizeUntrustedObject(src[key], onForbiddenKey);
    }
    return clean;
  }
  return input;
}

function resolveConfinedPath(baseDir: string, fileName: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, fileName);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('PATH_TRAVERSAL_BLOCKED');
  }
  return resolvedTarget;
}

function logSecurityEvent(params: {
  eventType: string;
  severity: SecuritySeverity;
  ipAddress?: string;
  userAgent?: string;
  routePath?: string;
  username?: string;
  message: string;
  blocked?: boolean;
}): void {
  try {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    db.prepare(
      `INSERT INTO security_events (
        id, event_type, severity, ip_address, user_agent, route_path, username, message, blocked, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      params.eventType.slice(0, 64),
      params.severity,
      (params.ipAddress || '').slice(0, 64),
      (params.userAgent || '').slice(0, 200),
      (params.routePath || '').slice(0, 200),
      (params.username || '').slice(0, 120),
      params.message.slice(0, 400),
      params.blocked ? 1 : 0,
      createdAt
    );
    db.prepare(
      `DELETE FROM security_events WHERE id NOT IN (
        SELECT id FROM security_events ORDER BY created_at DESC LIMIT 500
      )`
    ).run();
  } catch {
    // Never break request lifecycle if security logging fails
  }
}

function generateNextBranchCode(): string {
  const rows = db.prepare("SELECT code FROM branches WHERE code LIKE 'SUC%'").all() as Array<{
    code: string;
  }>;
  let maxNum = 0;
  for (const row of rows) {
    const suffix = row.code.slice(3);
    if (/^\d+$/.test(suffix)) {
      const parsed = Number.parseInt(suffix, 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `SUC${String(maxNum + 1).padStart(4, '0')}`;
}

function mapBranchRow(row: BranchRow): Branch {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    address: row.address || '',
    phone: row.phone || '',
    managerName: row.manager_name || '',
    warehouseId: row.warehouse_id || '',
    warehouseName: row.warehouse_name || '',
    notes: row.notes || '',
    isActive: Boolean(row.is_active),
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAppUserRow(row: AppUserRow) {
  let parsedPerms: unknown = null;
  try {
    parsedPerms = JSON.parse(row.permissions_json || '{}');
  } catch {
    parsedPerms = null;
  }
  const isAdmin = Boolean(row.is_admin);
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    gender: (row.gender === 'female' ? 'female' : 'male') as UserGender,
    isAdmin,
    isActive: Boolean(row.is_active),
    defaultBranchId: row.default_branch_id || '',
    permissions: normalizeUserPermissions(parsedPerms, isAdmin),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface CustomerRow {
  id: string;
  code: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  category: string;
  notes: string;
  facebook_url: string;
  instagram_url: string;
  website_url: string;
  credit_enabled: number;
  credit_limit_mad: number;
  credit_alert_threshold_pct: number;
  credit_conditions: string;
  collateral_check_number: string;
  collateral_bank_name: string;
  collateral_holder_name: string;
  collateral_amount_mad: number;
  collateral_issue_date: string;
  collateral_due_date: string;
  collateral_notes: string;
  created_at: string;
  updated_at: string;
}

interface CustomerPurchaseRow {
  id: string;
  customer_id: string;
  product_id: string;
  product_code: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  credit_amount: number;
  purchase_date: string;
  payment_method: string;
  payment_details_json?: string;
  card_details_json?: string;
  notes: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface CustomerGalleryRow {
  id: string;
  customer_id: string;
  title: string;
  source: string;
  source_url: string;
  image_data: string;
  created_at: string;
}

interface CustomerCreditTransactionRow {
  id: string;
  customer_id: string;
  tx_type: string;
  amount: number;
  tx_date: string;
  payment_method: string;
  reference: string;
  notes: string;
  created_at: string;
  created_by_user_id?: string;
  created_by_user_name?: string;
  branch_id?: string;
  branch_name?: string;
}

interface StoredMetaPage {
  id: string;
  name: string;
  accessToken: string;
  pictureUrl?: string;
  igAccount?: {
    id: string;
    username: string;
    name?: string;
    profilePictureUrl?: string;
  };
}

interface MetaConnectionRow {
  id: string;
  user_id: string;
  user_name: string;
  user_picture: string;
  user_access_token: string;
  pages_json: string;
  selected_page_id: string;
  selected_ig_id: string;
  updated_at: string;
}

const tempMediaStore = new Map<
  string,
  { buffer: Buffer; mimeType: string; expiresAt: number }
>();

function pruneTempMedia(): void {
  const now = Date.now();
  for (const [token, entry] of tempMediaStore.entries()) {
    if (entry.expiresAt <= now) {
      tempMediaStore.delete(token);
    }
  }
  while (tempMediaStore.size >= 40) {
    const oldestKey = tempMediaStore.keys().next().value;
    if (!oldestKey) break;
    tempMediaStore.delete(oldestKey);
  }
}

function getBaseAppUrl(req?: Request): string {
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;
  if (req) {
    const rawProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const proto = rawProto === 'https' ? 'https' : 'http';
    const rawHost = String(req.get('host') || 'localhost:3000').trim();
    const host = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost) ? rawHost : 'localhost:3000';
    return `${proto}://${host}`;
  }
  return 'http://localhost:3000';
}

const ALLOWED_MEDIA_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

function decodeDataUrlToBuffer(dataUrl: string): { buffer: Buffer; mimeType: string } | null {
  const match = /^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/s.exec(dataUrl.trim());
  if (!match) return null;
  const mimeType = match[1].trim().toLowerCase();
  if (!ALLOWED_MEDIA_MIME_TYPES.has(mimeType)) return null;
  return {
    mimeType,
    buffer: Buffer.from(match[2], 'base64'),
  };
}

const DEFAULT_RATES_FROM_MAD: Record<string, number> = {
  MAD: 1,
  DH: 1,
  USD: 0.1,
  EUR: 0.1,
  TND: 0.3,
  DZD: 13.5,
};

async function getActiveRatesFromMad(): Promise<Record<string, number>> {
  return { ...DEFAULT_RATES_FROM_MAD };
}

function convertServerAmountFromMad(
  amountInMad: number,
  targetCurrency: string,
  rates: Record<string, number>
): number {
  const code = (targetCurrency || 'MAD').toUpperCase();
  const rate = rates[code] ?? DEFAULT_RATES_FROM_MAD[code] ?? 1;
  return Math.round((Number(amountInMad) || 0) * rate * 100) / 100;
}

function extractPrefixLetter(name: string): string {
  const normalized = name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const match = normalized.match(/[A-Za-z0-9\u0600-\u06FF]/);
  if (!match) return 'A';
  const char = match[0];
  return /[a-z]/.test(char) ? char.toUpperCase() : char;
}

function generateNextProductCode(name: string, excludeProductId?: string): string {
  const prefix = extractPrefixLetter(name);
  const rows = db
    .prepare('SELECT id, code FROM products WHERE code LIKE ?')
    .all(`${prefix}%`) as Array<{ id: string; code: string }>;

  let maxNum = 0;
  for (const row of rows) {
    if (excludeProductId && row.id === excludeProductId) continue;
    const suffix = row.code.slice(prefix.length);
    if (/^\d+$/.test(suffix)) {
      const parsed = Number.parseInt(suffix, 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  const nextNum = maxNum + 1;
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

function buildPhotoCode(productCode: string, index: number): string {
  return index === 0 ? productCode : `${productCode}-${index + 1}`;
}

function seedInitialData(): void {
  const seededFlag = db
    .prepare("SELECT value FROM shop_settings WHERE key = 'seeded'")
    .get() as { value: string } | undefined;

  if (seededFlag?.value === '1') return;

  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number };
  if (countRow.cnt > 0) {
    db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('seeded', '1')").run();
    return;
  }

  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const initialItems = [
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
      addedDate: today,
      image: '/src/assets/images/antique_copper_lantern_1794787509666.jpg',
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
      addedDate: today,
      image: '/src/assets/images/antique_berber_chest_1794787509355.jpg',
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
      addedDate: today,
      image: '/src/assets/images/antique_fez_ceramic_1794787509914.jpg',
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
      addedDate: today,
      image: '/src/assets/images/antique_silver_tea_service_1794787510384.jpg',
    },
  ];

  const insertProduct = db.prepare(`
    INSERT INTO products (
      id, code, qr_token, name, description, supplier,
      length_cm, width_cm, height_cm, thickness_cm, pieces_count,
      quantity, reference_price, expenses, selling_price,
      added_date, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertPhoto = db.prepare(`
    INSERT INTO product_photos (id, product_id, photo_code, image_data, sort_order, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertHistory = db.prepare(`
    INSERT INTO product_history (id, product_id, event_type, summary, details, quantity_delta, quantity_after, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const transaction = db.transaction(() => {
    for (const item of initialItems) {
      const id = crypto.randomUUID();
      const code = generateNextProductCode(item.name);
      const qrToken = `GA-QR-${code}`;
      insertProduct.run(
        id,
        code,
        qrToken,
        item.name,
        item.description,
        item.supplier,
        item.lengthCm,
        item.widthCm,
        item.heightCm,
        item.thicknessCm,
        item.piecesCount,
        item.quantity,
        item.referencePrice,
        item.expenses,
        item.sellingPrice,
        item.addedDate,
        now,
        now
      );
      insertPhoto.run(crypto.randomUUID(), id, buildPhotoCode(code, 0), item.image, 0, now);
      insertHistory.run(
        crypto.randomUUID(),
        id,
        'created',
        `Fiche créée (${code})`,
        item.supplier ? `Fournisseur: ${item.supplier}` : '',
        item.quantity,
        item.quantity,
        now
      );
    }
    db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('seeded', '1')").run();
    db.prepare("INSERT OR IGNORE INTO shop_settings (key, value) VALUES ('currency', 'MAD')").run();
    db.prepare("INSERT OR IGNORE INTO shop_settings (key, value) VALUES ('custom_logo', '')").run();
    db.prepare("INSERT OR IGNORE INTO shop_settings (key, value) VALUES ('store_name', '')").run();
    db.prepare("INSERT OR IGNORE INTO shop_settings (key, value) VALUES ('whatsapp_phone', '')").run();
    db.prepare("INSERT OR IGNORE INTO shop_settings (key, value) VALUES ('public_app_url', '')").run();
  });

  transaction();
}

seedInitialData();

function backfillInitialProductHistory(): void {
  const existingProducts = db.prepare('SELECT * FROM products').all() as ProductRow[];
  const countStmt = db.prepare('SELECT COUNT(*) as cnt FROM product_history WHERE product_id = ?');
  const insertHist = db.prepare(
    `INSERT INTO product_history (id, product_id, event_type, summary, details, quantity_delta, quantity_after, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const row of existingProducts) {
    const cnt = (countStmt.get(row.id) as { cnt: number }).cnt;
    if (cnt === 0) {
      insertHist.run(
        crypto.randomUUID(),
        row.id,
        'created',
        `Fiche initialisée (${row.code})`,
        row.supplier ? `Fournisseur: ${row.supplier}` : '',
        row.quantity,
        row.quantity,
        row.created_at || new Date().toISOString()
      );
    }
  }
}

backfillInitialProductHistory();

function backfillBilingualProducts(): void {
  const rows = db.prepare('SELECT * FROM products').all() as ProductRow[];
  const updateStmt = db.prepare(
    `UPDATE products SET
      name_fr = ?,
      name_en = ?,
      name_es = ?,
      name_ar = ?,
      description_fr = ?,
      description_en = ?,
      description_es = ?,
      description_ar = ?,
      category_fr = ?,
      category_en = ?,
      category_es = ?,
      category_ar = ?,
      color_fr = ?,
      color_en = ?,
      color_es = ?,
      color_ar = ?
     WHERE id = ?`
  );
  const tx = db.transaction(() => {
    for (const row of rows) {
      const needsName = !row.name_fr || !row.name_en || !row.name_es || !row.name_ar;
      const needsDesc =
        Boolean(row.description) &&
        (!row.description_fr || !row.description_en || !row.description_es || !row.description_ar);
      const needsCat =
        Boolean(row.category) &&
        (!row.category_fr || !row.category_en || !row.category_es || !row.category_ar);
      const needsColor =
        Boolean(row.color) &&
        (!row.color_fr || !row.color_en || !row.color_es || !row.color_ar);
      if (!needsName && !needsDesc && !needsCat && !needsColor) continue;

      const populated = populateBilingualProductFields({
        name: row.name || '',
        nameFr: row.name_fr || '',
        nameEn: row.name_en || '',
        nameEs: row.name_es || '',
        nameAr: row.name_ar || '',
        description: row.description || '',
        descriptionFr: row.description_fr || '',
        descriptionEn: row.description_en || '',
        descriptionEs: row.description_es || '',
        descriptionAr: row.description_ar || '',
        category: row.category || '',
        categoryFr: row.category_fr || '',
        categoryEn: row.category_en || '',
        categoryEs: row.category_es || '',
        categoryAr: row.category_ar || '',
        color: row.color || '',
        colorFr: row.color_fr || '',
        colorEn: row.color_en || '',
        colorEs: row.color_es || '',
        colorAr: row.color_ar || '',
        sellingPrice: row.selling_price || 0,
      });

      updateStmt.run(
        populated.nameFr || '',
        populated.nameEn || '',
        populated.nameEs || '',
        populated.nameAr || '',
        populated.descriptionFr || '',
        populated.descriptionEn || '',
        populated.descriptionEs || '',
        populated.descriptionAr || '',
        populated.categoryFr || '',
        populated.categoryEn || '',
        populated.categoryEs || '',
        populated.categoryAr || '',
        populated.colorFr || '',
        populated.colorEn || '',
        populated.colorEs || '',
        populated.colorAr || '',
        row.id
      );
    }
  });
  tx();
}

backfillBilingualProducts();

function logProductHistory(
  productId: string,
  eventType: string,
  summary: string,
  details: string,
  quantityDelta: number,
  quantityAfter: number,
  createdAt = new Date().toISOString()
): void {
  const audit = getCurrentAudit();
  db.prepare(
    `INSERT INTO product_history (
      id, product_id, event_type, summary, details, quantity_delta, quantity_after, created_at,
      created_by_user_id, created_by_user_name, branch_id, branch_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    productId,
    eventType,
    summary,
    details,
    quantityDelta,
    quantityAfter,
    createdAt,
    audit.userId || '',
    audit.userName || '',
    audit.branchId || '',
    audit.branchName || ''
  );
}

function ensureDefaultWarehouse(): WarehouseRow {
  const existingDefault = db
    .prepare('SELECT * FROM warehouses WHERE is_default = 1 LIMIT 1')
    .get() as WarehouseRow | undefined;
  if (existingDefault) return existingDefault;

  const first = db.prepare('SELECT * FROM warehouses ORDER BY created_at ASC LIMIT 1').get() as
    | WarehouseRow
    | undefined;
  if (first) {
    db.prepare('UPDATE warehouses SET is_default = 1 WHERE id = ?').run(first.id);
    return { ...first, is_default: 1 };
  }

  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO warehouses (
      id, code, name, location, address, phone, manager_name, notes, is_default, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  ).run(id, 'WH0001', 'Magasin Principal', 'Fès', '', '', '', '', now, now);

  return db.prepare('SELECT * FROM warehouses WHERE id = ?').get(id) as WarehouseRow;
}

function ensureDefaultBranch(): BranchRow {
  const existingDefault = db
    .prepare('SELECT * FROM branches WHERE is_default = 1 AND is_active = 1 LIMIT 1')
    .get() as BranchRow | undefined;
  if (existingDefault) return existingDefault;

  const anyActive = db
    .prepare('SELECT * FROM branches WHERE is_active = 1 ORDER BY created_at ASC LIMIT 1')
    .get() as BranchRow | undefined;
  if (anyActive) {
    db.prepare('UPDATE branches SET is_default = 1 WHERE id = ?').run(anyActive.id);
    return { ...anyActive, is_default: 1 };
  }

  const anyBranch = db.prepare('SELECT * FROM branches ORDER BY created_at ASC LIMIT 1').get() as
    | BranchRow
    | undefined;
  if (anyBranch) {
    db.prepare('UPDATE branches SET is_default = 1, is_active = 1 WHERE id = ?').run(anyBranch.id);
    return { ...anyBranch, is_default: 1, is_active: 1 };
  }

  const wh = ensureDefaultWarehouse();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO branches (
      id, code, name, address, phone, manager_name, warehouse_id, warehouse_name,
      notes, is_active, is_default, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)`
  ).run(id, 'SUC0001', 'Succursale Principale', wh.address || '', wh.phone || '', wh.manager_name || '', wh.id, wh.name, '', now, now);
  return db.prepare('SELECT * FROM branches WHERE id = ?').get(id) as BranchRow;
}

const defaultWh = ensureDefaultWarehouse();
ensureDefaultBranch();
db.prepare("UPDATE products SET warehouse_id = ?, warehouse_name = ? WHERE warehouse_id = ''").run(
  defaultWh.id,
  defaultWh.name
);

function generateNextInvoiceNumber(dateStr?: string): string {
  const rows = db
    .prepare("SELECT invoice_number FROM sales_invoices WHERE invoice_number LIKE 'FAC%'")
    .all() as Array<{ invoice_number: string }>;
  return generateMonthlyDocNumber(
    'FAC',
    rows.map((r) => r.invoice_number),
    dateStr
  );
}

function getNextBlSeq(dateStr?: string): number {
  const row = db
    .prepare("SELECT value FROM shop_settings WHERE key = 'next_bl_seq'")
    .get() as { value: string } | undefined;
  const parsed = row ? Number.parseInt(row.value, 10) : NaN;
  if (Number.isFinite(parsed) && parsed >= 1) {
    return parsed;
  }
  const yymm = getYYMM(dateStr);
  const existing = db
    .prepare("SELECT invoice_number, bl_number FROM sales_invoices WHERE invoice_number LIKE 'BL%' OR bl_number LIKE 'BL%'")
    .all() as Array<{ invoice_number: string; bl_number: string }>;
  let maxNum = 0;
  for (const r of existing) {
    for (const candidate of [r.invoice_number, r.bl_number]) {
      if (!candidate) continue;
      if (candidate.startsWith(`BL${yymm}`)) {
        const n = extractSeqFromMonthlyNumber(candidate, 'BL');
        if (n && n > maxNum) maxNum = n;
      } else if (candidate.startsWith('BL-')) {
        const suffix = candidate.slice(3);
        if (/^\d+$/.test(suffix)) {
          const n = Number.parseInt(suffix, 10);
          if (n > maxNum) maxNum = n;
        }
      }
    }
  }
  return maxNum + 1;
}

function setNextBlSeq(seq: number): number {
  const clean = Math.max(1, Math.floor(Number(seq) || 1));
  db.prepare(
    "INSERT INTO shop_settings (key, value) VALUES ('next_bl_seq', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(String(clean));
  return clean;
}

function formatBlNumber(seq: number, dateStr?: string): string {
  return `BL${getYYMM(dateStr)}${String(Math.max(1, Math.floor(seq))).padStart(4, '0')}`;
}

function parseBlSequenceInput(raw: string | number | undefined): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1) {
    return Math.floor(raw);
  }
  if (typeof raw === 'string') {
    return extractSeqFromMonthlyNumber(raw, 'BL');
  }
  return null;
}

function allocateNextBlNumber(
  preferredBlOrSeq?: string | number,
  dateStr?: string
): { blNumber: string; nextSeq: number } {
  const startSeq = parseBlSequenceInput(preferredBlOrSeq) ?? getNextBlSeq(dateStr);
  let candidateSeq = startSeq;
  while (true) {
    const candidate = formatBlNumber(candidateSeq, dateStr);
    const conflict = db
      .prepare('SELECT id FROM sales_invoices WHERE invoice_number = ? OR bl_number = ?')
      .get(candidate, candidate) as { id: string } | undefined;
    if (!conflict) {
      setNextBlSeq(candidateSeq + 1);
      return { blNumber: candidate, nextSeq: candidateSeq + 1 };
    }
    candidateSeq += 1;
  }
}

function generateNextBcNumber(dateStr?: string): string {
  const rows = db.prepare('SELECT bc_number FROM purchase_orders').all() as Array<{ bc_number: string }>;
  return generateMonthlyDocNumber('BC', rows.map((r) => r.bc_number), dateStr);
}

function generateNextBeNumber(dateStr?: string): string {
  const rows = db.prepare('SELECT be_number FROM entry_slips').all() as Array<{ be_number: string }>;
  return generateMonthlyDocNumber('BE', rows.map((r) => r.be_number), dateStr);
}

function generateNextBsNumber(dateStr?: string): string {
  const rows = db.prepare('SELECT bs_number FROM exit_slips').all() as Array<{ bs_number: string }>;
  return generateMonthlyDocNumber('BS', rows.map((r) => r.bs_number), dateStr);
}

function generateNextBcssNumber(dateStr?: string): string {
  const rows = db.prepare('SELECT bcss_number FROM cash_vouchers').all() as Array<{ bcss_number: string }>;
  return generateMonthlyDocNumber('BCSS', rows.map((r) => r.bcss_number), dateStr);
}

function generateNextBcrtNumber(dateStr?: string): string {
  const rows = db.prepare('SELECT bcrt_number FROM credit_slips').all() as Array<{ bcrt_number: string }>;
  return generateMonthlyDocNumber('BCRT', rows.map((r) => r.bcrt_number), dateStr);
}

function generateNextQuoteNumber(dateStr?: string): string {
  const rows = db.prepare('SELECT quote_number FROM sales_quotes').all() as Array<{ quote_number: string }>;
  return generateMonthlyDocNumber('D', rows.map((r) => r.quote_number), dateStr);
}

function generateNextReturnNumber(
  returnType: 'retour' | 'retour_credit' | 'avoir',
  dateStr?: string
): string {
  const prefix = returnType === 'retour_credit' ? 'BRC' : returnType === 'avoir' ? 'BAV' : 'BR';
  const rows = db
    .prepare('SELECT return_number FROM return_slips WHERE return_type = ?')
    .all(returnType) as Array<{ return_number: string }>;
  return generateMonthlyDocNumber(prefix, rows.map((r) => r.return_number), dateStr);
}

function generateNextShipmentNumber(dateStr?: string): string {
  const rows = db
    .prepare('SELECT shipment_number FROM shipments')
    .all() as Array<{ shipment_number: string }>;
  return generateMonthlyDocNumber('EXP', rows.map((r) => r.shipment_number), dateStr);
}

function generateNextWarehouseCode(): string {
  const rows = db.prepare("SELECT code FROM warehouses WHERE code LIKE 'WH%'").all() as Array<{ code: string }>;
  let maxNum = 0;
  for (const row of rows) {
    const suffix = row.code.slice(2);
    if (/^\d+$/.test(suffix)) {
      const parsed = Number.parseInt(suffix, 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `WH${String(maxNum + 1).padStart(4, '0')}`;
}

function generateNextSupplierCode(): string {
  const rows = db.prepare("SELECT code FROM suppliers WHERE code LIKE 'FR%'").all() as Array<{ code: string }>;
  let maxNum = 0;
  for (const row of rows) {
    const suffix = row.code.slice(2);
    if (/^\d+$/.test(suffix)) {
      const parsed = Number.parseInt(suffix, 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `FR${String(maxNum + 1).padStart(4, '0')}`;
}

function generateNextAdjustmentRef(): string {
  const rows = db
    .prepare("SELECT reference_number FROM inventory_adjustments WHERE reference_number LIKE 'ADJ-%'")
    .all() as Array<{ reference_number: string }>;
  let maxNum = 0;
  for (const row of rows) {
    const suffix = row.reference_number.slice(4);
    if (/^\d+$/.test(suffix)) {
      const parsed = Number.parseInt(suffix, 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `ADJ-${String(maxNum + 1).padStart(4, '0')}`;
}

function mapWarehouseRow(row: WarehouseRow) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    location: row.location || '',
    address: row.address || '',
    phone: row.phone || '',
    managerName: row.manager_name || '',
    notes: row.notes || '',
    isDefault: Boolean(row.is_default),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapSuppliersWithPurchases(rows: SupplierRow[]) {
  const purchaseStmt = db.prepare(
    'SELECT * FROM supplier_purchases WHERE supplier_id = ? ORDER BY purchase_date DESC, created_at DESC'
  );
  const galleryStmt = db.prepare(
    'SELECT * FROM supplier_gallery WHERE supplier_id = ? ORDER BY created_at DESC'
  );
  const instStmt = db.prepare(
    'SELECT * FROM payment_instruments WHERE source_id = ? ORDER BY created_at ASC'
  );
  return rows.map((row) => {
    const purchases = (purchaseStmt.all(row.id) as SupplierPurchaseRow[]).map((p) => {
      const linkedInsts = (instStmt.all(p.id) as PaymentInstrumentRow[]).map((inst) => ({
        instrumentType: (['check', 'bill_of_exchange', 'card'].includes(inst.instrument_type)
          ? inst.instrument_type
          : 'check') as 'check' | 'bill_of_exchange' | 'card',
        holderName: inst.holder_name || '',
        customerPhone: inst.supplier_phone || inst.customer_phone || '',
        bankName: inst.bank_name || '',
        instrumentNumber: inst.instrument_number || '',
        amount: Number(inst.amount) || 0,
        blNumber: inst.bl_number || '',
        receiptDate: inst.receipt_date || '',
        dueDate: inst.due_date || '',
        status: (['pending', 'deposited', 'collected', 'bounced', 'cancelled'].includes(inst.status)
          ? inst.status
          : 'pending') as 'pending' | 'deposited' | 'collected' | 'bounced' | 'cancelled',
        notes: inst.notes || '',
      }));
      return {
        id: p.id,
        supplierId: p.supplier_id,
        productId: p.product_id || '',
        productCode: p.product_code,
        productName: p.product_name,
        category: p.category || '',
        warehouseId: p.warehouse_id || '',
        warehouseName: p.warehouse_name || '',
        quantity: p.quantity,
        unitCost: p.unit_cost,
        totalCost: p.total_cost,
        purchaseDate: p.purchase_date,
        paymentMethod: p.payment_method || 'cash',
        paymentBreakdown: parsePaymentBreakdownJson(p.payment_breakdown_json),
        paymentDetails: parsePaymentDetailsJson(p.payment_details_json, p.payment_method),
        ...(linkedInsts.length > 0 ? { paymentInstruments: linkedInsts } : {}),
        notes: p.notes || '',
        createdAt: p.created_at,
        createdByUserId: p.created_by_user_id || '',
        createdByUserName: p.created_by_user_name || '',
        branchId: p.branch_id || '',
        branchName: p.branch_name || '',
      };
    });
    const gallery = (galleryStmt.all(row.id) as SupplierGalleryRow[]).map((g) => ({
      id: g.id,
      supplierId: g.supplier_id,
      title: g.title || '',
      source: g.source || 'upload',
      sourceUrl: g.source_url || '',
      imageData: g.image_data,
      createdAt: g.created_at,
    }));
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      phone: row.phone || '',
      address: row.address || '',
      city: row.city || '',
      category: row.category || 'artisan',
      notes: row.notes || '',
      facebookUrl: row.facebook_url || '',
      instagramUrl: row.instagram_url || '',
      websiteUrl: row.website_url || '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      purchases,
      gallery,
    };
  });
}

function getSupplierSummary() {
  const suppliersCount = (db.prepare('SELECT COUNT(*) as cnt FROM suppliers').get() as { cnt: number }).cnt;
  const stats = db
    .prepare(
      'SELECT COUNT(*) as totalPurchases, COALESCE(SUM(total_cost), 0) as totalSpent FROM supplier_purchases'
    )
    .get() as { totalPurchases: number; totalSpent: number };
  return {
    totalSuppliers: suppliersCount,
    totalPurchases: Number(stats.totalPurchases) || 0,
    totalSpentMad: Number(stats.totalSpent) || 0,
  };
}

function mapAdjustmentRow(row: InventoryAdjustmentRow) {
  return {
    id: row.id,
    referenceNumber: row.reference_number,
    adjustmentType: row.adjustment_type || 'deduction',
    warehouseId: row.warehouse_id || '',
    warehouseName: row.warehouse_name || '',
    targetWarehouseId: row.target_warehouse_id || '',
    targetWarehouseName: row.target_warehouse_name || '',
    productId: row.product_id,
    productCode: row.product_code || '',
    productName: row.product_name,
    category: row.category || '',
    color: row.color || '',
    supplierId: row.supplier_id || '',
    supplierName: row.supplier_name || '',
    quantityBefore: Number(row.quantity_before) || 0,
    quantityDelta: Number(row.quantity_delta) || 0,
    quantityAfter: Number(row.quantity_after) || 0,
    unitCost: Number(row.unit_cost) || 0,
    totalValue: Number(row.total_value) || 0,
    reason: row.reason || '',
    notes: row.notes || '',
    adjustmentDate: row.adjustment_date,
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function parseInvoiceItemsJson(row: SalesInvoiceRow): SalesInvoiceItem[] {
  if (row.items_json && row.items_json.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(row.items_json) as SalesInvoiceItem[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // fallback below
    }
  }
  return [
    {
      productId: row.product_id,
      productCode: row.product_code,
      productName: row.product_name,
      category: row.category || '',
      warehouseId: row.warehouse_id || '',
      warehouseName: row.warehouse_name || '',
      quantity: Number(row.quantity) || 1,
      unitPrice: Number(row.unit_price) || 0,
      totalPrice: Number(row.total_price) || 0,
      purchasePrice: Number(row.purchase_price) || 0,
    },
  ];
}

const SERVER_CASH_AGENCY_METHODS = new Set([
  'transfer',
  'wafacash',
  'cashplus',
  'chaabicash',
  'baridcash',
  'damancash',
]);

function sanitizeServerPaymentDetails(
  raw: unknown,
  fallbackMethod?: string
): {
  method: string;
  name: string;
  address: string;
  phone: string;
  depositNumber: string;
} | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const method =
    typeof obj.method === 'string' && SERVER_CASH_AGENCY_METHODS.has(obj.method.trim())
      ? obj.method.trim()
      : fallbackMethod && SERVER_CASH_AGENCY_METHODS.has(fallbackMethod)
        ? fallbackMethod
        : '';
  if (!method) return undefined;
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 160) : '';
  const address = typeof obj.address === 'string' ? obj.address.trim().slice(0, 260) : '';
  const phone = typeof obj.phone === 'string' ? obj.phone.trim().slice(0, 60) : '';
  const depositNumber =
    typeof obj.depositNumber === 'string' ? obj.depositNumber.trim().slice(0, 120) : '';
  if (!name && !address && !phone && !depositNumber) return undefined;
  return { method, name, address, phone, depositNumber };
}

function parsePaymentDetailsJson(rawJson: string | undefined, fallbackMethod?: string) {
  if (!rawJson || !rawJson.trim().startsWith('{')) return undefined;
  try {
    return sanitizeServerPaymentDetails(JSON.parse(rawJson), fallbackMethod);
  } catch {
    return undefined;
  }
}

const VALID_SERVER_CARD_STATUSES = new Set(['accepted', 'declined', 'pending', 'cancelled']);
const VALID_SERVER_CARD_BRANDS = new Set([
  'visa',
  'mastercard',
  'cb',
  'amex',
  'maestro',
  'discover',
  'diners',
  'unionpay',
  'other',
]);
const VALID_SERVER_TPE_PROVIDERS = new Set([
  'manual_tpe',
  'stripe_terminal',
  'sumup_cloud',
  'square_terminal',
  'concert_serial',
  'concert_local',
]);

function normalizeServerCardBrand(raw: unknown): string {
  const s = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (!s) return 'other';
  if (s.includes('visa')) return 'visa';
  if (s.includes('mastercard') || s === 'mc' || s.includes('eurocard')) return 'mastercard';
  if (s === 'cb' || s.includes('cartesbancaires') || s.includes('cartebancaire')) return 'cb';
  if (s.includes('amex') || s.includes('americanexpress')) return 'amex';
  if (s.includes('maestro')) return 'maestro';
  if (s.includes('discover')) return 'discover';
  if (s.includes('diners')) return 'diners';
  if (s.includes('unionpay')) return 'unionpay';
  if (VALID_SERVER_CARD_BRANDS.has(s)) return s;
  return 'other';
}

function formatServerMaskedLast4(raw: unknown): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 4) return '';
  return `**** ${digits.slice(-4)}`;
}

function sanitizeServerCardDetails(raw: unknown): {
  status: string;
  authorizationCode: string;
  transactionReference: string;
  cardBrand: string;
  cardBrandLabel?: string;
  maskedPanLast4: string;
  terminalId?: string;
  provider?: string;
  aid?: string;
  capturedAt?: string;
} | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const statusRaw = typeof obj.status === 'string' ? obj.status.trim().toLowerCase() : 'accepted';
  const status = VALID_SERVER_CARD_STATUSES.has(statusRaw) ? statusRaw : 'accepted';
  const authorizationCode =
    typeof obj.authorizationCode === 'string'
      ? obj.authorizationCode.trim().toUpperCase().slice(0, 64)
      : '';
  const transactionReference =
    typeof obj.transactionReference === 'string'
      ? obj.transactionReference.trim().slice(0, 120)
      : '';
  const cardBrand = normalizeServerCardBrand(obj.cardBrand || obj.cardBrandLabel);
  const cardBrandLabel =
    typeof obj.cardBrandLabel === 'string' ? obj.cardBrandLabel.trim().slice(0, 40) : '';
  const maskedPanLast4 = formatServerMaskedLast4(obj.maskedPanLast4);
  const terminalId =
    typeof obj.terminalId === 'string' ? obj.terminalId.trim().slice(0, 64) : '';
  const providerRaw = typeof obj.provider === 'string' ? obj.provider.trim() : '';
  const provider = VALID_SERVER_TPE_PROVIDERS.has(providerRaw) ? providerRaw : '';
  const aid = typeof obj.aid === 'string' ? obj.aid.trim().toUpperCase().slice(0, 32) : '';
  const capturedAt =
    typeof obj.capturedAt === 'string' ? obj.capturedAt.trim().slice(0, 40) : '';

  if (!authorizationCode && !transactionReference && !maskedPanLast4) return undefined;
  return {
    status,
    authorizationCode,
    transactionReference,
    cardBrand,
    ...(cardBrandLabel ? { cardBrandLabel } : {}),
    maskedPanLast4,
    ...(terminalId ? { terminalId } : {}),
    ...(provider ? { provider } : {}),
    ...(aid ? { aid } : {}),
    ...(capturedAt ? { capturedAt } : {}),
  };
}

function parseCardDetailsJson(rawJson: string | undefined) {
  if (!rawJson || !rawJson.trim().startsWith('{')) return undefined;
  try {
    return sanitizeServerCardDetails(JSON.parse(rawJson));
  } catch {
    return undefined;
  }
}

function parsePaymentBreakdownJson(rawJson: string | undefined): Array<{
  method: string;
  amount: number;
  transferDetails?: ReturnType<typeof sanitizeServerPaymentDetails>;
  cardDetails?: ReturnType<typeof sanitizeServerCardDetails>;
}> {
  if (!rawJson || !rawJson.trim().startsWith('[')) return [];
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.method === 'string' && Number.isFinite(Number(x.amount)))
      .map((x) => {
        const method = String(x.method);
        const transferDetails = sanitizeServerPaymentDetails(x.transferDetails, method);
        const cardDetails = method === 'card' ? sanitizeServerCardDetails(x.cardDetails) : undefined;
        return {
          method,
          amount: Math.round(Number(x.amount) * 100) / 100,
          ...(transferDetails ? { transferDetails } : {}),
          ...(cardDetails ? { cardDetails } : {}),
        };
      });
  } catch {
    return [];
  }
}

function parseStringArrayJson(rawJson: string | undefined): string[] {
  if (!rawJson || !rawJson.trim().startsWith('[')) return [];
  try {
    const parsed = JSON.parse(rawJson);
    return Array.isArray(parsed) ? parsed.map((x) => String(x)) : [];
  } catch {
    return [];
  }
}

function safeParseJsonArray<T>(rawJson: string | undefined): T[] {
  if (!rawJson || !rawJson.trim().startsWith('[')) return [];
  try {
    const parsed = JSON.parse(rawJson);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function mapSalesInvoiceRow(row: SalesInvoiceRow) {
  const items = parseInvoiceItemsJson(row);
  const documentType = 'bl' as const;
  const blNumber = row.bl_number || row.invoice_number;
  let customerAddress = row.customer_address || '';
  if (!customerAddress && row.customer_id) {
    const cust = db
      .prepare('SELECT address, city FROM customers WHERE id = ?')
      .get(row.customer_id) as { address?: string; city?: string } | undefined;
    if (cust) {
      customerAddress = [cust.address, cust.city].filter(Boolean).join(', ');
    }
  }
  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    documentType,
    blNumber,
    productId: row.product_id,
    productCode: row.product_code,
    productName: row.product_name,
    category: row.category || '',
    warehouseId: row.warehouse_id || '',
    warehouseName: row.warehouse_name || '',
    items,
    customerId: row.customer_id || '',
    customerName: row.customer_name || '',
    customerAddress,
    customerPhone: row.customer_phone || '',
    quantity: row.quantity,
    unitPrice: row.unit_price,
    totalPrice: row.total_price,
    purchasePrice: row.purchase_price,
    paymentMethod: row.payment_method || 'cash',
    paymentBreakdown: parsePaymentBreakdownJson(row.payment_breakdown_json),
    paymentDetails: parsePaymentDetailsJson(row.payment_details_json, row.payment_method),
    cardDetails: parseCardDetailsJson(row.card_details_json),
    convertedCreditSlipIds: parseStringArrayJson(row.converted_credit_slip_ids_json),
    saleDate: row.sale_date,
    notes: row.notes || '',
    printCount: Number(row.print_count) || 0,
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function mapPurchaseOrderRow(row: PurchaseOrderRow) {
  return {
    id: row.id,
    bcNumber: row.bc_number,
    orderDate: row.order_date,
    supplierId: row.supplier_id || '',
    supplierName: row.supplier_name || '',
    devisNumber: row.devis_number || '',
    shippedTo: row.shipped_to || '',
    paymentMethod: row.payment_method || 'cash',
    items: safeParseJsonArray(row.items_json),
    totalHt: Number(row.total_ht) || 0,
    tvaRate: Number(row.tva_rate) || 20,
    tvaAmount: Number(row.tva_amount) || 0,
    taxExtra: Number(row.tax_extra) || 0,
    shippingHandling: Number(row.shipping_handling) || 0,
    otherAmount: Number(row.other_amount) || 0,
    totalTtc: Number(row.total_ttc) || 0,
    notes: row.notes || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function mapEntrySlipRow(row: EntrySlipRow) {
  return {
    id: row.id,
    beNumber: row.be_number,
    entryDate: row.entry_date,
    supplierId: row.supplier_id || '',
    supplierName: row.supplier_name || '',
    devisNumber: row.devis_number || '',
    bcNumber: row.bc_number || '',
    warehouseId: row.warehouse_id || '',
    warehouseName: row.warehouse_name || '',
    productId: row.product_id || '',
    productCode: row.product_code || '',
    productName: row.product_name || '',
    quantity: Number(row.quantity) || 1,
    unitCost: Number(row.unit_cost) || 0,
    totalCost: Number(row.total_cost) || 0,
    notes: row.notes || '',
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function mapExitSlipRow(row: ExitSlipRow) {
  return {
    id: row.id,
    bsNumber: row.bs_number,
    exitDate: row.exit_date,
    bcNumber: row.bc_number || '',
    sourceWarehouseId: row.source_warehouse_id || '',
    sourceWarehouseName: row.source_warehouse_name || '',
    targetWarehouseId: row.target_warehouse_id || '',
    targetWarehouseName: row.target_warehouse_name || '',
    clientLabel: row.client_label || '',
    items: safeParseJsonArray(row.items_json),
    notes: row.notes || '',
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function mapCashVoucherRow(row: CashVoucherRow) {
  return {
    id: row.id,
    bcssNumber: row.bcss_number,
    voucherDate: row.voucher_date,
    direction: row.direction === 'in' ? 'in' : 'out',
    category: row.category || 'other',
    items: safeParseJsonArray(row.items_json),
    totalAmount: Number(row.total_amount) || 0,
    notes: row.notes || '',
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function mapCreditSlipRow(row: CreditSlipRow) {
  return {
    id: row.id,
    bcrtNumber: row.bcrt_number,
    slipDate: row.slip_date,
    clientOrderNumber: row.client_order_number || '',
    customerId: row.customer_id || '',
    customerName: row.customer_name || '',
    customerAddress: row.customer_address || '',
    customerPhone: row.customer_phone || '',
    items: safeParseJsonArray(row.items_json),
    totalAmount: Number(row.total_amount) || 0,
    returnedAmount: Number(row.returned_amount) || 0,
    convertedInvoiceId: row.converted_invoice_id || '',
    convertedInvoiceNumber: row.converted_invoice_number || '',
    notes: row.notes || '',
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function mapSalesQuoteRow(row: SalesQuoteRow) {
  return {
    id: row.id,
    quoteNumber: row.quote_number,
    quoteDate: row.quote_date,
    customerId: row.customer_id || '',
    customerName: row.customer_name || '',
    customerAddress: row.customer_address || '',
    customerPhone: row.customer_phone || '',
    items: safeParseJsonArray(row.items_json),
    totalPrice: Number(row.total_price) || 0,
    notes: row.notes || '',
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function mapReturnSlipRow(row: ReturnSlipRow) {
  const returnType =
    row.return_type === 'retour_credit' || row.return_type === 'avoir'
      ? row.return_type
      : 'retour';
  return {
    id: row.id,
    returnNumber: row.return_number,
    returnType,
    returnDate: row.return_date,
    sourceDocumentId: row.source_document_id || '',
    sourceDocumentNumber: row.source_document_number || '',
    customerId: row.customer_id || '',
    customerName: row.customer_name || '',
    customerAddress: row.customer_address || '',
    customerPhone: row.customer_phone || '',
    items: safeParseJsonArray(row.items_json),
    totalAmount: Number(row.total_amount) || 0,
    notes: row.notes || '',
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

const VALID_SHIPPING_CARRIERS = new Set<ShippingCarrier>([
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

const VALID_SHIPPING_STATUSES = new Set<ShippingStatus>(['preparing', 'shipped', 'delivered']);

function mapShipmentRow(row: ShipmentRow): Shipment {
  const carrier: ShippingCarrier = VALID_SHIPPING_CARRIERS.has(row.carrier as ShippingCarrier)
    ? (row.carrier as ShippingCarrier)
    : 'other';
  const status: ShippingStatus = VALID_SHIPPING_STATUSES.has(row.status as ShippingStatus)
    ? (row.status as ShippingStatus)
    : 'preparing';
  const linkType: ShippingLinkType = row.link_type === 'product' ? 'product' : 'bl';
  const rawItems = safeParseJsonArray<Record<string, unknown>>(row.items_json);
  const items: ShipmentItem[] = rawItems.map((it) => ({
    productId: typeof it?.productId === 'string' ? it.productId : '',
    productCode: typeof it?.productCode === 'string' ? it.productCode : '',
    productName: typeof it?.productName === 'string' ? it.productName : '',
    quantity: Math.max(1, Math.floor(Number(it?.quantity) || 1)),
  }));
  return {
    id: row.id,
    shipmentNumber: row.shipment_number,
    shippingDate: row.shipping_date,
    carrier,
    carrierName: row.carrier_name || '',
    trackingNumber: row.tracking_number || '',
    status,
    linkType,
    invoiceId: row.invoice_id || '',
    blNumber: row.bl_number || '',
    customerId: row.customer_id || '',
    recipientName: row.recipient_name || '',
    recipientAddress: row.recipient_address || '',
    recipientPhone: row.recipient_phone || '',
    items,
    includeProductQr: row.include_product_qr !== 0,
    notes: row.notes || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function mapPaymentInstrumentRow(row: PaymentInstrumentRow) {
  const direction = row.direction === 'outgoing' ? 'outgoing' : 'incoming';
  const partyRole = row.party_role === 'administration' ? 'administration' : 'client';
  const validSourceTypes = new Set([
    'sale',
    'customer_purchase',
    'customer_credit',
    'supplier_purchase',
    'purchase_order',
    'manual',
  ]);
  const sourceType = (
    typeof row.source_type === 'string' && validSourceTypes.has(row.source_type)
      ? row.source_type
      : row.invoice_id
        ? 'sale'
        : 'manual'
  ) as
    | 'sale'
    | 'customer_purchase'
    | 'customer_credit'
    | 'supplier_purchase'
    | 'purchase_order'
    | 'manual';
  return {
    id: row.id,
    instrumentType: (['check', 'bill_of_exchange', 'card'].includes(row.instrument_type)
      ? row.instrument_type
      : 'check') as 'check' | 'bill_of_exchange' | 'card',
    direction: direction as 'incoming' | 'outgoing',
    partyRole: partyRole as 'client' | 'administration',
    sourceType,
    sourceId: row.source_id || row.invoice_id || '',
    invoiceId: row.invoice_id || '',
    invoiceNumber: row.invoice_number || '',
    blNumber: row.bl_number || '',
    customerId: row.customer_id || '',
    customerName: row.customer_name || '',
    customerPhone: row.customer_phone || '',
    supplierId: row.supplier_id || '',
    supplierName: row.supplier_name || '',
    supplierPhone: row.supplier_phone || '',
    holderName: row.holder_name || '',
    bankName: row.bank_name || '',
    instrumentNumber: row.instrument_number || '',
    amount: Number(row.amount) || 0,
    receiptDate: row.receipt_date || '',
    dueDate: row.due_date || '',
    status: (['pending', 'deposited', 'collected', 'bounced', 'cancelled'].includes(row.status)
      ? row.status
      : 'pending') as 'pending' | 'deposited' | 'collected' | 'bounced' | 'cancelled',
    notes: row.notes || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function computePaymentPortfolioSummary(
  instruments: ReturnType<typeof mapPaymentInstrumentRow>[]
) {
  const today = new Date().toISOString().slice(0, 10);
  const in7DaysDate = new Date();
  in7DaysDate.setDate(in7DaysDate.getDate() + 7);
  const in7Days = in7DaysDate.toISOString().slice(0, 10);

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
      if (inst.direction === 'outgoing') {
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
      if (due <= in7Days) {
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

function deleteLinkedPaymentInstrumentsBySource(sourceId: string, invoiceId?: string): string[] {
  const existing = invoiceId
    ? (db
        .prepare('SELECT id FROM payment_instruments WHERE source_id = ? OR invoice_id = ?')
        .all(sourceId, invoiceId) as Array<{ id: string }>)
    : (db
        .prepare('SELECT id FROM payment_instruments WHERE source_id = ?')
        .all(sourceId) as Array<{ id: string }>);
  if (existing.length === 0) return [];
  if (invoiceId) {
    db.prepare('DELETE FROM payment_instruments WHERE source_id = ? OR invoice_id = ?').run(
      sourceId,
      invoiceId
    );
  } else {
    db.prepare('DELETE FROM payment_instruments WHERE source_id = ?').run(sourceId);
  }
  return existing.map((r) => r.id);
}

function syncAutoPaymentInstrumentsForSource(opts: {
  sourceType: 'sale' | 'customer_purchase' | 'customer_credit' | 'supplier_purchase';
  sourceId: string;
  direction: 'incoming' | 'outgoing';
  partyRole: 'client' | 'administration';
  invoiceId?: string;
  invoiceNumber?: string;
  blNumber?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  supplierId?: string;
  supplierName?: string;
  supplierPhone?: string;
  paymentMethod: string;
  totalAmount: number;
  paymentBreakdown?: Array<{ method?: string; amount?: number }>;
  providedInstruments?: Array<{
    instrumentType?: string;
    holderName?: string;
    customerPhone?: string;
    bankName?: string;
    instrumentNumber?: string;
    amount?: number;
    blNumber?: string;
    receiptDate?: string;
    dueDate?: string;
    status?: string;
    notes?: string;
  }>;
  defaultDate: string;
  defaultReference?: string;
  defaultNotes?: string;
  now?: string;
}): { deletedIds: string[]; createdIds: string[] } {
  const now = opts.now || new Date().toISOString();
  const prevRows = (opts.invoiceId
    ? db
        .prepare('SELECT * FROM payment_instruments WHERE source_id = ? OR invoice_id = ?')
        .all(opts.sourceId, opts.invoiceId)
    : db
        .prepare('SELECT * FROM payment_instruments WHERE source_id = ?')
        .all(opts.sourceId)) as PaymentInstrumentRow[];

  const deletedIds = deleteLinkedPaymentInstrumentsBySource(opts.sourceId, opts.invoiceId);
  const createdIds: string[] = [];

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

  if (targetAmounts.size === 0) {
    return { deletedIds, createdIds };
  }

  const providedList = Array.isArray(opts.providedInstruments) ? opts.providedInstruments : [];
  const defaultAdminHolder = getShopSetting('store_name').trim() || 'Administration';
  const defaultHolder =
    opts.partyRole === 'administration'
      ? defaultAdminHolder
      : (opts.customerName || '').trim() || 'Client';
  const defaultPhone =
    opts.partyRole === 'administration'
      ? (opts.supplierPhone || '').trim()
      : (opts.customerPhone || '').trim();
  const validStatuses = new Set(['pending', 'deposited', 'collected', 'bounced', 'cancelled']);

  const insertStmt = db.prepare(
    `INSERT INTO payment_instruments (
      id, instrument_type, direction, party_role, source_type, source_id,
      invoice_id, invoice_number, bl_number,
      customer_id, customer_name, customer_phone,
      supplier_id, supplier_name, supplier_phone,
      holder_name, bank_name, instrument_number, amount,
      receipt_date, due_date, status, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  for (const [instType, expectedAmount] of targetAmounts.entries()) {
    const matchingProvided = providedList.filter((item) => item?.instrumentType === instType);
    const itemsToInsert =
      matchingProvided.length > 0
        ? matchingProvided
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

    itemsToInsert.forEach((rawItem, idx) => {
      const prevSameType = prevRows.find((r) => r.instrument_type === instType);
      const id = crypto.randomUUID();
      const rawAmt = Number(rawItem?.amount);
      const finalAmount =
        Number.isFinite(rawAmt) && rawAmt > 0 ? Math.round(rawAmt * 100) / 100 : perFallbackAmt;
      const receiptDate =
        typeof rawItem?.receiptDate === 'string' && rawItem.receiptDate.trim()
          ? rawItem.receiptDate.trim().slice(0, 30)
          : opts.defaultDate;
      const dueDate =
        typeof rawItem?.dueDate === 'string' && rawItem.dueDate.trim()
          ? rawItem.dueDate.trim().slice(0, 30)
          : receiptDate;
      const requestedStatus =
        typeof rawItem?.status === 'string' && validStatuses.has(rawItem.status)
          ? rawItem.status
          : prevSameType && idx === 0 && validStatuses.has(prevSameType.status)
            ? prevSameType.status
            : 'pending';
      const holderName =
        typeof rawItem?.holderName === 'string' && rawItem.holderName.trim()
          ? rawItem.holderName.trim().slice(0, 160)
          : defaultHolder;
      const phone =
        typeof rawItem?.customerPhone === 'string' && rawItem.customerPhone.trim()
          ? rawItem.customerPhone.trim().slice(0, 60)
          : defaultPhone;
      const bankName =
        typeof rawItem?.bankName === 'string' ? rawItem.bankName.trim().slice(0, 120) : '';
      const instrumentNumber =
        typeof rawItem?.instrumentNumber === 'string' && rawItem.instrumentNumber.trim()
          ? rawItem.instrumentNumber.trim().slice(0, 120)
          : (opts.blNumber || opts.defaultReference || '').slice(0, 120);
      const blNumber =
        typeof rawItem?.blNumber === 'string' && rawItem.blNumber.trim()
          ? rawItem.blNumber.trim().slice(0, 80)
          : (opts.blNumber || opts.defaultReference || '').slice(0, 80);
      const notes =
        typeof rawItem?.notes === 'string' && rawItem.notes.trim()
          ? rawItem.notes.trim().slice(0, 500)
          : (opts.defaultNotes || '').slice(0, 500);

      insertStmt.run(
        id,
        instType,
        opts.direction,
        opts.partyRole,
        opts.sourceType,
        opts.sourceId,
        opts.invoiceId || '',
        opts.invoiceNumber || '',
        blNumber,
        opts.customerId || '',
        opts.customerName || '',
        opts.partyRole === 'client' ? phone : opts.customerPhone || '',
        opts.supplierId || '',
        opts.supplierName || '',
        opts.partyRole === 'administration' ? phone : opts.supplierPhone || '',
        holderName,
        bankName,
        instrumentNumber,
        finalAmount,
        receiptDate,
        dueDate,
        requestedStatus,
        notes,
        now,
        now
      );
      stampAudit('payment_instruments', id);
      createdIds.push(id);
    });
  }

  return { deletedIds, createdIds };
}

function computePosSalesSummary(invoices: ReturnType<typeof mapSalesInvoiceRow>[]) {
  const today = new Date().toISOString().slice(0, 10);
  const totalRevenueMad = invoices.reduce((sum, inv) => sum + (Number(inv.totalPrice) || 0), 0);
  const totalCostMad = invoices.reduce((sum, inv) => {
    if (Array.isArray(inv.items) && inv.items.length > 0) {
      return (
        sum +
        inv.items.reduce(
          (s, item) => s + (Number(item.purchasePrice) || 0) * (Number(item.quantity) || 1),
          0
        )
      );
    }
    return sum + (Number(inv.purchasePrice) || 0) * (Number(inv.quantity) || 1);
  }, 0);
  const totalUnitsSold = invoices.reduce((sum, inv) => sum + (Number(inv.quantity) || 0), 0);
  const totalFormalInvoices = 0;
  const totalBlCount = invoices.length;
  const todayBlCount = invoices.filter(
    (inv) => (inv.saleDate || '').slice(0, 10) === today
  ).length;
  return {
    totalInvoices: invoices.length,
    totalFormalInvoices,
    totalBlCount,
    todayBlCount,
    totalUnitsSold,
    totalRevenueMad,
    totalProfitMad: totalRevenueMad - totalCostMad,
    nextBlSeq: getNextBlSeq(),
  };
}

function mapProductHistoryRow(row: ProductHistoryRow) {
  return {
    id: row.id,
    productId: row.product_id,
    eventType: row.event_type,
    summary: row.summary,
    details: row.details || '',
    quantityDelta: row.quantity_delta,
    quantityAfter: row.quantity_after,
    createdAt: row.created_at,
    createdByUserId: row.created_by_user_id || '',
    createdByUserName: row.created_by_user_name || '',
    branchId: row.branch_id || '',
    branchName: row.branch_name || '',
  };
}

function mapProductsWithPhotos(rows: ProductRow[]) {
  const photosStmt = db.prepare(
    'SELECT * FROM product_photos WHERE product_id = ? ORDER BY sort_order ASC, created_at ASC'
  );
  return rows.map((row) => {
    const photos = (photosStmt.all(row.id) as PhotoRow[]).map((p) => ({
      id: p.id,
      productId: p.product_id,
      photoCode: p.photo_code,
      imageData: p.image_data,
      sortOrder: p.sort_order,
      createdAt: p.created_at,
    }));
    return {
      id: row.id,
      code: row.code,
      qrToken: row.qr_token || `GA-QR-${row.code}`,
      name: row.name,
      nameFr: row.name_fr || '',
      nameEn: row.name_en || '',
      nameEs: row.name_es || '',
      nameAr: row.name_ar || '',
      description: row.description,
      descriptionFr: row.description_fr || '',
      descriptionEn: row.description_en || '',
      descriptionEs: row.description_es || '',
      descriptionAr: row.description_ar || '',
      category: row.category || '',
      categoryFr: row.category_fr || '',
      categoryEn: row.category_en || '',
      categoryEs: row.category_es || '',
      categoryAr: row.category_ar || '',
      color: row.color || '',
      colorFr: row.color_fr || '',
      colorEn: row.color_en || '',
      colorEs: row.color_es || '',
      colorAr: row.color_ar || '',
      warehouseId: row.warehouse_id || '',
      warehouseName: row.warehouse_name || '',
      supplierId: row.supplier_id || '',
      supplier: row.supplier || '',
      lengthCm: row.length_cm,
      widthCm: row.width_cm,
      heightCm: row.height_cm,
      thicknessCm: row.thickness_cm,
      piecesCount: row.pieces_count,
      quantity: row.quantity,
      referencePrice: row.reference_price,
      expenses: row.expenses,
      sellingPrice: row.selling_price,
      addedDate: row.added_date,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      createdByUserId: row.created_by_user_id || '',
      createdByUserName: row.created_by_user_name || '',
      branchId: row.branch_id || '',
      branchName: row.branch_name || '',
      photos,
    };
  });
}

function resolveProductByQrInput(rawInput: string): ProductRow | undefined {
  let token = (rawInput || '').trim();
  if (!token) return undefined;

  try {
    if (/^https?:\/\//i.test(token)) {
      const parsed = new URL(token);
      let qrParam = parsed.searchParams.get('qr') || parsed.searchParams.get('code') || parsed.searchParams.get('product');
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
    // keep raw token
  }

  if (token.toUpperCase().startsWith('GA-QR:')) {
    token = token.slice(6).trim();
  }
  token = token.replace(/\/+$/, '');
  const strippedCode = token.toUpperCase().startsWith('GA-QR-') ? token.slice(6).trim() : token;

  const byId = db.prepare('SELECT * FROM products WHERE id = ?').get(token) as ProductRow | undefined;
  if (byId) return byId;

  const byQrToken = db
    .prepare('SELECT * FROM products WHERE qr_token = ? COLLATE NOCASE')
    .get(token) as ProductRow | undefined;
  if (byQrToken) return byQrToken;

  const byCode = db
    .prepare('SELECT * FROM products WHERE code = ? COLLATE NOCASE')
    .get(strippedCode) as ProductRow | undefined;
  if (byCode) return byCode;

  const byPhoto = db
    .prepare(
      `SELECT p.* FROM products p
       JOIN product_photos ph ON ph.product_id = p.id
       WHERE ph.photo_code = ? COLLATE NOCASE
       LIMIT 1`
    )
    .get(strippedCode) as ProductRow | undefined;
  return byPhoto;
}

function buildProductDigitalFile(row: ProductRow, options?: { publicOnly?: boolean }) {
  const rawProduct = mapProductsWithPhotos([row])[0];
  const lastSaleRow = db
    .prepare(
      `SELECT sale_date FROM sales_invoices
       WHERE product_id = ? OR items_json LIKE ?
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(row.id, `%${row.id}%`) as { sale_date?: string } | undefined;

  if (options?.publicOnly) {
    return {
      product: {
        ...rawProduct,
        supplierId: '',
        supplier: '',
        referencePrice: 0,
        expenses: 0,
      },
      invoices: [],
      history: [],
      salesStats: {
        totalUnitsSold: 0,
        totalRevenueMad: 0,
        totalInvoices: 0,
        lastSaleDate: lastSaleRow?.sale_date || '',
      },
    };
  }

  const allInvoiceRows = db
    .prepare('SELECT * FROM sales_invoices ORDER BY created_at DESC')
    .all() as SalesInvoiceRow[];
  const invoices = allInvoiceRows
    .map(mapSalesInvoiceRow)
    .filter(
      (inv) =>
        inv.productId === row.id ||
        (Array.isArray(inv.items) && inv.items.some((item) => item.productId === row.id))
    );
  const history = (
    db
      .prepare('SELECT * FROM product_history WHERE product_id = ? ORDER BY created_at DESC')
      .all(row.id) as ProductHistoryRow[]
  ).map(mapProductHistoryRow);

  let totalUnitsSold = 0;
  let totalRevenueMad = 0;
  for (const inv of invoices) {
    const matchedItems = (inv.items || []).filter((item) => item.productId === row.id);
    if (matchedItems.length > 0) {
      for (const item of matchedItems) {
        totalUnitsSold += Number(item.quantity) || 0;
        totalRevenueMad += Number(item.totalPrice) || 0;
      }
    } else if (inv.productId === row.id) {
      totalUnitsSold += Number(inv.quantity) || 0;
      totalRevenueMad += Number(inv.totalPrice) || 0;
    }
  }
  const lastSaleDate = invoices[0]?.saleDate || '';

  return {
    product: rawProduct,
    invoices,
    history,
    salesStats: {
      totalUnitsSold,
      totalRevenueMad,
      totalInvoices: invoices.length,
      lastSaleDate,
    },
  };
}

function getInventorySummary() {
  const allProducts = db.prepare('SELECT quantity, reference_price, expenses, selling_price FROM products').all() as Array<{
    quantity: number;
    reference_price: number;
    expenses: number;
    selling_price: number;
  }>;

  let activeReferences = 0;
  let totalUnits = 0;
  let totalSellingValue = 0;
  let totalReferenceCost = 0;

  for (const item of allProducts) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (qty > 0) activeReferences += 1;
    totalUnits += qty;
    totalSellingValue += qty * (Number(item.selling_price) || 0);
    totalReferenceCost += qty * ((Number(item.reference_price) || 0) + (Number(item.expenses) || 0));
  }

  return {
    totalReferences: activeReferences,
    totalUnits,
    totalSellingValue,
    totalReferenceCost,
  };
}

function toNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

function toInt(value: unknown, fallback = 1): number {
  const num = Math.floor(Number(value));
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

function generateNextCustomerCode(): string {
  const rows = db.prepare("SELECT code FROM customers WHERE code LIKE 'CL%'").all() as Array<{
    code: string;
  }>;
  let maxNum = 0;
  for (const row of rows) {
    const suffix = row.code.slice(2);
    if (/^\d+$/.test(suffix)) {
      const parsed = Number.parseInt(suffix, 10);
      if (parsed > maxNum) maxNum = parsed;
    }
  }
  return `CL${String(maxNum + 1).padStart(4, '0')}`;
}

function mapCustomersWithPurchases(rows: CustomerRow[]) {
  const purchaseStmt = db.prepare(
    'SELECT * FROM customer_purchases WHERE customer_id = ? ORDER BY purchase_date DESC, created_at DESC'
  );
  const galleryStmt = db.prepare(
    'SELECT * FROM customer_gallery WHERE customer_id = ? ORDER BY created_at DESC'
  );
  const creditTxStmt = db.prepare(
    'SELECT * FROM customer_credit_transactions WHERE customer_id = ? ORDER BY tx_date DESC, created_at DESC'
  );
  const instStmt = db.prepare(
    'SELECT * FROM payment_instruments WHERE source_id = ? ORDER BY created_at ASC'
  );
  return rows.map((row) => {
    const purchases = (purchaseStmt.all(row.id) as CustomerPurchaseRow[]).map((p) => {
      const linkedInsts = (instStmt.all(p.id) as PaymentInstrumentRow[]).map((inst) => ({
        instrumentType: (['check', 'bill_of_exchange', 'card'].includes(inst.instrument_type)
          ? inst.instrument_type
          : 'check') as 'check' | 'bill_of_exchange' | 'card',
        holderName: inst.holder_name || '',
        customerPhone: inst.customer_phone || '',
        bankName: inst.bank_name || '',
        instrumentNumber: inst.instrument_number || '',
        amount: Number(inst.amount) || 0,
        blNumber: inst.bl_number || '',
        receiptDate: inst.receipt_date || '',
        dueDate: inst.due_date || '',
        status: (['pending', 'deposited', 'collected', 'bounced', 'cancelled'].includes(inst.status)
          ? inst.status
          : 'pending') as 'pending' | 'deposited' | 'collected' | 'bounced' | 'cancelled',
        notes: inst.notes || '',
      }));
      return {
        id: p.id,
        customerId: p.customer_id,
        productId: p.product_id || '',
        productCode: p.product_code,
        productName: p.product_name,
        quantity: p.quantity,
        unitPrice: p.unit_price,
        totalPrice: p.total_price,
        creditAmount: Number(p.credit_amount) || 0,
        purchaseDate: p.purchase_date,
        paymentMethod: p.payment_method || 'cash',
        paymentDetails: parsePaymentDetailsJson(p.payment_details_json, p.payment_method),
        cardDetails: parseCardDetailsJson(p.card_details_json),
        ...(linkedInsts.length > 0 ? { paymentInstruments: linkedInsts } : {}),
        notes: p.notes || '',
        createdAt: p.created_at,
        createdByUserId: p.created_by_user_id || '',
        createdByUserName: p.created_by_user_name || '',
        branchId: p.branch_id || '',
        branchName: p.branch_name || '',
      };
    });
    const gallery = (galleryStmt.all(row.id) as CustomerGalleryRow[]).map((g) => ({
      id: g.id,
      customerId: g.customer_id,
      title: g.title || '',
      source: g.source || 'upload',
      sourceUrl: g.source_url || '',
      imageData: g.image_data,
      createdAt: g.created_at,
    }));
    const creditTransactions = (creditTxStmt.all(row.id) as CustomerCreditTransactionRow[]).map((tx) => ({
      id: tx.id,
      customerId: tx.customer_id,
      txType: tx.tx_type === 'repayment' ? 'repayment' : 'loan',
      amount: Number(tx.amount) || 0,
      txDate: tx.tx_date,
      paymentMethod: tx.payment_method || 'cash',
      reference: tx.reference || '',
      notes: tx.notes || '',
      createdAt: tx.created_at,
      createdByUserId: tx.created_by_user_id || '',
      createdByUserName: tx.created_by_user_name || '',
      branchId: tx.branch_id || '',
      branchName: tx.branch_name || '',
    }));
    const limitMad = Math.max(0, Number(row.credit_limit_mad) || 0);
    const thresholdPct = Number(row.credit_alert_threshold_pct);
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      phone: row.phone || '',
      address: row.address || '',
      city: row.city || '',
      category: row.category || 'regular',
      notes: row.notes || '',
      facebookUrl: row.facebook_url || '',
      instagramUrl: row.instagram_url || '',
      websiteUrl: row.website_url || '',
      creditEnabled: Boolean(row.credit_enabled) || limitMad > 0,
      creditLimitMad: limitMad,
      creditAlertThresholdPct:
        Number.isFinite(thresholdPct) && thresholdPct >= 50 && thresholdPct <= 99 ? thresholdPct : 80,
      creditConditions: row.credit_conditions || '',
      collateralCheckNumber: row.collateral_check_number || '',
      collateralBankName: row.collateral_bank_name || '',
      collateralHolderName: row.collateral_holder_name || '',
      collateralAmountMad: Math.max(0, Number(row.collateral_amount_mad) || 0),
      collateralIssueDate: row.collateral_issue_date || '',
      collateralDueDate: row.collateral_due_date || '',
      collateralNotes: row.collateral_notes || '',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      purchases,
      gallery,
      creditTransactions,
    };
  });
}

function isPrivateIpAddress(ip: string): boolean {
  const normalized = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized) return true;
  if (
    normalized === '::1' ||
    normalized === '::' ||
    normalized === '0:0:0:0:0:0:0:1' ||
    normalized === '0:0:0:0:0:0:0:0'
  ) {
    return true;
  }
  if (normalized.startsWith('::ffff:')) {
    return isPrivateIpAddress(normalized.slice(7));
  }
  if (normalized.startsWith('0:0:0:0:0:ffff:')) {
    return isPrivateIpAddress(normalized.slice('0:0:0:0:0:ffff:'.length));
  }
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map((n) => Number.parseInt(n, 10));
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb') ||
      normalized.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('INVALID_PROTOCOL');
  }
  if (parsed.username || parsed.password) {
    throw new Error('FORBIDDEN_CREDENTIALS');
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('FORBIDDEN_HOST');
  }
  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) throw new Error('FORBIDDEN_IP');
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateIpAddress(r.address))) {
    throw new Error('FORBIDDEN_IP');
  }
  return parsed;
}

function resolveCustomerSourceUrlServer(
  rawInput: string,
  source: 'facebook' | 'instagram' | 'website'
): string | null {
  const trimmed = (rawInput || '').trim();
  if (!trimmed || /^(javascript|data|vbscript|file):/i.test(trimmed)) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (source === 'instagram' && !trimmed.includes('/') && !trimmed.includes('.')) {
    const handle = trimmed.replace(/^@+/, '').replace(/\s+/g, '');
    return handle ? `https://www.instagram.com/${encodeURIComponent(handle)}/` : null;
  }
  if (source === 'facebook' && !trimmed.includes('/') && !trimmed.includes('.')) {
    const slug = trimmed.replace(/^@+/, '');
    if (!slug || slug.includes(' ')) return null;
    return `https://www.facebook.com/${encodeURIComponent(slug)}`;
  }
  return `https://${trimmed}`;
}

function isLoginWallUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    /instagram\.com\/accounts\/login|facebook\.com\/login|mbasic\.facebook\.com\/login|facebook\.com\/checkpoint|instagram\.com\/challenge/.test(
      lower
    )
  );
}

async function safeFetchWithPublicRedirects(
  targetUrl: string,
  headers: Record<string, string>,
  timeoutMs = 10000,
  options?: { stopOnLoginRedirect?: boolean }
): Promise<{ response: globalThis.Response; finalUrl: string; loginWallRedirected?: boolean }> {
  let currentUrl = targetUrl;
  for (let hop = 0; hop < 4; hop += 1) {
    const validated = await assertPublicHttpUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(validated.toString(), {
        method: 'GET',
        headers,
        redirect: 'manual',
        signal: controller.signal,
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) return { response, finalUrl: validated.toString() };
        const nextUrl = new URL(location, validated.toString()).toString();
        if (options?.stopOnLoginRedirect && isLoginWallUrl(nextUrl)) {
          return { response, finalUrl: targetUrl, loginWallRedirected: true };
        }
        currentUrl = nextUrl;
        continue;
      }
      if (options?.stopOnLoginRedirect && isLoginWallUrl(validated.toString())) {
        return { response, finalUrl: targetUrl, loginWallRedirected: true };
      }
      return { response, finalUrl: validated.toString() };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('TOO_MANY_REDIRECTS');
}

async function fetchRemoteImageAsDataUrl(
  imageUrl: string,
  referer?: string,
  minBytes = 256
): Promise<{ dataUrl: string; mimeType: string } | null> {
  try {
    const headers: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      Accept: 'image/avif,image/webp,image/apng,image/png,image/jpeg,image/*,*/*;q=0.8',
    };
    if (referer) headers.Referer = referer;
    const { response } = await safeFetchWithPublicRedirects(imageUrl, headers, 8000);
    if (!response.ok) return null;

    const rawCt = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!rawCt.startsWith('image/')) return null;
    if (rawCt === 'image/svg+xml') return null;

    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength < minBytes || arrayBuf.byteLength > 6 * 1024 * 1024) {
      return null;
    }
    const base64 = Buffer.from(arrayBuf).toString('base64');
    return {
      dataUrl: `data:${rawCt};base64,${base64}`,
      mimeType: rawCt,
    };
  } catch {
    return null;
  }
}

function decodeHtmlEntitiesMinimal(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x2F;/gi, '/')
    .replace(/&#x3D;/gi, '=')
    .replace(/&#038;/g, '&')
    .replace(/\\u0026/gi, '&')
    .replace(/\\\//g, '/');
}

function isLikelyUiNoiseImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (lower.startsWith('data:')) return true;
  if (/\.svg(\?|$)/i.test(lower)) return true;
  if (
    /rsrc\.php|static\.xx\.fbcdn\.net\/rsrc|static\.cdninstagram\.com\/rsrc|favicon|1x1|pixel|spacer|blank\.gif|sprite|emoji/i.test(
      lower
    )
  ) {
    return true;
  }
  return false;
}

function extractCandidateImageUrlsFromHtml(
  html: string,
  baseUrl: string
): Array<{ imageUrl: string; title: string }> {
  const seen = new Set<string>();
  const results: Array<{ imageUrl: string; title: string }> = [];

  const pushUrl = (raw: string, title = '') => {
    const decoded = decodeHtmlEntitiesMinimal(raw).trim();
    if (!decoded || decoded.startsWith('data:')) return;
    try {
      const abs = new URL(decoded, baseUrl).toString();
      if (!/^https?:\/\//i.test(abs)) return;
      if (isLikelyUiNoiseImageUrl(abs)) return;
      if (seen.has(abs)) return;
      seen.add(abs);
      results.push({ imageUrl: abs, title: title.trim().slice(0, 120) });
    } catch {
      // ignore malformed url
    }
  };

  // 1. OpenGraph & Twitter meta images
  const metaTagRegex = /<meta\b[^>]*>/gi;
  let metaMatch: RegExpExecArray | null;
  while ((metaMatch = metaTagRegex.exec(html)) !== null) {
    const tag = metaMatch[0];
    const propMatch = tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i);
    const contentMatch = tag.match(/content\s*=\s*["']([^"']+)["']/i);
    if (propMatch && contentMatch) {
      const prop = propMatch[1].toLowerCase();
      if (
        prop === 'og:image' ||
        prop === 'og:image:secure_url' ||
        prop === 'twitter:image' ||
        prop === 'twitter:image:src'
      ) {
        pushUrl(contentMatch[1], prop);
      }
    }
  }

  // 2. Embedded JSON photo URLs (Instagram / Facebook / Schema.org JSON-LD)
  const jsonFieldRegex =
    /"(?:display_url|profile_pic_url_hd|hd_src|image|thumbnail_src|full_picture|original_image_url)"\s*:\s*"(https?:\\?\/\\?\/[^"]+)"/gi;
  let jsonMatch: RegExpExecArray | null;
  while ((jsonMatch = jsonFieldRegex.exec(html)) !== null) {
    pushUrl(jsonMatch[1]);
  }

  // 3. <img> tags (src, data-src, data-lazy-src, srcset)
  const imgTagRegex = /<img\b[^>]*>/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgTagRegex.exec(html)) !== null) {
    const tag = imgMatch[0];
    const altMatch = tag.match(/alt\s*=\s*["']([^"']*)["']/i);
    const alt = altMatch ? decodeHtmlEntitiesMinimal(altMatch[1]) : '';

    const dataSrcMatch = tag.match(/(?:data-src|data-lazy-src|data-original)\s*=\s*["']([^"']+)["']/i);
    const srcMatch = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
    const srcsetMatch = tag.match(/\bsrcset\s*=\s*["']([^"']+)["']/i);

    if (srcsetMatch) {
      const candidates = srcsetMatch[1]
        .split(',')
        .map((part) => part.trim().split(/\s+/)[0])
        .filter(Boolean);
      if (candidates.length > 0) {
        pushUrl(candidates[candidates.length - 1], alt);
      }
    }
    if (dataSrcMatch) pushUrl(dataSrcMatch[1], alt);
    if (srcMatch) pushUrl(srcMatch[1], alt);
  }

  // 4. <picture><source srcset="...">
  const sourceTagRegex = /<source\b[^>]*srcset\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let sourceMatch: RegExpExecArray | null;
  while ((sourceMatch = sourceTagRegex.exec(html)) !== null) {
    const candidates = sourceMatch[1]
      .split(',')
      .map((part) => part.trim().split(/\s+/)[0])
      .filter(Boolean);
    if (candidates.length > 0) {
      pushUrl(candidates[candidates.length - 1]);
    }
  }

  // 5. Inline CSS background-image: url(...)
  const bgRegex = /background-image\s*:\s*url\((["']?)(https?:\/\/[^)"'\s]+)\1\)/gi;
  let bgMatch: RegExpExecArray | null;
  while ((bgMatch = bgRegex.exec(html)) !== null) {
    pushUrl(bgMatch[2]);
  }

  return results.slice(0, 18);
}

function extractInstagramUsernameFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!/instagram\.com$/i.test(parsed.hostname.replace(/^www\./, ''))) return null;
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return null;
    const first = segments[0];
    if (['p', 'reel', 'reels', 'stories', 'explore', 'accounts', 'direct'].includes(first.toLowerCase())) {
      return null;
    }
    return first.replace(/^@+/, '');
  } catch {
    return null;
  }
}

function extractFacebookSlugFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!/(facebook|fb)\.com$/i.test(parsed.hostname.replace(/^(www|m)\./, ''))) return null;
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length === 0) return null;
    const first = segments[0];
    if (['login', 'watch', 'marketplace', 'groups', 'events', 'gaming', 'photo', 'story.php'].includes(first.toLowerCase())) {
      return null;
    }
    return first;
  } catch {
    return null;
  }
}

async function tryFetchViaConnectedMetaGraph(
  targetUrl: string,
  source: 'facebook' | 'instagram' | 'website',
  fallbackTitle: string
): Promise<Array<{ imageUrl: string; title: string }>> {
  if (source !== 'instagram' && source !== 'facebook') return [];
  const row = db
    .prepare("SELECT * FROM meta_connections WHERE id = 'primary'")
    .get() as MetaConnectionRow | undefined;
  if (!row || !row.pages_json) return [];

  let pages: StoredMetaPage[] = [];
  try {
    pages = JSON.parse(row.pages_json) as StoredMetaPage[];
  } catch {
    return [];
  }
  if (!Array.isArray(pages) || pages.length === 0) return [];

  const selectedPage =
    pages.find((p) => p.id === row.selected_page_id) ||
    pages.find((p) => p.igAccount) ||
    pages[0];
  if (!selectedPage?.accessToken) return [];

  const collected: Array<{ imageUrl: string; title: string }> = [];

  if (source === 'instagram') {
    const igPage = pages.find((p) => p.igAccount?.id === row.selected_ig_id) || pages.find((p) => p.igAccount);
    const username = extractInstagramUsernameFromUrl(targetUrl);
    if (!igPage?.igAccount?.id || !igPage.accessToken || !username) return [];

    try {
      const fields = `business_discovery.username(${encodeURIComponent(
        username
      )}){username,name,profile_picture_url,media.limit(12){id,caption,media_type,media_url,thumbnail_url,permalink}}`;
      const apiUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(
        igPage.igAccount.id
      )}?fields=${fields}&access_token=${encodeURIComponent(igPage.accessToken)}`;
      const res = await fetch(apiUrl);
      if (!res.ok) return [];
      const data = (await res.json()) as {
        business_discovery?: {
          name?: string;
          username?: string;
          profile_picture_url?: string;
          media?: {
            data?: Array<{
              caption?: string;
              media_type?: string;
              media_url?: string;
              thumbnail_url?: string;
            }>;
          };
        };
      };
      const disc = data.business_discovery;
      if (!disc) return [];
      for (const m of disc.media?.data || []) {
        const imgUrl = m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url || m.thumbnail_url;
        if (imgUrl) {
          collected.push({
            imageUrl: imgUrl,
            title: (m.caption || disc.name || fallbackTitle).slice(0, 120),
          });
        }
      }
      if (disc.profile_picture_url && collected.length < 12) {
        collected.push({
          imageUrl: disc.profile_picture_url,
          title: disc.name || `@${username}`,
        });
      }
    } catch {
      return [];
    }
  } else if (source === 'facebook') {
    const slug = extractFacebookSlugFromUrl(targetUrl);
    if (!slug) return [];
    try {
      const apiUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(
        slug
      )}?fields=name,picture.type(large),posts.limit(12){full_picture,message}&access_token=${encodeURIComponent(
        selectedPage.accessToken
      )}`;
      const res = await fetch(apiUrl);
      if (!res.ok) return [];
      const data = (await res.json()) as {
        name?: string;
        picture?: { data?: { url?: string } };
        posts?: { data?: Array<{ full_picture?: string; message?: string }> };
      };
      for (const p of data.posts?.data || []) {
        if (p.full_picture) {
          collected.push({
            imageUrl: p.full_picture,
            title: (p.message || data.name || fallbackTitle).slice(0, 120),
          });
        }
      }
      if (data.picture?.data?.url && collected.length < 12) {
        collected.push({
          imageUrl: data.picture.data.url,
          title: data.name || fallbackTitle,
        });
      }
    } catch {
      return [];
    }
  }

  return collected.slice(0, 12);
}

function getCustomerSummary() {
  const customersCount = (db.prepare('SELECT COUNT(*) as cnt FROM customers').get() as { cnt: number })
    .cnt;
  const stats = db
    .prepare(
      'SELECT COUNT(*) as totalPurchases, COALESCE(SUM(total_price), 0) as totalRevenue FROM customer_purchases'
    )
    .get() as { totalPurchases: number; totalRevenue: number };
  return {
    totalCustomers: customersCount,
    totalPurchases: Number(stats.totalPurchases) || 0,
    totalRevenueMad: Number(stats.totalRevenue) || 0,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const expectedDesktopSecret = (process.env.DESKTOP_APP_SECRET || '').trim();
  const cspHeader = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob:",
    "connect-src 'self' https: http:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    expectedDesktopSecret
      ? "frame-ancestors 'none'"
      : "frame-ancestors 'self' https://aistudio.google.com https://*.aistudio.google.com https://*.google.com",
  ].join('; ');

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), payment=(), usb=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    const effectiveCsp = req.path.startsWith('/guide-utilisateur')
      ? cspHeader.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
      : cspHeader;
    res.setHeader('Content-Security-Policy', effectiveCsp);
    if (expectedDesktopSecret) {
      res.setHeader('X-Frame-Options', 'DENY');
    }
    if (
      req.path.startsWith('/api/auth/') ||
      req.path.startsWith('/api/security/') ||
      req.path.startsWith('/api/users') ||
      req.path.startsWith('/api/backup/') ||
      req.path.startsWith('/api/export/')
    ) {
      res.setHeader('Cache-Control', 'no-store');
    }
    if (
      req.secure ||
      String(req.headers['x-forwarded-proto'] || '')
        .split(',')[0]
        .trim()
        .toLowerCase() === 'https'
    ) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  const SUSPICIOUS_PATH_RE =
    /(^|\/)(\.env|\.git|\.svn|\.hg|\.htaccess|\.htpasswd|wp-admin|wp-login\.php|wp-content|phpmyadmin|adminer|cgi-bin|etc\/passwd|proc\/self)(\/|$|\?)/i;
  const PATH_TRAVERSAL_RE = /(\.\.[\\/]|%2e%2e[%2f\\])/i;
  const SQLI_XSS_QUERY_RE =
    /((\%27|\')\s*(or|and|union)\s+)|(\bunion\s+(all\s+)?select\b)|(\bdrop\s+table\b)|(\bsleep\s*\(\s*\d+\s*\))|(<script\b|javascript:|onerror\s*=)/i;

  app.use((req: Request, res: Response, next: NextFunction) => {
    const policy = getSecurityPolicy();
    if (!policy.blockSuspiciousProbes) {
      next();
      return;
    }
    const rawUrl = req.originalUrl || req.url || '';
    let decodedUrl = rawUrl;
    try {
      decodedUrl = decodeURIComponent(rawUrl);
    } catch {
      decodedUrl = rawUrl;
    }
    const hitPath =
      SUSPICIOUS_PATH_RE.test(decodedUrl) ||
      PATH_TRAVERSAL_RE.test(rawUrl) ||
      PATH_TRAVERSAL_RE.test(decodedUrl);
    const qIdx = decodedUrl.indexOf('?');
    const queryPart = qIdx >= 0 ? decodedUrl.slice(qIdx) : '';
    const hitQuery = queryPart ? SQLI_XSS_QUERY_RE.test(queryPart) : false;

    if (hitPath || hitQuery) {
      const ip = getClientIp(req);
      logSecurityEvent({
        eventType: 'PROBE_BLOCKED',
        severity: 'high',
        ipAddress: ip,
        userAgent: String(req.headers['user-agent'] || ''),
        routePath: rawUrl.slice(0, 200),
        message: hitPath
          ? `Sonde / chemin sensible bloqué (${req.method} ${req.path})`
          : `Tentative d'injection détectée dans la requête (${req.method} ${req.path})`,
        blocked: true,
      });
      res.status(403).json({ error: 'SUSPICIOUS_REQUEST_BLOCKED' });
      return;
    }
    next();
  });

  app.use(express.json({ limit: '100mb' }));

  app.use((req: Request, _res: Response, next: NextFunction) => {
    let detected = false;
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      req.body = sanitizeUntrustedObject(req.body, () => {
        detected = true;
      });
    }
    if (req.query && typeof req.query === 'object') {
      const cleanQ = sanitizeUntrustedObject(req.query, () => {
        detected = true;
      }) as Request['query'];
      try {
        req.query = cleanQ;
      } catch {
        for (const k of ['__proto__', 'constructor', 'prototype']) {
          if (Object.hasOwn(req.query, k)) {
            delete (req.query as Record<string, unknown>)[k];
          }
        }
      }
    }
    if (detected) {
      logSecurityEvent({
        eventType: 'PROTOTYPE_POLLUTION_ATTEMPT',
        severity: 'high',
        ipAddress: getClientIp(req),
        userAgent: String(req.headers['user-agent'] || ''),
        routePath: req.path,
        message: 'Charge utile suspecte (__proto__/constructor/prototype) neutralisée.',
        blocked: true,
      });
    }
    next();
  });

  const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
  const API_RATE_WINDOW_MS = 60_000;
  const API_RATE_MAX_REQUESTS = 300;
  const apiRateWindowMap = new Map<
    string,
    { count: number; windowStart: number; lastLoggedAt: number }
  >();
  const authFailureMap = new Map<
    string,
    {
      failedCount: number;
      firstFailedAt: number;
      lockedUntilMs: number;
      lastIp: string;
      reason: string;
    }
  >();

  const getLockoutKeysForAuth = (
    req: Request,
    kind: 'admin' | 'user' | 'license',
    target?: string
  ): string[] => {
    const ip = getClientIp(req);
    const keys = [`ip:${ip}`];
    if (kind === 'admin') {
      keys.push(`admin:${ip}`);
    } else if (target) {
      keys.push(`user:${ip}:${target.toLowerCase()}`);
    }
    return keys;
  };

  const getActiveLockoutRemainingSec = (keys: string[]): number => {
    const now = Date.now();
    let maxRemMs = 0;
    for (const key of keys) {
      const entry = authFailureMap.get(key);
      if (!entry) continue;
      if (entry.lockedUntilMs > now) {
        maxRemMs = Math.max(maxRemMs, entry.lockedUntilMs - now);
      } else if (entry.lockedUntilMs > 0 && entry.lockedUntilMs <= now) {
        authFailureMap.delete(key);
      }
    }
    return maxRemMs > 0 ? Math.ceil(maxRemMs / 1000) : 0;
  };

  const recordFailedAuthAttempt = (req: Request, keys: string[], reasonLabel: string) => {
    const policy = getSecurityPolicy();
    const now = Date.now();
    const ip = getClientIp(req);
    let triggeredLockout = false;
    for (const key of keys) {
      const prev = authFailureMap.get(key);
      const windowExpired =
        prev &&
        now - prev.firstFailedAt > policy.lockoutMinutes * 60_000 &&
        prev.lockedUntilMs <= now;
      const nextCount = !prev || windowExpired ? 1 : prev.failedCount + 1;
      const shouldLock = nextCount >= policy.maxFailedAttempts;
      const lockedUntilMs = shouldLock
        ? now + policy.lockoutMinutes * 60_000
        : prev?.lockedUntilMs || 0;
      if (shouldLock && (!prev || prev.lockedUntilMs <= now)) {
        triggeredLockout = true;
      }
      authFailureMap.set(key, {
        failedCount: nextCount,
        firstFailedAt: !prev || windowExpired ? now : prev.firstFailedAt,
        lockedUntilMs,
        lastIp: ip,
        reason: reasonLabel,
      });
    }
    logSecurityEvent({
      eventType: triggeredLockout ? 'BRUTE_FORCE_LOCKOUT' : 'LOGIN_FAILED',
      severity: triggeredLockout ? 'critical' : 'medium',
      ipAddress: ip,
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: reasonLabel,
      message: triggeredLockout
        ? `Blocage automatique déclenché après ${policy.maxFailedAttempts} échecs (${reasonLabel}).`
        : `Échec d'authentification (${reasonLabel}).`,
      blocked: triggeredLockout,
    });
  };

  const clearFailedAuthAttempts = (keys: string[]) => {
    for (const key of keys) {
      authFailureMap.delete(key);
    }
  };

  const extractBearerToken = (req: Request): string => {
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Bearer ')) return '';
    return auth.slice(7).trim();
  };

  const cleanupExpiredSessions = () => {
    const now = new Date().toISOString();
    db.prepare('DELETE FROM auth_sessions WHERE expires_at <= ?').run(now);
  };

  const resolveAuditContextForRequest = (req: Request): AuditContext => {
    cleanupExpiredSessions();
    const defBranch = ensureDefaultBranch();
    const rawToken = extractBearerToken(req);
    if (!rawToken) {
      return {
        authenticated: false,
        token: '',
        rawToken: '',
        userId: '',
        userName: '',
        gender: 'male',
        branchId: defBranch.id,
        branchName: defBranch.name,
        isAdmin: false,
        adminUnlocked: false,
        permissions: null,
      };
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = db
      .prepare('SELECT * FROM auth_sessions WHERE token = ?')
      .get(tokenHash) as AuthSessionRow | undefined;
    if (!session) {
      return {
        authenticated: false,
        token: '',
        rawToken: '',
        userId: '',
        userName: '',
        gender: 'male',
        branchId: defBranch.id,
        branchName: defBranch.name,
        isAdmin: false,
        adminUnlocked: false,
        permissions: null,
      };
    }

    const policy = getSecurityPolicy();
    const lastActiveMs = Date.parse(session.last_active_at || session.created_at);
    const nowMs = Date.now();
    if (Number.isFinite(lastActiveMs) && nowMs - lastActiveMs > policy.sessionIdleMinutes * 60_000) {
      db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(session.token);
      logSecurityEvent({
        eventType: 'SESSION_IDLE_EXPIRED',
        severity: 'low',
        ipAddress: getClientIp(req),
        userAgent: String(req.headers['user-agent'] || ''),
        routePath: req.path,
        username: session.user_name || session.user_id,
        message: `Session expirée après ${policy.sessionIdleMinutes} min d'inactivité.`,
        blocked: false,
      });
      return {
        authenticated: false,
        token: '',
        rawToken: '',
        userId: '',
        userName: '',
        gender: 'male',
        branchId: defBranch.id,
        branchName: defBranch.name,
        isAdmin: false,
        adminUnlocked: false,
        permissions: null,
      };
    }

    if (!Number.isFinite(lastActiveMs) || nowMs - lastActiveMs > 30_000) {
      db.prepare('UPDATE auth_sessions SET last_active_at = ? WHERE token = ?').run(
        new Date(nowMs).toISOString(),
        session.token
      );
    }

    let branchId = session.active_branch_id || defBranch.id;
    let branchName = session.active_branch_name || defBranch.name;
    if (branchId) {
      const bRow = db
        .prepare('SELECT id, name, is_active FROM branches WHERE id = ?')
        .get(branchId) as { id: string; name: string; is_active: number } | undefined;
      if (bRow && bRow.is_active) {
        branchId = bRow.id;
        branchName = bRow.name;
      } else {
        branchId = defBranch.id;
        branchName = defBranch.name;
      }
    }

    if (session.session_type === 'admin') {
      return {
        authenticated: true,
        token: session.token,
        rawToken,
        userId: session.user_id || 'admin',
        userName: session.user_name || 'Administrateur',
        gender: session.user_gender === 'female' ? 'female' : 'male',
        branchId,
        branchName,
        isAdmin: true,
        adminUnlocked: Boolean(session.admin_unlocked) || !isAdminConfigured(),
        permissions: createFullPermissions(),
      };
    }

    const userRow = session.user_id
      ? (db.prepare('SELECT * FROM app_users WHERE id = ?').get(session.user_id) as
          | AppUserRow
          | undefined)
      : undefined;
    if (!userRow || !userRow.is_active) {
      db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(session.token);
      return {
        authenticated: false,
        token: '',
        rawToken: '',
        userId: '',
        userName: '',
        gender: 'male',
        branchId: defBranch.id,
        branchName: defBranch.name,
        isAdmin: false,
        adminUnlocked: false,
        permissions: null,
      };
    }

    const mappedUser = mapAppUserRow(userRow);
    return {
      authenticated: true,
      token: session.token,
      rawToken,
      userId: mappedUser.id,
      userName: mappedUser.fullName,
      gender: mappedUser.gender,
      branchId,
      branchName,
      isAdmin: mappedUser.isAdmin,
      adminUnlocked: Boolean(session.admin_unlocked),
      permissions: mappedUser.permissions,
    };
  };

  const buildAuthStatusPayload = (ctx: AuditContext) => {
    const defBranch = ensureDefaultBranch();
    const branches = (
      db
        .prepare('SELECT * FROM branches WHERE is_active = 1 ORDER BY is_default DESC, created_at ASC')
        .all() as BranchRow[]
    ).map(mapBranchRow);
    const activeUsers = (
      db
        .prepare('SELECT * FROM app_users WHERE is_active = 1 ORDER BY is_admin DESC, full_name ASC')
        .all() as AppUserRow[]
    ).map((u) => ({
      id: u.id,
      username: u.username,
      fullName: u.full_name,
      gender: (u.gender === 'female' ? 'female' : 'male') as UserGender,
      defaultBranchId: u.default_branch_id || defBranch.id,
      isAdmin: Boolean(u.is_admin),
    }));

    const activeUserRecord =
      ctx.authenticated && ctx.userId && ctx.userId !== 'admin'
        ? (() => {
            const row = db
              .prepare('SELECT * FROM app_users WHERE id = ?')
              .get(ctx.userId) as AppUserRow | undefined;
            return row ? mapAppUserRow(row) : null;
          })()
        : ctx.authenticated && ctx.isAdmin
          ? {
              id: 'admin',
              username: 'admin',
              fullName: ctx.userName || 'Administrateur',
              gender: ctx.gender,
              isAdmin: true,
              isActive: true,
              defaultBranchId: ctx.branchId || defBranch.id,
              permissions: createFullPermissions(),
              createdAt: '',
              updatedAt: '',
            }
          : null;

    const vendorKeyInfo = getEffectiveVendorPublicKeyInfo();
    const vendorInstallId = getOrCreateVendorInstallIdNode();
    const vendorAppEdition = getEffectiveAppEditionNode();
    const vendorSupportWhatsapp = getShopSetting('vendor_support_whatsapp');
    const license = evaluateServerLicenseState();

    return {
      adminConfigured: isAdminConfigured(),
      adminRecoveryQuestion: getShopSetting('admin_recovery_question'),
      multiUserActive: activeUsers.length > 0,
      authenticated: ctx.authenticated,
      adminUnlocked: ctx.adminUnlocked || !isAdminConfigured(),
      activeUser: activeUserRecord,
      activeBranchId: ctx.branchId || defBranch.id,
      activeBranchName: ctx.branchName || defBranch.name,
      branches,
      usersSummary: activeUsers,
      vendorRecoveryConfigured: Boolean(vendorKeyInfo.parsed),
      vendorPublicKeyPinnedByEnv: vendorKeyInfo.pinnedByEnv,
      vendorPublicKeyFingerprint: vendorKeyInfo.parsed?.fingerprint || '',
      vendorAppEdition,
      vendorInstallId,
      vendorSupportWhatsapp,
      license,
    };
  };

  const createSessionRow = (params: {
    sessionType: 'admin' | 'user';
    userId: string;
    userName: string;
    gender: UserGender;
    isAdmin: boolean;
    adminUnlocked: boolean;
    branchId: string;
    branchName: string;
    req?: Request;
  }): { rawToken: string; tokenHash: string } => {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashSessionToken(rawToken);
    const now = new Date();
    const nowIso = now.toISOString();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
    const ipAddress = params.req ? getClientIp(params.req) : '';
    const userAgent = params.req ? String(params.req.headers['user-agent'] || '').slice(0, 200) : '';
    db.prepare(
      `INSERT INTO auth_sessions (
        token, session_type, user_id, user_name, user_gender,
        is_admin, admin_unlocked, active_branch_id, active_branch_name,
        ip_address, user_agent, last_active_at, created_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      tokenHash,
      params.sessionType,
      params.userId,
      params.userName,
      params.gender,
      params.isAdmin ? 1 : 0,
      params.adminUnlocked ? 1 : 0,
      params.branchId,
      params.branchName,
      ipAddress,
      userAgent,
      nowIso,
      nowIso,
      expiresAt
    );
    return { rawToken, tokenHash };
  };

  const isLanSocketRequest = (req: Request): boolean =>
    Boolean((req as Request & { __isLanSocket?: boolean }).__isLanSocket);

  const parseCookiesMap = (req: Request): Map<string, string> => {
    const out = new Map<string, string>();
    const raw = typeof req.headers.cookie === 'string' ? req.headers.cookie : '';
    if (!raw) return out;
    for (const part of raw.split(';')) {
      const idx = part.indexOf('=');
      if (idx <= 0) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k) {
        try {
          out.set(k, decodeURIComponent(v));
        } catch {
          out.set(k, v);
        }
      }
    }
    return out;
  };

  const getOrCreateLanSyncToken = (): string => {
    const row = db
      .prepare("SELECT value FROM shop_settings WHERE key = 'lan_sync_token'")
      .get() as { value: string } | undefined;
    const existing = (row?.value || '').trim();
    if (existing.length >= 16) return existing;
    const generated = crypto.randomBytes(16).toString('hex').toUpperCase();
    db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('lan_sync_token', ?)").run(
      generated
    );
    return generated;
  };

  const isLanSyncAuthorized = (req: Request): { authorized: boolean; headerTokenOk: boolean } => {
    const expected = getOrCreateLanSyncToken();
    const headerToken = String(req.headers['x-sync-token'] || '').trim();
    const cookieToken = parseCookiesMap(req).get('babsaida_lan_pair') || '';
    const headerTokenOk = Boolean(headerToken) && safeEqualStrings(headerToken, expected);
    const cookieTokenOk = Boolean(cookieToken) && safeEqualStrings(cookieToken, expected);
    return {
      authorized: headerTokenOk || cookieTokenOk,
      headerTokenOk,
    };
  };

  const isPublicApiRoute = (method: string, routePath: string, req?: Request): boolean => {
    if (method === 'GET' && routePath === '/health') return true;
    if (method === 'GET' && routePath === '/settings') return true;
    if (method === 'GET' && routePath === '/products/by-qr') return true;
    if (method === 'GET' && /^\/products\/[^/]+\/digital-file$/.test(routePath)) return true;
    if (method === 'GET' && routePath.startsWith('/media/temp/')) return true;
    if (method === 'GET' && routePath.startsWith('/downloads/')) return true;
    if (
      req &&
      isLanSocketRequest(req) &&
      routePath.startsWith('/sync/') &&
      isLanSyncAuthorized(req).authorized
    ) {
      return true;
    }
    if (method === 'GET' && routePath === '/sync/events') return true;
    if (routePath === '/auth/status' && method === 'GET') return true;
    if (
      (method === 'GET' && (routePath === '/license/status' || routePath === '/license/check')) ||
      (method === 'POST' && (routePath === '/license/activate' || routePath === '/license/sync-check')) ||
      routePath === '/vendor/licenses' ||
      routePath.startsWith('/vendor/licenses/')
    ) {
      return true;
    }
    if (
      method === 'POST' &&
      [
        '/auth/login',
        '/auth/logout',
        '/auth/admin/setup',
        '/auth/admin/unlock',
        '/auth/admin/lock',
        '/auth/admin/recover',
        '/auth/admin/vendor-challenge',
        '/auth/admin/vendor-recover',
        '/auth/admin/login',
      ].includes(routePath)
    ) {
      return true;
    }
    return false;
  };

  const isLicenseExemptApiRoute = (method: string, routePath: string): boolean => {
    if (method === 'GET' && (routePath === '/health' || routePath === '/settings' || routePath === '/auth/status')) {
      return true;
    }
    if (
      routePath === '/license/status' ||
      routePath === '/license/activate' ||
      routePath === '/license/sync-check' ||
      routePath === '/license/check' ||
      routePath === '/vendor/licenses' ||
      routePath.startsWith('/vendor/licenses/')
    ) {
      return true;
    }
    if (routePath.startsWith('/auth/')) {
      return true;
    }
    return false;
  };

  const hasPermissionForRoute = (
    method: string,
    routePath: string,
    perms: UserPermissions
  ): boolean => {
    if (method === 'DELETE') {
      if (
        routePath.startsWith('/auth/') ||
        routePath.startsWith('/branches/') ||
        routePath.startsWith('/users/')
      ) {
        return true;
      }
      return Boolean(perms.canDeleteRecords);
    }
    if (
      method === 'POST' &&
      (routePath === '/pos/sales' ||
        routePath === '/pos/bl-sequence' ||
        routePath === '/tpe/charge' ||
        routePath === '/tpe/cancel')
    ) {
      return Boolean(perms.canCreateSales);
    }
    if (
      (method === 'POST' || method === 'PUT') &&
      (routePath === '/products' ||
        routePath === '/products/import' ||
        routePath.startsWith('/products/'))
    ) {
      return Boolean(perms.canManageProducts);
    }
    if (
      (method === 'POST' || method === 'PUT') &&
      (routePath === '/warehouses' || routePath.startsWith('/warehouses/'))
    ) {
      return Boolean(perms.visibleSections?.warehouses);
    }
    if (method === 'POST' && routePath === '/exit-slips') {
      return Boolean(perms.canManageExitSlips);
    }
    if (
      (method === 'POST' || method === 'PUT') &&
      (routePath === '/suppliers' || routePath.startsWith('/suppliers/'))
    ) {
      return Boolean(perms.visibleSections?.suppliers);
    }
    if (
      (method === 'POST' || method === 'PUT') &&
      (routePath === '/customers' || routePath.startsWith('/customers/'))
    ) {
      return Boolean(perms.visibleSections?.customers || perms.canCreateSales);
    }
    if (method === 'POST' && routePath === '/credit-slips') {
      return Boolean(perms.canManageCreditSlips);
    }
    if (method === 'POST' && routePath === '/return-slips') {
      return Boolean(perms.canManageReturns);
    }
    if (method === 'POST' && routePath === '/cash-vouchers') {
      return Boolean(perms.canManageCashVouchers);
    }
    if (
      (method === 'POST' || method === 'PUT' || method === 'PATCH') &&
      (routePath === '/shipments' || routePath.startsWith('/shipments/'))
    ) {
      return Boolean(perms.canManageShipments);
    }
    if (method === 'POST' && routePath === '/auth/switch-branch') {
      return Boolean(perms.canSwitchBranch);
    }
    if (method === 'GET' && routePath === '/backup/export-zip') {
      return Boolean(perms.visibleSections?.settings);
    }
    if (
      (method === 'GET' && routePath === '/auth/meta/url') ||
      (method === 'POST' && (routePath === '/auth/meta/select' || routePath === '/auth/meta/disconnect'))
    ) {
      return Boolean(perms.visibleSections?.settings);
    }
    if (method === 'GET' && routePath.startsWith('/export/')) {
      return Boolean(
        perms.visibleSections?.reports ||
          perms.visibleSections?.inventory ||
          perms.visibleSections?.settings
      );
    }
    return true;
  };

  const AUTH_RATE_WINDOW_MS = 60_000;
  const AUTH_RATE_MAX_REQUESTS = 25;
  const authRateWindowMap = new Map<string, { count: number; windowStart: number }>();

  const syncSseClients = new Set<Response>();
  let syncServerRevision = 1;

  const notifySyncSubscribers = () => {
    syncServerRevision += 1;
    const payload = `data: ${JSON.stringify({ rev: syncServerRevision, ts: new Date().toISOString() })}\n\n`;
    for (const client of syncSseClients) {
      try {
        client.write(payload);
      } catch {
        syncSseClients.delete(client);
      }
    }
  };

  const getServerTombstones = (): SyncDeletionTombstone[] => {
    const row = db
      .prepare("SELECT value FROM shop_settings WHERE key = 'sync_tombstones_json'")
      .get() as { value: string } | undefined;
    if (!row?.value) return [];
    try {
      return normalizeTombstones(JSON.parse(row.value) as SyncDeletionTombstone[]);
    } catch {
      return [];
    }
  };

  const saveServerTombstones = (list: SyncDeletionTombstone[]) => {
    const normalized = normalizeTombstones(list);
    db.prepare(
      "INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('sync_tombstones_json', ?)"
    ).run(JSON.stringify(normalized));
  };

  const recordServerDeletionTombstone = (entity: SyncEntityCollectionKey, id: string) => {
    if (!id) return;
    const current = getServerTombstones();
    saveServerTombstones([
      ...current,
      { entity, id, deletedAt: new Date().toISOString() },
    ]);
  };

  const resolveDeleteEntityFromApiPath = (
    routePath: string
  ): { entity: SyncEntityCollectionKey; id: string } | null => {
    const matchers: Array<{ regex: RegExp; entity: SyncEntityCollectionKey }> = [
      { regex: /^\/products\/([^/]+)$/, entity: 'products' },
      { regex: /^\/customers\/([^/]+)$/, entity: 'customers' },
      { regex: /^\/suppliers\/([^/]+)$/, entity: 'suppliers' },
      { regex: /^\/warehouses\/([^/]+)$/, entity: 'warehouses' },
      { regex: /^\/branches\/([^/]+)$/, entity: 'branches' },
      { regex: /^\/users\/([^/]+)$/, entity: 'users' },
      { regex: /^\/pos\/sales\/([^/]+)$/, entity: 'salesInvoices' },
      { regex: /^\/payment-instruments\/([^/]+)$/, entity: 'paymentInstruments' },
      { regex: /^\/adjustments\/([^/]+)$/, entity: 'inventoryAdjustments' },
      { regex: /^\/purchase-orders\/([^/]+)$/, entity: 'purchaseOrders' },
      { regex: /^\/entry-slips\/([^/]+)$/, entity: 'entrySlips' },
      { regex: /^\/exit-slips\/([^/]+)$/, entity: 'exitSlips' },
      { regex: /^\/cash-vouchers\/([^/]+)$/, entity: 'cashVouchers' },
      { regex: /^\/credit-slips\/([^/]+)$/, entity: 'creditSlips' },
      { regex: /^\/sales-quotes\/([^/]+)$/, entity: 'salesQuotes' },
      { regex: /^\/return-slips\/([^/]+)$/, entity: 'returnSlips' },
      { regex: /^\/shipments\/([^/]+)$/, entity: 'shipments' },
    ];
    for (const m of matchers) {
      const match = m.regex.exec(routePath);
      if (match && match[1]) {
        return { entity: m.entity, id: decodeURIComponent(match[1]) };
      }
    }
    return null;
  };

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!isLanSocketRequest(req)) {
      next();
      return;
    }

    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const { authorized, headerTokenOk } = isLanSyncAuthorized(req);

    if (req.method.toUpperCase() === 'OPTIONS' && req.path.startsWith('/api/sync/')) {
      if (originHeader) {
        res.setHeader('Access-Control-Allow-Origin', originHeader);
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Sync-Token');
      res.setHeader('Access-Control-Max-Age', '600');
      res.status(204).end();
      return;
    }

    if (headerTokenOk && originHeader && req.path.startsWith('/api/sync/')) {
      res.setHeader('Access-Control-Allow-Origin', originHeader);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Sync-Token');
      res.setHeader('Vary', 'Origin');
    }

    const lanToken = getOrCreateLanSyncToken();
    const queryPair =
      typeof req.query.lanPair === 'string' ? req.query.lanPair.trim() : '';
    if (req.method.toUpperCase() === 'GET' && queryPair) {
      if (safeEqualStrings(queryPair, lanToken)) {
        res.setHeader(
          'Set-Cookie',
          `babsaida_lan_pair=${encodeURIComponent(lanToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`
        );
        res.redirect(302, req.path || '/');
        return;
      }
      res.status(403).send('Code Wi-Fi invalide / Invalid LAN pairing token');
      return;
    }

    if (!authorized) {
      if (req.path.startsWith('/api/')) {
        res.status(403).json({ error: 'LAN_PAIR_TOKEN_REQUIRED' });
      } else {
        res
          .status(403)
          .type('html')
          .send(
            '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Connexion Wi-Fi requise</title><body style="font-family:system-ui,sans-serif;padding:32px;max-width:480px;margin:auto;text-align:center"><h2>Connexion Wi-Fi Boutique requise</h2><p>Scannez le QR Code affiché sur l’application PC (<strong>Synchronisation → Wi-Fi Boutique</strong>) pour connecter cet appareil.</p></body></html>'
          );
      }
      return;
    }

    next();
  });

  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req);
    const now = Date.now();
    const lanRequest = isLanSocketRequest(req);
    const lanAuth = lanRequest ? isLanSyncAuthorized(req) : { authorized: false, headerTokenOk: false };

    if (expectedDesktopSecret && !req.path.startsWith('/media/temp/') && !(lanRequest && lanAuth.authorized)) {
      const providedSecret = String(req.headers['x-desktop-secret'] || '');
      if (!safeEqualStrings(providedSecret, expectedDesktopSecret)) {
        logSecurityEvent({
          eventType: 'DESKTOP_IPC_UNAUTHORIZED',
          severity: 'critical',
          ipAddress: ip,
          userAgent: String(req.headers['user-agent'] || ''),
          routePath: req.path,
          message: 'Requête locale refusée : jeton IPC bureau manquant ou invalide.',
          blocked: true,
        });
        res.status(403).json({ error: 'FORBIDDEN_DESKTOP_IPC' });
        return;
      }
    }

    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const m = req.method.toUpperCase();
        if (m === 'DELETE') {
          const matched = resolveDeleteEntityFromApiPath(req.path || '');
          if (matched) {
            recordServerDeletionTombstone(matched.entity, matched.id);
          }
        }
        if (
          ['POST', 'PUT', 'PATCH', 'DELETE'].includes(m) &&
          !req.path.startsWith('/sync/') &&
          !req.path.startsWith('/auth/admin/lock')
        ) {
          notifySyncSubscribers();
        }
      }
    });

    const rateEntry = apiRateWindowMap.get(ip);
    if (!rateEntry || now - rateEntry.windowStart >= API_RATE_WINDOW_MS) {
      apiRateWindowMap.set(ip, { count: 1, windowStart: now, lastLoggedAt: 0 });
    } else {
      rateEntry.count += 1;
      if (rateEntry.count > API_RATE_MAX_REQUESTS) {
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((rateEntry.windowStart + API_RATE_WINDOW_MS - now) / 1000)
        );
        if (now - rateEntry.lastLoggedAt > 15_000) {
          rateEntry.lastLoggedAt = now;
          logSecurityEvent({
            eventType: 'RATE_LIMIT_EXCEEDED',
            severity: 'high',
            ipAddress: ip,
            userAgent: String(req.headers['user-agent'] || ''),
            routePath: req.path,
            message: `Rafale excessive de requêtes API bloquée (${rateEntry.count} req/min).`,
            blocked: true,
          });
        }
        res.setHeader('Retry-After', String(retryAfterSeconds));
        res.status(429).json({ error: 'RATE_LIMITED', retryAfterSeconds });
        return;
      }
    }

    const method = req.method.toUpperCase();
    const routePath = req.path || '/';

    if (
      method === 'POST' &&
      (routePath === '/auth/login' || routePath.startsWith('/auth/admin/')) &&
      routePath !== '/auth/admin/lock'
    ) {
      const authRate = authRateWindowMap.get(ip);
      if (!authRate || now - authRate.windowStart >= AUTH_RATE_WINDOW_MS) {
        authRateWindowMap.set(ip, { count: 1, windowStart: now });
      } else {
        authRate.count += 1;
        if (authRate.count > AUTH_RATE_MAX_REQUESTS) {
          const retryAfterSeconds = Math.max(
            1,
            Math.ceil((authRate.windowStart + AUTH_RATE_WINDOW_MS - now) / 1000)
          );
          logSecurityEvent({
            eventType: 'AUTH_RATE_LIMIT_EXCEEDED',
            severity: 'high',
            ipAddress: ip,
            userAgent: String(req.headers['user-agent'] || ''),
            routePath,
            message: `Rafale d'authentification bloquée (${authRate.count} req/min).`,
            blocked: true,
          });
          res.setHeader('Retry-After', String(retryAfterSeconds));
          res.status(429).json({ error: 'RATE_LIMITED', retryAfterSeconds });
          return;
        }
      }
    }

    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) &&
      originHeader &&
      originHeader !== 'null'
    ) {
      try {
        const parsedOriginHost = new URL(originHeader).host.toLowerCase();
        const reqHost = String(req.get('host') || '').trim().toLowerCase();
        const envAppHost = (() => {
          const env = (process.env.APP_URL || '').trim();
          if (!env) return '';
          try {
            return new URL(env).host.toLowerCase();
          } catch {
            return '';
          }
        })();
        const isLocalOrigin =
          parsedOriginHost.startsWith('localhost:') ||
          parsedOriginHost === 'localhost' ||
          parsedOriginHost.startsWith('127.0.0.1:');
        const allowedOrigin =
          (lanRequest && lanAuth.headerTokenOk) ||
          (reqHost && parsedOriginHost === reqHost) ||
          (envAppHost && parsedOriginHost === envAppHost) ||
          (isLocalOrigin && (!reqHost || reqHost.startsWith('localhost:') || reqHost.startsWith('127.0.0.1:')));
        if (!allowedOrigin) {
          logSecurityEvent({
            eventType: 'CSRF_ORIGIN_MISMATCH',
            severity: 'high',
            ipAddress: ip,
            userAgent: String(req.headers['user-agent'] || ''),
            routePath,
            message: `Origine externe refusée : ${originHeader}`,
            blocked: true,
          });
          res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
        return;
      }
    }

    const ctx = resolveAuditContextForRequest(req);
    const multiUser = isMultiUserActive();
    const adminConf = isAdminConfigured();

    if (!isPublicApiRoute(method, routePath, req)) {
      if ((multiUser || adminConf) && !ctx.authenticated) {
        res.status(401).json({ error: 'AUTH_REQUIRED' });
        return;
      }

      const isAdminOnlyRoute =
        (method === 'PUT' && routePath === '/settings') ||
        (routePath === '/auth/admin/update' && method === 'PUT') ||
        (routePath === '/auth/admin/vendor-config' && method === 'PUT') ||
        ((method === 'POST' || method === 'PUT' || method === 'DELETE') &&
          (routePath === '/branches' || routePath.startsWith('/branches/'))) ||
        (routePath === '/users' || routePath.startsWith('/users/')) ||
        routePath.startsWith('/security/') ||
        (method === 'POST' && routePath.startsWith('/backup/restore-zip')) ||
        (method === 'POST' && routePath === '/backup/merge-zip');

      if (isAdminOnlyRoute) {
        const hasAdminAccess = adminConf ? ctx.adminUnlocked : !multiUser || ctx.isAdmin;
        if (!hasAdminAccess) {
          logSecurityEvent({
            eventType: 'ADMIN_ACCESS_DENIED',
            severity: 'high',
            ipAddress: ip,
            userAgent: String(req.headers['user-agent'] || ''),
            routePath,
            username: ctx.userName || 'anonymous',
            message: `Accès administrateur refusé sur ${method} ${routePath}.`,
            blocked: true,
          });
          res.status(403).json({ error: 'ADMIN_REQUIRED' });
          return;
        }
      }

      if (ctx.authenticated && !ctx.isAdmin && ctx.permissions) {
        if (!hasPermissionForRoute(method, routePath, ctx.permissions)) {
          logSecurityEvent({
            eventType: 'PERMISSION_DENIED',
            severity: 'medium',
            ipAddress: ip,
            userAgent: String(req.headers['user-agent'] || ''),
            routePath,
            username: ctx.userName,
            message: `Action non autorisée refusée pour ${ctx.userName} sur ${method} ${routePath}.`,
            blocked: true,
          });
          res.status(403).json({ error: 'FORBIDDEN_PERMISSION' });
          return;
        }
      }
    }

    if (!isLicenseExemptApiRoute(method, routePath)) {
      const licenseState = evaluateServerLicenseState();
      if (
        licenseState.enforcementActive &&
        (licenseState.status === 'expired' || licenseState.status === 'suspended')
      ) {
        res.status(402).json({
          error: licenseState.status === 'suspended' ? 'LICENSE_SUSPENDED' : 'LICENSE_EXPIRED',
          license: licenseState,
        });
        return;
      }
    }

    auditContextStorage.run(ctx, () => next());
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // --- Windows PC & iPhone Downloadable Packages ---
  const resolveWorkspaceRoot = (): string => {
    const candidates = [
      process.env.APP_ROOT?.trim() ? path.resolve(process.env.APP_ROOT.trim()) : '',
      process.cwd(),
    ].filter(Boolean);
    for (const dir of candidates) {
      if (fs.existsSync(dir)) return dir;
    }
    return process.cwd();
  };

  const readFirstExistingAsset = (relPaths: string[]): Buffer | null => {
    const root = resolveWorkspaceRoot();
    for (const rel of relPaths) {
      const fullPath = path.join(root, rel);
      try {
        if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
          return fs.readFileSync(fullPath);
        }
      } catch {
        // try next candidate
      }
    }
    return null;
  };

  const resolvePublicAppLaunchUrl = (req: Request): string => {
    const rawQueryUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (rawQueryUrl) {
      try {
        const parsed = new URL(rawQueryUrl);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return `${parsed.origin}/`;
        }
      } catch {
        // ignore invalid query url
      }
    }
    const configured = getShopSetting('public_app_url').trim().replace(/\/+$/, '');
    if (configured && /^https?:\/\//i.test(configured)) {
      return `${configured}/`;
    }
    const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
      .split(',')[0]
      .trim();
    const forwardedHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim();
    const host = forwardedHost || String(req.get('host') || '').trim();
    if (host) {
      const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
      return `${proto}://${host}/`;
    }
    const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (envUrl && /^https?:\/\//i.test(envUrl)) {
      return `${envUrl}/`;
    }
    return 'http://localhost:3000/';
  };

  const escapeXmlValue = (val: string): string =>
    val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  app.get('/api/downloads/iphone.mobileconfig', (req: Request, res: Response) => {
    const appLabel = getShopSetting('store_name').trim() || 'Gestion Antiquités';
    const launchUrl = resolvePublicAppLaunchUrl(req);
    const iconBuf = readFirstExistingAsset([
      'public/apple-touch-icon.png',
      'dist/apple-touch-icon.png',
      'public/pwa-192x192.png',
      'dist/pwa-192x192.png',
      'public/app-icon-192.png',
      'gestion-antiquite-pc/resources/icon.png',
    ]);
    const iconBase64 = iconBuf ? iconBuf.toString('base64') : '';
    const profileUuid = crypto.randomUUID().toUpperCase();
    const clipUuid = crypto.randomUUID().toUpperCase();

    const iconXml = iconBase64
      ? `      <key>Icon</key>\n      <data>\n${iconBase64.replace(/(.{1,68})/g, '        $1\n').trimEnd()}\n      </data>\n`
      : '';

    const mobileconfigXml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
${iconXml}      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>${escapeXmlValue(appLabel.slice(0, 28))}</string>
      <key>PayloadDescription</key>
      <string>Raccourci plein écran iPhone pour ${escapeXmlValue(appLabel)}</string>
      <key>PayloadDisplayName</key>
      <string>${escapeXmlValue(appLabel)}</string>
      <key>PayloadIdentifier</key>
      <string>com.gestionantiquites.app.webclip.${clipUuid}</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>${clipUuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${escapeXmlValue(launchUrl)}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Installe l'application ${escapeXmlValue(appLabel)} sur l'écran d'accueil de votre iPhone.</string>
  <key>PayloadDisplayName</key>
  <string>${escapeXmlValue(appLabel)} (iPhone)</string>
  <key>PayloadIdentifier</key>
  <string>com.gestionantiquites.app.profile.${profileUuid}</string>
  <key>PayloadOrganization</key>
  <string>${escapeXmlValue(appLabel)}</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${profileUuid}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;

    res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="Gestion-Antiquites-iPhone.mobileconfig"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(mobileconfigXml);
  });

  app.get('/api/downloads/windows-pc.zip', async (req: Request, res: Response) => {
    try {
      const appLabel = getShopSetting('store_name').trim() || 'Gestion Antiquités';
      const launchUrl = resolvePublicAppLaunchUrl(req);
      const safeLaunchUrlForShell = launchUrl.replace(/["'&|<>^%`$]/g, '');

      const zip = new JSZip();
      const rootFolder = zip.folder('Gestion-Antiquites-Windows-PC')!;

      const icoBuf = readFirstExistingAsset([
        'gestion-antiquite-pc/resources/icon.ico',
        'resources/icon.ico',
      ]);
      if (icoBuf) {
        rootFolder.file('icon.ico', icoBuf);
      }

      const toCrlf = (txt: string) => txt.replace(/\r?\n/g, '\r\n');

      const launchBat = `@echo off
setlocal
set "APP_URL=${safeLaunchUrlForShell}"
set "EDGE_EXE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"
if not exist "%EDGE_EXE%" set "EDGE_EXE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"
if exist "%EDGE_EXE%" (
  start "" "%EDGE_EXE%" --app="%APP_URL%"
  exit /b 0
)
set "CHROME_EXE=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"
if not exist "%CHROME_EXE%" set "CHROME_EXE=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"
if exist "%CHROME_EXE%" (
  start "" "%CHROME_EXE%" --app="%APP_URL%"
  exit /b 0
)
start "" "%APP_URL%"
exit /b 0
`;
      rootFolder.file('Lancer-Gestion-Antiquites.bat', toCrlf(launchBat));

      const installerBat = `@echo off
echo Installation du raccourci Bureau Windows pour Gestion Antiquites...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-windows.ps1" -AppUrl "${safeLaunchUrlForShell}"
pause
`;
      rootFolder.file('Installer-Raccourci-Windows.bat', toCrlf(installerBat));

      const psScript = `param(
  [string]$AppUrl = "${safeLaunchUrlForShell}"
)

$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$appDir = Join-Path $env:LOCALAPPDATA "GestionAntiquites"
New-Item -ItemType Directory -Path $appDir -Force | Out-Null

$icoSource = Join-Path $scriptDir "icon.ico"
$icoTarget = Join-Path $appDir "icon.ico"
if (Test-Path $icoSource) {
  Copy-Item -Path $icoSource -Destination $icoTarget -Force
}

$edgeCandidates = @(
  "$env:ProgramFiles (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe"
)
$chromeCandidates = @(
  "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe",
  "$env:ProgramFiles (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "$env:LOCALAPPDATA\\Google\\Chrome\\Application\\chrome.exe"
)

$browserExe = $null
foreach ($c in ($edgeCandidates + $chromeCandidates)) {
  if ($c -and (Test-Path $c)) {
    $browserExe = $c
    break
  }
}

$wsh = New-Object -ComObject WScript.Shell
$desktopPath = [Environment]::GetFolderPath("Desktop")
$startMenuPath = Join-Path ([Environment]::GetFolderPath("Programs")) "Gestion Antiquites.lnk"
$desktopShortcut = Join-Path $desktopPath "Gestion Antiquites.lnk"

foreach ($lnkPath in @($desktopShortcut, $startMenuPath)) {
  $shortcut = $wsh.CreateShortcut($lnkPath)
  if ($browserExe) {
    $shortcut.TargetPath = $browserExe
    $shortcut.Arguments = "--app=""$AppUrl"""
  } else {
    $shortcut.TargetPath = $AppUrl
  }
  $shortcut.WorkingDirectory = $appDir
  $shortcut.Description = "Gestion Antiquites - Application Windows"
  if (Test-Path $icoTarget) {
    $shortcut.IconLocation = "$icoTarget, 0"
  }
  $shortcut.Save()
}

Write-Host ""
Write-Host "Installation terminee avec succes !" -ForegroundColor Green
Write-Host "Raccourci cree sur le Bureau et dans le Menu Demarrer." -ForegroundColor Cyan

if ($browserExe) {
  Start-Process -FilePath $browserExe -ArgumentList "--app=""$AppUrl"""
} else {
  Start-Process $AppUrl
}
`;
      rootFolder.file('install-windows.ps1', toCrlf(psScript));

      const readmeTxt = `============================================================
  ${appLabel} — VERSION ORDINATEUR WINDOWS
============================================================

METHODE 1 — INSTALLATION RAPIDE SUR WINDOWS (RECOMMANDEE)
1. Extrayez tout le contenu de ce dossier ZIP sur votre PC.
2. Double-cliquez sur "Installer-Raccourci-Windows.bat".
   -> Cree automatiquement l'icone "Gestion Antiquites" sur votre
      Bureau Windows et dans le Menu Demarrer, puis lance
      l'application dans une fenetre Windows dediee.
   -> Vous pouvez aussi lancer directement via "Lancer-Gestion-Antiquites.bat".

METHODE 2 — VERSION BUREAU 100% HORS-LIGNE (.EXE)
Le sous-dossier "gestion-antiquite-pc" contient le projet complet
Electron + SQLite pour Windows (installateur Setup .exe & Portable .exe).
Depuis la racine du projet avec Node.js 22+ installe :
  npm install --legacy-peer-deps
  cd gestion-antiquite-pc
  npm install --legacy-peer-deps
  npm run pack:win

Fichiers generes :
  - gestion-antiquite-PC-Setup-1.0.0.exe (Installateur Windows)
  - gestion-antiquite-PC-Portable-1.0.0.exe (Version portable)
============================================================
`;
      rootFolder.file('LISEZ-MOI-WINDOWS.txt', toCrlf(readmeTxt));

      // Include Electron Windows PC builder sources if available in workspace
      const pcFiles = [
        'gestion-antiquite-pc/package.json',
        'gestion-antiquite-pc/main.cjs',
        'gestion-antiquite-pc/preload.cjs',
        'gestion-antiquite-pc/prepare-assets.cjs',
        'gestion-antiquite-pc/README.md',
        'gestion-antiquite-pc/resources/icon.ico',
        'gestion-antiquite-pc/resources/icon.png',
      ];
      for (const relPath of pcFiles) {
        const buf = readFirstExistingAsset([relPath]);
        if (buf) {
          rootFolder.file(relPath, buf);
        }
      }

      const zipBuf = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Gestion-Antiquites-Windows-PC.zip"'
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuf);
    } catch (err) {
      console.error('Failed to generate Windows PC zip:', err);
      res.status(500).json({ error: 'WINDOWS_PACKAGE_FAILED' });
    }
  });

  // --- Auth, Admin Lock, Multi-Branch & Multi-User Routes ---
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json(buildAuthStatusPayload(getCurrentAudit()));
  });

  app.post('/api/auth/admin/setup', (req: Request, res: Response) => {
    if (isAdminConfigured()) {
      res.status(409).json({ error: 'ADMIN_ALREADY_CONFIGURED' });
      return;
    }
    const curCheck = getCurrentAudit();
    if (isMultiUserActive() && (!curCheck.authenticated || !curCheck.isAdmin)) {
      res.status(403).json({ error: 'ADMIN_REQUIRED' });
      return;
    }
    const body = req.body as {
      password?: string;
      recoveryQuestion?: string;
      recoveryAnswer?: string;
    };
    const password = typeof body?.password === 'string' ? body.password : '';
    const recoveryQuestion =
      typeof body?.recoveryQuestion === 'string' ? body.recoveryQuestion.trim().slice(0, 160) : '';
    const recoveryAnswer = normalizeRecoveryAnswer(body?.recoveryAnswer || '');

    const policy = getSecurityPolicy();
    if (password.length < 4) {
      res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });
      return;
    }
    if (password.length > MAX_SECRET_LENGTH) {
      res.status(400).json({ error: 'PASSWORD_TOO_LONG' });
      return;
    }
    if (!isPasswordStrongEnough(password, policy.requireStrongPasswords)) {
      res.status(400).json({ error: 'WEAK_PASSWORD' });
      return;
    }
    if (!recoveryQuestion || !recoveryAnswer) {
      res.status(400).json({ error: 'RECOVERY_QA_REQUIRED' });
      return;
    }
    if (recoveryAnswer.length > MAX_SECRET_LENGTH) {
      res.status(400).json({ error: 'PASSWORD_TOO_LONG' });
      return;
    }

    const pwdHashed = hashPortableUserSecret(password);
    const ansHashed = hashPortableUserSecret(recoveryAnswer);
    const recoveryKey = generateRecoveryKeyCode();
    const keyHashed = hashPortableUserSecret(recoveryKey.toUpperCase());

    const tx = db.transaction(() => {
      setShopSetting('admin_password_hash', pwdHashed.hash);
      setShopSetting('admin_password_salt', pwdHashed.salt);
      setShopSetting('admin_recovery_question', recoveryQuestion);
      setShopSetting('admin_recovery_answer_hash', ansHashed.hash);
      setShopSetting('admin_recovery_answer_salt', ansHashed.salt);
      setShopSetting('admin_recovery_key_hash', keyHashed.hash);
      setShopSetting('admin_recovery_key_salt', keyHashed.salt);
    });
    tx();

    const cur = getCurrentAudit();
    let tokenHash = cur.token;
    let rawToken = cur.rawToken;
    if (tokenHash) {
      db.prepare('UPDATE auth_sessions SET admin_unlocked = 1 WHERE token = ?').run(tokenHash);
    } else {
      const defBranch = ensureDefaultBranch();
      const createdSession = createSessionRow({
        sessionType: 'admin',
        userId: 'admin',
        userName: 'Administrateur',
        gender: 'male',
        isAdmin: true,
        adminUnlocked: true,
        branchId: defBranch.id,
        branchName: defBranch.name,
        req,
      });
      tokenHash = createdSession.tokenHash;
      rawToken = createdSession.rawToken;
    }

    logSecurityEvent({
      eventType: 'ADMIN_SETUP',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: 'Administrateur',
      message: 'Protection Administrateur initialisée.',
      blocked: false,
    });

    const updatedCtx: AuditContext = {
      ...cur,
      authenticated: true,
      token: tokenHash,
      rawToken,
      userId: cur.userId || 'admin',
      userName: cur.userName || 'Administrateur',
      isAdmin: cur.userId ? cur.isAdmin : true,
      adminUnlocked: true,
    };

    res.status(201).json({
      ok: true,
      token: rawToken,
      recoveryKey,
      auth: buildAuthStatusPayload(updatedCtx),
    });
  });

  app.post('/api/auth/admin/unlock', (req: Request, res: Response) => {
    if (!isAdminConfigured()) {
      res.status(400).json({ error: 'ADMIN_NOT_CONFIGURED' });
      return;
    }
    const curCheck = getCurrentAudit();
    if (isMultiUserActive() && !curCheck.authenticated) {
      res.status(401).json({ error: 'AUTH_REQUIRED' });
      return;
    }
    const lockKeys = getLockoutKeysForAuth(req, 'admin');
    const retryAfterSeconds = getActiveLockoutRemainingSec(lockKeys);
    if (retryAfterSeconds > 0) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: 'RATE_LIMITED_LOCKOUT', retryAfterSeconds });
      return;
    }

    const body = req.body as { password?: string };
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!verifyAdminPassword(password)) {
      recordFailedAuthAttempt(req, lockKeys, 'admin:unlock');
      res.status(401).json({ error: 'INVALID_ADMIN_PASSWORD' });
      return;
    }

    clearFailedAuthAttempts(lockKeys);
    const cur = getCurrentAudit();
    let tokenHash = cur.token;
    let rawToken = cur.rawToken;
    if (tokenHash && cur.authenticated) {
      db.prepare('UPDATE auth_sessions SET admin_unlocked = 1 WHERE token = ?').run(tokenHash);
    } else {
      const defBranch = ensureDefaultBranch();
      const createdSession = createSessionRow({
        sessionType: 'admin',
        userId: 'admin',
        userName: 'Administrateur',
        gender: 'male',
        isAdmin: true,
        adminUnlocked: true,
        branchId: cur.branchId || defBranch.id,
        branchName: cur.branchName || defBranch.name,
        req,
      });
      tokenHash = createdSession.tokenHash;
      rawToken = createdSession.rawToken;
    }

    logSecurityEvent({
      eventType: 'ADMIN_UNLOCKED',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: cur.userName || 'Administrateur',
      message: 'Session Administrateur déverrouillée.',
      blocked: false,
    });

    const nextCtx: AuditContext = {
      ...cur,
      authenticated: true,
      token: tokenHash,
      rawToken,
      userId: cur.authenticated && cur.userId ? cur.userId : 'admin',
      userName: cur.authenticated && cur.userName ? cur.userName : 'Administrateur',
      isAdmin: cur.authenticated ? cur.isAdmin : true,
      adminUnlocked: true,
    };

    res.json({
      ok: true,
      token: rawToken,
      auth: buildAuthStatusPayload(nextCtx),
    });
  });

  app.post('/api/auth/admin/login', (req: Request, res: Response) => {
    if (!isAdminConfigured()) {
      res.status(400).json({ error: 'ADMIN_NOT_CONFIGURED' });
      return;
    }
    const lockKeys = getLockoutKeysForAuth(req, 'admin');
    const retryAfterSeconds = getActiveLockoutRemainingSec(lockKeys);
    if (retryAfterSeconds > 0) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: 'RATE_LIMITED_LOCKOUT', retryAfterSeconds });
      return;
    }

    const body = req.body as { password?: string; branchId?: string };
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!verifyAdminPassword(password)) {
      recordFailedAuthAttempt(req, lockKeys, 'admin:login');
      res.status(401).json({ error: 'INVALID_ADMIN_PASSWORD' });
      return;
    }

    clearFailedAuthAttempts(lockKeys);
    const defBranch = ensureDefaultBranch();
    const requestedBranch =
      typeof body?.branchId === 'string' && body.branchId.trim()
        ? (db
            .prepare('SELECT * FROM branches WHERE id = ? AND is_active = 1')
            .get(body.branchId.trim()) as BranchRow | undefined)
        : undefined;
    const branch = requestedBranch || defBranch;

    const { rawToken, tokenHash } = createSessionRow({
      sessionType: 'admin',
      userId: 'admin',
      userName: 'Administrateur',
      gender: 'male',
      isAdmin: true,
      adminUnlocked: true,
      branchId: branch.id,
      branchName: branch.name,
      req,
    });

    logSecurityEvent({
      eventType: 'ADMIN_LOGIN',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: 'Administrateur',
      message: `Connexion Administrateur réussie (${branch.name}).`,
      blocked: false,
    });

    const nextCtx: AuditContext = {
      authenticated: true,
      token: tokenHash,
      rawToken,
      userId: 'admin',
      userName: 'Administrateur',
      gender: 'male',
      branchId: branch.id,
      branchName: branch.name,
      isAdmin: true,
      adminUnlocked: true,
      permissions: createFullPermissions(),
    };

    res.json({
      ok: true,
      token: rawToken,
      auth: buildAuthStatusPayload(nextCtx),
    });
  });

  app.post('/api/auth/admin/lock', (_req: Request, res: Response) => {
    const cur = getCurrentAudit();
    if (cur.token) {
      const session = db
        .prepare('SELECT session_type FROM auth_sessions WHERE token = ?')
        .get(cur.token) as { session_type: string } | undefined;
      if (session?.session_type === 'admin' && !isMultiUserActive()) {
        db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(cur.token);
        const defBranch = ensureDefaultBranch();
        res.json({
          ok: true,
          token: '',
          auth: buildAuthStatusPayload({
            authenticated: false,
            token: '',
            rawToken: '',
            userId: '',
            userName: '',
            gender: 'male',
            branchId: defBranch.id,
            branchName: defBranch.name,
            isAdmin: false,
            adminUnlocked: false,
            permissions: null,
          }),
        });
        return;
      }
      db.prepare('UPDATE auth_sessions SET admin_unlocked = 0 WHERE token = ?').run(cur.token);
    }
    res.json({
      ok: true,
      token: cur.rawToken,
      auth: buildAuthStatusPayload({ ...cur, adminUnlocked: false }),
    });
  });

  app.post('/api/auth/admin/recover', (req: Request, res: Response) => {
    if (!isAdminConfigured()) {
      res.status(400).json({ error: 'ADMIN_NOT_CONFIGURED' });
      return;
    }
    const lockKeys = getLockoutKeysForAuth(req, 'admin');
    const retryAfterSeconds = getActiveLockoutRemainingSec(lockKeys);
    if (retryAfterSeconds > 0) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: 'RATE_LIMITED_LOCKOUT', retryAfterSeconds });
      return;
    }

    const body = req.body as {
      method?: 'security_question' | 'recovery_key';
      answer?: string;
      recoveryKey?: string;
      newPassword?: string;
    };
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const policy = getSecurityPolicy();
    if (newPassword.length < 4) {
      res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });
      return;
    }
    if (newPassword.length > MAX_SECRET_LENGTH) {
      res.status(400).json({ error: 'PASSWORD_TOO_LONG' });
      return;
    }
    if (!isPasswordStrongEnough(newPassword, policy.requireStrongPasswords)) {
      res.status(400).json({ error: 'WEAK_PASSWORD' });
      return;
    }

    let verified = false;
    if (body?.method === 'recovery_key' || (body?.recoveryKey && !body?.answer)) {
      const keyCandidate = String(body?.recoveryKey || '').trim().toUpperCase();
      verified = verifySecret(
        keyCandidate,
        getShopSetting('admin_recovery_key_hash'),
        getShopSetting('admin_recovery_key_salt')
      );
    } else {
      const ansCandidate = normalizeRecoveryAnswer(body?.answer || '');
      verified = verifySecret(
        ansCandidate,
        getShopSetting('admin_recovery_answer_hash'),
        getShopSetting('admin_recovery_answer_salt')
      );
    }

    if (!verified) {
      recordFailedAuthAttempt(req, lockKeys, 'admin:recover');
      res.status(401).json({ error: 'INVALID_RECOVERY_PROOF' });
      return;
    }

    clearFailedAuthAttempts(lockKeys);
    const pwdHashed = hashPortableUserSecret(newPassword);
    const newRecoveryKey = generateRecoveryKeyCode();
    const keyHashed = hashPortableUserSecret(newRecoveryKey.toUpperCase());

    const tx = db.transaction(() => {
      setShopSetting('admin_password_hash', pwdHashed.hash);
      setShopSetting('admin_password_salt', pwdHashed.salt);
      setShopSetting('admin_recovery_key_hash', keyHashed.hash);
      setShopSetting('admin_recovery_key_salt', keyHashed.salt);
    });
    tx();

    const cur = getCurrentAudit();
    let tokenHash = cur.token;
    let rawToken = cur.rawToken;
    if (tokenHash && cur.authenticated) {
      db.prepare('DELETE FROM auth_sessions WHERE token != ?').run(tokenHash);
      db.prepare('UPDATE auth_sessions SET admin_unlocked = 1 WHERE token = ?').run(tokenHash);
    } else {
      db.prepare('DELETE FROM auth_sessions').run();
      const defBranch = ensureDefaultBranch();
      const createdSession = createSessionRow({
        sessionType: 'admin',
        userId: 'admin',
        userName: 'Administrateur',
        gender: 'male',
        isAdmin: true,
        adminUnlocked: true,
        branchId: cur.branchId || defBranch.id,
        branchName: cur.branchName || defBranch.name,
        req,
      });
      tokenHash = createdSession.tokenHash;
      rawToken = createdSession.rawToken;
    }

    logSecurityEvent({
      eventType: 'ADMIN_RECOVERED',
      severity: 'medium',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: 'Administrateur',
      message: 'Mot de passe Administrateur réinitialisé via récupération (autres sessions révoquées).',
      blocked: false,
    });

    res.json({
      ok: true,
      token: rawToken,
      recoveryKey: newRecoveryKey,
      auth: buildAuthStatusPayload({
        ...cur,
        authenticated: true,
        token: tokenHash,
        rawToken,
        userId: cur.authenticated && cur.userId ? cur.userId : 'admin',
        userName: cur.authenticated && cur.userName ? cur.userName : 'Administrateur',
        isAdmin: cur.authenticated ? cur.isAdmin : true,
        adminUnlocked: true,
      }),
    });
  });

  app.put('/api/auth/admin/update', (req: Request, res: Response) => {
    const body = req.body as {
      currentPassword?: string;
      newPassword?: string;
      recoveryQuestion?: string;
      recoveryAnswer?: string;
      regenerateRecoveryKey?: boolean;
    };
    const curPwd = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    const hasSensitiveChanges = Boolean(
      (typeof body?.newPassword === 'string' && body.newPassword.length > 0) ||
        (typeof body?.recoveryQuestion === 'string' && body.recoveryQuestion.trim()) ||
        (typeof body?.recoveryAnswer === 'string' && normalizeRecoveryAnswer(body.recoveryAnswer)) ||
        body?.regenerateRecoveryKey
    );
    if (isAdminConfigured() && (hasSensitiveChanges || curPwd) && !verifyAdminPassword(curPwd)) {
      logSecurityEvent({
        eventType: 'ADMIN_UPDATE_DENIED',
        severity: 'high',
        ipAddress: getClientIp(req),
        userAgent: String(req.headers['user-agent'] || ''),
        routePath: req.path,
        username: getCurrentAudit().userName || 'Administrateur',
        message: 'Modification de sécurité refusée (mot de passe actuel manquant ou invalide).',
        blocked: true,
      });
      res.status(401).json({ error: 'INVALID_ADMIN_PASSWORD' });
      return;
    }
    const policy = getSecurityPolicy();
    let credentialsRotated = false;
    if (typeof body?.newPassword === 'string' && body.newPassword.length > 0) {
      if (body.newPassword.length < 4) {
        res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });
        return;
      }
      if (body.newPassword.length > MAX_SECRET_LENGTH) {
        res.status(400).json({ error: 'PASSWORD_TOO_LONG' });
        return;
      }
      if (!isPasswordStrongEnough(body.newPassword, policy.requireStrongPasswords)) {
        res.status(400).json({ error: 'WEAK_PASSWORD' });
        return;
      }
      const hashed = hashPortableUserSecret(body.newPassword);
      setShopSetting('admin_password_hash', hashed.hash);
      setShopSetting('admin_password_salt', hashed.salt);
      credentialsRotated = true;
    }
    if (typeof body?.recoveryQuestion === 'string' && body.recoveryQuestion.trim()) {
      setShopSetting('admin_recovery_question', body.recoveryQuestion.trim().slice(0, 160));
    }
    if (typeof body?.recoveryAnswer === 'string' && normalizeRecoveryAnswer(body.recoveryAnswer)) {
      const normalizedAns = normalizeRecoveryAnswer(body.recoveryAnswer);
      if (normalizedAns.length > MAX_SECRET_LENGTH) {
        res.status(400).json({ error: 'PASSWORD_TOO_LONG' });
        return;
      }
      const ansHashed = hashPortableUserSecret(normalizedAns);
      setShopSetting('admin_recovery_answer_hash', ansHashed.hash);
      setShopSetting('admin_recovery_answer_salt', ansHashed.salt);
      credentialsRotated = true;
    }
    let recoveryKey: string | undefined;
    if (body?.regenerateRecoveryKey) {
      recoveryKey = generateRecoveryKeyCode();
      const keyHashed = hashPortableUserSecret(recoveryKey.toUpperCase());
      setShopSetting('admin_recovery_key_hash', keyHashed.hash);
      setShopSetting('admin_recovery_key_salt', keyHashed.salt);
      credentialsRotated = true;
    }

    const cur = getCurrentAudit();
    if (credentialsRotated) {
      if (cur.token) {
        db.prepare('DELETE FROM auth_sessions WHERE token != ?').run(cur.token);
      } else {
        db.prepare('DELETE FROM auth_sessions').run();
      }
    }

    logSecurityEvent({
      eventType: 'ADMIN_SECURITY_UPDATED',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: cur.userName || 'Administrateur',
      message: 'Paramètres de sécurité Administrateur mis à jour.',
      blocked: false,
    });

    res.json({
      ok: true,
      recoveryKey,
      auth: buildAuthStatusPayload(cur),
    });
  });

  app.post('/api/auth/admin/vendor-challenge', (_req: Request, res: Response) => {
    if (!isAdminConfigured()) {
      res.status(400).json({ error: 'ADMIN_NOT_CONFIGURED' });
      return;
    }
    const vendorKeyInfo = getEffectiveVendorPublicKeyInfo();
    if (!vendorKeyInfo.parsed) {
      res.status(400).json({ error: 'VENDOR_RECOVERY_NOT_CONFIGURED' });
      return;
    }
    const installId = getOrCreateVendorInstallIdNode();
    const edition = getEffectiveAppEditionNode();
    const nonce = crypto.randomBytes(8).toString('hex').toUpperCase();
    const exp = Math.floor(Date.now() / 1000) + 1800; // 30 minutes validity
    const nonceHash = crypto.createHash('sha256').update(nonce).digest('hex');

    const tx = db.transaction(() => {
      setShopSetting('vendor_active_challenge_hash', nonceHash);
      setShopSetting('vendor_active_challenge_exp', String(exp));
      setShopSetting('vendor_active_challenge_edition', edition);
    });
    tx();

    const challengeCode = `CH1.${edition}.${installId}.${nonce}.${exp}`;
    res.json({
      ok: true,
      challengeCode,
      edition,
      installId,
      expiresAt: new Date(exp * 1000).toISOString(),
    });
  });

  app.post('/api/auth/admin/vendor-recover', (req: Request, res: Response) => {
    if (!isAdminConfigured()) {
      res.status(400).json({ error: 'ADMIN_NOT_CONFIGURED' });
      return;
    }
    const vendorKeyInfo = getEffectiveVendorPublicKeyInfo();
    if (!vendorKeyInfo.parsed) {
      res.status(400).json({ error: 'VENDOR_RECOVERY_NOT_CONFIGURED' });
      return;
    }
    const lockKeys = getLockoutKeysForAuth(req, 'admin');
    const retryAfterSeconds = getActiveLockoutRemainingSec(lockKeys);
    if (retryAfterSeconds > 0) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: 'RATE_LIMITED_LOCKOUT', retryAfterSeconds });
      return;
    }

    const body = req.body as { unlockCode?: string; newPassword?: string };
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : '';
    const policy = getSecurityPolicy();
    if (newPassword.length < 4) {
      res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });
      return;
    }
    if (newPassword.length > MAX_SECRET_LENGTH) {
      res.status(400).json({ error: 'PASSWORD_TOO_LONG' });
      return;
    }
    if (!isPasswordStrongEnough(newPassword, policy.requireStrongPasswords)) {
      res.status(400).json({ error: 'WEAK_PASSWORD' });
      return;
    }

    const parsedUnlock = parseVendorUnlockCodeNode(body?.unlockCode || '');
    const storedChallengeHash = getShopSetting('vendor_active_challenge_hash');
    const storedChallengeExp = Number(getShopSetting('vendor_active_challenge_exp') || '0');
    const storedEdition = sanitizeEditionLabelNode(
      getShopSetting('vendor_active_challenge_edition') || getEffectiveAppEditionNode()
    );
    const installId = getOrCreateVendorInstallIdNode();
    const nowUnix = Math.floor(Date.now() / 1000);

    let verified = false;
    let failureReason:
      | 'format_invalid'
      | 'challenge_missing'
      | 'challenge_expired'
      | 'challenge_mismatch'
      | 'signature_mismatch' = 'signature_mismatch';

    if (!parsedUnlock) {
      failureReason = 'format_invalid';
    } else if (!storedChallengeHash || storedChallengeExp <= 0) {
      failureReason = 'challenge_missing';
    } else if (nowUnix > storedChallengeExp) {
      failureReason = 'challenge_expired';
    } else if (parsedUnlock.exp !== storedChallengeExp) {
      failureReason = 'challenge_mismatch';
    } else {
      const candidateNonceHash = crypto
        .createHash('sha256')
        .update(parsedUnlock.nonce)
        .digest('hex');
      if (!safeEqualStrings(candidateNonceHash, storedChallengeHash)) {
        failureReason = 'challenge_mismatch';
      } else {
        const canonicalMsg = `GA-VENDOR-RECOVER-V1|${storedEdition}|${installId}|${parsedUnlock.nonce}|${parsedUnlock.exp}`;
        try {
          verified = crypto.verify(
            'sha256',
            Buffer.from(canonicalMsg, 'utf8'),
            { key: vendorKeyInfo.parsed.keyObj, dsaEncoding: 'ieee-p1363' },
            parsedUnlock.sigBuf
          );
        } catch {
          verified = false;
        }
        if (!verified) {
          failureReason = 'signature_mismatch';
        }
      }
    }

    if (!verified) {
      recordFailedAuthAttempt(req, lockKeys, 'admin:vendor_recover');
      logSecurityEvent({
        eventType: 'VENDOR_RECOVER_DENIED',
        severity: 'high',
        ipAddress: getClientIp(req),
        userAgent: String(req.headers['user-agent'] || ''),
        routePath: req.path,
        username: 'Administrateur',
        message: `Tentative de récupération Éditeur rejetée (${failureReason}).`,
        blocked: true,
      });
      res.status(401).json({ error: 'INVALID_VENDOR_UNLOCK_CODE', reason: failureReason });
      return;
    }

    clearFailedAuthAttempts(lockKeys);
    const pwdHashed = hashPortableUserSecret(newPassword);
    const newRecoveryKey = generateRecoveryKeyCode();
    const keyHashed = hashPortableUserSecret(newRecoveryKey.toUpperCase());

    const tx = db.transaction(() => {
      setShopSetting('admin_password_hash', pwdHashed.hash);
      setShopSetting('admin_password_salt', pwdHashed.salt);
      setShopSetting('admin_recovery_key_hash', keyHashed.hash);
      setShopSetting('admin_recovery_key_salt', keyHashed.salt);
      // Invalidate single-use challenge immediately
      setShopSetting('vendor_active_challenge_hash', '');
      setShopSetting('vendor_active_challenge_exp', '');
      setShopSetting('vendor_active_challenge_edition', '');
    });
    tx();

    const cur = getCurrentAudit();
    let tokenHash = cur.token;
    let rawToken = cur.rawToken;
    if (tokenHash && cur.authenticated) {
      db.prepare('DELETE FROM auth_sessions WHERE token != ?').run(tokenHash);
      db.prepare('UPDATE auth_sessions SET admin_unlocked = 1 WHERE token = ?').run(tokenHash);
    } else {
      db.prepare('DELETE FROM auth_sessions').run();
      const defBranch = ensureDefaultBranch();
      const createdSession = createSessionRow({
        sessionType: 'admin',
        userId: 'admin',
        userName: 'Administrateur',
        gender: 'male',
        isAdmin: true,
        adminUnlocked: true,
        branchId: cur.branchId || defBranch.id,
        branchName: cur.branchName || defBranch.name,
        req,
      });
      tokenHash = createdSession.tokenHash;
      rawToken = createdSession.rawToken;
    }

    logSecurityEvent({
      eventType: 'VENDOR_ADMIN_RECOVERED',
      severity: 'medium',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: 'Administrateur',
      message: `Mot de passe Administrateur réinitialisé via Assistance Éditeur (${storedEdition} · ${installId}).`,
      blocked: false,
    });

    res.json({
      ok: true,
      token: rawToken,
      recoveryKey: newRecoveryKey,
      auth: buildAuthStatusPayload({
        ...cur,
        authenticated: true,
        token: tokenHash,
        rawToken,
        userId: cur.authenticated && cur.userId ? cur.userId : 'admin',
        userName: cur.authenticated && cur.userName ? cur.userName : 'Administrateur',
        isAdmin: cur.authenticated ? cur.isAdmin : true,
        adminUnlocked: true,
      }),
    });
  });

  app.put('/api/auth/admin/vendor-config', (req: Request, res: Response) => {
    const body = req.body as {
      currentPassword?: string;
      publicKey?: string;
      edition?: string;
      supportWhatsapp?: string;
      remoteLicenseUrl?: string;
      trialDays?: number;
    };
    const curPwd = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
    if (isAdminConfigured() && !verifyAdminPassword(curPwd)) {
      logSecurityEvent({
        eventType: 'VENDOR_CONFIG_DENIED',
        severity: 'high',
        ipAddress: getClientIp(req),
        userAgent: String(req.headers['user-agent'] || ''),
        routePath: req.path,
        username: getCurrentAudit().userName || 'Administrateur',
        message: 'Modification configuration Éditeur refusée (mot de passe Administrateur invalide).',
        blocked: true,
      });
      res.status(401).json({ error: 'INVALID_ADMIN_PASSWORD' });
      return;
    }

    const builtIn = getBuiltInVendorPublicKeyNode();
    if (!builtIn && typeof body?.publicKey === 'string') {
      const trimmedPub = body.publicKey.trim();
      if (trimmedPub) {
        const parsedPub = parseVendorPublicKeyNode(trimmedPub);
        if (!parsedPub) {
          res.status(400).json({ error: 'INVALID_VENDOR_PUBLIC_KEY' });
          return;
        }
        setShopSetting('vendor_recovery_public_key', parsedPub.normalizedGapub);
      }
    }

    const remoteInfo = getEffectiveLicenseRemoteUrlNode();
    if (!remoteInfo.pinnedByEnv && typeof body?.remoteLicenseUrl === 'string') {
      const trimmedRemote = body.remoteLicenseUrl.trim();
      if (!trimmedRemote) {
        setShopSetting('license_remote_url', '');
      } else {
        if (!isSafeHttpUrlNode(trimmedRemote)) {
          res.status(400).json({ error: 'INVALID_LICENSE_REMOTE_URL' });
          return;
        }
        setShopSetting('license_remote_url', trimmedRemote.replace(/\/+$/, ''));
      }
    }

    if (typeof body?.trialDays === 'number' && Number.isFinite(body.trialDays)) {
      const clampedDays = Math.max(1, Math.min(365, Math.round(body.trialDays)));
      setShopSetting('license_trial_days', String(clampedDays));
    }

    if (typeof body?.edition === 'string' && body.edition.trim()) {
      setShopSetting('vendor_app_edition', sanitizeEditionLabelNode(body.edition));
    }
    if (typeof body?.supportWhatsapp === 'string') {
      setShopSetting('vendor_support_whatsapp', body.supportWhatsapp.trim().slice(0, 40));
    }

    const cur = getCurrentAudit();
    logSecurityEvent({
      eventType: 'VENDOR_CONFIG_UPDATED',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: cur.userName || 'Administrateur',
      message: 'Configuration Assistance Éditeur & Licence mise à jour.',
      blocked: false,
    });

    res.json({
      ok: true,
      auth: buildAuthStatusPayload(cur),
    });
  });

  app.get('/api/license/status', (_req: Request, res: Response) => {
    const license = evaluateServerLicenseState();
    res.json({ ok: true, license });
  });

  app.post('/api/license/activate', (req: Request, res: Response) => {
    const vendorKeyInfo = getEffectiveVendorPublicKeyInfo();
    if (!vendorKeyInfo.parsed) {
      res.status(400).json({ error: 'VENDOR_RECOVERY_NOT_CONFIGURED' });
      return;
    }

    const lockKeys = getLockoutKeysForAuth(req, 'license');
    const retryAfterSeconds = getActiveLockoutRemainingSec(lockKeys);
    if (retryAfterSeconds > 0) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: 'RATE_LIMITED_LOCKOUT', retryAfterSeconds });
      return;
    }

    const body = req.body as { licenseCode?: string };
    const rawCode = typeof body?.licenseCode === 'string' ? body.licenseCode.replace(/\s+/g, '').trim() : '';
    const installId = getOrCreateVendorInstallIdNode();
    const edition = getEffectiveAppEditionNode();
    const preState = evaluateServerLicenseState();

    const verification = verifyVendorLicenseCodeNode({
      publicKeyObj: vendorKeyInfo.parsed.keyObj,
      edition,
      installId,
      licenseCode: rawCode,
      nowUnix: Math.floor(
        Math.max(Date.now(), Date.parse(preState.trialStartedAt) || Date.now()) / 1000
      ),
    });

    if (!verification.ok) {
      recordFailedAuthAttempt(req, lockKeys, 'license:activate');
      const errMap: Record<typeof verification.reason, string> = {
        FORMAT: 'LICENSE_INVALID_FORMAT',
        EDITION_MISMATCH: 'LICENSE_WRONG_EDITION',
        INSTALL_MISMATCH: 'LICENSE_WRONG_DEVICE',
        EXPIRED: 'LICENSE_CODE_EXPIRED',
        INVALID_SIGNATURE: 'LICENSE_INVALID_SIGNATURE',
      };
      logSecurityEvent({
        eventType: 'LICENSE_ACTIVATION_DENIED',
        severity: 'medium',
        ipAddress: getClientIp(req),
        userAgent: String(req.headers['user-agent'] || ''),
        routePath: req.path,
        username: getCurrentAudit().userName || 'client',
        message: `Activation de licence refusée (${verification.reason}).`,
        blocked: true,
      });
      res.status(400).json({ error: errMap[verification.reason] });
      return;
    }

    clearFailedAuthAttempts(lockKeys);
    const nowIso = new Date().toISOString();
    const tx = db.transaction(() => {
      setShopSetting('license_offline_token', rawCode);
      setShopSetting('license_activated_at', nowIso);
      if (getShopSetting('license_remote_status') === 'expired') {
        setShopSetting('license_remote_status', '');
      }
    });
    tx();

    const updated = evaluateServerLicenseState();
    logSecurityEvent({
      eventType: 'LICENSE_ACTIVATED',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: getCurrentAudit().userName || 'client',
      message: `Licence ${verification.parsed.plan} activée (${verification.parsed.nonce}).`,
      blocked: false,
    });

    res.json({
      ok: true,
      license: updated,
      auth: buildAuthStatusPayload(getCurrentAudit()),
    });
  });

  app.post('/api/license/sync-check', async (_req: Request, res: Response) => {
    const result = await syncRemoteLicenseStatusNode();
    res.json({
      ok: true,
      reachable: result.reachable,
      license: result.license,
      auth: buildAuthStatusPayload(getCurrentAudit()),
    });
  });

  // Central remote license server endpoints (for hosted vendor server instances)
  const isVendorMasterAuthorized = (req: Request): { ok: boolean; configured: boolean } => {
    const expected = (process.env.VENDOR_MASTER_TOKEN || '').trim();
    if (!expected) return { ok: false, configured: false };
    const authHeader = String(req.headers.authorization || '').trim();
    const bearer = authHeader.toLowerCase().startsWith('bearer ')
      ? authHeader.slice(7).trim()
      : String(req.headers['x-vendor-token'] || '').trim();
    return {
      ok: Boolean(bearer) && safeEqualStrings(bearer, expected),
      configured: true,
    };
  };

  app.get('/api/license/check', (req: Request, res: Response) => {
    const installId = String(req.query.installId || '').trim().toUpperCase().slice(0, 32);
    const edition = sanitizeEditionLabelNode(String(req.query.edition || 'ALPHA'));
    if (!installId) {
      res.status(400).json({ error: 'INSTALL_ID_REQUIRED' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM vendor_licenses WHERE install_id = ?')
      .get(installId) as
      | {
          install_id: string;
          client_name: string;
          edition: string;
          status: string;
          plan: string;
          expires_at: string;
          trial_days: number;
          license_code: string;
          message: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;

    const nowIso = new Date().toISOString();
    if (!row) {
      const defaultTrialDays = getBuiltInTrialDaysNode();
      db.prepare(
        `INSERT INTO vendor_licenses (
          install_id, client_name, edition, status, plan, expires_at, trial_days,
          license_code, message, notes, created_at, updated_at
        ) VALUES (?, '', ?, 'trial', 'TRIAL', '', ?, '', '', '', ?, ?)`
      ).run(installId, edition, defaultTrialDays, nowIso, nowIso);
      res.json({
        installId,
        edition,
        status: 'trial',
        plan: 'TRIAL',
        expiresAt: '',
        trialDays: defaultTrialDays,
        licenseCode: '',
        message: '',
        serverTime: nowIso,
      });
      return;
    }

    let effectiveStatus = row.status || 'trial';
    if (
      effectiveStatus === 'active' &&
      row.expires_at &&
      !Number.isNaN(Date.parse(row.expires_at)) &&
      Date.now() > Date.parse(row.expires_at)
    ) {
      effectiveStatus = 'expired';
    }

    res.json({
      installId: row.install_id,
      edition: row.edition,
      status: effectiveStatus,
      plan: row.plan,
      expiresAt: row.expires_at,
      trialDays: row.trial_days || 7,
      licenseCode: row.license_code,
      message: row.message,
      serverTime: nowIso,
    });
  });

  app.get('/api/vendor/licenses', (req: Request, res: Response) => {
    const auth = isVendorMasterAuthorized(req);
    if (!auth.configured) {
      res.status(503).json({ error: 'VENDOR_MASTER_TOKEN_NOT_CONFIGURED' });
      return;
    }
    if (!auth.ok) {
      res.status(401).json({ error: 'UNAUTHORIZED_VENDOR_TOKEN' });
      return;
    }
    const rows = db
      .prepare('SELECT * FROM vendor_licenses ORDER BY updated_at DESC, created_at DESC')
      .all();
    res.json({ ok: true, licenses: rows });
  });

  app.post('/api/vendor/licenses', (req: Request, res: Response) => {
    const auth = isVendorMasterAuthorized(req);
    if (!auth.configured) {
      res.status(503).json({ error: 'VENDOR_MASTER_TOKEN_NOT_CONFIGURED' });
      return;
    }
    if (!auth.ok) {
      res.status(401).json({ error: 'UNAUTHORIZED_VENDOR_TOKEN' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const installId = String(body?.installId || '').trim().toUpperCase().slice(0, 32);
    if (!installId) {
      res.status(400).json({ error: 'INSTALL_ID_REQUIRED' });
      return;
    }
    const clientName = String(body?.clientName || '').trim().slice(0, 140);
    const edition = sanitizeEditionLabelNode(String(body?.edition || 'ALPHA'));
    const statusRaw = String(body?.status || 'active').trim().toLowerCase();
    const status = ['trial', 'active', 'suspended', 'expired'].includes(statusRaw)
      ? statusRaw
      : 'active';
    const planRaw = String(body?.plan || (status === 'active' ? 'FULL' : 'TRIAL')).trim().toUpperCase();
    const plan = ['TRIAL', 'TRIAL_EXT', 'FULL', 'SUB'].includes(planRaw) ? planRaw : 'FULL';
    const expiresAt = typeof body?.expiresAt === 'string' ? body.expiresAt.trim().slice(0, 40) : '';
    const trialDays = Math.max(1, Math.min(365, Number(body?.trialDays) || 7));
    const licenseCode = typeof body?.licenseCode === 'string' ? body.licenseCode.trim().slice(0, 400) : '';
    const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 300) : '';
    const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 400) : '';
    const nowIso = new Date().toISOString();

    const existing = db
      .prepare('SELECT created_at FROM vendor_licenses WHERE install_id = ?')
      .get(installId) as { created_at: string } | undefined;

    db.prepare(
      `INSERT OR REPLACE INTO vendor_licenses (
        install_id, client_name, edition, status, plan, expires_at, trial_days,
        license_code, message, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      installId,
      clientName,
      edition,
      status,
      plan,
      expiresAt,
      trialDays,
      licenseCode,
      message,
      notes,
      existing?.created_at || nowIso,
      nowIso
    );

    const saved = db
      .prepare('SELECT * FROM vendor_licenses WHERE install_id = ?')
      .get(installId);
    res.json({ ok: true, license: saved });
  });

  app.delete('/api/vendor/licenses/:installId', (req: Request, res: Response) => {
    const auth = isVendorMasterAuthorized(req);
    if (!auth.configured) {
      res.status(503).json({ error: 'VENDOR_MASTER_TOKEN_NOT_CONFIGURED' });
      return;
    }
    if (!auth.ok) {
      res.status(401).json({ error: 'UNAUTHORIZED_VENDOR_TOKEN' });
      return;
    }
    const installId = String(req.params.installId || '').trim().toUpperCase();
    db.prepare('DELETE FROM vendor_licenses WHERE install_id = ?').run(installId);
    res.json({ ok: true });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as {
      userId?: string;
      username?: string;
      password?: string;
      branchId?: string;
    };
    const password = typeof body?.password === 'string' ? body.password : '';
    const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    const targetLabel = username || userId || 'unknown';
    const lockKeys = getLockoutKeysForAuth(req, 'user', targetLabel);
    const retryAfterSeconds = getActiveLockoutRemainingSec(lockKeys);
    if (retryAfterSeconds > 0) {
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: 'RATE_LIMITED_LOCKOUT', retryAfterSeconds });
      return;
    }

    const userRow = userId
      ? (db
          .prepare('SELECT * FROM app_users WHERE id = ? AND is_active = 1')
          .get(userId) as AppUserRow | undefined)
      : username
        ? (db
            .prepare(
              'SELECT * FROM app_users WHERE (LOWER(TRIM(username)) = LOWER(?) OR LOWER(TRIM(full_name)) = LOWER(?)) AND is_active = 1 LIMIT 1'
            )
            .get(username, username) as AppUserRow | undefined)
        : undefined;

    if (!userRow || !verifySecret(password, userRow.password_hash, userRow.password_salt)) {
      recordFailedAuthAttempt(req, lockKeys, userRow?.full_name || targetLabel);
      res.status(401).json({ error: 'INVALID_CREDENTIALS' });
      return;
    }

    // Upgrade legacy 128-hex scrypt user hashes to portable 64-hex PBKDF2-SHA256 on successful login
    if (String(userRow.password_hash || '').trim().length !== 64) {
      try {
        const portable = hashPortableUserSecret(password);
        db.prepare(
          'UPDATE app_users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?'
        ).run(portable.hash, portable.salt, new Date().toISOString(), userRow.id);
      } catch {
        // Non-fatal: login still succeeds
      }
    }

    clearFailedAuthAttempts(lockKeys);
    const mappedUser = mapAppUserRow(userRow);
    const defBranch = ensureDefaultBranch();
    const targetBranchId =
      (typeof body?.branchId === 'string' && body.branchId.trim()) ||
      mappedUser.defaultBranchId ||
      defBranch.id;
    const branchRow =
      (db
        .prepare('SELECT * FROM branches WHERE id = ? AND is_active = 1')
        .get(targetBranchId) as BranchRow | undefined) || defBranch;

    const cur = getCurrentAudit();
    if (cur.token) {
      db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(cur.token);
    }

    const { rawToken, tokenHash } = createSessionRow({
      sessionType: 'user',
      userId: mappedUser.id,
      userName: mappedUser.fullName,
      gender: mappedUser.gender,
      isAdmin: mappedUser.isAdmin,
      adminUnlocked: false,
      branchId: branchRow.id,
      branchName: branchRow.name,
      req,
    });

    logSecurityEvent({
      eventType: 'USER_LOGIN',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: mappedUser.fullName,
      message: `Connexion utilisateur ${mappedUser.fullName} (${branchRow.name}).`,
      blocked: false,
    });

    const nextCtx: AuditContext = {
      authenticated: true,
      token: tokenHash,
      rawToken,
      userId: mappedUser.id,
      userName: mappedUser.fullName,
      gender: mappedUser.gender,
      branchId: branchRow.id,
      branchName: branchRow.name,
      isAdmin: mappedUser.isAdmin,
      adminUnlocked: false,
      permissions: mappedUser.permissions,
    };

    res.json({
      ok: true,
      token: rawToken,
      auth: buildAuthStatusPayload(nextCtx),
    });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    const cur = getCurrentAudit();
    if (cur.token) {
      db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(cur.token);
    }
    const defBranch = ensureDefaultBranch();
    res.json({
      ok: true,
      auth: buildAuthStatusPayload({
        authenticated: false,
        token: '',
        rawToken: '',
        userId: '',
        userName: '',
        gender: 'male',
        branchId: defBranch.id,
        branchName: defBranch.name,
        isAdmin: false,
        adminUnlocked: false,
        permissions: null,
      }),
    });
  });

  app.post('/api/auth/switch-branch', (req: Request, res: Response) => {
    const body = req.body as { branchId?: string };
    const branchId = typeof body?.branchId === 'string' ? body.branchId.trim() : '';
    const branch = branchId
      ? (db
          .prepare('SELECT * FROM branches WHERE id = ? AND is_active = 1')
          .get(branchId) as BranchRow | undefined)
      : undefined;
    if (!branch) {
      res.status(404).json({ error: 'Branch not found' });
      return;
    }
    const cur = getCurrentAudit();
    if (cur.token) {
      db.prepare(
        'UPDATE auth_sessions SET active_branch_id = ?, active_branch_name = ? WHERE token = ?'
      ).run(branch.id, branch.name, cur.token);
    }
    res.json({
      ok: true,
      auth: buildAuthStatusPayload({
        ...cur,
        branchId: branch.id,
        branchName: branch.name,
      }),
    });
  });

  // --- Admin Intrusion Shield & Security Monitoring Routes ---
  const buildSecurityOverviewPayload = (currentTokenHash: string): SecurityOverview => {
    cleanupExpiredSessions();
    const policy = getSecurityPolicy();
    const nowMs = Date.now();
    const lockouts: SecurityLockoutEntry[] = [];
    for (const [key, entry] of authFailureMap.entries()) {
      if (entry.lockedUntilMs > nowMs) {
        lockouts.push({
          key,
          reason: entry.reason || key,
          failedCount: entry.failedCount,
          lockedUntil: new Date(entry.lockedUntilMs).toISOString(),
          lastIp: entry.lastIp,
        });
      }
    }

    const sessionRows = db
      .prepare('SELECT * FROM auth_sessions ORDER BY created_at DESC LIMIT 100')
      .all() as AuthSessionRow[];
    const activeSessions: SecurityActiveSession[] = sessionRows.map((s) => ({
      sessionIdPrefix: s.token.slice(0, 10),
      sessionType: s.session_type === 'admin' ? 'admin' : 'user',
      userName: s.user_name || s.user_id || 'Utilisateur',
      branchName: s.active_branch_name || '',
      ipAddress: s.ip_address || '—',
      userAgent: s.user_agent || '',
      createdAt: s.created_at,
      lastActiveAt: s.last_active_at || s.created_at,
      expiresAt: s.expires_at,
      isCurrent: Boolean(currentTokenHash && s.token === currentTokenHash),
    }));

    const since24h = new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();
    const blockedCountRow = db
      .prepare('SELECT COUNT(*) as cnt FROM security_events WHERE blocked = 1 AND created_at >= ?')
      .get(since24h) as { cnt: number };

    const eventRows = db
      .prepare('SELECT * FROM security_events ORDER BY created_at DESC LIMIT 60')
      .all() as SecurityEventRow[];
    const recentEvents: SecurityEvent[] = eventRows.map((r) => ({
      id: r.id,
      eventType: r.event_type,
      severity: (['low', 'medium', 'high', 'critical'].includes(r.severity)
        ? r.severity
        : 'medium') as SecuritySeverity,
      ipAddress: r.ip_address || '',
      userAgent: r.user_agent || '',
      routePath: r.route_path || '',
      username: r.username || '',
      message: r.message || '',
      blocked: Boolean(r.blocked),
      createdAt: r.created_at,
    }));

    return {
      policy,
      lockedCount: lockouts.length,
      blockedCount24h: Number(blockedCountRow?.cnt) || 0,
      activeSessionsCount: activeSessions.length,
      lockouts,
      activeSessions,
      recentEvents,
    };
  };

  app.get('/api/security/overview', (_req: Request, res: Response) => {
    const cur = getCurrentAudit();
    res.json(buildSecurityOverviewPayload(cur.token));
  });

  app.put('/api/security/policy', (req: Request, res: Response) => {
    const nextPolicy = saveSecurityPolicy(req.body as SecurityPolicy);
    const cur = getCurrentAudit();
    logSecurityEvent({
      eventType: 'SECURITY_POLICY_UPDATED',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: cur.userName || 'Administrateur',
      message: `Politique mise à jour : max ${nextPolicy.maxFailedAttempts} tentatives, blocage ${nextPolicy.lockoutMinutes} min.`,
      blocked: false,
    });
    res.json({ ok: true, policy: nextPolicy, overview: buildSecurityOverviewPayload(cur.token) });
  });

  app.post('/api/security/lockouts/clear', (req: Request, res: Response) => {
    const body = req.body as { key?: string };
    const key = typeof body?.key === 'string' ? body.key.trim() : '';
    const cur = getCurrentAudit();
    if (key) {
      authFailureMap.delete(key);
    } else {
      authFailureMap.clear();
    }
    logSecurityEvent({
      eventType: 'LOCKOUT_CLEARED',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: cur.userName || 'Administrateur',
      message: key ? `Blocage levé pour ${key}.` : 'Tous les blocages temporaires ont été levés.',
      blocked: false,
    });
    res.json({ ok: true, overview: buildSecurityOverviewPayload(cur.token) });
  });

  app.post('/api/security/sessions/revoke', (req: Request, res: Response) => {
    const body = req.body as {
      sessionIdPrefix?: string;
      sessionPrefix?: string;
      all?: boolean;
      keepCurrent?: boolean;
    };
    const cur = getCurrentAudit();
    const rawPrefix = body?.sessionIdPrefix ?? body?.sessionPrefix;
    const prefix = typeof rawPrefix === 'string' ? rawPrefix.trim() : '';
    let revokedCount = 0;

    if (body?.all) {
      if (body.keepCurrent && cur.token) {
        const result = db.prepare('DELETE FROM auth_sessions WHERE token != ?').run(cur.token);
        revokedCount = result.changes;
      } else {
        const result = db.prepare('DELETE FROM auth_sessions').run();
        revokedCount = result.changes;
      }
    } else if (/^[a-f0-9]{6,64}$/i.test(prefix)) {
      const result = db.prepare('DELETE FROM auth_sessions WHERE token LIKE ?').run(`${prefix}%`);
      revokedCount = result.changes;
    } else {
      res.status(400).json({ error: 'INVALID_SESSION_SELECTOR' });
      return;
    }

    logSecurityEvent({
      eventType: 'SESSIONS_REVOKED',
      severity: 'medium',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: cur.userName || 'Administrateur',
      message: body?.all
        ? `Verrouillage d'urgence : ${revokedCount} session(s) révoquée(s).`
        : `${revokedCount} session révoquée (${prefix}...).`,
      blocked: false,
    });

    res.json({
      ok: true,
      revoked: revokedCount,
      revokedCount,
      overview: buildSecurityOverviewPayload(cur.token),
    });
  });

  app.delete('/api/security/events', (req: Request, res: Response) => {
    const cur = getCurrentAudit();
    db.prepare('DELETE FROM security_events').run();
    logSecurityEvent({
      eventType: 'SECURITY_LOG_CLEARED',
      severity: 'low',
      ipAddress: getClientIp(req),
      userAgent: String(req.headers['user-agent'] || ''),
      routePath: req.path,
      username: cur.userName || 'Administrateur',
      message: 'Journal des événements de sécurité réinitialisé par l’administrateur.',
      blocked: false,
    });
    res.json({ ok: true, overview: buildSecurityOverviewPayload(cur.token) });
  });

  // --- Branches Management ---
  app.get('/api/branches', (_req: Request, res: Response) => {
    ensureDefaultBranch();
    const rows = db
      .prepare('SELECT * FROM branches ORDER BY is_default DESC, created_at ASC')
      .all() as BranchRow[];
    res.json({ branches: rows.map(mapBranchRow) });
  });

  app.post('/api/branches', (req: Request, res: Response) => {
    const body = req.body as {
      code?: string;
      name?: string;
      address?: string;
      phone?: string;
      managerName?: string;
      warehouseId?: string;
      notes?: string;
      isActive?: boolean;
      isDefault?: boolean;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Branch name is required' });
      return;
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    let code =
      typeof body?.code === 'string' && body.code.trim()
        ? body.code.trim().toUpperCase().slice(0, 24)
        : generateNextBranchCode();
    if (db.prepare('SELECT id FROM branches WHERE code = ?').get(code)) {
      code = generateNextBranchCode();
    }

    let warehouseId = typeof body?.warehouseId === 'string' ? body.warehouseId.trim() : '';
    let warehouseName = '';
    if (warehouseId) {
      const wh = db.prepare('SELECT id, name FROM warehouses WHERE id = ?').get(warehouseId) as
        | { id: string; name: string }
        | undefined;
      if (wh) {
        warehouseName = wh.name;
      } else {
        warehouseId = '';
      }
    }

    const isActive = body?.isActive === false ? 0 : 1;
    const isDefault = Boolean(body?.isDefault) ? 1 : 0;

    const tx = db.transaction(() => {
      if (isDefault) {
        db.prepare('UPDATE branches SET is_default = 0').run();
      }
      db.prepare(
        `INSERT INTO branches (
          id, code, name, address, phone, manager_name, warehouse_id, warehouse_name,
          notes, is_active, is_default, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        code,
        name,
        typeof body?.address === 'string' ? body.address.trim() : '',
        typeof body?.phone === 'string' ? body.phone.trim() : '',
        typeof body?.managerName === 'string' ? body.managerName.trim() : '',
        warehouseId,
        warehouseName,
        typeof body?.notes === 'string' ? body.notes.trim() : '',
        isActive,
        isDefault,
        now,
        now
      );
    });
    tx();

    const row = db.prepare('SELECT * FROM branches WHERE id = ?').get(id) as BranchRow;
    res.status(201).json({ branch: mapBranchRow(row) });
  });

  app.put('/api/branches/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM branches WHERE id = ?').get(req.params.id) as
      | BranchRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Branch not found' });
      return;
    }

    const body = req.body as {
      name?: string;
      address?: string;
      phone?: string;
      managerName?: string;
      warehouseId?: string;
      notes?: string;
      isActive?: boolean;
      isDefault?: boolean;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Branch name is required' });
      return;
    }

    let warehouseId =
      typeof body?.warehouseId === 'string' ? body.warehouseId.trim() : existing.warehouse_id;
    let warehouseName = existing.warehouse_name;
    if (warehouseId) {
      const wh = db.prepare('SELECT id, name FROM warehouses WHERE id = ?').get(warehouseId) as
        | { id: string; name: string }
        | undefined;
      if (wh) {
        warehouseName = wh.name;
      } else {
        warehouseId = '';
        warehouseName = '';
      }
    } else {
      warehouseName = '';
    }

    const now = new Date().toISOString();
    const isDefault =
      body?.isDefault !== undefined ? (body.isDefault ? 1 : 0) : existing.is_default;
    const isActive =
      isDefault === 1
        ? 1
        : body?.isActive !== undefined
          ? body.isActive
            ? 1
            : 0
          : existing.is_active;

    const tx = db.transaction(() => {
      if (isDefault) {
        db.prepare('UPDATE branches SET is_default = 0').run();
      }
      db.prepare(
        `UPDATE branches SET
          name = ?, address = ?, phone = ?, manager_name = ?,
          warehouse_id = ?, warehouse_name = ?, notes = ?,
          is_active = ?, is_default = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        name,
        typeof body?.address === 'string' ? body.address.trim() : existing.address,
        typeof body?.phone === 'string' ? body.phone.trim() : existing.phone,
        typeof body?.managerName === 'string' ? body.managerName.trim() : existing.manager_name,
        warehouseId,
        warehouseName,
        typeof body?.notes === 'string' ? body.notes.trim() : existing.notes,
        isActive,
        isDefault,
        now,
        existing.id
      );
      db.prepare('UPDATE auth_sessions SET active_branch_name = ? WHERE active_branch_id = ?').run(
        name,
        existing.id
      );
    });
    tx();

    const updated = db.prepare('SELECT * FROM branches WHERE id = ?').get(existing.id) as BranchRow;
    res.json({ branch: mapBranchRow(updated) });
  });

  app.delete('/api/branches/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM branches WHERE id = ?').get(req.params.id) as
      | BranchRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Branch not found' });
      return;
    }
    const countRow = db.prepare('SELECT COUNT(*) as cnt FROM branches').get() as { cnt: number };
    if ((Number(countRow?.cnt) || 0) <= 1) {
      res.status(400).json({ error: 'CANNOT_DELETE_LAST_BRANCH' });
      return;
    }

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM branches WHERE id = ?').run(existing.id);
      const fallback = ensureDefaultBranch();
      db.prepare('UPDATE app_users SET default_branch_id = ? WHERE default_branch_id = ?').run(
        fallback.id,
        existing.id
      );
      db.prepare(
        'UPDATE auth_sessions SET active_branch_id = ?, active_branch_name = ? WHERE active_branch_id = ?'
      ).run(fallback.id, fallback.name, existing.id);
    });
    tx();
    res.json({ ok: true });
  });

  // --- Users Management (Unlimited Users with RBAC & Section Visibility) ---
  app.get('/api/users', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM app_users ORDER BY is_admin DESC, created_at ASC')
      .all() as AppUserRow[];
    res.json({ users: rows.map(mapAppUserRow) });
  });

  app.post('/api/users', (req: Request, res: Response) => {
    const body = req.body as {
      username?: string;
      fullName?: string;
      gender?: string;
      password?: string;
      isAdmin?: boolean;
      isActive?: boolean;
      defaultBranchId?: string;
      permissions?: UserPermissions;
    };
    const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
    const rawUsername = typeof body?.username === 'string' ? body.username.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!fullName) {
      res.status(400).json({ error: 'Full name is required' });
      return;
    }
    if (password.length < 4) {
      res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });
      return;
    }
    if (password.length > MAX_SECRET_LENGTH) {
      res.status(400).json({ error: 'PASSWORD_TOO_LONG' });
      return;
    }
    if (!isPasswordStrongEnough(password, getSecurityPolicy().requireStrongPasswords)) {
      res.status(400).json({ error: 'WEAK_PASSWORD' });
      return;
    }

    let username =
      rawUsername ||
      fullName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.|\.$/g, '') ||
      `user${Date.now()}`;
    let suffix = 2;
    const baseUsername = username;
    while (db.prepare('SELECT id FROM app_users WHERE LOWER(username) = LOWER(?)').get(username)) {
      username = `${baseUsername}${suffix}`;
      suffix += 1;
    }

    const defBranch = ensureDefaultBranch();
    const branchId =
      typeof body?.defaultBranchId === 'string' && body.defaultBranchId.trim()
        ? body.defaultBranchId.trim()
        : defBranch.id;
    const gender: UserGender = body?.gender === 'female' ? 'female' : 'male';
    const isAdmin = Boolean(body?.isAdmin);
    const isActive = body?.isActive === false ? 0 : 1;
    const perms = normalizeUserPermissions(body?.permissions, isAdmin);
    const hashed = hashPortableUserSecret(password);
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    db.prepare(
      `INSERT INTO app_users (
        id, username, full_name, gender, password_hash, password_salt,
        is_admin, is_active, default_branch_id, permissions_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      username,
      fullName,
      gender,
      hashed.hash,
      hashed.salt,
      isAdmin ? 1 : 0,
      isActive,
      branchId,
      JSON.stringify(perms),
      now,
      now
    );

    const created = db.prepare('SELECT * FROM app_users WHERE id = ?').get(id) as AppUserRow;
    res.status(201).json({ user: mapAppUserRow(created) });
  });

  app.put('/api/users/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM app_users WHERE id = ?').get(req.params.id) as
      | AppUserRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const body = req.body as {
      username?: string;
      fullName?: string;
      gender?: string;
      password?: string;
      isAdmin?: boolean;
      isActive?: boolean;
      defaultBranchId?: string;
      permissions?: UserPermissions;
    };
    const fullName =
      typeof body?.fullName === 'string' && body.fullName.trim()
        ? body.fullName.trim()
        : existing.full_name;
    let username =
      typeof body?.username === 'string' && body.username.trim()
        ? body.username.trim()
        : existing.username;
    const conflict = db
      .prepare('SELECT id FROM app_users WHERE LOWER(username) = LOWER(?) AND id != ?')
      .get(username, existing.id);
    if (conflict) {
      res.status(409).json({ error: 'USERNAME_TAKEN' });
      return;
    }

    const gender: UserGender =
      body?.gender !== undefined
        ? body.gender === 'female'
          ? 'female'
          : 'male'
        : existing.gender === 'female'
          ? 'female'
          : 'male';
    const isAdmin = body?.isAdmin !== undefined ? Boolean(body.isAdmin) : Boolean(existing.is_admin);
    const isActive =
      body?.isActive !== undefined ? (body.isActive ? 1 : 0) : existing.is_active;
    const defaultBranchId =
      typeof body?.defaultBranchId === 'string'
        ? body.defaultBranchId.trim()
        : existing.default_branch_id;
    const perms = normalizeUserPermissions(
      body?.permissions ?? JSON.parse(existing.permissions_json || '{}'),
      isAdmin
    );

    let pwdHash = existing.password_hash;
    let pwdSalt = existing.password_salt;
    if (typeof body?.password === 'string' && body.password.length > 0) {
      if (body.password.length < 4) {
        res.status(400).json({ error: 'PASSWORD_TOO_SHORT' });
        return;
      }
      if (body.password.length > MAX_SECRET_LENGTH) {
        res.status(400).json({ error: 'PASSWORD_TOO_LONG' });
        return;
      }
      if (!isPasswordStrongEnough(body.password, getSecurityPolicy().requireStrongPasswords)) {
        res.status(400).json({ error: 'WEAK_PASSWORD' });
        return;
      }
      const nextPwd = hashPortableUserSecret(body.password);
      pwdHash = nextPwd.hash;
      pwdSalt = nextPwd.salt;
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE app_users SET
          username = ?, full_name = ?, gender = ?, password_hash = ?, password_salt = ?,
          is_admin = ?, is_active = ?, default_branch_id = ?, permissions_json = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        username,
        fullName,
        gender,
        pwdHash,
        pwdSalt,
        isAdmin ? 1 : 0,
        isActive,
        defaultBranchId,
        JSON.stringify(perms),
        now,
        existing.id
      );
      if (!isActive) {
        db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(existing.id);
      } else {
        db.prepare(
          'UPDATE auth_sessions SET user_name = ?, user_gender = ?, is_admin = ? WHERE user_id = ?'
        ).run(fullName, gender, isAdmin ? 1 : 0, existing.id);
      }
    });
    tx();

    const updated = db.prepare('SELECT * FROM app_users WHERE id = ?').get(existing.id) as AppUserRow;
    res.json({ user: mapAppUserRow(updated) });
  });

  app.delete('/api/users/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT id FROM app_users WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM auth_sessions WHERE user_id = ?').run(req.params.id);
      db.prepare('DELETE FROM app_users WHERE id = ?').run(req.params.id);
    });
    tx();
    res.json({ ok: true });
  });

  app.get('/api/next-code', (req: Request, res: Response) => {
    const name = typeof req.query.name === 'string' ? req.query.name : '';
    const excludeId = typeof req.query.excludeId === 'string' ? req.query.excludeId : undefined;
    const code = generateNextProductCode(name, excludeId);
    res.json({ code });
  });

  app.get('/api/products', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    let rows: ProductRow[];

    if (q) {
      const pattern = `%${q}%`;
      rows = db
        .prepare(
          `SELECT DISTINCT p.* FROM products p
           LEFT JOIN product_photos ph ON ph.product_id = p.id
           WHERE p.name LIKE ? COLLATE NOCASE
              OR p.name_fr LIKE ? COLLATE NOCASE
              OR p.name_en LIKE ? COLLATE NOCASE
              OR p.name_es LIKE ? COLLATE NOCASE
              OR p.name_ar LIKE ? COLLATE NOCASE
              OR p.code LIKE ? COLLATE NOCASE
              OR p.supplier LIKE ? COLLATE NOCASE
              OR p.category LIKE ? COLLATE NOCASE
              OR p.category_fr LIKE ? COLLATE NOCASE
              OR p.category_en LIKE ? COLLATE NOCASE
              OR p.category_es LIKE ? COLLATE NOCASE
              OR p.category_ar LIKE ? COLLATE NOCASE
              OR p.color LIKE ? COLLATE NOCASE
              OR p.color_fr LIKE ? COLLATE NOCASE
              OR p.color_en LIKE ? COLLATE NOCASE
              OR p.color_es LIKE ? COLLATE NOCASE
              OR p.color_ar LIKE ? COLLATE NOCASE
              OR p.warehouse_name LIKE ? COLLATE NOCASE
              OR p.qr_token LIKE ? COLLATE NOCASE
              OR ph.photo_code LIKE ? COLLATE NOCASE
           ORDER BY p.created_at DESC`
        )
        .all(
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern
        ) as ProductRow[];
    } else {
      rows = db.prepare('SELECT * FROM products ORDER BY created_at DESC').all() as ProductRow[];
    }

    const ctx = getCurrentAudit();
    const canViewCosts =
      !isMultiUserActive() ||
      ctx.isAdmin ||
      ctx.adminUnlocked ||
      !ctx.permissions ||
      Boolean(ctx.permissions.canViewPurchasePrices);
    const mappedProducts = mapProductsWithPhotos(rows).map((p) =>
      canViewCosts ? p : { ...p, referencePrice: 0, expenses: 0 }
    );
    const summary = getInventorySummary();
    res.json({
      products: mappedProducts,
      summary: canViewCosts ? summary : { ...summary, totalReferenceCost: 0 },
    });
  });

  app.post('/api/products', (req: Request, res: Response) => {
    const body = req.body as ProductInput;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Product name is required' });
      return;
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const customCode =
      typeof body.code === 'string' && body.code.trim()
        ? ensureUniqueProductCode(body.code)
        : '';
    const code = customCode || generateNextProductCode(name);
    const qrToken = `GA-QR-${code}`;
    const addedDate =
      typeof body.addedDate === 'string' && body.addedDate.trim() ? body.addedDate.trim() : now.slice(0, 10);
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const color = typeof body.color === 'string' ? body.color.trim() : '';
    let supplierId = typeof body.supplierId === 'string' ? body.supplierId.trim() : '';
    let supplier = typeof body.supplier === 'string' ? body.supplier.trim() : '';
    if (supplierId) {
      const supRow = db.prepare('SELECT id, name FROM suppliers WHERE id = ?').get(supplierId) as
        | { id: string; name: string }
        | undefined;
      if (supRow) {
        if (!supplier) supplier = supRow.name;
      } else {
        supplierId = '';
      }
    }

    let warehouseId = typeof body.warehouseId === 'string' ? body.warehouseId.trim() : '';
    let warehouseName = typeof body.warehouseName === 'string' ? body.warehouseName.trim() : '';
    if (warehouseId) {
      const whRow = db.prepare('SELECT id, name FROM warehouses WHERE id = ?').get(warehouseId) as
        | { id: string; name: string }
        | undefined;
      if (whRow) {
        warehouseName = whRow.name;
      } else {
        warehouseId = '';
      }
    }
    if (!warehouseId) {
      const def = ensureDefaultWarehouse();
      warehouseId = def.id;
      if (!warehouseName) warehouseName = def.name;
    }

    const initialQty = toInt(body.quantity, 1);
    const photos = Array.isArray(body.photos) ? body.photos.filter((p) => p && typeof p.imageData === 'string' && p.imageData) : [];
    const bilingual = populateBilingualProductFields({
      name,
      nameFr: typeof body.nameFr === 'string' ? body.nameFr : '',
      nameEn: typeof body.nameEn === 'string' ? body.nameEn : '',
      nameEs: typeof body.nameEs === 'string' ? body.nameEs : '',
      nameAr: typeof body.nameAr === 'string' ? body.nameAr : '',
      description: typeof body.description === 'string' ? body.description.trim() : '',
      descriptionFr: typeof body.descriptionFr === 'string' ? body.descriptionFr : '',
      descriptionEn: typeof body.descriptionEn === 'string' ? body.descriptionEn : '',
      descriptionEs: typeof body.descriptionEs === 'string' ? body.descriptionEs : '',
      descriptionAr: typeof body.descriptionAr === 'string' ? body.descriptionAr : '',
      category,
      categoryFr: typeof body.categoryFr === 'string' ? body.categoryFr : '',
      categoryEn: typeof body.categoryEn === 'string' ? body.categoryEn : '',
      categoryEs: typeof body.categoryEs === 'string' ? body.categoryEs : '',
      categoryAr: typeof body.categoryAr === 'string' ? body.categoryAr : '',
      color,
      colorFr: typeof body.colorFr === 'string' ? body.colorFr : '',
      colorEn: typeof body.colorEn === 'string' ? body.colorEn : '',
      colorEs: typeof body.colorEs === 'string' ? body.colorEs : '',
      colorAr: typeof body.colorAr === 'string' ? body.colorAr : '',
      sellingPrice: toNumber(body.sellingPrice, 0),
    });

    const insertProduct = db.prepare(`
      INSERT INTO products (
        id, code, qr_token, name, name_fr, name_en, name_es, name_ar,
        description, description_fr, description_en, description_es, description_ar,
        category, category_fr, category_en, category_es, category_ar,
        color, color_fr, color_en, color_es, color_ar,
        warehouse_id, warehouse_name, supplier_id, supplier,
        length_cm, width_cm, height_cm, thickness_cm, pieces_count,
        quantity, reference_price, expenses, selling_price,
        added_date, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertPhoto = db.prepare(`
      INSERT INTO product_photos (id, product_id, photo_code, image_data, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const transaction = db.transaction(() => {
      insertProduct.run(
        id,
        code,
        qrToken,
        bilingual.name,
        bilingual.nameFr || '',
        bilingual.nameEn || '',
        bilingual.nameEs || '',
        bilingual.nameAr || '',
        bilingual.description,
        bilingual.descriptionFr || '',
        bilingual.descriptionEn || '',
        bilingual.descriptionEs || '',
        bilingual.descriptionAr || '',
        bilingual.category || '',
        bilingual.categoryFr || '',
        bilingual.categoryEn || '',
        bilingual.categoryEs || '',
        bilingual.categoryAr || '',
        bilingual.color || '',
        bilingual.colorFr || '',
        bilingual.colorEn || '',
        bilingual.colorEs || '',
        bilingual.colorAr || '',
        warehouseId,
        warehouseName,
        supplierId,
        supplier,
        toNumber(body.lengthCm, 0),
        toNumber(body.widthCm, 0),
        toNumber(body.heightCm, 0),
        toNumber(body.thicknessCm, 0),
        Math.max(1, toInt(body.piecesCount, 1)),
        initialQty,
        toNumber(body.referencePrice, 0),
        toNumber(body.expenses, 0),
        toNumber(body.sellingPrice, 0),
        addedDate,
        now,
        now
      );

      photos.forEach((photo, idx) => {
        insertPhoto.run(
          crypto.randomUUID(),
          id,
          buildPhotoCode(code, idx),
          photo.imageData,
          idx,
          now
        );
      });

      const detailsParts = [
        warehouseName ? `${warehouseName}` : '',
        supplier ? `${supplier}` : '',
        color ? `${color}` : '',
      ].filter(Boolean);

      logProductHistory(
        id,
        'created',
        `Article créé (${code})`,
        detailsParts.join(' · '),
        initialQty,
        initialQty,
        now
      );
      stampAudit('products', id);
    });

    transaction();

    const createdRow = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as ProductRow;
    res.status(201).json({
      product: mapProductsWithPhotos([createdRow])[0],
      entrySlip: null,
      summary: getInventorySummary(),
    });
  });

  app.put('/api/products/:id', (req: Request, res: Response) => {
    const productId = req.params.id;
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as ProductRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    const body = req.body as ProductInput;
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Product name is required' });
      return;
    }

    const now = new Date().toISOString();
    const explicitCode =
      typeof body.code === 'string' && body.code.trim()
        ? sanitizeCustomProductCode(body.code)
        : '';
    const isAutoFormatCode = /^[A-Z]\d{4}$/.test(existing.code);
    const shouldRegen =
      Boolean(body.regenerateCode) ||
      (isAutoFormatCode && extractPrefixLetter(name) !== extractPrefixLetter(existing.name));
    const code =
      explicitCode && explicitCode !== existing.code
        ? ensureUniqueProductCode(explicitCode, productId)
        : shouldRegen
          ? generateNextProductCode(name, productId)
          : existing.code;
    const qrToken =
      code !== existing.code ? `GA-QR-${code}` : existing.qr_token || `GA-QR-${code}`;
    const category =
      typeof body.category === 'string' ? body.category.trim() : existing.category || '';
    const color =
      typeof body.color === 'string' ? body.color.trim() : existing.color || '';
    let supplierId =
      typeof body.supplierId === 'string' ? body.supplierId.trim() : existing.supplier_id || '';
    let supplier =
      typeof body.supplier === 'string' ? body.supplier.trim() : existing.supplier || '';
    if (supplierId) {
      const supRow = db.prepare('SELECT id, name FROM suppliers WHERE id = ?').get(supplierId) as
        | { id: string; name: string }
        | undefined;
      if (supRow) {
        if (!supplier) supplier = supRow.name;
      } else {
        supplierId = '';
      }
    }

    let warehouseId =
      typeof body.warehouseId === 'string' ? body.warehouseId.trim() : existing.warehouse_id || '';
    let warehouseName =
      typeof body.warehouseName === 'string' ? body.warehouseName.trim() : existing.warehouse_name || '';
    if (warehouseId) {
      const whRow = db.prepare('SELECT id, name FROM warehouses WHERE id = ?').get(warehouseId) as
        | { id: string; name: string }
        | undefined;
      if (whRow) {
        warehouseName = whRow.name;
      } else {
        warehouseId = '';
      }
    }
    if (!warehouseId) {
      const def = ensureDefaultWarehouse();
      warehouseId = def.id;
      if (!warehouseName) warehouseName = def.name;
    }

    const nextQty = toInt(body.quantity, 1);
    const qtyDelta = nextQty - existing.quantity;

    const addedDate =
      typeof body.addedDate === 'string' && body.addedDate.trim() ? body.addedDate.trim() : existing.added_date;

    const photos = Array.isArray(body.photos) ? body.photos.filter((p) => p && typeof p.imageData === 'string' && p.imageData) : [];
    const bilingual = populateBilingualProductFields({
      name,
      nameFr: typeof body.nameFr === 'string' ? body.nameFr : '',
      nameEn: typeof body.nameEn === 'string' ? body.nameEn : '',
      nameEs: typeof body.nameEs === 'string' ? body.nameEs : '',
      nameAr: typeof body.nameAr === 'string' ? body.nameAr : '',
      description: typeof body.description === 'string' ? body.description.trim() : '',
      descriptionFr: typeof body.descriptionFr === 'string' ? body.descriptionFr : '',
      descriptionEn: typeof body.descriptionEn === 'string' ? body.descriptionEn : '',
      descriptionEs: typeof body.descriptionEs === 'string' ? body.descriptionEs : '',
      descriptionAr: typeof body.descriptionAr === 'string' ? body.descriptionAr : '',
      category,
      categoryFr: typeof body.categoryFr === 'string' ? body.categoryFr : '',
      categoryEn: typeof body.categoryEn === 'string' ? body.categoryEn : '',
      categoryEs: typeof body.categoryEs === 'string' ? body.categoryEs : '',
      categoryAr: typeof body.categoryAr === 'string' ? body.categoryAr : '',
      color,
      colorFr: typeof body.colorFr === 'string' ? body.colorFr : '',
      colorEn: typeof body.colorEn === 'string' ? body.colorEn : '',
      colorEs: typeof body.colorEs === 'string' ? body.colorEs : '',
      colorAr: typeof body.colorAr === 'string' ? body.colorAr : '',
      sellingPrice: toNumber(body.sellingPrice, 0),
    });

    const updateProduct = db.prepare(`
      UPDATE products SET
        code = ?,
        qr_token = ?,
        name = ?,
        name_fr = ?,
        name_en = ?,
        name_es = ?,
        name_ar = ?,
        description = ?,
        description_fr = ?,
        description_en = ?,
        description_es = ?,
        description_ar = ?,
        category = ?,
        category_fr = ?,
        category_en = ?,
        category_es = ?,
        category_ar = ?,
        color = ?,
        color_fr = ?,
        color_en = ?,
        color_es = ?,
        color_ar = ?,
        warehouse_id = ?,
        warehouse_name = ?,
        supplier_id = ?,
        supplier = ?,
        length_cm = ?,
        width_cm = ?,
        height_cm = ?,
        thickness_cm = ?,
        pieces_count = ?,
        quantity = ?,
        reference_price = ?,
        expenses = ?,
        selling_price = ?,
        added_date = ?,
        updated_at = ?
      WHERE id = ?
    `);

    const deletePhotos = db.prepare('DELETE FROM product_photos WHERE product_id = ?');
    const insertPhoto = db.prepare(`
      INSERT INTO product_photos (id, product_id, photo_code, image_data, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const transaction = db.transaction(() => {
      updateProduct.run(
        code,
        qrToken,
        bilingual.name,
        bilingual.nameFr || '',
        bilingual.nameEn || '',
        bilingual.nameEs || '',
        bilingual.nameAr || '',
        bilingual.description,
        bilingual.descriptionFr || '',
        bilingual.descriptionEn || '',
        bilingual.descriptionEs || '',
        bilingual.descriptionAr || '',
        bilingual.category || '',
        bilingual.categoryFr || '',
        bilingual.categoryEn || '',
        bilingual.categoryEs || '',
        bilingual.categoryAr || '',
        bilingual.color || '',
        bilingual.colorFr || '',
        bilingual.colorEn || '',
        bilingual.colorEs || '',
        bilingual.colorAr || '',
        warehouseId,
        warehouseName,
        supplierId,
        supplier,
        toNumber(body.lengthCm, 0),
        toNumber(body.widthCm, 0),
        toNumber(body.heightCm, 0),
        toNumber(body.thicknessCm, 0),
        Math.max(1, toInt(body.piecesCount, 1)),
        nextQty,
        toNumber(body.referencePrice, 0),
        toNumber(body.expenses, 0),
        toNumber(body.sellingPrice, 0),
        addedDate,
        now,
        productId
      );

      deletePhotos.run(productId);
      photos.forEach((photo, idx) => {
        insertPhoto.run(
          crypto.randomUUID(),
          productId,
          buildPhotoCode(code, idx),
          photo.imageData,
          idx,
          now
        );
      });

      const eventType = qtyDelta > 0 ? 'restocked' : 'updated';
      const detailParts: string[] = [];
      if (warehouseName && warehouseName !== existing.warehouse_name) detailParts.push(warehouseName);
      if (supplier && supplier !== existing.supplier) detailParts.push(supplier);
      if (qtyDelta !== 0) detailParts.push(`${existing.quantity} → ${nextQty}`);
      logProductHistory(
        productId,
        eventType,
        qtyDelta > 0 ? `+${qtyDelta}` : code,
        detailParts.join(' · '),
        qtyDelta,
        nextQty,
        now
      );
    });

    transaction();

    const updatedRow = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as ProductRow;
    res.json({
      product: mapProductsWithPhotos([updatedRow])[0],
      summary: getInventorySummary(),
    });
  });

  app.post('/api/products/import', (req: Request, res: Response) => {
    const body = req.body as { items?: ProductInput[]; mode?: 'skip' | 'update' };
    const items = Array.isArray(body?.items) ? body.items : [];
    if (items.length === 0) {
      res.status(400).json({ error: 'No items provided' });
      return;
    }
    if (items.length > 5000) {
      res.status(400).json({ error: 'IMPORT_TOO_MANY_ROWS' });
      return;
    }

    const mode = body?.mode === 'update' ? 'update' : 'skip';
    const now = new Date().toISOString();
    let addedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const defWh = ensureDefaultWarehouse();

    const selectByCode = db.prepare('SELECT * FROM products WHERE UPPER(code) = UPPER(?)');
    const selectWhByName = db.prepare('SELECT * FROM warehouses WHERE UPPER(name) = UPPER(?) LIMIT 1');
    const insertProduct = db.prepare(`
      INSERT INTO products (
        id, code, qr_token, name, name_fr, name_en, name_es, name_ar,
        description, description_fr, description_en, description_es, description_ar,
        category, category_fr, category_en, category_es, category_ar,
        color, color_fr, color_en, color_es, color_ar,
        warehouse_id, warehouse_name, supplier_id, supplier,
        length_cm, width_cm, height_cm, thickness_cm, pieces_count,
        quantity, reference_price, expenses, selling_price,
        added_date, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateProduct = db.prepare(`
      UPDATE products SET
        name = ?,
        name_fr = ?,
        name_en = ?,
        name_es = ?,
        name_ar = ?,
        description = ?,
        description_fr = ?,
        description_en = ?,
        description_es = ?,
        description_ar = ?,
        category = ?,
        category_fr = ?,
        category_en = ?,
        category_es = ?,
        category_ar = ?,
        color = ?,
        color_fr = ?,
        color_en = ?,
        color_es = ?,
        color_ar = ?,
        warehouse_id = ?,
        warehouse_name = ?,
        supplier = ?,
        length_cm = ?,
        width_cm = ?,
        height_cm = ?,
        thickness_cm = ?,
        pieces_count = ?,
        quantity = ?,
        reference_price = ?,
        expenses = ?,
        selling_price = ?,
        added_date = ?,
        updated_at = ?
      WHERE id = ?
    `);

    const tx = db.transaction(() => {
      for (const rawItem of items) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const cleanCode = sanitizeCustomProductCode(rawItem.code || '');
        const cleanName = (typeof rawItem.name === 'string' ? rawItem.name.trim() : '') || cleanCode;
        if (!cleanName) {
          skippedCount += 1;
          continue;
        }

        const existingRow = cleanCode
          ? (selectByCode.get(cleanCode) as ProductRow | undefined)
          : undefined;

        const rawWhName = typeof rawItem.warehouseName === 'string' ? rawItem.warehouseName.trim() : '';
        const matchedWh = rawWhName ? (selectWhByName.get(rawWhName) as WarehouseRow | undefined) : undefined;
        const resolvedWhId = matchedWh?.id || (typeof rawItem.warehouseId === 'string' && rawItem.warehouseId.trim() ? rawItem.warehouseId.trim() : defWh.id);
        const resolvedWhName = matchedWh?.name || rawWhName || defWh.name;

        if (existingRow) {
          if (mode === 'skip') {
            skippedCount += 1;
            continue;
          }

          const nextQty =
            typeof rawItem.quantity === 'number' && Number.isFinite(rawItem.quantity)
              ? Math.max(0, Math.floor(rawItem.quantity))
              : existingRow.quantity;
          const qtyDelta = nextQty - existingRow.quantity;
          const bilingual = populateBilingualProductFields({
            name: cleanName,
            nameFr: typeof rawItem.nameFr === 'string' ? rawItem.nameFr : '',
            nameEn: typeof rawItem.nameEn === 'string' ? rawItem.nameEn : '',
            nameEs: typeof rawItem.nameEs === 'string' ? rawItem.nameEs : '',
            nameAr: typeof rawItem.nameAr === 'string' ? rawItem.nameAr : '',
            description:
              typeof rawItem.description === 'string'
                ? rawItem.description.trim()
                : existingRow.description,
            descriptionFr: typeof rawItem.descriptionFr === 'string' ? rawItem.descriptionFr : '',
            descriptionEn: typeof rawItem.descriptionEn === 'string' ? rawItem.descriptionEn : '',
            descriptionEs: typeof rawItem.descriptionEs === 'string' ? rawItem.descriptionEs : '',
            descriptionAr: typeof rawItem.descriptionAr === 'string' ? rawItem.descriptionAr : '',
            category:
              typeof rawItem.category === 'string' ? rawItem.category.trim() : existingRow.category,
            categoryFr: typeof rawItem.categoryFr === 'string' ? rawItem.categoryFr : '',
            categoryEn: typeof rawItem.categoryEn === 'string' ? rawItem.categoryEn : '',
            categoryEs: typeof rawItem.categoryEs === 'string' ? rawItem.categoryEs : '',
            categoryAr: typeof rawItem.categoryAr === 'string' ? rawItem.categoryAr : '',
            color: typeof rawItem.color === 'string' ? rawItem.color.trim() : existingRow.color,
            colorFr: typeof rawItem.colorFr === 'string' ? rawItem.colorFr : '',
            colorEn: typeof rawItem.colorEn === 'string' ? rawItem.colorEn : '',
            colorEs: typeof rawItem.colorEs === 'string' ? rawItem.colorEs : '',
            colorAr: typeof rawItem.colorAr === 'string' ? rawItem.colorAr : '',
            sellingPrice:
              typeof rawItem.sellingPrice === 'number'
                ? toNumber(rawItem.sellingPrice, 0)
                : existingRow.selling_price,
          });

          updateProduct.run(
            bilingual.name,
            bilingual.nameFr || '',
            bilingual.nameEn || '',
            bilingual.nameEs || '',
            bilingual.nameAr || '',
            bilingual.description,
            bilingual.descriptionFr || '',
            bilingual.descriptionEn || '',
            bilingual.descriptionEs || '',
            bilingual.descriptionAr || '',
            bilingual.category || '',
            bilingual.categoryFr || '',
            bilingual.categoryEn || '',
            bilingual.categoryEs || '',
            bilingual.categoryAr || '',
            bilingual.color || '',
            bilingual.colorFr || '',
            bilingual.colorEn || '',
            bilingual.colorEs || '',
            bilingual.colorAr || '',
            resolvedWhId || existingRow.warehouse_id,
            resolvedWhName || existingRow.warehouse_name,
            typeof rawItem.supplier === 'string' ? rawItem.supplier.trim() : existingRow.supplier,
            typeof rawItem.lengthCm === 'number' ? toNumber(rawItem.lengthCm, 0) : existingRow.length_cm,
            typeof rawItem.widthCm === 'number' ? toNumber(rawItem.widthCm, 0) : existingRow.width_cm,
            typeof rawItem.heightCm === 'number' ? toNumber(rawItem.heightCm, 0) : existingRow.height_cm,
            typeof rawItem.thicknessCm === 'number'
              ? toNumber(rawItem.thicknessCm, 0)
              : existingRow.thickness_cm,
            typeof rawItem.piecesCount === 'number'
              ? Math.max(1, toInt(rawItem.piecesCount, 1))
              : existingRow.pieces_count,
            nextQty,
            typeof rawItem.referencePrice === 'number'
              ? toNumber(rawItem.referencePrice, 0)
              : existingRow.reference_price,
            typeof rawItem.expenses === 'number' ? toNumber(rawItem.expenses, 0) : existingRow.expenses,
            typeof rawItem.sellingPrice === 'number'
              ? toNumber(rawItem.sellingPrice, 0)
              : existingRow.selling_price,
            typeof rawItem.addedDate === 'string' && rawItem.addedDate.trim()
              ? rawItem.addedDate.trim()
              : existingRow.added_date,
            now,
            existingRow.id
          );

          logProductHistory(
            existingRow.id,
            qtyDelta > 0 ? 'restocked' : 'updated',
            `Excel (${existingRow.code})`,
            qtyDelta !== 0 ? `${existingRow.quantity} → ${nextQty}` : '',
            qtyDelta,
            nextQty,
            now
          );
          updatedCount += 1;
          continue;
        }

        const id = crypto.randomUUID();
        const finalCode = cleanCode || generateNextProductCode(cleanName);
        const qrToken = `GA-QR-${finalCode}`;
        const initialQty = Math.max(0, toInt(rawItem.quantity, 1));
        const supplier = typeof rawItem.supplier === 'string' ? rawItem.supplier.trim() : '';
        const category = typeof rawItem.category === 'string' ? rawItem.category.trim() : '';
        const color = typeof rawItem.color === 'string' ? rawItem.color.trim() : '';
        const bilingual = populateBilingualProductFields({
          name: cleanName,
          nameFr: typeof rawItem.nameFr === 'string' ? rawItem.nameFr : '',
          nameEn: typeof rawItem.nameEn === 'string' ? rawItem.nameEn : '',
          nameEs: typeof rawItem.nameEs === 'string' ? rawItem.nameEs : '',
          nameAr: typeof rawItem.nameAr === 'string' ? rawItem.nameAr : '',
          description: typeof rawItem.description === 'string' ? rawItem.description.trim() : '',
          descriptionFr: typeof rawItem.descriptionFr === 'string' ? rawItem.descriptionFr : '',
          descriptionEn: typeof rawItem.descriptionEn === 'string' ? rawItem.descriptionEn : '',
          descriptionEs: typeof rawItem.descriptionEs === 'string' ? rawItem.descriptionEs : '',
          descriptionAr: typeof rawItem.descriptionAr === 'string' ? rawItem.descriptionAr : '',
          category,
          categoryFr: typeof rawItem.categoryFr === 'string' ? rawItem.categoryFr : '',
          categoryEn: typeof rawItem.categoryEn === 'string' ? rawItem.categoryEn : '',
          categoryEs: typeof rawItem.categoryEs === 'string' ? rawItem.categoryEs : '',
          categoryAr: typeof rawItem.categoryAr === 'string' ? rawItem.categoryAr : '',
          color,
          colorFr: typeof rawItem.colorFr === 'string' ? rawItem.colorFr : '',
          colorEn: typeof rawItem.colorEn === 'string' ? rawItem.colorEn : '',
          colorEs: typeof rawItem.colorEs === 'string' ? rawItem.colorEs : '',
          colorAr: typeof rawItem.colorAr === 'string' ? rawItem.colorAr : '',
          sellingPrice: toNumber(rawItem.sellingPrice, 0),
        });
        const addedDate =
          typeof rawItem.addedDate === 'string' && rawItem.addedDate.trim()
            ? rawItem.addedDate.trim()
            : now.slice(0, 10);

        insertProduct.run(
          id,
          finalCode,
          qrToken,
          bilingual.name,
          bilingual.nameFr || '',
          bilingual.nameEn || '',
          bilingual.nameEs || '',
          bilingual.nameAr || '',
          bilingual.description,
          bilingual.descriptionFr || '',
          bilingual.descriptionEn || '',
          bilingual.descriptionEs || '',
          bilingual.descriptionAr || '',
          bilingual.category || '',
          bilingual.categoryFr || '',
          bilingual.categoryEn || '',
          bilingual.categoryEs || '',
          bilingual.categoryAr || '',
          bilingual.color || '',
          bilingual.colorFr || '',
          bilingual.colorEn || '',
          bilingual.colorEs || '',
          bilingual.colorAr || '',
          resolvedWhId,
          resolvedWhName,
          '',
          supplier,
          toNumber(rawItem.lengthCm, 0),
          toNumber(rawItem.widthCm, 0),
          toNumber(rawItem.heightCm, 0),
          toNumber(rawItem.thicknessCm, 0),
          Math.max(1, toInt(rawItem.piecesCount, 1)),
          initialQty,
          toNumber(rawItem.referencePrice, 0),
          toNumber(rawItem.expenses, 0),
          toNumber(rawItem.sellingPrice, 0),
          addedDate,
          now,
          now
        );

        logProductHistory(
          id,
          'created',
          `Excel (${finalCode})`,
          supplier || resolvedWhName || '',
          initialQty,
          initialQty,
          now
        );
        stampAudit('products', id);
        addedCount += 1;
      }
    });

    tx();

    const rows = db.prepare('SELECT * FROM products ORDER BY created_at DESC').all() as ProductRow[];
    res.status(201).json({
      addedCount,
      updatedCount,
      skippedCount,
      products: mapProductsWithPhotos(rows),
      summary: getInventorySummary(),
    });
  });

  app.get('/api/products/by-qr', (req: Request, res: Response) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const logScan = req.query.logScan === '1';
    const row = resolveProductByQrInput(code);
    if (!row) {
      res.status(404).json({ error: 'Product not found for QR code' });
      return;
    }
    if (logScan) {
      logProductHistory(
        row.id,
        'qr_scanned',
        `QR (${row.code})`,
        '',
        0,
        row.quantity
      );
    }
    const ctx = getCurrentAudit();
    const publicOnly = (isMultiUserActive() || isAdminConfigured()) && !ctx.authenticated;
    res.json(buildProductDigitalFile(row, { publicOnly }));
  });

  app.get('/api/products/:id/digital-file', (req: Request, res: Response) => {
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as ProductRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    if (req.query.logScan === '1') {
      logProductHistory(
        row.id,
        'qr_scanned',
        `QR (${row.code})`,
        '',
        0,
        row.quantity
      );
    }
    const ctx = getCurrentAudit();
    const publicOnly = (isMultiUserActive() || isAdminConfigured()) && !ctx.authenticated;
    res.json(buildProductDigitalFile(row, { publicOnly }));
  });

  app.get('/api/pos/sales', (_req: Request, res: Response) => {
    const rows = db.prepare('SELECT * FROM sales_invoices ORDER BY created_at DESC').all() as SalesInvoiceRow[];
    const ctx = getCurrentAudit();
    const canViewCosts =
      !isMultiUserActive() ||
      ctx.isAdmin ||
      ctx.adminUnlocked ||
      !ctx.permissions ||
      Boolean(ctx.permissions.canViewPurchasePrices);
    const invoices = rows.map(mapSalesInvoiceRow).map((inv) =>
      canViewCosts
        ? inv
        : {
            ...inv,
            purchasePrice: 0,
            items: (inv.items || []).map((item) => ({ ...item, purchasePrice: 0 })),
          }
    );
    const summary = computePosSalesSummary(invoices);
    res.json({
      invoices,
      summary: canViewCosts ? summary : { ...summary, totalProfitMad: 0 },
    });
  });

  app.post('/api/pos/bl-sequence', (req: Request, res: Response) => {
    const body = req.body as { nextSeq?: number; blNumber?: string };
    const parsed = parseBlSequenceInput(body?.nextSeq ?? body?.blNumber);
    if (!parsed) {
      res.status(400).json({ error: 'Invalid BL sequence number' });
      return;
    }
    const nextBlSeq = setNextBlSeq(parsed);
    res.json({ nextBlSeq, blNumber: formatBlNumber(nextBlSeq) });
  });

  app.post('/api/pos/sales', (req: Request, res: Response) => {
    const body = req.body as {
      productId?: string;
      qrCode?: string;
      quantity?: number;
      unitPrice?: number;
      items?: Array<{ productId?: string; quantity?: number; unitPrice?: number; discountPercent?: number }>;
      customerId?: string;
      customerName?: string;
      customerAddress?: string;
      customerPhone?: string;
      paymentMethod?: string;
      paymentBreakdown?: Array<{
        method?: string;
        amount?: number;
        transferDetails?: unknown;
        cardDetails?: unknown;
      }>;
      paymentDetails?: unknown;
      cardDetails?: unknown;
      paymentInstruments?: Array<{
        instrumentType?: string;
        holderName?: string;
        customerPhone?: string;
        bankName?: string;
        instrumentNumber?: string;
        amount?: number;
        blNumber?: string;
        receiptDate?: string;
        dueDate?: string;
        notes?: string;
      }>;
      documentType?: string;
      blNumber?: string;
      saleDate?: string;
      notes?: string;
      source?: string;
    };

    const rawLineItems =
      Array.isArray(body?.items) && body.items.length > 0
        ? body.items
        : body?.productId || body?.qrCode
          ? [{ productId: body.productId, qrCode: body.qrCode, quantity: body.quantity, unitPrice: body.unitPrice, discountPercent: 0 }]
          : [];

    if (rawLineItems.length === 0) {
      res.status(400).json({ error: 'At least one product item is required' });
      return;
    }

    const resolvedItems: Array<{
      productRow: ProductRow;
      quantity: number;
      unitPrice: number;
      discountPercent: number;
      totalPrice: number;
      purchasePrice: number;
    }> = [];

    const accumulatedQtyByProduct = new Map<string, number>();

    for (const rawItem of rawLineItems) {
      const targetRow =
        typeof rawItem?.productId === 'string' && rawItem.productId.trim()
          ? (db.prepare('SELECT * FROM products WHERE id = ?').get(rawItem.productId.trim()) as ProductRow | undefined)
          : typeof (rawItem as { qrCode?: string })?.qrCode === 'string'
            ? resolveProductByQrInput((rawItem as { qrCode?: string }).qrCode!.trim())
            : undefined;

      if (!targetRow) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const saleQty = Math.max(1, toInt(rawItem.quantity, 1));
      const runningNeeded = (accumulatedQtyByProduct.get(targetRow.id) || 0) + saleQty;
      if (targetRow.quantity < runningNeeded) {
        res.status(409).json({
          error: 'OUT_OF_STOCK',
          productCode: targetRow.code,
          availableQuantity: targetRow.quantity,
        });
        return;
      }
      accumulatedQtyByProduct.set(targetRow.id, runningNeeded);

      const unitPrice =
        typeof rawItem.unitPrice === 'number' && Number.isFinite(rawItem.unitPrice) && rawItem.unitPrice >= 0
          ? rawItem.unitPrice
          : targetRow.selling_price;
      const discountPercent =
        typeof rawItem.discountPercent === 'number' && Number.isFinite(rawItem.discountPercent)
          ? Math.max(0, Math.min(100, rawItem.discountPercent))
          : 0;
      const totalPrice = Math.round(saleQty * unitPrice * (1 - discountPercent / 100) * 100) / 100;
      const purchasePrice = (Number(targetRow.reference_price) || 0) + (Number(targetRow.expenses) || 0);

      resolvedItems.push({
        productRow: targetRow,
        quantity: saleQty,
        unitPrice,
        discountPercent,
        totalPrice,
        purchasePrice,
      });
    }

    const now = new Date().toISOString();
    const saleDate =
      typeof body.saleDate === 'string' && body.saleDate.trim() ? body.saleDate.trim() : now.slice(0, 10);
    const validPayments = new Set([
      'cash',
      'transfer',
      'wafacash',
      'cashplus',
      'chaabicash',
      'baridcash',
      'damancash',
      'check',
      'bill_of_exchange',
      'card',
      'credit',
      'mixed',
      'other',
    ]);
    const paymentMethod =
      typeof body.paymentMethod === 'string' && validPayments.has(body.paymentMethod)
        ? body.paymentMethod
        : 'cash';

    const cleanBreakdown = Array.isArray(body.paymentBreakdown)
      ? body.paymentBreakdown
          .filter((entry) => entry && typeof entry.method === 'string' && validPayments.has(entry.method) && Number(entry.amount) > 0)
          .map((entry) => {
            const m = String(entry.method);
            const td = sanitizeServerPaymentDetails(entry.transferDetails, m);
            const cd = m === 'card' ? sanitizeServerCardDetails(entry.cardDetails) : undefined;
            return {
              method: m,
              amount: Math.round(Number(entry.amount) * 100) / 100,
              ...(td ? { transferDetails: td } : {}),
              ...(cd ? { cardDetails: cd } : {}),
            };
          })
      : [];
    const sanitizedPaymentDetails =
      sanitizeServerPaymentDetails(body.paymentDetails, paymentMethod) ||
      cleanBreakdown.find((b) => b.transferDetails)?.transferDetails;
    const paymentDetailsJson = sanitizedPaymentDetails ? JSON.stringify(sanitizedPaymentDetails) : '';
    const sanitizedCardDetails =
      sanitizeServerCardDetails(body.cardDetails) ||
      cleanBreakdown.find((b) => b.cardDetails)?.cardDetails;
    const cardDetailsJson = sanitizedCardDetails ? JSON.stringify(sanitizedCardDetails) : '';

    let customerId = typeof body.customerId === 'string' ? body.customerId.trim() : '';
    let customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
    let customerAddress = typeof body.customerAddress === 'string' ? body.customerAddress.trim() : '';
    let customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';

    if (customerId) {
      const cust = db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId) as CustomerRow | undefined;
      if (cust) {
        if (!customerName) customerName = cust.name;
        if (!customerPhone) customerPhone = cust.phone;
        if (!customerAddress) {
          customerAddress = [cust.address, cust.city].filter(Boolean).join(', ');
        }
      } else {
        customerId = '';
      }
    }

    const invoiceId = crypto.randomUUID();
    const documentType = 'bl';
    const alloc = allocateNextBlNumber(body.blNumber, saleDate);
    const blNumber = alloc.blNumber;
    const invoiceNumber = alloc.blNumber;
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';

    const invoiceItems: SalesInvoiceItem[] = resolvedItems.map((entry) => ({
      productId: entry.productRow.id,
      productCode: entry.productRow.code,
      productName: entry.productRow.name,
      category: entry.productRow.category || '',
      color: entry.productRow.color || '',
      warehouseId: entry.productRow.warehouse_id || '',
      warehouseName: entry.productRow.warehouse_name || '',
      supplier: entry.productRow.supplier || '',
      quantity: entry.quantity,
      unitPrice: entry.unitPrice,
      discountPercent: entry.discountPercent,
      totalPrice: entry.totalPrice,
      purchasePrice: entry.purchasePrice,
    }));

    const totalQuantity = invoiceItems.reduce((sum, i) => sum + i.quantity, 0);
    const grandTotalPrice = Math.round(invoiceItems.reduce((sum, i) => sum + i.totalPrice, 0) * 100) / 100;
    const avgUnitPrice = totalQuantity > 0 ? Math.round((grandTotalPrice / totalQuantity) * 100) / 100 : 0;
    const totalPurchaseCost = invoiceItems.reduce((sum, i) => sum + i.purchasePrice * i.quantity, 0);
    const avgPurchaseCost = totalQuantity > 0 ? Math.round((totalPurchaseCost / totalQuantity) * 100) / 100 : 0;
    const primaryItem = resolvedItems[0].productRow;
    const summaryCode =
      invoiceItems.length === 1
        ? primaryItem.code
        : invoiceItems.map((i) => i.productCode).join(', ');
    const summaryName =
      invoiceItems.length === 1
        ? primaryItem.name
        : `${primaryItem.name} (+${invoiceItems.length - 1})`;

    const finalBreakdown =
      cleanBreakdown.length > 0
        ? cleanBreakdown
        : [{ method: paymentMethod === 'mixed' ? 'cash' : paymentMethod, amount: grandTotalPrice }];

    const creditSplitMad =
      paymentMethod === 'credit'
        ? grandTotalPrice
        : paymentMethod === 'mixed'
          ? Math.round(
              finalBreakdown
                .filter((b) => b.method === 'credit')
                .reduce((sum, b) => sum + (Number(b.amount) || 0), 0) * 100
            ) / 100
          : 0;

    const tx = db.transaction(() => {
      let allocatedCreditSoFar = 0;
      resolvedItems.forEach((entry, entryIdx) => {
        const fresh = db
          .prepare('SELECT quantity FROM products WHERE id = ?')
          .get(entry.productRow.id) as { quantity: number };
        const nextQty = Math.max(0, fresh.quantity - entry.quantity);
        db.prepare('UPDATE products SET quantity = ?, updated_at = ? WHERE id = ?').run(
          nextQty,
          now,
          entry.productRow.id
        );

        let itemCreditMad = 0;
        if (creditSplitMad > 0 && grandTotalPrice > 0) {
          if (entryIdx === resolvedItems.length - 1) {
            itemCreditMad = Math.max(
              0,
              Math.round((creditSplitMad - allocatedCreditSoFar) * 100) / 100
            );
          } else {
            itemCreditMad =
              Math.round(((entry.totalPrice / grandTotalPrice) * creditSplitMad) * 100) / 100;
            allocatedCreditSoFar = Math.round((allocatedCreditSoFar + itemCreditMad) * 100) / 100;
          }
        }

        if (customerId) {
          const cpId = crypto.randomUUID();
          db.prepare(
            `INSERT INTO customer_purchases (
              id, customer_id, product_id, product_code, product_name,
              quantity, unit_price, total_price, credit_amount, purchase_date, payment_method, payment_details_json, card_details_json, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            cpId,
            customerId,
            entry.productRow.id,
            entry.productRow.code,
            entry.productRow.name,
            entry.quantity,
            entry.unitPrice,
            entry.totalPrice,
            itemCreditMad,
            saleDate,
            paymentMethod,
            paymentDetailsJson,
            cardDetailsJson,
            notes ? `${invoiceNumber} · ${notes}` : invoiceNumber,
            now
          );
          stampAudit('customer_purchases', cpId);
        }

        logProductHistory(
          entry.productRow.id,
          'sold',
          `${invoiceNumber} (-${entry.quantity})`,
          customerName ? `${customerName} · ${entry.totalPrice} MAD` : `${entry.totalPrice} MAD`,
          -entry.quantity,
          nextQty,
          now
        );

        logProductHistory(
          entry.productRow.id,
          'invoice_created',
          `${invoiceNumber}`,
          `${entry.totalPrice} MAD · ${paymentMethod}`,
          0,
          nextQty,
          now
        );
      });

      if (customerId) {
        db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, customerId);
      }

      db.prepare(
        `INSERT INTO sales_invoices (
          id, invoice_number, document_type, bl_number, product_id, product_code, product_name,
          category, warehouse_id, warehouse_name, items_json,
          customer_id, customer_name, customer_address, customer_phone,
          quantity, unit_price, total_price, purchase_price,
          payment_method, payment_breakdown_json, payment_details_json, card_details_json, converted_credit_slip_ids_json, sale_date, notes, print_count, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, ?, 0, ?)`
      ).run(
        invoiceId,
        invoiceNumber,
        documentType,
        blNumber,
        primaryItem.id,
        summaryCode,
        summaryName,
        primaryItem.category || '',
        primaryItem.warehouse_id || '',
        primaryItem.warehouse_name || '',
        JSON.stringify(invoiceItems),
        customerId,
        customerName,
        customerAddress,
        customerPhone,
        totalQuantity,
        avgUnitPrice,
        grandTotalPrice,
        avgPurchaseCost,
        paymentMethod,
        JSON.stringify(finalBreakdown),
        paymentDetailsJson,
        cardDetailsJson,
        saleDate,
        notes,
        now
      );
      stampAudit('sales_invoices', invoiceId);

      syncAutoPaymentInstrumentsForSource({
        sourceType: 'sale',
        sourceId: invoiceId,
        direction: 'incoming',
        partyRole: 'client',
        invoiceId,
        invoiceNumber,
        blNumber,
        customerId,
        customerName,
        customerPhone,
        paymentMethod,
        totalAmount: grandTotalPrice,
        paymentBreakdown: finalBreakdown,
        providedInstruments: body.paymentInstruments,
        defaultDate: saleDate,
        defaultReference: blNumber,
        defaultNotes: notes,
        now,
      });
    });

    tx();

    const updatedRow = db.prepare('SELECT * FROM products WHERE id = ?').get(primaryItem.id) as ProductRow;
    const invoiceRow = db
      .prepare('SELECT * FROM sales_invoices WHERE id = ?')
      .get(invoiceId) as SalesInvoiceRow;

    res.status(201).json({
      invoice: mapSalesInvoiceRow(invoiceRow),
      digitalFile: buildProductDigitalFile(updatedRow),
      summary: getInventorySummary(),
      nextBlSeq: getNextBlSeq(),
    });
  });

  // --- Western Market TPE (POS Payment Terminal) Connectors ---
  const mapStripeBrand = (raw: string | undefined): string => {
    const b = String(raw || '').toLowerCase();
    if (b === 'cartes_bancaires') return 'cb';
    if (b === 'visa' || b === 'mastercard' || b === 'amex' || b === 'discover' || b === 'diners' || b === 'unionpay') {
      return b;
    }
    return normalizeServerCardBrand(b);
  };

  const getSquareApiBase = (): string => {
    const env = (process.env.SQUARE_ENVIRONMENT || 'production').trim().toLowerCase();
    return env === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com';
  };

  const tpeSessionContext = new Map<string, {
    provider: string;
    readerId: string;
    currency: string;
    amountMinor: number;
    clientTxId?: string;
    createdAt: number;
  }>();

  const buildTpeProviderStatus = () => ({
    stripeTerminal: {
      configured: Boolean((process.env.STRIPE_SECRET_KEY || '').trim()),
      defaultReaderIdSet: Boolean((process.env.STRIPE_TERMINAL_READER_ID || '').trim()),
    },
    sumupCloud: {
      configured: Boolean((process.env.SUMUP_API_KEY || '').trim() && (process.env.SUMUP_MERCHANT_CODE || '').trim()),
      merchantCodeSet: Boolean((process.env.SUMUP_MERCHANT_CODE || '').trim()),
      defaultReaderIdSet: Boolean((process.env.SUMUP_READER_ID || '').trim()),
    },
    squareTerminal: {
      configured: Boolean((process.env.SQUARE_ACCESS_TOKEN || '').trim()),
      defaultDeviceIdSet: Boolean((process.env.SQUARE_TERMINAL_DEVICE_ID || '').trim()),
      environment: (process.env.SQUARE_ENVIRONMENT || 'production').trim().toLowerCase() === 'sandbox' ? 'sandbox' : 'production',
    },
    concertLocal: {
      configured: Boolean((process.env.TPE_CONCERT_HOST || '').trim()),
    },
  });

  app.get('/api/tpe/status', (_req: Request, res: Response) => {
    res.json(buildTpeProviderStatus());
  });

  app.get('/api/tpe/readers', async (req: Request, res: Response) => {
    const provider = String(req.query.provider || '').trim();
    try {
      if (provider === 'stripe_terminal') {
        const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
        if (!stripeKey) {
          res.status(400).json({ error: 'STRIPE_NOT_CONFIGURED' });
          return;
        }
        const apiRes = await fetch('https://api.stripe.com/v1/terminal/readers?limit=20', {
          headers: { Authorization: `Bearer ${stripeKey}` },
        });
        const data = (await apiRes.json()) as {
          data?: Array<{ id: string; label?: string; device_type?: string; serial_number?: string; status?: string }>;
          error?: { message?: string };
        };
        if (!apiRes.ok) {
          res.status(502).json({ error: 'STRIPE_API_ERROR', message: data.error?.message || 'Stripe error' });
          return;
        }
        const readers = (data.data || []).map((r) => ({
          id: r.id,
          label: r.label || r.serial_number || r.id,
          provider: 'stripe_terminal',
          status: r.status || 'unknown',
          deviceType: r.device_type || '',
          serialNumber: r.serial_number || '',
        }));
        res.json({ readers });
        return;
      }

      if (provider === 'sumup_cloud') {
        const apiKey = (process.env.SUMUP_API_KEY || '').trim();
        const merchantCode = (process.env.SUMUP_MERCHANT_CODE || '').trim();
        if (!apiKey || !merchantCode) {
          res.status(400).json({ error: 'SUMUP_NOT_CONFIGURED' });
          return;
        }
        const apiRes = await fetch(
          `https://api.sumup.com/v0.1/merchants/${encodeURIComponent(merchantCode)}/readers`,
          { headers: { Authorization: `Bearer ${apiKey}` } }
        );
        const data = (await apiRes.json()) as {
          items?: Array<{ id: string; name?: string; status?: string; device?: { identifier?: string; model?: string } }>;
          message?: string;
        };
        if (!apiRes.ok) {
          res.status(502).json({ error: 'SUMUP_API_ERROR', message: data.message || 'SumUp error' });
          return;
        }
        const readers = (data.items || []).map((r) => ({
          id: r.id,
          label: r.name || r.device?.model || r.id,
          provider: 'sumup_cloud',
          status: r.status || 'unknown',
          deviceType: r.device?.model || '',
          serialNumber: r.device?.identifier || '',
        }));
        res.json({ readers });
        return;
      }

      if (provider === 'square_terminal') {
        const token = (process.env.SQUARE_ACCESS_TOKEN || '').trim();
        if (!token) {
          res.status(400).json({ error: 'SQUARE_NOT_CONFIGURED' });
          return;
        }
        const apiRes = await fetch(`${getSquareApiBase()}/v2/devices?limit=25`, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Square-Version': '2024-10-17',
          },
        });
        const data = (await apiRes.json()) as {
          devices?: Array<{ id: string; attributes?: { name?: string; model?: string; serial_number?: string }; status?: { category?: string } }>;
          errors?: Array<{ detail?: string }>;
        };
        if (!apiRes.ok) {
          res.status(502).json({ error: 'SQUARE_API_ERROR', message: data.errors?.[0]?.detail || 'Square error' });
          return;
        }
        const readers = (data.devices || []).map((d) => ({
          id: d.id,
          label: d.attributes?.name || d.attributes?.model || d.id,
          provider: 'square_terminal',
          status: d.status?.category || 'unknown',
          deviceType: d.attributes?.model || '',
          serialNumber: d.attributes?.serial_number || '',
        }));
        res.json({ readers });
        return;
      }

      if (provider === 'concert_local') {
        const host = (process.env.TPE_CONCERT_HOST || '').trim();
        const port = Number(process.env.TPE_CONCERT_PORT || 8888);
        res.json({
          readers: host
            ? [{ id: `${host}:${port}`, label: `Concert TCP (${host}:${port})`, provider: 'concert_local', status: 'configured' }]
            : [],
        });
        return;
      }

      res.json({ readers: [] });
    } catch (err) {
      res.status(502).json({
        error: 'TPE_READERS_NETWORK_ERROR',
        message: err instanceof Error ? err.message : 'TPE readers error',
      });
    }
  });

  app.post('/api/tpe/charge', async (req: Request, res: Response) => {
    const body = req.body as {
      provider?: string;
      amountDisplay?: number;
      currency?: string;
      readerId?: string;
      reference?: string;
      description?: string;
    };
    const provider = String(body?.provider || '').trim();
    const amountNum = Number(body?.amountDisplay);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      res.status(400).json({ error: 'INVALID_AMOUNT' });
      return;
    }
    const amountMinor = Math.max(1, Math.round(amountNum * 100));
    const currencyUpper = String(body?.currency || 'EUR').trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'EUR';
    const currencyLower = currencyUpper.toLowerCase();
    const description = String(body?.description || 'Vente Antiquités').trim().slice(0, 120);
    const reference = String(body?.reference || `BL-${Date.now()}`).trim().slice(0, 64);

    try {
      if (provider === 'stripe_terminal') {
        const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
        const readerId = String(body?.readerId || process.env.STRIPE_TERMINAL_READER_ID || '').trim();
        if (!stripeKey || !readerId) {
          res.status(400).json({ error: 'STRIPE_TERMINAL_NOT_CONFIGURED' });
          return;
        }
        const piBody = new URLSearchParams({
          amount: String(amountMinor),
          currency: currencyLower,
          'payment_method_types[]': 'card_present',
          capture_method: 'automatic',
          description,
          'metadata[bl_ref]': reference,
        });
        const piRes = await fetch('https://api.stripe.com/v1/payment_intents', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: piBody.toString(),
        });
        const piData = (await piRes.json()) as { id?: string; error?: { message?: string } };
        if (!piRes.ok || !piData.id) {
          res.status(502).json({ error: 'STRIPE_PI_FAILED', message: piData.error?.message || 'PaymentIntent failed' });
          return;
        }
        const procRes = await fetch(
          `https://api.stripe.com/v1/terminal/readers/${encodeURIComponent(readerId)}/process_payment_intent`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${stripeKey}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({ payment_intent: piData.id }).toString(),
          }
        );
        const procData = (await procRes.json()) as { error?: { message?: string } };
        if (!procRes.ok) {
          res.status(502).json({ error: 'STRIPE_READER_FAILED', message: procData.error?.message || 'Reader dispatch failed' });
          return;
        }
        tpeSessionContext.set(piData.id, {
          provider: 'stripe_terminal',
          readerId,
          currency: currencyUpper,
          amountMinor,
          createdAt: Date.now(),
        });
        res.json({ sessionId: piData.id, provider: 'stripe_terminal', readerId, status: 'pending' });
        return;
      }

      if (provider === 'sumup_cloud') {
        const apiKey = (process.env.SUMUP_API_KEY || '').trim();
        const merchantCode = (process.env.SUMUP_MERCHANT_CODE || '').trim();
        const readerId = String(body?.readerId || process.env.SUMUP_READER_ID || '').trim();
        if (!apiKey || !merchantCode || !readerId) {
          res.status(400).json({ error: 'SUMUP_TERMINAL_NOT_CONFIGURED' });
          return;
        }
        const sumupRes = await fetch(
          `https://api.sumup.com/v0.1/merchants/${encodeURIComponent(merchantCode)}/readers/${encodeURIComponent(readerId)}/checkout`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              total_amount: {
                currency: currencyUpper,
                minor_unit: 2,
                value: amountMinor,
              },
              description,
            }),
          }
        );
        const sumupData = (await sumupRes.json()) as {
          data?: { client_transaction_id?: string };
          message?: string;
        };
        const clientTxId = sumupData.data?.client_transaction_id || `sumup-${crypto.randomUUID()}`;
        if (!sumupRes.ok) {
          res.status(502).json({ error: 'SUMUP_CHECKOUT_FAILED', message: sumupData.message || 'SumUp checkout failed' });
          return;
        }
        tpeSessionContext.set(clientTxId, {
          provider: 'sumup_cloud',
          readerId,
          currency: currencyUpper,
          amountMinor,
          clientTxId,
          createdAt: Date.now(),
        });
        res.json({ sessionId: clientTxId, provider: 'sumup_cloud', readerId, status: 'pending' });
        return;
      }

      if (provider === 'square_terminal') {
        const token = (process.env.SQUARE_ACCESS_TOKEN || '').trim();
        const deviceId = String(body?.readerId || process.env.SQUARE_TERMINAL_DEVICE_ID || '').trim();
        if (!token || !deviceId) {
          res.status(400).json({ error: 'SQUARE_TERMINAL_NOT_CONFIGURED' });
          return;
        }
        const sqRes = await fetch(`${getSquareApiBase()}/v2/terminals/checkouts`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Square-Version': '2024-10-17',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            idempotency_key: crypto.randomUUID(),
            checkout: {
              amount_money: { amount: amountMinor, currency: currencyUpper },
              reference_id: reference,
              note: description,
              device_options: { device_id: deviceId },
            },
          }),
        });
        const sqData = (await sqRes.json()) as {
          checkout?: { id?: string; status?: string };
          errors?: Array<{ detail?: string }>;
        };
        if (!sqRes.ok || !sqData.checkout?.id) {
          res.status(502).json({ error: 'SQUARE_CHECKOUT_FAILED', message: sqData.errors?.[0]?.detail || 'Square checkout failed' });
          return;
        }
        tpeSessionContext.set(sqData.checkout.id, {
          provider: 'square_terminal',
          readerId: deviceId,
          currency: currencyUpper,
          amountMinor,
          createdAt: Date.now(),
        });
        res.json({ sessionId: sqData.checkout.id, provider: 'square_terminal', readerId: deviceId, status: 'pending' });
        return;
      }

      if (provider === 'concert_local') {
        const host = (process.env.TPE_CONCERT_HOST || '').trim();
        const port = Math.max(1, Math.min(65535, Number(process.env.TPE_CONCERT_PORT || 8888)));
        if (!host) {
          res.status(400).json({ error: 'CONCERT_LOCAL_NOT_CONFIGURED' });
          return;
        }
        const isoCurrMap: Record<string, string> = {
          EUR: '978',
          USD: '840',
          GBP: '826',
          CAD: '124',
          CHF: '756',
          MAD: '504',
        };
        const currNum = isoCurrMap[currencyUpper] || '978';
        const amountStr = String(amountMinor).padStart(8, '0').slice(-8);
        const payload = `011${amountStr}10${currNum}${'E+'.padEnd(10, ' ')}`;
        const payloadBuf = Buffer.from(payload, 'ascii');
        const bodyWithEtx = Buffer.concat([payloadBuf, Buffer.from([0x03])]);
        let lrc = 0;
        for (const b of bodyWithEtx) lrc ^= b;
        const frame = Buffer.concat([Buffer.from([0x02]), bodyWithEtx, Buffer.from([lrc & 0xff])]);

        const rawReply = await new Promise<Buffer>((resolve, reject) => {
          const socket = net.createConnection({ host, port });
          const chunks: Buffer[] = [];
          let settled = false;
          const finish = (err?: Error) => {
            if (settled) return;
            settled = true;
            try {
              socket.destroy();
            } catch {
              // ignore
            }
            if (err) reject(err);
            else resolve(Buffer.concat(chunks));
          };
          socket.setTimeout(90_000, () => finish(new Error('TPE_CONCERT_TIMEOUT')));
          socket.on('error', (e) => finish(e));
          socket.on('connect', () => {
            socket.write(Buffer.from([0x05]));
            socket.write(frame);
          });
          socket.on('data', (chunk) => {
            chunks.push(chunk);
            const all = Buffer.concat(chunks);
            const etxIdx = all.lastIndexOf(0x03);
            if (etxIdx >= 0 && all.length >= etxIdx + 2) {
              socket.write(Buffer.from([0x06]));
              finish();
            }
          });
          socket.on('end', () => finish());
        });

        const stxIdx = rawReply.indexOf(0x02);
        const etxIdx = rawReply.lastIndexOf(0x03);
        const bodySlice = stxIdx >= 0 && etxIdx > stxIdx ? rawReply.subarray(stxIdx + 1, etxIdx) : rawReply;
        const bodyText = bodySlice.toString('ascii');
        const statusChar = bodyText.length >= 3 ? bodyText.charAt(2) : '';
        const status = statusChar === '0' ? 'accepted' : statusChar === '7' ? 'cancelled' : 'declined';
        const authMatch = bodyText.match(/(?:AUTH|AUT|NA|APPR)[=:\s]*([A-Z0-9]{4,16})/i);
        const refMatch = bodyText.match(/(?:REF|TXN|TRN|NUM)[=:\s]*([A-Z0-9\-_]{4,40})/i);
        const panMatch = bodyText.match(/(?:PAN|MASK|CARD|CARTE)[=:\s]*[*Xx.\s-]*(\d{4})/i);
        const brandMatch = bodyText.match(/(VISA|MASTERCARD|CB|CARTES\s*BANCAIRES|AMEX|MAESTRO|DISCOVER)/i);
        const aidMatch = bodyText.match(/(?:AID)[=:\s]*(A[0-9A-F]{8,24})/i);
        const cardDetails = sanitizeServerCardDetails({
          status,
          authorizationCode: authMatch?.[1] || '',
          transactionReference: refMatch?.[1] || `CONCERT-${Date.now()}`,
          cardBrand: brandMatch?.[1] || 'other',
          maskedPanLast4: panMatch?.[1] || '',
          terminalId: `${host}:${port}`,
          provider: 'concert_local',
          aid: aidMatch?.[1] || '',
          capturedAt: new Date().toISOString(),
        });
        res.json({
          sessionId: `concert-${Date.now()}`,
          provider: 'concert_local',
          readerId: `${host}:${port}`,
          status,
          ...(cardDetails ? { cardDetails } : {}),
        });
        return;
      }

      res.status(400).json({ error: 'UNSUPPORTED_TPE_PROVIDER' });
    } catch (err) {
      res.status(502).json({
        error: 'TPE_CHARGE_ERROR',
        message: err instanceof Error ? err.message : 'TPE error',
      });
    }
  });

  app.get('/api/tpe/charge/:sessionId', async (req: Request, res: Response) => {
    const sessionId = String(req.params.sessionId || '').trim();
    const ctx = tpeSessionContext.get(sessionId);
    const provider = String(req.query.provider || ctx?.provider || '').trim();
    const readerId = String(req.query.readerId || ctx?.readerId || '').trim();

    try {
      if (provider === 'stripe_terminal') {
        const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
        if (!stripeKey) {
          res.status(400).json({ error: 'STRIPE_NOT_CONFIGURED' });
          return;
        }
        const piRes = await fetch(
          `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(sessionId)}?expand[]=latest_charge`,
          { headers: { Authorization: `Bearer ${stripeKey}` } }
        );
        const pi = (await piRes.json()) as {
          id?: string;
          status?: string;
          last_payment_error?: { message?: string };
          latest_charge?: {
            id?: string;
            payment_method_details?: {
              card_present?: {
                brand?: string;
                last4?: string;
                receipt?: { authorization_code?: string; application_preferred_name?: string; dedicated_file_name?: string };
              };
            };
          };
        };
        if (!piRes.ok) {
          res.status(502).json({ error: 'STRIPE_POLL_ERROR' });
          return;
        }
        if (pi.status === 'succeeded') {
          const cp = pi.latest_charge?.payment_method_details?.card_present;
          const cardDetails = sanitizeServerCardDetails({
            status: 'accepted',
            authorizationCode: cp?.receipt?.authorization_code || pi.latest_charge?.id?.slice(-8).toUpperCase() || 'APPROVED',
            transactionReference: pi.latest_charge?.id || pi.id || sessionId,
            cardBrand: mapStripeBrand(cp?.brand),
            maskedPanLast4: cp?.last4 || '',
            terminalId: readerId,
            provider: 'stripe_terminal',
            aid: cp?.receipt?.dedicated_file_name || '',
            capturedAt: new Date().toISOString(),
          });
          res.json({ sessionId, status: 'accepted', cardDetails });
          return;
        }
        if (pi.status === 'canceled') {
          res.json({ sessionId, status: 'cancelled' });
          return;
        }
        if (pi.last_payment_error) {
          res.json({ sessionId, status: 'declined', message: pi.last_payment_error.message || '' });
          return;
        }
        res.json({ sessionId, status: 'pending' });
        return;
      }

      if (provider === 'sumup_cloud') {
        const apiKey = (process.env.SUMUP_API_KEY || '').trim();
        const merchantCode = (process.env.SUMUP_MERCHANT_CODE || '').trim();
        if (!apiKey || !merchantCode) {
          res.status(400).json({ error: 'SUMUP_NOT_CONFIGURED' });
          return;
        }
        const txRes = await fetch(
          `https://api.sumup.com/v0.1/me/transactions?client_transaction_id=${encodeURIComponent(sessionId)}`,
          { headers: { Authorization: `Bearer ${apiKey}` } }
        );
        if (txRes.ok) {
          const tx = (await txRes.json()) as {
            status?: string;
            transaction_code?: string;
            auth_code?: string;
            card?: { last_4_digits?: string; type?: string };
          };
          const st = String(tx.status || '').toUpperCase();
          if (st === 'SUCCESSFUL') {
            const cardDetails = sanitizeServerCardDetails({
              status: 'accepted',
              authorizationCode: tx.auth_code || tx.transaction_code || 'APPROVED',
              transactionReference: tx.transaction_code || sessionId,
              cardBrand: normalizeServerCardBrand(tx.card?.type),
              maskedPanLast4: tx.card?.last_4_digits || '',
              terminalId: readerId,
              provider: 'sumup_cloud',
              capturedAt: new Date().toISOString(),
            });
            res.json({ sessionId, status: 'accepted', cardDetails });
            return;
          }
          if (st === 'FAILED') {
            res.json({ sessionId, status: 'declined' });
            return;
          }
          if (st === 'CANCELLED') {
            res.json({ sessionId, status: 'cancelled' });
            return;
          }
        }
        if (readerId) {
          const statusRes = await fetch(
            `https://api.sumup.com/v0.1/merchants/${encodeURIComponent(merchantCode)}/readers/${encodeURIComponent(readerId)}/status`,
            { headers: { Authorization: `Bearer ${apiKey}` } }
          );
          if (statusRes.ok) {
            const stData = (await statusRes.json()) as { data?: { state?: string } };
            if (stData.data?.state === 'IDLE') {
              res.json({ sessionId, status: 'pending' });
              return;
            }
          }
        }
        res.json({ sessionId, status: 'pending' });
        return;
      }

      if (provider === 'square_terminal') {
        const token = (process.env.SQUARE_ACCESS_TOKEN || '').trim();
        if (!token) {
          res.status(400).json({ error: 'SQUARE_NOT_CONFIGURED' });
          return;
        }
        const sqRes = await fetch(
          `${getSquareApiBase()}/v2/terminals/checkouts/${encodeURIComponent(sessionId)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              'Square-Version': '2024-10-17',
            },
          }
        );
        const sqData = (await sqRes.json()) as {
          checkout?: { status?: string; payment_ids?: string[]; cancel_reason?: string };
        };
        if (!sqRes.ok || !sqData.checkout) {
          res.status(502).json({ error: 'SQUARE_POLL_ERROR' });
          return;
        }
        const st = sqData.checkout.status || 'PENDING';
        if (st === 'COMPLETED' && sqData.checkout.payment_ids?.[0]) {
          const payId = sqData.checkout.payment_ids[0];
          const pRes = await fetch(`${getSquareApiBase()}/v2/payments/${encodeURIComponent(payId)}`, {
            headers: {
              Authorization: `Bearer ${token}`,
              'Square-Version': '2024-10-17',
            },
          });
          const pData = (await pRes.json()) as {
            payment?: {
              id?: string;
              reference_id?: string;
              card_details?: {
                auth_result_code?: string;
                card?: { card_brand?: string; last_4?: string };
              };
            };
          };
          const pay = pData.payment;
          const cardDetails = sanitizeServerCardDetails({
            status: 'accepted',
            authorizationCode: pay?.card_details?.auth_result_code || payId.slice(-8).toUpperCase(),
            transactionReference: pay?.id || pay?.reference_id || sessionId,
            cardBrand: normalizeServerCardBrand(pay?.card_details?.card?.card_brand),
            maskedPanLast4: pay?.card_details?.card?.last_4 || '',
            terminalId: readerId,
            provider: 'square_terminal',
            capturedAt: new Date().toISOString(),
          });
          res.json({ sessionId, status: 'accepted', cardDetails });
          return;
        }
        if (st === 'CANCELED' || st === 'CANCEL_REQUESTED') {
          res.json({ sessionId, status: 'cancelled' });
          return;
        }
        res.json({ sessionId, status: 'pending' });
        return;
      }

      res.status(400).json({ error: 'UNSUPPORTED_TPE_PROVIDER' });
    } catch (err) {
      res.status(502).json({
        error: 'TPE_POLL_NETWORK_ERROR',
        message: err instanceof Error ? err.message : 'Poll error',
      });
    }
  });

  app.post('/api/tpe/cancel', async (req: Request, res: Response) => {
    const body = req.body as { sessionId?: string; provider?: string; readerId?: string };
    const sessionId = String(body?.sessionId || '').trim();
    const ctx = tpeSessionContext.get(sessionId);
    const provider = String(body?.provider || ctx?.provider || '').trim();
    const readerId = String(body?.readerId || ctx?.readerId || '').trim();
    try {
      if (provider === 'stripe_terminal') {
        const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
        if (stripeKey && readerId) {
          await fetch(
            `https://api.stripe.com/v1/terminal/readers/${encodeURIComponent(readerId)}/cancel_action`,
            { method: 'POST', headers: { Authorization: `Bearer ${stripeKey}` } }
          );
        }
        if (stripeKey && sessionId) {
          await fetch(
            `https://api.stripe.com/v1/payment_intents/${encodeURIComponent(sessionId)}/cancel`,
            { method: 'POST', headers: { Authorization: `Bearer ${stripeKey}` } }
          );
        }
      } else if (provider === 'sumup_cloud') {
        const apiKey = (process.env.SUMUP_API_KEY || '').trim();
        const merchantCode = (process.env.SUMUP_MERCHANT_CODE || '').trim();
        if (apiKey && merchantCode && readerId) {
          await fetch(
            `https://api.sumup.com/v0.1/merchants/${encodeURIComponent(merchantCode)}/readers/${encodeURIComponent(readerId)}/terminate`,
            { method: 'POST', headers: { Authorization: `Bearer ${apiKey}` } }
          );
        }
      } else if (provider === 'square_terminal') {
        const token = (process.env.SQUARE_ACCESS_TOKEN || '').trim();
        if (token && sessionId) {
          await fetch(
            `${getSquareApiBase()}/v2/terminals/checkouts/${encodeURIComponent(sessionId)}/cancel`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Square-Version': '2024-10-17',
              },
            }
          );
        }
      }
      res.json({ ok: true });
    } catch {
      res.json({ ok: false });
    }
  });

  app.post('/api/pos/sales/:invoiceId/convert', (_req: Request, res: Response) => {
    res.status(410).json({ error: 'FEATURE_DISABLED' });
  });

  app.post('/api/pos/sales/:invoiceId/print', (req: Request, res: Response) => {
    const invoice = db
      .prepare('SELECT * FROM sales_invoices WHERE id = ?')
      .get(req.params.invoiceId) as SalesInvoiceRow | undefined;
    if (!invoice) {
      res.status(404).json({ error: 'Invoice not found' });
      return;
    }
    const nextCount = (Number(invoice.print_count) || 0) + 1;
    db.prepare('UPDATE sales_invoices SET print_count = ? WHERE id = ?').run(nextCount, invoice.id);
    const updated = db.prepare('SELECT * FROM sales_invoices WHERE id = ?').get(invoice.id) as SalesInvoiceRow;
    res.json({ invoice: mapSalesInvoiceRow(updated) });
  });

  app.delete('/api/pos/sales/:invoiceId', (req: Request, res: Response) => {
    const invoice = db
      .prepare('SELECT * FROM sales_invoices WHERE id = ?')
      .get(req.params.invoiceId) as SalesInvoiceRow | undefined;
    if (!invoice) {
      res.status(404).json({ error: 'Invoice not found' });
      return;
    }

    const lineItems = parseInvoiceItemsJson(invoice);
    const now = new Date().toISOString();
    let deletedInstrumentIds: string[] = [];
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM sales_invoices WHERE id = ?').run(invoice.id);
      deletedInstrumentIds = deleteLinkedPaymentInstrumentsBySource(invoice.id, invoice.id);
      for (const item of lineItems) {
        const product = db
          .prepare('SELECT * FROM products WHERE id = ?')
          .get(item.productId) as ProductRow | undefined;
        if (product) {
          const qtyToRestore = Number(item.quantity) || 1;
          const restoredQty = product.quantity + qtyToRestore;
          db.prepare('UPDATE products SET quantity = ?, updated_at = ? WHERE id = ?').run(
            restoredQty,
            now,
            product.id
          );
          logProductHistory(
            product.id,
            'restocked',
            `${invoice.invoice_number} (+${qtyToRestore})`,
            `+${qtyToRestore}`,
            qtyToRestore,
            restoredQty,
            now
          );
        }
      }
    });

    tx();
    for (const delId of deletedInstrumentIds) {
      recordServerDeletionTombstone('paymentInstruments', delId);
    }
    res.json({ ok: true, summary: getInventorySummary() });
  });

  app.get('/api/payment-instruments', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM payment_instruments ORDER BY due_date ASC, receipt_date DESC, created_at DESC')
      .all() as PaymentInstrumentRow[];
    const instruments = rows.map(mapPaymentInstrumentRow);
    res.json({
      instruments,
      summary: computePaymentPortfolioSummary(instruments),
    });
  });

  app.post('/api/payment-instruments', (req: Request, res: Response) => {
    const body = req.body as {
      instrumentType?: string;
      direction?: string;
      partyRole?: string;
      sourceType?: string;
      sourceId?: string;
      invoiceId?: string;
      invoiceNumber?: string;
      blNumber?: string;
      customerId?: string;
      customerName?: string;
      customerPhone?: string;
      supplierId?: string;
      supplierName?: string;
      supplierPhone?: string;
      holderName?: string;
      bankName?: string;
      instrumentNumber?: string;
      amount?: number;
      receiptDate?: string;
      dueDate?: string;
      status?: string;
      notes?: string;
    };

    const instrumentType = ['check', 'bill_of_exchange', 'card'].includes(
      String(body?.instrumentType || '')
    )
      ? String(body.instrumentType)
      : 'check';
    const holderName = typeof body?.holderName === 'string' ? body.holderName.trim().slice(0, 160) : '';
    const bankName = typeof body?.bankName === 'string' ? body.bankName.trim().slice(0, 120) : '';
    const instrumentNumber =
      typeof body?.instrumentNumber === 'string' ? body.instrumentNumber.trim().slice(0, 120) : '';
    const amount = Math.round(toNumber(body?.amount, 0) * 100) / 100;
    if (!(amount > 0) || !holderName) {
      res.status(400).json({ error: 'Holder name and positive amount are required' });
      return;
    }

    const now = new Date().toISOString();
    const receiptDate =
      typeof body?.receiptDate === 'string' && body.receiptDate.trim()
        ? body.receiptDate.trim().slice(0, 30)
        : now.slice(0, 10);
    const dueDate =
      typeof body?.dueDate === 'string' && body.dueDate.trim()
        ? body.dueDate.trim().slice(0, 30)
        : receiptDate;
    const validStatuses = new Set(['pending', 'deposited', 'collected', 'bounced', 'cancelled']);
    const status =
      typeof body?.status === 'string' && validStatuses.has(body.status) ? body.status : 'pending';
    const partyRole =
      body?.partyRole === 'administration' || body?.direction === 'outgoing'
        ? 'administration'
        : 'client';
    const direction =
      body?.direction === 'outgoing' || partyRole === 'administration' ? 'outgoing' : 'incoming';
    const validSourceTypes = new Set([
      'sale',
      'customer_purchase',
      'customer_credit',
      'supplier_purchase',
      'purchase_order',
      'manual',
    ]);
    const sourceType =
      typeof body?.sourceType === 'string' && validSourceTypes.has(body.sourceType)
        ? body.sourceType
        : 'manual';

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO payment_instruments (
        id, instrument_type, direction, party_role, source_type, source_id,
        invoice_id, invoice_number, bl_number,
        customer_id, customer_name, customer_phone,
        supplier_id, supplier_name, supplier_phone,
        holder_name, bank_name, instrument_number, amount,
        receipt_date, due_date, status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      instrumentType,
      direction,
      partyRole,
      sourceType,
      typeof body?.sourceId === 'string' ? body.sourceId.trim().slice(0, 80) : '',
      typeof body?.invoiceId === 'string' ? body.invoiceId.trim().slice(0, 80) : '',
      typeof body?.invoiceNumber === 'string' ? body.invoiceNumber.trim().slice(0, 80) : '',
      typeof body?.blNumber === 'string' ? body.blNumber.trim().slice(0, 80) : '',
      typeof body?.customerId === 'string' ? body.customerId.trim().slice(0, 80) : '',
      typeof body?.customerName === 'string' && body.customerName.trim()
        ? body.customerName.trim().slice(0, 160)
        : partyRole === 'client'
          ? holderName
          : '',
      typeof body?.customerPhone === 'string' ? body.customerPhone.trim().slice(0, 60) : '',
      typeof body?.supplierId === 'string' ? body.supplierId.trim().slice(0, 80) : '',
      typeof body?.supplierName === 'string' ? body.supplierName.trim().slice(0, 160) : '',
      typeof body?.supplierPhone === 'string' ? body.supplierPhone.trim().slice(0, 60) : '',
      holderName,
      bankName,
      instrumentNumber,
      amount,
      receiptDate,
      dueDate,
      status,
      typeof body?.notes === 'string' ? body.notes.trim().slice(0, 500) : '',
      now,
      now
    );
    stampAudit('payment_instruments', id);

    const createdRow = db
      .prepare('SELECT * FROM payment_instruments WHERE id = ?')
      .get(id) as PaymentInstrumentRow;
    const allRows = db
      .prepare('SELECT * FROM payment_instruments ORDER BY due_date ASC, receipt_date DESC, created_at DESC')
      .all() as PaymentInstrumentRow[];
    res.status(201).json({
      instrument: mapPaymentInstrumentRow(createdRow),
      summary: computePaymentPortfolioSummary(allRows.map(mapPaymentInstrumentRow)),
    });
  });

  app.put('/api/payment-instruments/:id', (req: Request, res: Response) => {
    const existing = db
      .prepare('SELECT * FROM payment_instruments WHERE id = ?')
      .get(req.params.id) as PaymentInstrumentRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Payment instrument not found' });
      return;
    }

    const body = req.body as {
      instrumentType?: string;
      direction?: string;
      partyRole?: string;
      blNumber?: string;
      customerName?: string;
      customerPhone?: string;
      supplierName?: string;
      supplierPhone?: string;
      holderName?: string;
      bankName?: string;
      instrumentNumber?: string;
      amount?: number;
      receiptDate?: string;
      dueDate?: string;
      status?: string;
      notes?: string;
    };

    const instrumentType =
      body?.instrumentType && ['check', 'bill_of_exchange', 'card'].includes(body.instrumentType)
        ? body.instrumentType
        : existing.instrument_type;
    const validStatuses = new Set(['pending', 'deposited', 'collected', 'bounced', 'cancelled']);
    const status =
      typeof body?.status === 'string' && validStatuses.has(body.status)
        ? body.status
        : existing.status;
    const partyRole =
      body?.partyRole === 'administration'
        ? 'administration'
        : body?.partyRole === 'client'
          ? 'client'
          : existing.party_role || 'client';
    const direction =
      body?.direction === 'outgoing'
        ? 'outgoing'
        : body?.direction === 'incoming'
          ? 'incoming'
          : partyRole === 'administration'
            ? 'outgoing'
            : existing.direction || 'incoming';
    const nextAmount =
      typeof body?.amount === 'number' && Number.isFinite(body.amount) && body.amount > 0
        ? Math.round(body.amount * 100) / 100
        : existing.amount;
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE payment_instruments SET
        instrument_type = ?, direction = ?, party_role = ?,
        bl_number = ?, customer_name = ?, customer_phone = ?,
        supplier_name = ?, supplier_phone = ?,
        holder_name = ?, bank_name = ?, instrument_number = ?,
        amount = ?, receipt_date = ?, due_date = ?, status = ?, notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      instrumentType,
      direction,
      partyRole,
      typeof body?.blNumber === 'string' ? body.blNumber.trim().slice(0, 80) : existing.bl_number,
      typeof body?.customerName === 'string'
        ? body.customerName.trim().slice(0, 160)
        : existing.customer_name,
      typeof body?.customerPhone === 'string'
        ? body.customerPhone.trim().slice(0, 60)
        : existing.customer_phone,
      typeof body?.supplierName === 'string'
        ? body.supplierName.trim().slice(0, 160)
        : existing.supplier_name || '',
      typeof body?.supplierPhone === 'string'
        ? body.supplierPhone.trim().slice(0, 60)
        : existing.supplier_phone || '',
      typeof body?.holderName === 'string'
        ? body.holderName.trim().slice(0, 160)
        : existing.holder_name,
      typeof body?.bankName === 'string'
        ? body.bankName.trim().slice(0, 120)
        : existing.bank_name,
      typeof body?.instrumentNumber === 'string'
        ? body.instrumentNumber.trim().slice(0, 120)
        : existing.instrument_number,
      nextAmount,
      typeof body?.receiptDate === 'string' && body.receiptDate.trim()
        ? body.receiptDate.trim().slice(0, 30)
        : existing.receipt_date,
      typeof body?.dueDate === 'string' && body.dueDate.trim()
        ? body.dueDate.trim().slice(0, 30)
        : existing.due_date,
      status,
      typeof body?.notes === 'string' ? body.notes.trim().slice(0, 500) : existing.notes,
      now,
      req.params.id
    );

    const updatedRow = db
      .prepare('SELECT * FROM payment_instruments WHERE id = ?')
      .get(req.params.id) as PaymentInstrumentRow;
    const allRows = db
      .prepare('SELECT * FROM payment_instruments ORDER BY due_date ASC, receipt_date DESC, created_at DESC')
      .all() as PaymentInstrumentRow[];
    res.json({
      instrument: mapPaymentInstrumentRow(updatedRow),
      summary: computePaymentPortfolioSummary(allRows.map(mapPaymentInstrumentRow)),
    });
  });

  app.delete('/api/payment-instruments/:id', (req: Request, res: Response) => {
    const result = db.prepare('DELETE FROM payment_instruments WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Payment instrument not found' });
      return;
    }
    const allRows = db
      .prepare('SELECT * FROM payment_instruments ORDER BY due_date ASC, receipt_date DESC')
      .all() as PaymentInstrumentRow[];
    res.json({
      ok: true,
      summary: computePaymentPortfolioSummary(allRows.map(mapPaymentInstrumentRow)),
    });
  });

  app.delete('/api/products/:id', (req: Request, res: Response) => {
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json({ ok: true, summary: getInventorySummary() });
  });

  const parseSavedPrinters = (rawJson: string | undefined) => {
    if (!rawJson) return [];
    try {
      const parsed = JSON.parse(rawJson);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.name === 'string')
        .map((item) => ({
          id: String(item.id).slice(0, 64),
          name: String(item.name).trim().slice(0, 80),
          mode: ['pdf_system', 'thermal_bt', 'browser'].includes(item.mode) ? item.mode : 'pdf_system',
          paper: ['a4', 'label_50x30', 'label_40x30', 'roll_58', 'roll_80'].includes(item.paper)
            ? item.paper
            : 'a4',
          isBluetooth: Boolean(item.isBluetooth),
        }));
    } catch {
      return [];
    }
  };

  const buildSettingsPayload = () => {
    const rows = db.prepare('SELECT key, value FROM shop_settings').all() as Array<{ key: string; value: string }>;
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      customLogo: map.get('custom_logo') ?? '',
      storeName: map.get('store_name') ?? '',
      currency: map.get('currency') || 'MAD',
      facebookHandle: map.get('facebook_handle') ?? '',
      instagramHandle: map.get('instagram_handle') ?? '',
      whatsappPhone: map.get('whatsapp_phone') ?? '',
      companyAddress: map.get('company_address') ?? '',
      companyMobile: map.get('company_mobile') ?? '',
      companyPhone: map.get('company_phone') ?? '',
      companyWebsite: map.get('company_website') ?? '',
      companyRc: map.get('company_rc') ?? '',
      companyIce: map.get('company_ice') ?? '',
      companyIf: map.get('company_if') ?? '',
      companyCnss: map.get('company_cnss') ?? '',
      printerMode: map.get('printer_mode') || 'pdf_system',
      printerPaper: map.get('printer_paper') || 'a4',
      printerName: map.get('printer_name') ?? '',
      printerLinked: map.get('printer_linked') === '1',
      savedPrinters: parseSavedPrinters(map.get('saved_printers_json')),
      activePrinterId: map.get('active_printer_id') ?? '',
      publicAppUrl: map.get('public_app_url') ?? '',
      autoBackupEnabled: map.get('auto_backup_enabled') !== '0',
      autoBackupTime: normalizeBackupTime(map.get('auto_backup_time')),
      lastAutoBackupAt: map.get('last_auto_backup_at') ?? '',
      tpeProvider: (VALID_SERVER_TPE_PROVIDERS.has(map.get('tpe_provider') || '')
        ? map.get('tpe_provider')
        : 'manual_tpe') as string,
      tpeReaderId: map.get('tpe_reader_id') ?? '',
      tpeReaderLabel: map.get('tpe_reader_label') ?? '',
      tpeCurrency: map.get('tpe_currency') || 'EUR',
      tpeSerialBaudRate: Number(map.get('tpe_serial_baud_rate')) === 115200 ? 115200 : 9600,
      adminConfigured: isAdminConfigured(),
      adminRecoveryQuestion: map.get('admin_recovery_question') ?? '',
    };
  };

  app.get('/api/settings', (_req: Request, res: Response) => {
    res.json(buildSettingsPayload());
  });

  app.put('/api/settings', (req: Request, res: Response) => {
    const body = req.body as {
      customLogo?: string;
      storeName?: string;
      currency?: string;
      facebookHandle?: string;
      instagramHandle?: string;
      whatsappPhone?: string;
      companyAddress?: string;
      companyMobile?: string;
      companyPhone?: string;
      companyWebsite?: string;
      companyRc?: string;
      companyIce?: string;
      companyIf?: string;
      companyCnss?: string;
      printerMode?: string;
      printerPaper?: string;
      printerName?: string;
      printerLinked?: boolean;
      savedPrinters?: Array<{
        id?: string;
        name?: string;
        mode?: string;
        paper?: string;
        isBluetooth?: boolean;
      }>;
      activePrinterId?: string;
      publicAppUrl?: string;
      autoBackupEnabled?: boolean;
      autoBackupTime?: string;
      lastAutoBackupAt?: string;
      tpeProvider?: string;
      tpeReaderId?: string;
      tpeReaderLabel?: string;
      tpeCurrency?: string;
      tpeSerialBaudRate?: number;
    };
    if (typeof body.customLogo === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('custom_logo', ?)").run(body.customLogo);
    }
    if (typeof body.storeName === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('store_name', ?)").run(
        body.storeName.trim().slice(0, 80)
      );
    }
    if (typeof body.currency === 'string' && body.currency.trim()) {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('currency', ?)").run(
        body.currency.trim().slice(0, 8)
      );
    }
    if (typeof body.facebookHandle === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('facebook_handle', ?)").run(
        body.facebookHandle.trim().slice(0, 120)
      );
    }
    if (typeof body.instagramHandle === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('instagram_handle', ?)").run(
        body.instagramHandle.trim().slice(0, 120)
      );
    }
    if (typeof body.whatsappPhone === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('whatsapp_phone', ?)").run(
        body.whatsappPhone.trim().slice(0, 40)
      );
    }
    if (typeof body.companyAddress === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('company_address', ?)").run(
        body.companyAddress.trim().slice(0, 240)
      );
    }
    if (typeof body.companyMobile === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('company_mobile', ?)").run(
        body.companyMobile.trim().slice(0, 40)
      );
    }
    if (typeof body.companyPhone === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('company_phone', ?)").run(
        body.companyPhone.trim().slice(0, 40)
      );
    }
    if (typeof body.companyWebsite === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('company_website', ?)").run(
        body.companyWebsite.trim().slice(0, 240)
      );
    }
    if (typeof body.companyRc === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('company_rc', ?)").run(
        body.companyRc.trim().slice(0, 60)
      );
    }
    if (typeof body.companyIce === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('company_ice', ?)").run(
        body.companyIce.trim().slice(0, 60)
      );
    }
    if (typeof body.companyIf === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('company_if', ?)").run(
        body.companyIf.trim().slice(0, 60)
      );
    }
    if (typeof body.companyCnss === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('company_cnss', ?)").run(
        body.companyCnss.trim().slice(0, 60)
      );
    }
    if (typeof body.printerMode === 'string' && ['pdf_system', 'thermal_bt', 'browser'].includes(body.printerMode)) {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('printer_mode', ?)").run(
        body.printerMode
      );
    }
    if (
      typeof body.printerPaper === 'string' &&
      ['a4', 'label_50x30', 'label_40x30', 'roll_58', 'roll_80'].includes(body.printerPaper)
    ) {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('printer_paper', ?)").run(
        body.printerPaper
      );
    }
    if (typeof body.printerName === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('printer_name', ?)").run(
        body.printerName.trim().slice(0, 80)
      );
    }
    if (typeof body.printerLinked === 'boolean') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('printer_linked', ?)").run(
        body.printerLinked ? '1' : '0'
      );
    }
    if (Array.isArray(body.savedPrinters)) {
      const sanitized = body.savedPrinters
        .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim())
        .map((p) => ({
          id: String(p.id).slice(0, 64),
          name: String(p.name).trim().slice(0, 80),
          mode: ['pdf_system', 'thermal_bt', 'browser'].includes(String(p.mode)) ? p.mode : 'pdf_system',
          paper: ['a4', 'label_50x30', 'label_40x30', 'roll_58', 'roll_80'].includes(String(p.paper))
            ? p.paper
            : 'a4',
          isBluetooth: Boolean(p.isBluetooth),
        }));
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('saved_printers_json', ?)").run(
        JSON.stringify(sanitized)
      );
    }
    if (typeof body.activePrinterId === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('active_printer_id', ?)").run(
        body.activePrinterId.trim().slice(0, 64)
      );
    }
    if (typeof body.publicAppUrl === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('public_app_url', ?)").run(
        body.publicAppUrl.trim().replace(/\/+$/, '').slice(0, 240)
      );
    }
    if (typeof body.autoBackupEnabled === 'boolean') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('auto_backup_enabled', ?)").run(
        body.autoBackupEnabled ? '1' : '0'
      );
    }
    if (typeof body.autoBackupTime === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('auto_backup_time', ?)").run(
        normalizeBackupTime(body.autoBackupTime)
      );
    }
    if (typeof body.lastAutoBackupAt === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('last_auto_backup_at', ?)").run(
        body.lastAutoBackupAt.trim().slice(0, 64)
      );
    }
    if (typeof body.tpeProvider === 'string' && VALID_SERVER_TPE_PROVIDERS.has(body.tpeProvider.trim())) {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('tpe_provider', ?)").run(
        body.tpeProvider.trim()
      );
    }
    if (typeof body.tpeReaderId === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('tpe_reader_id', ?)").run(
        body.tpeReaderId.trim().slice(0, 120)
      );
    }
    if (typeof body.tpeReaderLabel === 'string') {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('tpe_reader_label', ?)").run(
        body.tpeReaderLabel.trim().slice(0, 120)
      );
    }
    if (typeof body.tpeCurrency === 'string' && body.tpeCurrency.trim()) {
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('tpe_currency', ?)").run(
        body.tpeCurrency.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'EUR'
      );
    }
    if (body.tpeSerialBaudRate !== undefined) {
      const baud = Number(body.tpeSerialBaudRate) === 115200 ? '115200' : '9600';
      db.prepare("INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('tpe_serial_baud_rate', ?)").run(baud);
    }
    res.json(buildSettingsPayload());
  });

  const collectFullBackupPayload = (uiPreferences?: {
    lang?: 'fr' | 'en' | 'es' | 'ar';
    theme?: 'light' | 'dark';
  }): AppFullBackupPayload => {
    const productRows = db
      .prepare('SELECT * FROM products ORDER BY created_at ASC')
      .all() as ProductRow[];
    const products = mapProductsWithPhotos(productRows) as AppFullBackupPayload['products'];
    const productHistory = (
      db
        .prepare('SELECT * FROM product_history ORDER BY created_at ASC')
        .all() as ProductHistoryRow[]
    ).map(mapProductHistoryRow) as AppFullBackupPayload['productHistory'];
    const warehouses = (
      db
        .prepare('SELECT * FROM warehouses ORDER BY is_default DESC, created_at ASC')
        .all() as WarehouseRow[]
    ).map(mapWarehouseRow);
    const suppliers = mapSuppliersWithPurchases(
      db.prepare('SELECT * FROM suppliers ORDER BY created_at ASC').all() as SupplierRow[]
    ) as AppFullBackupPayload['suppliers'];
    const customers = mapCustomersWithPurchases(
      db.prepare('SELECT * FROM customers ORDER BY created_at ASC').all() as CustomerRow[]
    ) as AppFullBackupPayload['customers'];
    const salesInvoices = (
      db.prepare('SELECT * FROM sales_invoices ORDER BY created_at ASC').all() as SalesInvoiceRow[]
    ).map(mapSalesInvoiceRow) as AppFullBackupPayload['salesInvoices'];
    const paymentInstruments = (
      db
        .prepare('SELECT * FROM payment_instruments ORDER BY created_at ASC')
        .all() as PaymentInstrumentRow[]
    ).map(mapPaymentInstrumentRow);
    const inventoryAdjustments = (
      db
        .prepare('SELECT * FROM inventory_adjustments ORDER BY created_at ASC')
        .all() as InventoryAdjustmentRow[]
    ).map(mapAdjustmentRow) as AppFullBackupPayload['inventoryAdjustments'];
    const purchaseOrders = (
      db.prepare('SELECT * FROM purchase_orders ORDER BY created_at ASC').all() as PurchaseOrderRow[]
    ).map(mapPurchaseOrderRow) as NonNullable<AppFullBackupPayload['purchaseOrders']>;
    const entrySlips = (
      db.prepare('SELECT * FROM entry_slips ORDER BY created_at ASC').all() as EntrySlipRow[]
    ).map(mapEntrySlipRow) as NonNullable<AppFullBackupPayload['entrySlips']>;
    const exitSlips = (
      db.prepare('SELECT * FROM exit_slips ORDER BY created_at ASC').all() as ExitSlipRow[]
    ).map(mapExitSlipRow) as NonNullable<AppFullBackupPayload['exitSlips']>;
    const cashVouchers = (
      db.prepare('SELECT * FROM cash_vouchers ORDER BY created_at ASC').all() as CashVoucherRow[]
    ).map(mapCashVoucherRow) as NonNullable<AppFullBackupPayload['cashVouchers']>;
    const creditSlips = (
      db.prepare('SELECT * FROM credit_slips ORDER BY created_at ASC').all() as CreditSlipRow[]
    ).map(mapCreditSlipRow) as NonNullable<AppFullBackupPayload['creditSlips']>;
    const salesQuotes = (
      db.prepare('SELECT * FROM sales_quotes ORDER BY created_at ASC').all() as SalesQuoteRow[]
    ).map(mapSalesQuoteRow) as NonNullable<AppFullBackupPayload['salesQuotes']>;
    const returnSlips = (
      db.prepare('SELECT * FROM return_slips ORDER BY created_at ASC').all() as ReturnSlipRow[]
    ).map(mapReturnSlipRow) as NonNullable<AppFullBackupPayload['returnSlips']>;
    const shipments = (
      db.prepare('SELECT * FROM shipments ORDER BY created_at ASC').all() as ShipmentRow[]
    ).map(mapShipmentRow) as NonNullable<AppFullBackupPayload['shipments']>;
    const SENSITIVE_SHOP_SETTING_KEYS = new Set([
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
      'lan_sync_enabled',
      'lan_sync_port',
      'lan_sync_token',
      'sync_tombstones_json',
    ]);
    const settingsPayload = buildSettingsPayload() as AppFullBackupPayload['settings'];
    const rawShopSettings = (
      db
        .prepare('SELECT key, value FROM shop_settings ORDER BY key ASC')
        .all() as Array<{ key: string; value: string }>
    ).filter((r) => !SENSITIVE_SHOP_SETTING_KEYS.has(r.key));
    const metaConnections = (
      db.prepare('SELECT * FROM meta_connections').all() as MetaConnectionRow[]
    ).map((m) => {
      let redactedPagesJson = '[]';
      try {
        const parsedPages = JSON.parse(m.pages_json || '[]') as StoredMetaPage[];
        if (Array.isArray(parsedPages)) {
          redactedPagesJson = JSON.stringify(
            parsedPages.map((p) => ({ ...p, accessToken: '' }))
          );
        }
      } catch {
        redactedPagesJson = '[]';
      }
      return {
        id: m.id,
        userId: m.user_id,
        userName: m.user_name || '',
        userPicture: m.user_picture || '',
        userAccessToken: '',
        pagesJson: redactedPagesJson,
        selectedPageId: m.selected_page_id || '',
        selectedIgId: m.selected_ig_id || '',
        updatedAt: m.updated_at || '',
      };
    });

    const branches = (
      db.prepare('SELECT * FROM branches ORDER BY is_default DESC, created_at ASC').all() as BranchRow[]
    ).map(mapBranchRow);
    const users: AppUserBackupRecord[] = (
      db.prepare('SELECT * FROM app_users ORDER BY is_admin DESC, created_at ASC').all() as AppUserRow[]
    ).map((u) => ({
      ...mapAppUserRow(u),
      passwordHash: u.password_hash,
      passwordSalt: u.password_salt,
    }));

    const adminPwdHash = getShopSetting('admin_password_hash').trim().toLowerCase();
    const adminPwdSalt = getShopSetting('admin_password_salt').trim().toLowerCase();
    const adminSecurity: BackupAdminSecurity | undefined =
      /^[a-f0-9]{64,}$/i.test(adminPwdHash) && /^[a-f0-9]{16,}$/i.test(adminPwdSalt)
        ? {
            passwordHash: adminPwdHash,
            passwordSalt: adminPwdSalt,
            recoveryQuestion: getShopSetting('admin_recovery_question').trim(),
            recoveryAnswerHash: getShopSetting('admin_recovery_answer_hash').trim().toLowerCase(),
            recoveryAnswerSalt: getShopSetting('admin_recovery_answer_salt').trim().toLowerCase(),
            recoveryKeyHash: getShopSetting('admin_recovery_key_hash').trim().toLowerCase(),
            recoveryKeySalt: getShopSetting('admin_recovery_key_salt').trim().toLowerCase(),
            updatedAt: new Date().toISOString(),
          }
        : undefined;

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
      settings: settingsPayload,
      rawShopSettings,
      metaConnections,
      uiPreferences,
    };

    return {
      manifest: createBackupManifest(baseData),
      ...baseData,
    };
  };

  const restoreFullBackupToSqlite = (
    payload: AppFullBackupPayload,
    options?: { restoreAdminSecurity?: boolean }
  ) => {
    const hadAdminConfiguredBeforeRestore = isAdminConfigured();
    const now = new Date().toISOString();
    const safeStr = (v: unknown, fallback = ''): string => {
      if (typeof v === 'string') return v;
      if (v === null || v === undefined) return fallback;
      if (typeof v === 'object') {
        try {
          return JSON.stringify(v);
        } catch {
          return fallback;
        }
      }
      return String(v);
    };
    const safeNum = (v: unknown, fallback = 0): number => {
      const n = Number(v);
      return Number.isFinite(n) ? n : fallback;
    };
    const safeInt = (v: unknown, fallback = 0): number => {
      const n = Math.trunc(Number(v));
      return Number.isFinite(n) ? n : fallback;
    };
    const ensureUnique = (used: Set<string>, candidate: unknown, prefix: string): string => {
      let base = safeStr(candidate).trim();
      if (!base) base = `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
      let next = base;
      let idx = 2;
      while (used.has(next)) {
        next = `${base}-${idx}`;
        idx += 1;
      }
      used.add(next);
      return next;
    };
    const restoreAudit = (
      table: (typeof AUDIT_TABLES)[number],
      rowId: string,
      record: {
        createdByUserId?: unknown;
        createdByUserName?: unknown;
        branchId?: unknown;
        branchName?: unknown;
      }
    ) => {
      const uid = safeStr(record?.createdByUserId);
      const uname = safeStr(record?.createdByUserName);
      const bid = safeStr(record?.branchId);
      const bname = safeStr(record?.branchName);
      if (!uid && !uname && !bid && !bname) return;
      db.prepare(
        `UPDATE ${table}
         SET created_by_user_id = ?, created_by_user_name = ?, branch_id = ?, branch_name = ?
         WHERE id = ?`
      ).run(uid, uname, bid, bname, rowId);
    };

    const PRESERVED_SECURITY_KEYS = [
      'admin_password_hash',
      'admin_password_salt',
      'admin_recovery_question',
      'admin_recovery_answer_hash',
      'admin_recovery_answer_salt',
      'admin_recovery_key_hash',
      'admin_recovery_key_salt',
      'security_policy_json',
      'vendor_install_id',
      'vendor_recovery_public_key',
      'vendor_app_edition',
      'vendor_support_whatsapp',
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
      'lan_sync_enabled',
      'lan_sync_port',
      'lan_sync_token',
      'sync_tombstones_json',
    ];
    const preservedSecuritySet = new Set(PRESERVED_SECURITY_KEYS);
    const preservedSecurityEntries = (
      db.prepare('SELECT key, value FROM shop_settings').all() as Array<{ key: string; value: string }>
    ).filter((r) => preservedSecuritySet.has(r.key));

    const callerAudit = getCurrentAudit();
    const callerSessionRow = callerAudit.token
      ? (db.prepare('SELECT * FROM auth_sessions WHERE token = ?').get(callerAudit.token) as
          | AuthSessionRow
          | undefined)
      : undefined;

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM auth_sessions').run();
      db.prepare('DELETE FROM app_users').run();
      db.prepare('DELETE FROM branches').run();
      db.prepare('DELETE FROM shipments').run();
      db.prepare('DELETE FROM return_slips').run();
      db.prepare('DELETE FROM sales_quotes').run();
      db.prepare('DELETE FROM credit_slips').run();
      db.prepare('DELETE FROM cash_vouchers').run();
      db.prepare('DELETE FROM exit_slips').run();
      db.prepare('DELETE FROM entry_slips').run();
      db.prepare('DELETE FROM purchase_orders').run();
      db.prepare('DELETE FROM product_photos').run();
      db.prepare('DELETE FROM product_history').run();
      db.prepare('DELETE FROM customer_purchases').run();
      db.prepare('DELETE FROM customer_gallery').run();
      db.prepare('DELETE FROM customer_credit_transactions').run();
      db.prepare('DELETE FROM supplier_purchases').run();
      db.prepare('DELETE FROM supplier_gallery').run();
      db.prepare('DELETE FROM inventory_adjustments').run();
      db.prepare('DELETE FROM payment_instruments').run();
      db.prepare('DELETE FROM sales_invoices').run();
      db.prepare('DELETE FROM products').run();
      db.prepare('DELETE FROM customers').run();
      db.prepare('DELETE FROM suppliers').run();
      db.prepare('DELETE FROM warehouses').run();
      db.prepare('DELETE FROM shop_settings').run();
      db.prepare('DELETE FROM meta_connections').run();

      const usedWhIds = new Set<string>();
      const usedWhCodes = new Set<string>();
      const insertWarehouse = db.prepare(
        `INSERT INTO warehouses (id, code, name, location, address, phone, manager_name, notes, is_default, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const w of payload.warehouses || []) {
        if (!w || typeof w !== 'object') continue;
        const wId = ensureUnique(usedWhIds, w.id, 'wh');
        const wCode = ensureUnique(usedWhCodes, w.code || `WH-${wId.slice(0, 6)}`, 'WH');
        insertWarehouse.run(
          wId,
          wCode,
          safeStr(w.name, 'Magasin Principal') || 'Magasin Principal',
          safeStr(w.location),
          safeStr(w.address),
          safeStr(w.phone),
          safeStr(w.managerName),
          safeStr(w.notes),
          w.isDefault ? 1 : 0,
          safeStr(w.createdAt, now) || now,
          safeStr(w.updatedAt, now) || now
        );
      }

      const usedSupIds = new Set<string>();
      const usedSupCodes = new Set<string>();
      const usedSupPurchaseIds = new Set<string>();
      const usedSupGalleryIds = new Set<string>();
      const insertSupplier = db.prepare(
        `INSERT INTO suppliers (id, code, name, phone, address, city, category, notes, facebook_url, instagram_url, website_url, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const insertSupplierPurchase = db.prepare(
        `INSERT INTO supplier_purchases (id, supplier_id, product_id, product_code, product_name, category, warehouse_id, warehouse_name, quantity, unit_cost, total_cost, purchase_date, payment_method, payment_breakdown_json, payment_details_json, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const insertSupplierGallery = db.prepare(
        `INSERT INTO supplier_gallery (id, supplier_id, title, source, source_url, image_data, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      for (const s of payload.suppliers || []) {
        if (!s || typeof s !== 'object') continue;
        const sId = ensureUnique(usedSupIds, s.id, 'sup');
        const sCode = ensureUnique(usedSupCodes, s.code || `FR-${sId.slice(0, 6)}`, 'FR');
        insertSupplier.run(
          sId,
          sCode,
          safeStr(s.name),
          safeStr(s.phone),
          safeStr(s.address),
          safeStr(s.city),
          safeStr(s.category, 'artisan') || 'artisan',
          safeStr(s.notes),
          safeStr(s.facebookUrl),
          safeStr(s.instagramUrl),
          safeStr(s.websiteUrl),
          safeStr(s.createdAt, now) || now,
          safeStr(s.updatedAt, now) || now
        );
        for (const sp of s.purchases || []) {
          if (!sp || typeof sp !== 'object') continue;
          const spMethod = safeStr(sp.paymentMethod, 'cash') || 'cash';
          const spBreakdownRaw = (sp as { paymentBreakdown?: unknown }).paymentBreakdown;
          const spBreakdownClean = Array.isArray(spBreakdownRaw)
            ? spBreakdownRaw
                .filter((entry) => entry && typeof entry.method === 'string' && Number(entry.amount) > 0)
                .map((entry) => {
                  const m = String(entry.method);
                  const td = sanitizeServerPaymentDetails(entry.transferDetails, m);
                  return {
                    method: m,
                    amount: Math.round(Number(entry.amount) * 100) / 100,
                    ...(td ? { transferDetails: td } : {}),
                  };
                })
            : [];
          const td =
            sanitizeServerPaymentDetails((sp as { paymentDetails?: unknown }).paymentDetails, spMethod) ||
            spBreakdownClean.find((b) => b.transferDetails)?.transferDetails;
          insertSupplierPurchase.run(
            ensureUnique(usedSupPurchaseIds, sp.id, 'sp'),
            sId,
            safeStr(sp.productId),
            safeStr(sp.productCode),
            safeStr(sp.productName),
            safeStr(sp.category),
            safeStr(sp.warehouseId),
            safeStr(sp.warehouseName),
            Math.max(0, safeInt(sp.quantity, 1)),
            safeNum(sp.unitCost, 0),
            safeNum(sp.totalCost, 0),
            safeStr(sp.purchaseDate, now.slice(0, 10)) || now.slice(0, 10),
            spMethod,
            JSON.stringify(spBreakdownClean),
            td ? JSON.stringify(td) : '',
            safeStr(sp.notes),
            safeStr(sp.createdAt, now) || now
          );
        }
        for (const sg of s.gallery || []) {
          if (!sg || typeof sg !== 'object') continue;
          insertSupplierGallery.run(
            ensureUnique(usedSupGalleryIds, sg.id, 'sg'),
            sId,
            safeStr(sg.title),
            safeStr(sg.source, 'upload') || 'upload',
            safeStr(sg.sourceUrl),
            safeStr(sg.imageData),
            safeStr(sg.createdAt, now) || now
          );
        }
      }

      const usedCustIds = new Set<string>();
      const usedCustCodes = new Set<string>();
      const usedCustPurchaseIds = new Set<string>();
      const usedCustGalleryIds = new Set<string>();
      const usedCustCreditTxIds = new Set<string>();
      const insertCustomer = db.prepare(
        `INSERT INTO customers (
          id, code, name, phone, address, city, category, notes,
          facebook_url, instagram_url, website_url,
          credit_enabled, credit_limit_mad, credit_alert_threshold_pct, credit_conditions,
          collateral_check_number, collateral_bank_name, collateral_holder_name,
          collateral_amount_mad, collateral_issue_date, collateral_due_date, collateral_notes,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const insertCustomerPurchase = db.prepare(
        `INSERT INTO customer_purchases (
          id, customer_id, product_id, product_code, product_name,
          quantity, unit_price, total_price, credit_amount, purchase_date,
          payment_method, payment_details_json, card_details_json, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const insertCustomerGallery = db.prepare(
        `INSERT INTO customer_gallery (id, customer_id, title, source, source_url, image_data, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      const insertCustomerCreditTx = db.prepare(
        `INSERT INTO customer_credit_transactions (id, customer_id, tx_type, amount, tx_date, payment_method, reference, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const c of payload.customers || []) {
        if (!c || typeof c !== 'object') continue;
        const cId = ensureUnique(usedCustIds, c.id, 'cust');
        const cCode = ensureUnique(usedCustCodes, c.code || `CL-${cId.slice(0, 6)}`, 'CL');
        insertCustomer.run(
          cId,
          cCode,
          safeStr(c.name),
          safeStr(c.phone),
          safeStr(c.address),
          safeStr(c.city),
          safeStr(c.category, 'regular') || 'regular',
          safeStr(c.notes),
          safeStr(c.facebookUrl),
          safeStr(c.instagramUrl),
          safeStr(c.websiteUrl),
          c.creditEnabled ? 1 : 0,
          safeNum(c.creditLimitMad, 0),
          safeNum(c.creditAlertThresholdPct, 80),
          safeStr(c.creditConditions),
          safeStr(c.collateralCheckNumber),
          safeStr(c.collateralBankName),
          safeStr(c.collateralHolderName),
          safeNum(c.collateralAmountMad, 0),
          safeStr(c.collateralIssueDate),
          safeStr(c.collateralDueDate),
          safeStr(c.collateralNotes),
          safeStr(c.createdAt, now) || now,
          safeStr(c.updatedAt, now) || now
        );
        for (const cp of c.purchases || []) {
          if (!cp || typeof cp !== 'object') continue;
          insertCustomerPurchase.run(
            ensureUnique(usedCustPurchaseIds, cp.id, 'cp'),
            cId,
            safeStr(cp.productId),
            safeStr(cp.productCode),
            safeStr(cp.productName),
            Math.max(0, safeInt(cp.quantity, 1)),
            safeNum(cp.unitPrice, 0),
            safeNum(cp.totalPrice, 0),
            safeNum(cp.creditAmount, 0),
            safeStr(cp.purchaseDate, now.slice(0, 10)) || now.slice(0, 10),
            safeStr(cp.paymentMethod, 'cash') || 'cash',
            (() => {
              const td = sanitizeServerPaymentDetails((cp as { paymentDetails?: unknown }).paymentDetails, safeStr(cp.paymentMethod, 'cash'));
              return td ? JSON.stringify(td) : '';
            })(),
            (() => {
              const cd = sanitizeServerCardDetails((cp as { cardDetails?: unknown }).cardDetails);
              return cd ? JSON.stringify(cd) : '';
            })(),
            safeStr(cp.notes),
            safeStr(cp.createdAt, now) || now
          );
        }
        for (const cg of c.gallery || []) {
          if (!cg || typeof cg !== 'object') continue;
          insertCustomerGallery.run(
            ensureUnique(usedCustGalleryIds, cg.id, 'cg'),
            cId,
            safeStr(cg.title),
            safeStr(cg.source, 'upload') || 'upload',
            safeStr(cg.sourceUrl),
            safeStr(cg.imageData),
            safeStr(cg.createdAt, now) || now
          );
        }
        for (const txRow of c.creditTransactions || []) {
          if (!txRow || typeof txRow !== 'object') continue;
          insertCustomerCreditTx.run(
            ensureUnique(usedCustCreditTxIds, txRow.id, 'ctx'),
            cId,
            txRow.txType === 'repayment' ? 'repayment' : 'loan',
            safeNum(txRow.amount, 0),
            safeStr(txRow.txDate, now.slice(0, 10)) || now.slice(0, 10),
            safeStr(txRow.paymentMethod, 'cash') || 'cash',
            safeStr(txRow.reference),
            safeStr(txRow.notes),
            safeStr(txRow.createdAt, now) || now
          );
        }
      }

      const usedProdIds = new Set<string>();
      const usedProdCodes = new Set<string>();
      const usedPhotoIds = new Set<string>();
      const usedPhotoCodes = new Set<string>();
      const insertProduct = db.prepare(
        `INSERT INTO products (
          id, code, qr_token, name, name_fr, name_en, name_es, name_ar,
          description, description_fr, description_en, description_es, description_ar,
          category, category_fr, category_en, category_es, category_ar,
          color, color_fr, color_en, color_es, color_ar,
          warehouse_id, warehouse_name, supplier_id, supplier,
          length_cm, width_cm, height_cm, thickness_cm, pieces_count,
          quantity, reference_price, expenses, selling_price,
          added_date, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const insertProductPhoto = db.prepare(
        `INSERT INTO product_photos (id, product_id, photo_code, image_data, sort_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      const productIdMap = new Map<string, string>();
      for (const p of payload.products || []) {
        if (!p || typeof p !== 'object') continue;
        const origId = safeStr(p.id).trim();
        const pId = ensureUnique(usedProdIds, origId, 'prod');
        if (origId) productIdMap.set(origId, pId);
        productIdMap.set(pId, pId);
        const pCode = ensureUnique(usedProdCodes, p.code, 'P');
        insertProduct.run(
          pId,
          pCode,
          safeStr(p.qrToken) || `GA-QR-${pCode}`,
          safeStr(p.name),
          safeStr(p.nameFr),
          safeStr(p.nameEn),
          safeStr(p.nameEs),
          safeStr(p.nameAr),
          safeStr(p.description),
          safeStr(p.descriptionFr),
          safeStr(p.descriptionEn),
          safeStr(p.descriptionEs),
          safeStr(p.descriptionAr),
          safeStr(p.category),
          safeStr(p.categoryFr),
          safeStr(p.categoryEn),
          safeStr(p.categoryEs),
          safeStr(p.categoryAr),
          safeStr(p.color),
          safeStr(p.colorFr),
          safeStr(p.colorEn),
          safeStr(p.colorEs),
          safeStr(p.colorAr),
          safeStr(p.warehouseId),
          safeStr(p.warehouseName),
          safeStr(p.supplierId),
          safeStr(p.supplier),
          safeNum(p.lengthCm, 0),
          safeNum(p.widthCm, 0),
          safeNum(p.heightCm, 0),
          safeNum(p.thicknessCm, 0),
          Math.max(1, safeInt(p.piecesCount, 1)),
          Math.max(0, safeInt(p.quantity, 0)),
          safeNum(p.referencePrice, 0),
          safeNum(p.expenses, 0),
          safeNum(p.sellingPrice, 0),
          safeStr(p.addedDate, now.slice(0, 10)) || now.slice(0, 10),
          safeStr(p.createdAt, now) || now,
          safeStr(p.updatedAt, now) || now
        );
        const photos = Array.isArray(p.photos) ? p.photos : [];
        for (let idx = 0; idx < photos.length; idx += 1) {
          const ph = photos[idx];
          if (!ph || typeof ph !== 'object') continue;
          const phId = ensureUnique(usedPhotoIds, ph.id, 'ph');
          const phCode = ensureUnique(usedPhotoCodes, ph.photoCode || buildPhotoCode(pCode, idx), buildPhotoCode(pCode, idx));
          insertProductPhoto.run(
            phId,
            pId,
            phCode,
            safeStr(ph.imageData),
            Number.isFinite(Number(ph.sortOrder)) ? safeInt(ph.sortOrder, idx) : idx,
            safeStr(ph.createdAt, now) || now
          );
        }
      }

      const usedHistoryIds = new Set<string>();
      const insertHistory = db.prepare(
        `INSERT INTO product_history (id, product_id, event_type, summary, details, quantity_delta, quantity_after, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const h of payload.productHistory || []) {
        if (!h || typeof h !== 'object') continue;
        const mappedProdId = productIdMap.get(safeStr(h.productId).trim());
        if (!mappedProdId) continue;
        insertHistory.run(
          ensureUnique(usedHistoryIds, h.id, 'hist'),
          mappedProdId,
          safeStr(h.eventType, 'updated') || 'updated',
          safeStr(h.summary),
          safeStr(h.details),
          safeInt(h.quantityDelta, 0),
          safeInt(h.quantityAfter, 0),
          safeStr(h.createdAt, now) || now
        );
      }

      const usedInvIds = new Set<string>();
      const usedInvNums = new Set<string>();
      const insertInvoice = db.prepare(
        `INSERT INTO sales_invoices (
          id, invoice_number, document_type, bl_number,
          product_id, product_code, product_name, category,
          warehouse_id, warehouse_name, items_json,
          customer_id, customer_name, customer_address, customer_phone,
          quantity, unit_price, total_price, purchase_price,
          payment_method, payment_breakdown_json, payment_details_json, card_details_json, converted_credit_slip_ids_json, sale_date, notes, print_count, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const inv of payload.salesInvoices || []) {
        if (!inv || typeof inv !== 'object') continue;
        const invDetails = sanitizeServerPaymentDetails(
          (inv as { paymentDetails?: unknown }).paymentDetails,
          safeStr(inv.paymentMethod, 'cash')
        );
        const invCardDetails = sanitizeServerCardDetails(
          (inv as { cardDetails?: unknown }).cardDetails
        );
        insertInvoice.run(
          ensureUnique(usedInvIds, inv.id, 'inv'),
          ensureUnique(usedInvNums, inv.invoiceNumber, 'FAC'),
          inv.documentType === 'bl' ? 'bl' : 'facture',
          safeStr(inv.blNumber),
          safeStr(inv.productId),
          safeStr(inv.productCode),
          safeStr(inv.productName),
          safeStr(inv.category),
          safeStr(inv.warehouseId),
          safeStr(inv.warehouseName),
          JSON.stringify(Array.isArray(inv.items) ? inv.items : []),
          safeStr(inv.customerId),
          safeStr(inv.customerName),
          safeStr(inv.customerAddress),
          safeStr(inv.customerPhone),
          Math.max(1, safeInt(inv.quantity, 1)),
          safeNum(inv.unitPrice, 0),
          safeNum(inv.totalPrice, 0),
          safeNum(inv.purchasePrice, 0),
          safeStr(inv.paymentMethod, 'cash') || 'cash',
          JSON.stringify(Array.isArray(inv.paymentBreakdown) ? inv.paymentBreakdown : []),
          invDetails ? JSON.stringify(invDetails) : '',
          invCardDetails ? JSON.stringify(invCardDetails) : '',
          JSON.stringify(Array.isArray(inv.convertedCreditSlipIds) ? inv.convertedCreditSlipIds : []),
          safeStr(inv.saleDate, now.slice(0, 10)) || now.slice(0, 10),
          safeStr(inv.notes),
          Math.max(0, safeInt(inv.printCount, 0)),
          safeStr(inv.createdAt, now) || now
        );
      }

      const usedInstIds = new Set<string>();
      const insertInstrument = db.prepare(
        `INSERT INTO payment_instruments (
          id, instrument_type, direction, party_role, source_type, source_id,
          invoice_id, invoice_number, bl_number,
          customer_id, customer_name, customer_phone,
          supplier_id, supplier_name, supplier_phone,
          holder_name, bank_name, instrument_number, amount,
          receipt_date, due_date, status, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const inst of payload.paymentInstruments || []) {
        if (!inst || typeof inst !== 'object') continue;
        insertInstrument.run(
          ensureUnique(usedInstIds, inst.id, 'inst'),
          safeStr(inst.instrumentType, 'check') || 'check',
          inst.direction === 'outgoing' ? 'outgoing' : 'incoming',
          inst.partyRole === 'administration' ? 'administration' : 'client',
          safeStr(inst.sourceType, inst.invoiceId ? 'sale' : 'manual') || 'manual',
          safeStr(inst.sourceId, safeStr(inst.invoiceId)),
          safeStr(inst.invoiceId),
          safeStr(inst.invoiceNumber),
          safeStr(inst.blNumber),
          safeStr(inst.customerId),
          safeStr(inst.customerName),
          safeStr(inst.customerPhone),
          safeStr(inst.supplierId),
          safeStr(inst.supplierName),
          safeStr(inst.supplierPhone),
          safeStr(inst.holderName),
          safeStr(inst.bankName),
          safeStr(inst.instrumentNumber),
          safeNum(inst.amount, 0),
          safeStr(inst.receiptDate),
          safeStr(inst.dueDate),
          safeStr(inst.status, 'pending') || 'pending',
          safeStr(inst.notes),
          safeStr(inst.createdAt, now) || now,
          safeStr(inst.updatedAt, now) || now
        );
      }

      const usedAdjIds = new Set<string>();
      const usedAdjRefs = new Set<string>();
      const insertAdjustment = db.prepare(
        `INSERT INTO inventory_adjustments (
          id, reference_number, adjustment_type,
          warehouse_id, warehouse_name, target_warehouse_id, target_warehouse_name,
          product_id, product_code, product_name, category, color,
          supplier_id, supplier_name,
          quantity_before, quantity_delta, quantity_after, unit_cost, total_value,
          reason, notes, adjustment_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const adj of payload.inventoryAdjustments || []) {
        if (!adj || typeof adj !== 'object') continue;
        insertAdjustment.run(
          ensureUnique(usedAdjIds, adj.id, 'adj'),
          ensureUnique(usedAdjRefs, adj.referenceNumber, 'ADJ'),
          safeStr(adj.adjustmentType, 'deduction') || 'deduction',
          safeStr(adj.warehouseId),
          safeStr(adj.warehouseName),
          safeStr(adj.targetWarehouseId),
          safeStr(adj.targetWarehouseName),
          safeStr(adj.productId),
          safeStr(adj.productCode),
          safeStr(adj.productName),
          safeStr(adj.category),
          safeStr(adj.color),
          safeStr(adj.supplierId),
          safeStr(adj.supplierName),
          safeInt(adj.quantityBefore, 0),
          safeInt(adj.quantityDelta, 0),
          safeInt(adj.quantityAfter, 0),
          safeNum(adj.unitCost, 0),
          safeNum(adj.totalValue, 0),
          safeStr(adj.reason),
          safeStr(adj.notes),
          safeStr(adj.adjustmentDate, now.slice(0, 10)) || now.slice(0, 10),
          safeStr(adj.createdAt, now) || now
        );
      }

      const usedPoIds = new Set<string>();
      const usedPoNums = new Set<string>();
      const insertPo = db.prepare(
        `INSERT INTO purchase_orders (
          id, bc_number, order_date, supplier_id, supplier_name, devis_number, shipped_to,
          payment_method, items_json, total_ht, tva_rate, tva_amount, tax_extra,
          shipping_handling, other_amount, total_ttc, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const po of payload.purchaseOrders || []) {
        if (!po || typeof po !== 'object') continue;
        insertPo.run(
          ensureUnique(usedPoIds, po.id, 'po'),
          ensureUnique(usedPoNums, po.bcNumber, 'BC'),
          safeStr(po.orderDate, now.slice(0, 10)) || now.slice(0, 10),
          safeStr(po.supplierId),
          safeStr(po.supplierName),
          safeStr(po.devisNumber),
          safeStr(po.shippedTo),
          safeStr(po.paymentMethod, 'cash') || 'cash',
          JSON.stringify(Array.isArray(po.items) ? po.items : []),
          safeNum(po.totalHt, 0),
          safeNum(po.tvaRate, 20),
          safeNum(po.tvaAmount, 0),
          safeNum(po.taxExtra, 0),
          safeNum(po.shippingHandling, 0),
          safeNum(po.otherAmount, 0),
          safeNum(po.totalTtc, 0),
          safeStr(po.notes),
          safeStr(po.createdAt, now) || now,
          safeStr(po.updatedAt, now) || now
        );
      }

      const usedBeIds = new Set<string>();
      const usedBeNums = new Set<string>();
      const insertBe = db.prepare(
        `INSERT INTO entry_slips (
          id, be_number, entry_date, supplier_id, supplier_name, devis_number, bc_number,
          warehouse_id, warehouse_name, product_id, product_code, product_name,
          quantity, unit_cost, total_cost, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const be of payload.entrySlips || []) {
        if (!be || typeof be !== 'object') continue;
        insertBe.run(
          ensureUnique(usedBeIds, be.id, 'be'),
          ensureUnique(usedBeNums, be.beNumber, 'BE'),
          safeStr(be.entryDate, now.slice(0, 10)) || now.slice(0, 10),
          safeStr(be.supplierId),
          safeStr(be.supplierName),
          safeStr(be.devisNumber),
          safeStr(be.bcNumber),
          safeStr(be.warehouseId),
          safeStr(be.warehouseName),
          safeStr(be.productId),
          safeStr(be.productCode),
          safeStr(be.productName),
          Math.max(1, safeInt(be.quantity, 1)),
          safeNum(be.unitCost, 0),
          safeNum(be.totalCost, 0),
          safeStr(be.notes),
          safeStr(be.createdAt, now) || now
        );
      }

      const usedBsIds = new Set<string>();
      const usedBsNums = new Set<string>();
      const insertBs = db.prepare(
        `INSERT INTO exit_slips (
          id, bs_number, exit_date, bc_number, source_warehouse_id, source_warehouse_name,
          target_warehouse_id, target_warehouse_name, client_label, items_json, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const bs of payload.exitSlips || []) {
        if (!bs || typeof bs !== 'object') continue;
        insertBs.run(
          ensureUnique(usedBsIds, bs.id, 'bs'),
          ensureUnique(usedBsNums, bs.bsNumber, 'BS'),
          safeStr(bs.exitDate, now.slice(0, 10)) || now.slice(0, 10),
          safeStr(bs.bcNumber),
          safeStr(bs.sourceWarehouseId),
          safeStr(bs.sourceWarehouseName),
          safeStr(bs.targetWarehouseId),
          safeStr(bs.targetWarehouseName),
          safeStr(bs.clientLabel),
          JSON.stringify(Array.isArray(bs.items) ? bs.items : []),
          safeStr(bs.notes),
          safeStr(bs.createdAt, now) || now
        );
      }

      const usedBcssIds = new Set<string>();
      const usedBcssNums = new Set<string>();
      const insertBcss = db.prepare(
        `INSERT INTO cash_vouchers (
          id, bcss_number, voucher_date, direction, category, items_json, total_amount, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const cv of payload.cashVouchers || []) {
        if (!cv || typeof cv !== 'object') continue;
        insertBcss.run(
          ensureUnique(usedBcssIds, cv.id, 'bcss'),
          ensureUnique(usedBcssNums, cv.bcssNumber, 'BCSS'),
          safeStr(cv.voucherDate, now.slice(0, 10)) || now.slice(0, 10),
          cv.direction === 'in' ? 'in' : 'out',
          safeStr(cv.category, 'other') || 'other',
          JSON.stringify(Array.isArray(cv.items) ? cv.items : []),
          safeNum(cv.totalAmount, 0),
          safeStr(cv.notes),
          safeStr(cv.createdAt, now) || now
        );
      }

      const usedBcrtIds = new Set<string>();
      const usedBcrtNums = new Set<string>();
      const insertBcrt = db.prepare(
        `INSERT INTO credit_slips (
          id, bcrt_number, slip_date, client_order_number, customer_id, customer_name,
          customer_address, customer_phone, items_json, total_amount, returned_amount,
          converted_invoice_id, converted_invoice_number, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const cs of payload.creditSlips || []) {
        if (!cs || typeof cs !== 'object') continue;
        insertBcrt.run(
          ensureUnique(usedBcrtIds, cs.id, 'bcrt'),
          ensureUnique(usedBcrtNums, cs.bcrtNumber, 'BCRT'),
          safeStr(cs.slipDate, now.slice(0, 10)) || now.slice(0, 10),
          safeStr(cs.clientOrderNumber),
          safeStr(cs.customerId),
          safeStr(cs.customerName),
          safeStr(cs.customerAddress),
          safeStr(cs.customerPhone),
          JSON.stringify(Array.isArray(cs.items) ? cs.items : []),
          safeNum(cs.totalAmount, 0),
          safeNum(cs.returnedAmount, 0),
          safeStr(cs.convertedInvoiceId),
          safeStr(cs.convertedInvoiceNumber),
          safeStr(cs.notes),
          safeStr(cs.createdAt, now) || now
        );
      }

      const usedQuoteIds = new Set<string>();
      const usedQuoteNums = new Set<string>();
      const insertQuote = db.prepare(
        `INSERT INTO sales_quotes (
          id, quote_number, quote_date, customer_id, customer_name, customer_address,
          customer_phone, items_json, total_price, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const q of payload.salesQuotes || []) {
        if (!q || typeof q !== 'object') continue;
        insertQuote.run(
          ensureUnique(usedQuoteIds, q.id, 'quote'),
          ensureUnique(usedQuoteNums, q.quoteNumber, 'D'),
          safeStr(q.quoteDate, now.slice(0, 10)) || now.slice(0, 10),
          safeStr(q.customerId),
          safeStr(q.customerName),
          safeStr(q.customerAddress),
          safeStr(q.customerPhone),
          JSON.stringify(Array.isArray(q.items) ? q.items : []),
          safeNum(q.totalPrice, 0),
          safeStr(q.notes),
          safeStr(q.createdAt, now) || now
        );
      }

      const usedRetIds = new Set<string>();
      const usedRetNums = new Set<string>();
      const insertReturn = db.prepare(
        `INSERT INTO return_slips (
          id, return_number, return_type, return_date, source_document_id, source_document_number,
          customer_id, customer_name, customer_address, customer_phone, items_json, total_amount, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const ret of payload.returnSlips || []) {
        if (!ret || typeof ret !== 'object') continue;
        insertReturn.run(
          ensureUnique(usedRetIds, ret.id, 'ret'),
          ensureUnique(usedRetNums, ret.returnNumber, 'BR'),
          safeStr(ret.returnType, 'retour') || 'retour',
          safeStr(ret.returnDate, now.slice(0, 10)) || now.slice(0, 10),
          safeStr(ret.sourceDocumentId),
          safeStr(ret.sourceDocumentNumber),
          safeStr(ret.customerId),
          safeStr(ret.customerName),
          safeStr(ret.customerAddress),
          safeStr(ret.customerPhone),
          JSON.stringify(Array.isArray(ret.items) ? ret.items : []),
          safeNum(ret.totalAmount, 0),
          safeStr(ret.notes),
          safeStr(ret.createdAt, now) || now
        );
      }

      const usedShipIds = new Set<string>();
      const usedShipNums = new Set<string>();
      const insertShipment = db.prepare(
        `INSERT INTO shipments (
          id, shipment_number, shipping_date, carrier, carrier_name, tracking_number, status,
          link_type, invoice_id, bl_number, customer_id, recipient_name, recipient_address,
          recipient_phone, items_json, include_product_qr, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const sh of payload.shipments || []) {
        if (!sh || typeof sh !== 'object') continue;
        const carrierVal = VALID_SHIPPING_CARRIERS.has(sh.carrier as ShippingCarrier)
          ? sh.carrier
          : 'other';
        const statusVal = VALID_SHIPPING_STATUSES.has(sh.status as ShippingStatus)
          ? sh.status
          : 'preparing';
        insertShipment.run(
          ensureUnique(usedShipIds, sh.id, 'exp'),
          ensureUnique(usedShipNums, sh.shipmentNumber, 'EXP'),
          safeStr(sh.shippingDate, now.slice(0, 10)) || now.slice(0, 10),
          carrierVal,
          safeStr(sh.carrierName),
          safeStr(sh.trackingNumber),
          statusVal,
          sh.linkType === 'product' ? 'product' : 'bl',
          safeStr(sh.invoiceId),
          safeStr(sh.blNumber),
          safeStr(sh.customerId),
          safeStr(sh.recipientName),
          safeStr(sh.recipientAddress),
          safeStr(sh.recipientPhone),
          JSON.stringify(Array.isArray(sh.items) ? sh.items : []),
          sh.includeProductQr === false ? 0 : 1,
          safeStr(sh.notes),
          safeStr(sh.createdAt, now) || now,
          safeStr(sh.updatedAt, now) || now
        );
      }

      const insertSetting = db.prepare(
        'INSERT OR REPLACE INTO shop_settings (key, value) VALUES (?, ?)'
      );
      for (const entry of payload.rawShopSettings || []) {
        if (!entry || typeof entry !== 'object') continue;
        const k = safeStr(entry.key).trim();
        if (!k || preservedSecuritySet.has(k)) continue;
        insertSetting.run(k, safeStr(entry.value));
      }
      for (const preserved of preservedSecurityEntries) {
        insertSetting.run(preserved.key, preserved.value);
      }
      const incomingAdminSec = payload.adminSecurity;
      const hasValidIncomingAdminSec = Boolean(
        incomingAdminSec &&
          /^[a-f0-9]{64,}$/i.test(safeStr(incomingAdminSec.passwordHash).trim()) &&
          /^[a-f0-9]{16,}$/i.test(safeStr(incomingAdminSec.passwordSalt).trim())
      );
      const shouldRestoreAdminSec =
        hasValidIncomingAdminSec &&
        (options?.restoreAdminSecurity === true || !hadAdminConfiguredBeforeRestore);
      if (shouldRestoreAdminSec && incomingAdminSec) {
        insertSetting.run(
          'admin_password_hash',
          safeStr(incomingAdminSec.passwordHash).trim().toLowerCase()
        );
        insertSetting.run(
          'admin_password_salt',
          safeStr(incomingAdminSec.passwordSalt).trim().toLowerCase()
        );
        insertSetting.run(
          'admin_recovery_question',
          safeStr(incomingAdminSec.recoveryQuestion).trim().slice(0, 160)
        );
        insertSetting.run(
          'admin_recovery_answer_hash',
          safeStr(incomingAdminSec.recoveryAnswerHash).trim().toLowerCase()
        );
        insertSetting.run(
          'admin_recovery_answer_salt',
          safeStr(incomingAdminSec.recoveryAnswerSalt).trim().toLowerCase()
        );
        insertSetting.run(
          'admin_recovery_key_hash',
          safeStr(incomingAdminSec.recoveryKeyHash).trim().toLowerCase()
        );
        insertSetting.run(
          'admin_recovery_key_salt',
          safeStr(incomingAdminSec.recoveryKeySalt).trim().toLowerCase()
        );
      }
      const s = payload.settings;
      if (s && typeof s === 'object') {
        insertSetting.run('custom_logo', safeStr(s.customLogo));
        insertSetting.run('store_name', safeStr(s.storeName));
        insertSetting.run('currency', safeStr(s.currency, 'MAD') || 'MAD');
        insertSetting.run('facebook_handle', safeStr(s.facebookHandle));
        insertSetting.run('instagram_handle', safeStr(s.instagramHandle));
        insertSetting.run('whatsapp_phone', safeStr(s.whatsappPhone));
        insertSetting.run('company_address', safeStr(s.companyAddress));
        insertSetting.run('company_mobile', safeStr(s.companyMobile));
        insertSetting.run('company_phone', safeStr(s.companyPhone));
        insertSetting.run('company_website', safeStr(s.companyWebsite));
        insertSetting.run('company_rc', safeStr(s.companyRc));
        insertSetting.run('company_ice', safeStr(s.companyIce));
        insertSetting.run('company_if', safeStr(s.companyIf));
        insertSetting.run('company_cnss', safeStr(s.companyCnss));
        insertSetting.run('printer_mode', safeStr(s.printerMode, 'pdf_system') || 'pdf_system');
        insertSetting.run('printer_paper', safeStr(s.printerPaper, 'a4') || 'a4');
        insertSetting.run('printer_name', safeStr(s.printerName));
        insertSetting.run('printer_linked', s.printerLinked ? '1' : '0');
        insertSetting.run('saved_printers_json', JSON.stringify(Array.isArray(s.savedPrinters) ? s.savedPrinters : []));
        insertSetting.run('active_printer_id', safeStr(s.activePrinterId));
        insertSetting.run('public_app_url', safeStr(s.publicAppUrl));
        insertSetting.run('auto_backup_enabled', s.autoBackupEnabled !== false ? '1' : '0');
        insertSetting.run('auto_backup_time', normalizeBackupTime(safeStr(s.autoBackupTime)));
        insertSetting.run('last_auto_backup_at', safeStr(s.lastAutoBackupAt));
        insertSetting.run('tpe_provider', safeStr(s.tpeProvider, 'manual_tpe') || 'manual_tpe');
        insertSetting.run('tpe_reader_id', safeStr(s.tpeReaderId));
        insertSetting.run('tpe_reader_label', safeStr(s.tpeReaderLabel));
        insertSetting.run('tpe_currency', safeStr(s.tpeCurrency, 'EUR') || 'EUR');
        insertSetting.run('tpe_serial_baud_rate', String(Number(s.tpeSerialBaudRate) === 115200 ? 115200 : 9600));
      }
      insertSetting.run('seeded', '1');

      const insertMeta = db.prepare(
        `INSERT OR REPLACE INTO meta_connections (id, user_id, user_name, user_picture, user_access_token, pages_json, selected_page_id, selected_ig_id, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const m of payload.metaConnections || []) {
        if (!m || typeof m !== 'object') continue;
        const tok = safeStr(m.userAccessToken).trim();
        if (!tok) continue;
        insertMeta.run(
          safeStr(m.id, 'primary') || 'primary',
          safeStr(m.userId),
          safeStr(m.userName),
          safeStr(m.userPicture),
          tok,
          safeStr(m.pagesJson, '[]') || '[]',
          safeStr(m.selectedPageId),
          safeStr(m.selectedIgId),
          safeStr(m.updatedAt, now) || now
        );
      }

      const usedBranchIds = new Set<string>();
      const usedBranchCodes = new Set<string>();
      const insertBranch = db.prepare(
        `INSERT INTO branches (
          id, code, name, address, phone, manager_name, warehouse_id, warehouse_name,
          notes, is_active, is_default, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const b of payload.branches || []) {
        if (!b || typeof b !== 'object') continue;
        const bId = ensureUnique(usedBranchIds, b.id, 'suc');
        const bCode = ensureUnique(usedBranchCodes, b.code || `SUC-${bId.slice(0, 6)}`, 'SUC');
        insertBranch.run(
          bId,
          bCode,
          safeStr(b.name, 'Succursale Principale') || 'Succursale Principale',
          safeStr(b.address),
          safeStr(b.phone),
          safeStr(b.managerName),
          safeStr(b.warehouseId),
          safeStr(b.warehouseName),
          safeStr(b.notes),
          b.isActive === false ? 0 : 1,
          b.isDefault ? 1 : 0,
          safeStr(b.createdAt, now) || now,
          safeStr(b.updatedAt, now) || now
        );
      }

      const usedUserIds = new Set<string>();
      const usedUsernamesLower = new Set<string>();
      const ensureUniqueUsername = (candidate: unknown, fallbackId: string): string => {
        const base = safeStr(candidate).trim() || fallbackId;
        let next = base;
        let idx = 2;
        while (usedUsernamesLower.has(next.toLowerCase())) {
          next = `${base}-${idx}`;
          idx += 1;
        }
        usedUsernamesLower.add(next.toLowerCase());
        return next;
      };
      const insertUser = db.prepare(
        `INSERT INTO app_users (
          id, username, full_name, gender, password_hash, password_salt,
          is_admin, is_active, default_branch_id, permissions_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const u of payload.users || []) {
        if (!u || typeof u !== 'object') continue;
        const uId = ensureUnique(usedUserIds, u.id, 'usr');
        const trimmedUsername = safeStr(u.username).trim();
        const trimmedFullName = safeStr(u.fullName).trim();
        const uName = ensureUniqueUsername(trimmedUsername || trimmedFullName || uId, uId);
        const displayFullName = trimmedFullName || uName;
        const isAdmin = Boolean(u.isAdmin);
        const perms = normalizeUserPermissions(u.permissions, isAdmin);
        const pHash = safeStr(u.passwordHash).trim().toLowerCase();
        const pSalt = safeStr(u.passwordSalt).trim().toLowerCase();
        const validCreds = /^[a-f0-9]{64,}$/i.test(pHash) && /^[a-f0-9]{16,}$/i.test(pSalt);
        insertUser.run(
          uId,
          uName,
          displayFullName,
          u.gender === 'female' ? 'female' : 'male',
          validCreds ? pHash : '',
          validCreds ? pSalt : '',
          isAdmin ? 1 : 0,
          validCreds && u.isActive !== false ? 1 : 0,
          safeStr(u.defaultBranchId),
          JSON.stringify(perms),
          safeStr(u.createdAt, now) || now,
          safeStr(u.updatedAt, now) || now
        );
      }

      for (const p of payload.products || []) {
        if (p?.id) {
          const mappedId = productIdMap.get(safeStr(p.id).trim()) || safeStr(p.id).trim();
          restoreAudit('products', mappedId, p);
        }
      }
      for (const h of payload.productHistory || []) {
        if (h?.id) restoreAudit('product_history', safeStr(h.id).trim(), h);
      }
      for (const inv of payload.salesInvoices || []) {
        if (inv?.id) restoreAudit('sales_invoices', safeStr(inv.id).trim(), inv);
      }
      for (const inst of payload.paymentInstruments || []) {
        if (inst?.id) restoreAudit('payment_instruments', safeStr(inst.id).trim(), inst);
      }
      for (const adj of payload.inventoryAdjustments || []) {
        if (adj?.id) restoreAudit('inventory_adjustments', safeStr(adj.id).trim(), adj);
      }
      for (const po of payload.purchaseOrders || []) {
        if (po?.id) restoreAudit('purchase_orders', safeStr(po.id).trim(), po);
      }
      for (const be of payload.entrySlips || []) {
        if (be?.id) restoreAudit('entry_slips', safeStr(be.id).trim(), be);
      }
      for (const bs of payload.exitSlips || []) {
        if (bs?.id) restoreAudit('exit_slips', safeStr(bs.id).trim(), bs);
      }
      for (const cv of payload.cashVouchers || []) {
        if (cv?.id) restoreAudit('cash_vouchers', safeStr(cv.id).trim(), cv);
      }
      for (const cs of payload.creditSlips || []) {
        if (cs?.id) restoreAudit('credit_slips', safeStr(cs.id).trim(), cs);
      }
      for (const sq of payload.salesQuotes || []) {
        if (sq?.id) restoreAudit('sales_quotes', safeStr(sq.id).trim(), sq);
      }
      for (const rs of payload.returnSlips || []) {
        if (rs?.id) restoreAudit('return_slips', safeStr(rs.id).trim(), rs);
      }
      for (const sh of payload.shipments || []) {
        if (sh?.id) restoreAudit('shipments', safeStr(sh.id).trim(), sh);
      }

      if (callerSessionRow) {
        const reinsertSession = db.prepare(
          `INSERT OR REPLACE INTO auth_sessions (
            token, session_type, user_id, user_name, user_gender,
            is_admin, admin_unlocked, active_branch_id, active_branch_name,
            ip_address, user_agent, last_active_at, created_at, expires_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );
        if (callerSessionRow.session_type === 'admin') {
          reinsertSession.run(
            callerSessionRow.token,
            'admin',
            callerSessionRow.user_id || 'admin',
            callerSessionRow.user_name || 'Administrateur',
            callerSessionRow.user_gender === 'female' ? 'female' : 'male',
            1,
            callerSessionRow.admin_unlocked ? 1 : 0,
            callerSessionRow.active_branch_id || '',
            callerSessionRow.active_branch_name || '',
            callerSessionRow.ip_address || '',
            callerSessionRow.user_agent || '',
            now,
            callerSessionRow.created_at || now,
            callerSessionRow.expires_at
          );
        } else if (callerSessionRow.session_type === 'user') {
          const restoredUser = callerSessionRow.user_id
            ? (db
                .prepare('SELECT id, full_name, gender, is_admin, is_active FROM app_users WHERE id = ?')
                .get(callerSessionRow.user_id) as
                | { id: string; full_name: string; gender: string; is_admin: number; is_active: number }
                | undefined)
            : undefined;
          if (restoredUser && restoredUser.is_active) {
            reinsertSession.run(
              callerSessionRow.token,
              'user',
              restoredUser.id,
              restoredUser.full_name || callerSessionRow.user_name || '',
              restoredUser.gender === 'female' ? 'female' : 'male',
              restoredUser.is_admin ? 1 : 0,
              callerSessionRow.admin_unlocked ? 1 : 0,
              callerSessionRow.active_branch_id || '',
              callerSessionRow.active_branch_name || '',
              callerSessionRow.ip_address || '',
              callerSessionRow.user_agent || '',
              now,
              callerSessionRow.created_at || now,
              callerSessionRow.expires_at
            );
          } else if (callerSessionRow.admin_unlocked) {
            // Preserve the unlocked admin session if the restored database replaced user IDs
            reinsertSession.run(
              callerSessionRow.token,
              'admin',
              'admin',
              'Administrateur',
              'male',
              1,
              1,
              callerSessionRow.active_branch_id || '',
              callerSessionRow.active_branch_name || '',
              callerSessionRow.ip_address || '',
              callerSessionRow.user_agent || '',
              now,
              callerSessionRow.created_at || now,
              callerSessionRow.expires_at
            );
          }
        }
      }
    });
    tx();
    ensureDefaultWarehouse();
    ensureDefaultBranch();
  };

  const RESTORE_TMP_DIR = path.join(DATA_DIR, 'restore-tmp');
  fs.mkdirSync(RESTORE_TMP_DIR, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(RESTORE_TMP_DIR, 0o700);
  } catch {
    // Ignore chmod error on filesystems without POSIX permissions
  }
  const MAX_RESTORE_ZIP_BYTES = 250 * 1024 * 1024;
  const cleanupStaleRestoreTmpFiles = () => {
    try {
      const cutoff = Date.now() - 30 * 60 * 1000;
      for (const file of fs.readdirSync(RESTORE_TMP_DIR)) {
        const target = resolveConfinedPath(RESTORE_TMP_DIR, file);
        const st = fs.statSync(target);
        if (st.isFile() && st.mtimeMs < cutoff) {
          fs.unlinkSync(target);
        }
      }
    } catch {
      // Ignore cleanup errors
    }
  };
  const sanitizeUploadId = (raw: unknown): string => {
    const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '');
    return cleaned.length >= 8 && cleaned.length <= 80 ? cleaned : '';
  };

  app.get('/api/backup/export-zip', async (req: Request, res: Response) => {
    try {
      const langParam =
        req.query.lang === 'ar'
          ? 'ar'
          : req.query.lang === 'en'
            ? 'en'
            : req.query.lang === 'es'
              ? 'es'
              : req.query.lang === 'fr'
                ? 'fr'
                : undefined;
      const themeParam =
        req.query.theme === 'dark' ? 'dark' : req.query.theme === 'light' ? 'light' : undefined;
      const isAuto = req.query.auto === '1';

      if (isAuto) {
        db.prepare(
          "INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('last_auto_backup_at', ?)"
        ).run(new Date().toISOString());
      }

      const payload = collectFullBackupPayload(
        langParam || themeParam ? { lang: langParam, theme: themeParam } : undefined
      );
      const zipBytes = await generateBackupZipUint8Array(payload);
      const filename = buildBackupFilename();

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(Buffer.from(zipBytes));
    } catch (err) {
      console.error('Failed to generate ZIP backup:', err);
      res.status(500).json({ error: 'Failed to generate ZIP backup' });
    }
  });

  app.post('/api/backup/restore-zip-init', (_req: Request, res: Response) => {
    cleanupStaleRestoreTmpFiles();
    const uploadId = crypto.randomUUID();
    const tmpFile = resolveConfinedPath(RESTORE_TMP_DIR, `${uploadId}.zip`);
    fs.writeFileSync(tmpFile, Buffer.alloc(0), { mode: 0o600 });
    res.json({ uploadId });
  });

  app.post(
    '/api/backup/restore-zip-chunk',
    express.raw({
      type: '*/*',
      limit: '16mb',
    }),
    (req: Request, res: Response) => {
      const uploadId = sanitizeUploadId(req.headers['x-upload-id'] || req.query.uploadId);
      if (!uploadId) {
        res.status(400).json({ error: 'Missing uploadId' });
        return;
      }
      const tmpFile = resolveConfinedPath(RESTORE_TMP_DIR, `${uploadId}.zip`);
      if (!fs.existsSync(tmpFile)) {
        res.status(404).json({ error: 'Upload session not found' });
        return;
      }
      if (!Buffer.isBuffer(req.body)) {
        res.status(400).json({ error: 'Invalid chunk payload' });
        return;
      }
      const currentSize = fs.statSync(tmpFile).size;
      if (currentSize + req.body.byteLength > MAX_RESTORE_ZIP_BYTES) {
        try {
          fs.unlinkSync(tmpFile);
        } catch {
          // ignore
        }
        res.status(413).json({ error: 'BACKUP_FILE_TOO_LARGE' });
        return;
      }
      fs.appendFileSync(tmpFile, req.body);
      res.json({ ok: true, bytes: req.body.byteLength });
    }
  );

  app.post('/api/backup/restore-zip-commit', async (req: Request, res: Response) => {
    const uploadId = sanitizeUploadId((req.body as { uploadId?: unknown })?.uploadId);
    const mode = (req.body as { mode?: unknown })?.mode === 'merge' ? 'merge' : 'restore';
    if (!uploadId) {
      res.status(400).json({ error: 'Missing uploadId' });
      return;
    }
    const tmpFile = resolveConfinedPath(RESTORE_TMP_DIR, `${uploadId}.zip`);
    if (!fs.existsSync(tmpFile)) {
      res.status(404).json({ error: 'Upload session not found' });
      return;
    }
    try {
      const fileBuf = fs.readFileSync(tmpFile);
      fs.unlinkSync(tmpFile);
      if (fileBuf.byteLength < 22) {
        res.status(400).json({ error: 'INVALID_BACKUP_ARCHIVE' });
        return;
      }
      const parsedPayload = await parseBackupZip(new Uint8Array(fileBuf));
      if (mode === 'merge') {
        const localPayload = collectFullBackupPayload();
        const localTombstones = getServerTombstones();
        const { mergedPayload, mergedTombstones, stats } = mergeAppPayloadsBidirectional(
          localPayload,
          parsedPayload,
          { localTombstones, remoteTombstones: [] }
        );
        restoreFullBackupToSqlite(mergedPayload, { restoreAdminSecurity: false });
        saveServerTombstones(mergedTombstones);
        notifySyncSubscribers();
        res.json({
          ok: true,
          manifest: mergedPayload.manifest,
          settings: buildSettingsPayload(),
          stats,
        });
      } else {
        restoreFullBackupToSqlite(parsedPayload, { restoreAdminSecurity: true });
        res.json({
          ok: true,
          manifest: parsedPayload.manifest,
          settings: buildSettingsPayload(),
          uiPreferences: parsedPayload.uiPreferences || null,
        });
      }
    } catch (err) {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {
        // ignore cleanup error
      }
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'INVALID_BACKUP_ARCHIVE') {
        res.status(400).json({ error: 'INVALID_BACKUP_ARCHIVE' });
        return;
      }
      console.error('Failed to restore chunked ZIP backup:', err);
      res.status(500).json({ error: msg || 'Failed to restore ZIP backup' });
    }
  });

  app.post(
    '/api/backup/restore-zip',
    express.raw({
      type: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
      limit: '250mb',
    }),
    async (req: Request, res: Response) => {
      try {
        let zipBytes: Uint8Array | null = null;
        if (Buffer.isBuffer(req.body)) {
          zipBytes = new Uint8Array(req.body);
        } else if (
          req.body &&
          typeof req.body === 'object' &&
          typeof (req.body as { archiveBase64?: unknown }).archiveBase64 === 'string'
        ) {
          zipBytes = new Uint8Array(
            Buffer.from((req.body as { archiveBase64: string }).archiveBase64, 'base64')
          );
        }
        if (!zipBytes || zipBytes.byteLength < 22) {
          res.status(400).json({ error: 'INVALID_BACKUP_ARCHIVE' });
          return;
        }
        const payload = await parseBackupZip(zipBytes);
        restoreFullBackupToSqlite(payload, { restoreAdminSecurity: true });
        res.json({
          ok: true,
          manifest: payload.manifest,
          settings: buildSettingsPayload(),
          uiPreferences: payload.uiPreferences || null,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'INVALID_BACKUP_ARCHIVE') {
          res.status(400).json({ error: 'INVALID_BACKUP_ARCHIVE' });
          return;
        }
        console.error('Failed to restore ZIP backup:', err);
        res.status(500).json({ error: msg || 'Failed to restore ZIP backup' });
      }
    }
  );

  app.post(
    '/api/backup/merge-zip',
    express.raw({
      type: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
      limit: '250mb',
    }),
    async (req: Request, res: Response) => {
      try {
        let zipBytes: Uint8Array | null = null;
        if (Buffer.isBuffer(req.body)) {
          zipBytes = new Uint8Array(req.body);
        }
        if (!zipBytes || zipBytes.byteLength < 22) {
          res.status(400).json({ error: 'INVALID_BACKUP_ARCHIVE' });
          return;
        }
        const remotePayload = await parseBackupZip(zipBytes);
        const localPayload = collectFullBackupPayload();
        const localTombstones = getServerTombstones();
        const { mergedPayload, mergedTombstones, stats } = mergeAppPayloadsBidirectional(
          localPayload,
          remotePayload,
          { localTombstones, remoteTombstones: [] }
        );
        restoreFullBackupToSqlite(mergedPayload, { restoreAdminSecurity: false });
        saveServerTombstones(mergedTombstones);
        notifySyncSubscribers();
        res.json({
          ok: true,
          manifest: mergedPayload.manifest,
          settings: buildSettingsPayload(),
          stats,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'INVALID_BACKUP_ARCHIVE') {
          res.status(400).json({ error: 'INVALID_BACKUP_ARCHIVE' });
          return;
        }
        console.error('Failed to merge ZIP backup:', err);
        res.status(500).json({ error: msg || 'Failed to merge ZIP backup' });
      }
    }
  );

  // --- Multi-Device Sync & LAN Wi-Fi Server ---
  let lanHttpServer: http.Server | null = null;
  let lanServerActivePort = 3845;
  let lanServerLastError = '';

  const getLocalNetworkIpv4s = (): string[] => {
    const nets = os.networkInterfaces();
    const ips: string[] = [];
    for (const iface of Object.values(nets)) {
      for (const addr of iface || []) {
        if (addr && addr.family === 'IPv4' && !addr.internal) {
          ips.push(addr.address);
        }
      }
    }
    return ips;
  };

  const getStoredLanPort = (): number => {
    const row = db
      .prepare("SELECT value FROM shop_settings WHERE key = 'lan_sync_port'")
      .get() as { value: string } | undefined;
    const n = Number.parseInt(row?.value || '3845', 10);
    return Number.isFinite(n) && n >= 1024 && n <= 65535 ? n : 3845;
  };

  const getStoredLanEnabled = (): boolean => {
    const row = db
      .prepare("SELECT value FROM shop_settings WHERE key = 'lan_sync_enabled'")
      .get() as { value: string } | undefined;
    return row?.value === '1';
  };

  const buildLanSyncStatus = (): LanSyncServerStatus => {
    const enabled = getStoredLanEnabled();
    const port = lanHttpServer ? lanServerActivePort : getStoredLanPort();
    const token = getOrCreateLanSyncToken();
    const ips = getLocalNetworkIpv4s();
    const urls = ips.map((ip) => `http://${ip}:${port}`);
    const pairUrls = urls.map((u) => `${u}/?lanPair=${encodeURIComponent(token)}`);
    return {
      supported: true,
      enabled,
      running: Boolean(lanHttpServer && lanHttpServer.listening),
      port,
      token,
      ips,
      urls,
      pairUrls,
      error: lanServerLastError || undefined,
    };
  };

  const stopLanSyncServer = async (): Promise<void> => {
    if (!lanHttpServer) return;
    const srv = lanHttpServer;
    lanHttpServer = null;
    await new Promise<void>((resolve) => {
      srv.close(() => resolve());
    });
  };

  const startLanSyncServer = async (desiredPort: number): Promise<void> => {
    await stopLanSyncServer();
    lanServerLastError = '';
    const tryListen = (portToBind: number): Promise<number> =>
      new Promise((resolve, reject) => {
        const srv = http.createServer((req, res) => {
          (req as http.IncomingMessage & { __isLanSocket?: boolean }).__isLanSocket = true;
          app(req, res);
        });
        srv.once('error', (err) => {
          reject(err);
        });
        srv.listen(portToBind, '0.0.0.0', () => {
          lanHttpServer = srv;
          const address = srv.address();
          const boundPort =
            typeof address === 'object' && address ? address.port : portToBind;
          resolve(boundPort);
        });
      });

    try {
      lanServerActivePort = await tryListen(desiredPort);
    } catch {
      try {
        lanServerActivePort = await tryListen(0);
      } catch (err2) {
        lanServerLastError =
          err2 instanceof Error ? err2.message : 'LAN_SERVER_BIND_FAILED';
        throw err2;
      }
    }
  };

  app.get('/api/sync/ping', (_req: Request, res: Response) => {
    const s = buildSettingsPayload();
    const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM products').get() as
      | { cnt: number }
      | undefined;
    res.json({
      ok: true,
      storeName: s.storeName || '',
      totalProducts: countRow?.cnt || 0,
      revision: syncServerRevision,
      ts: new Date().toISOString(),
    });
  });

  app.get('/api/sync/snapshot', (_req: Request, res: Response) => {
    const payload = collectFullBackupPayload();
    const tombstones = getServerTombstones();
    res.json({
      ok: true,
      payload,
      tombstones,
      revision: syncServerRevision,
      updatedAt: new Date().toISOString(),
    });
  });

  app.post('/api/sync/apply-merged', (req: Request, res: Response) => {
    try {
      const body = req.body as {
        payload?: AppFullBackupPayload;
        tombstones?: SyncDeletionTombstone[];
      };
      if (!body?.payload || !Array.isArray(body.payload.products)) {
        res.status(400).json({ error: 'INVALID_SYNC_PAYLOAD' });
        return;
      }
      restoreFullBackupToSqlite(body.payload, { restoreAdminSecurity: false });
      saveServerTombstones(Array.isArray(body.tombstones) ? body.tombstones : []);
      notifySyncSubscribers();
      res.json({
        ok: true,
        settings: buildSettingsPayload(),
        revision: syncServerRevision,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SYNC_APPLY_FAILED';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/sync/merge', (req: Request, res: Response) => {
    try {
      const incoming = req.body as SyncEnvelopePayload;
      if (
        !incoming ||
        incoming.format !== 'gestion-antiquites-sync' ||
        !incoming.payload
      ) {
        res.status(400).json({ error: 'INVALID_SYNC_ENVELOPE' });
        return;
      }
      const localPayload = collectFullBackupPayload();
      const localTombstones = getServerTombstones();
      const { mergedPayload, mergedTombstones, stats } = mergeAppPayloadsBidirectional(
        localPayload,
        incoming.payload,
        {
          localTombstones,
          remoteTombstones: Array.isArray(incoming.tombstones) ? incoming.tombstones : [],
        }
      );

      // Persist changes if server side received additions/updates/deletions
      const serverDiff = mergeAppPayloadsBidirectional(localPayload, mergedPayload, {
        localTombstones,
        remoteTombstones: mergedTombstones,
      });
      if (
        serverDiff.stats.added > 0 ||
        serverDiff.stats.updated > 0 ||
        serverDiff.stats.deleted > 0
      ) {
        restoreFullBackupToSqlite(mergedPayload, { restoreAdminSecurity: false });
        saveServerTombstones(mergedTombstones);
        notifySyncSubscribers();
      }

      res.json({
        ok: true,
        payload: mergedPayload,
        tombstones: mergedTombstones,
        stats,
        revision: syncServerRevision,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SYNC_MERGE_FAILED';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/sync/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ rev: syncServerRevision, connected: true })}\n\n`);
    syncSseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        syncSseClients.delete(res);
      }
    }, 25_000);
    req.on('close', () => {
      clearInterval(keepAlive);
      syncSseClients.delete(res);
    });
  });

  app.get('/api/sync/lan-status', (_req: Request, res: Response) => {
    res.json(buildLanSyncStatus());
  });

  app.post('/api/sync/lan-config', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        enabled?: boolean;
        port?: number;
        regenerateToken?: boolean;
      };
      if (body.regenerateToken) {
        const nextToken = crypto.randomBytes(16).toString('hex').toUpperCase();
        db.prepare(
          "INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('lan_sync_token', ?)"
        ).run(nextToken);
      } else {
        getOrCreateLanSyncToken();
      }

      if (typeof body.port === 'number' && Number.isFinite(body.port)) {
        const clamped = Math.max(1024, Math.min(65535, Math.trunc(body.port)));
        db.prepare(
          "INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('lan_sync_port', ?)"
        ).run(String(clamped));
      }

      const nextEnabled =
        typeof body.enabled === 'boolean' ? body.enabled : getStoredLanEnabled();
      db.prepare(
        "INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('lan_sync_enabled', ?)"
      ).run(nextEnabled ? '1' : '0');

      if (nextEnabled) {
        await startLanSyncServer(getStoredLanPort());
      } else {
        await stopLanSyncServer();
      }
      res.json(buildLanSyncStatus());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'LAN_CONFIG_FAILED';
      res.status(500).json({ ...buildLanSyncStatus(), error: msg });
    }
  });

  if (getStoredLanEnabled()) {
    startLanSyncServer(getStoredLanPort()).catch((err) => {
      console.error('Failed to auto-start LAN sync server:', err);
    });
  }

  // Meta (Facebook & Instagram) OAuth + Graph API Publishing
  app.get('/api/auth/meta/status', (req: Request, res: Response) => {
    const configured = Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
    const callbackUrl = `${getBaseAppUrl(req)}/auth/meta/callback`;
    const row = db
      .prepare("SELECT * FROM meta_connections WHERE id = 'primary'")
      .get() as MetaConnectionRow | undefined;

    if (!row) {
      res.json({
        configured,
        callbackUrl,
        connected: false,
        pages: [],
      });
      return;
    }

    let pages: StoredMetaPage[] = [];
    try {
      pages = JSON.parse(row.pages_json) as StoredMetaPage[];
    } catch {
      pages = [];
    }

    res.json({
      configured,
      callbackUrl,
      connected: true,
      userName: row.user_name,
      userPicture: row.user_picture,
      pages: pages.map((p) => ({
        id: p.id,
        name: p.name,
        pictureUrl: p.pictureUrl,
        igAccount: p.igAccount,
      })),
      selectedPageId: row.selected_page_id,
      selectedIgId: row.selected_ig_id,
    });
  });

  app.get('/api/auth/meta/url', (req: Request, res: Response) => {
    const clientId = (process.env.META_APP_ID || '').trim();
    const clientSecret = (process.env.META_APP_SECRET || '').trim();
    const callbackUrl = `${getBaseAppUrl(req)}/auth/meta/callback`;

    if (!clientId || !clientSecret) {
      res.status(400).json({
        error: 'META_OAUTH_NOT_CONFIGURED',
        callbackUrl,
      });
      return;
    }

    // Prune stale states older than 15 minutes
    db.prepare('DELETE FROM oauth_states WHERE created_at < ?').run(Date.now() - 15 * 60 * 1000);
    const state = crypto.randomBytes(24).toString('hex');
    db.prepare('INSERT INTO oauth_states (state, created_at) VALUES (?, ?)').run(state, Date.now());

    res.cookie('meta_oauth_state', state, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: 15 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callbackUrl,
      state,
      response_type: 'code',
      scope:
        'public_profile,pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish',
    });

    res.json({
      url: `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`,
      callbackUrl,
    });
  });

  const escapeJsonForHtmlScript = (value: unknown): string =>
    JSON.stringify(value)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');

  const handleMetaOAuthCallback = async (req: Request, res: Response) => {
    const sendPopupResult = (payload: { type: 'META_OAUTH_SUCCESS' | 'META_OAUTH_ERROR'; error?: string }) => {
      const safeJson = escapeJsonForHtmlScript({
        type: payload.type,
        error: typeof payload.error === 'string' ? payload.error.slice(0, 300) : undefined,
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Frame-Options', 'DENY');
      res.send(`<!doctype html>
<html>
  <body style="font-family:sans-serif;padding:24px;text-align:center;background:#F7FAF8;color:#0B1F16;">
    <script>
      if (window.opener) {
        window.opener.postMessage(${safeJson}, window.location.origin);
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
    <p>${payload.type === 'META_OAUTH_SUCCESS' ? 'Connexion réussie. Vous pouvez fermer cette fenêtre.' : 'Erreur de connexion Meta.'}</p>
  </body>
</html>`);
    };

    const oauthError = typeof req.query.error_description === 'string'
      ? req.query.error_description
      : typeof req.query.error === 'string'
        ? req.query.error
        : '';
    if (oauthError) {
      sendPopupResult({ type: 'META_OAUTH_ERROR', error: oauthError });
      return;
    }

    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';

    if (!code || !state) {
      sendPopupResult({ type: 'META_OAUTH_ERROR', error: 'Missing OAuth code or state' });
      return;
    }

    const stateRow = db
      .prepare('SELECT state FROM oauth_states WHERE state = ?')
      .get(state) as { state: string } | undefined;
    db.prepare('DELETE FROM oauth_states WHERE state = ?').run(state);

    if (!stateRow) {
      sendPopupResult({ type: 'META_OAUTH_ERROR', error: 'Invalid or expired OAuth state' });
      return;
    }

    const clientId = (process.env.META_APP_ID || '').trim();
    const clientSecret = (process.env.META_APP_SECRET || '').trim();
    const redirectUri = `${getBaseAppUrl(req)}/auth/meta/callback`;

    if (!clientId || !clientSecret) {
      sendPopupResult({ type: 'META_OAUTH_ERROR', error: 'META_OAUTH_NOT_CONFIGURED' });
      return;
    }

    try {
      const tokenParams = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        code,
      });
      const tokenRes = await fetch(
        `https://graph.facebook.com/v21.0/oauth/access_token?${tokenParams.toString()}`
      );
      const tokenJson = (await tokenRes.json()) as {
        access_token?: string;
        error?: { message?: string };
      };
      if (!tokenRes.ok || !tokenJson.access_token) {
        sendPopupResult({
          type: 'META_OAUTH_ERROR',
          error: tokenJson.error?.message || 'Failed to exchange OAuth token',
        });
        return;
      }

      let accessToken = tokenJson.access_token;

      // Exchange for a 60-day long-lived user token when supported
      try {
        const longParams = new URLSearchParams({
          grant_type: 'fb_exchange_token',
          client_id: clientId,
          client_secret: clientSecret,
          fb_exchange_token: accessToken,
        });
        const longRes = await fetch(
          `https://graph.facebook.com/v21.0/oauth/access_token?${longParams.toString()}`
        );
        if (longRes.ok) {
          const longJson = (await longRes.json()) as { access_token?: string };
          if (longJson.access_token) accessToken = longJson.access_token;
        }
      } catch {
        // Keep short-lived token if exchange fails
      }

      const meRes = await fetch(
        `https://graph.facebook.com/v21.0/me?fields=id,name,picture.type(normal)&access_token=${encodeURIComponent(
          accessToken
        )}`
      );
      const meJson = (await meRes.json()) as {
        id?: string;
        name?: string;
        picture?: { data?: { url?: string } };
      };

      const pagesRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,picture{url},instagram_business_account{id,username,name,profile_picture_url}&access_token=${encodeURIComponent(
          accessToken
        )}`
      );
      const pagesJson = (await pagesRes.json()) as {
        data?: Array<{
          id: string;
          name: string;
          access_token: string;
          picture?: { data?: { url?: string } };
          instagram_business_account?: {
            id: string;
            username?: string;
            name?: string;
            profile_picture_url?: string;
          };
        }>;
      };

      const pages: StoredMetaPage[] = (pagesJson.data || []).map((p) => ({
        id: p.id,
        name: p.name,
        accessToken: p.access_token,
        pictureUrl: p.picture?.data?.url,
        igAccount: p.instagram_business_account
          ? {
              id: p.instagram_business_account.id,
              username:
                p.instagram_business_account.username ||
                p.instagram_business_account.name ||
                p.name,
              name: p.instagram_business_account.name,
              profilePictureUrl: p.instagram_business_account.profile_picture_url,
            }
          : undefined,
      }));

      const firstPageId = pages[0]?.id || '';
      const firstIgId = pages.find((p) => p.igAccount)?.igAccount?.id || '';
      const now = new Date().toISOString();

      db.prepare(
        `INSERT OR REPLACE INTO meta_connections (
          id, user_id, user_name, user_picture, user_access_token,
          pages_json, selected_page_id, selected_ig_id, updated_at
        ) VALUES ('primary', ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        meJson.id || 'meta-user',
        meJson.name || 'Meta Account',
        meJson.picture?.data?.url || '',
        accessToken,
        JSON.stringify(pages),
        firstPageId,
        firstIgId,
        now
      );

      res.cookie('meta_linked', '1', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        maxAge: 60 * 24 * 60 * 60 * 1000,
      });

      sendPopupResult({ type: 'META_OAUTH_SUCCESS' });
    } catch (err) {
      sendPopupResult({
        type: 'META_OAUTH_ERROR',
        error: err instanceof Error ? err.message : 'Meta OAuth failed',
      });
    }
  };

  app.get(['/auth/meta/callback', '/auth/meta/callback/'], (req: Request, res: Response) => {
    void handleMetaOAuthCallback(req, res);
  });

  app.post('/api/auth/meta/select', (req: Request, res: Response) => {
    const body = req.body as { selectedPageId?: string; selectedIgId?: string };
    const existing = db
      .prepare("SELECT * FROM meta_connections WHERE id = 'primary'")
      .get() as MetaConnectionRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Not connected' });
      return;
    }

    const nextPageId =
      typeof body.selectedPageId === 'string' ? body.selectedPageId : existing.selected_page_id;
    const nextIgId =
      typeof body.selectedIgId === 'string' ? body.selectedIgId : existing.selected_ig_id;

    db.prepare(
      "UPDATE meta_connections SET selected_page_id = ?, selected_ig_id = ?, updated_at = ? WHERE id = 'primary'"
    ).run(nextPageId, nextIgId, new Date().toISOString());

    res.json({ ok: true, selectedPageId: nextPageId, selectedIgId: nextIgId });
  });

  app.post('/api/auth/meta/disconnect', (_req: Request, res: Response) => {
    db.prepare("DELETE FROM meta_connections WHERE id = 'primary'").run();
    res.clearCookie('meta_linked', { httpOnly: true, secure: true, sameSite: 'none' });
    res.json({ ok: true });
  });

  app.get('/api/media/temp/:token', (req: Request, res: Response) => {
    pruneTempMedia();
    const token = String(req.params.token || '');
    if (!/^[a-f0-9-]{16,80}$/i.test(token)) {
      res.status(404).end();
      return;
    }
    const entry = tempMediaStore.get(token);
    if (!entry) {
      res.status(404).end();
      return;
    }
    const total = entry.buffer.length;
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store');

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = Number.parseInt(parts[0], 10);
      const end = parts[1] ? Number.parseInt(parts[1], 10) : total - 1;
      if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end && end < total) {
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        res.end(entry.buffer.subarray(start, end + 1));
        return;
      }
    }

    res.setHeader('Content-Length', String(total));
    res.end(entry.buffer);
  });

  app.post('/api/social/publish/facebook', async (req: Request, res: Response) => {
    const row = db
      .prepare("SELECT * FROM meta_connections WHERE id = 'primary'")
      .get() as MetaConnectionRow | undefined;
    if (!row) {
      res.status(401).json({ error: 'Facebook account not linked' });
      return;
    }

    let pages: StoredMetaPage[] = [];
    try {
      pages = JSON.parse(row.pages_json) as StoredMetaPage[];
    } catch {
      pages = [];
    }

    const body = req.body as {
      message?: string;
      mediaDataUrl?: string;
      mediaType?: 'image' | 'video' | 'none';
      pageId?: string;
    };
    const targetPageId = body.pageId || row.selected_page_id || pages[0]?.id;
    const targetPage = pages.find((p) => p.id === targetPageId);
    if (!targetPage || !targetPage.accessToken) {
      res.status(400).json({
        error: 'No Facebook Page found on your linked Meta account.',
      });
      return;
    }

    const message = (body.message || '').trim();
    const decoded =
      body.mediaType !== 'none' && typeof body.mediaDataUrl === 'string' && body.mediaDataUrl
        ? decodeDataUrlToBuffer(body.mediaDataUrl)
        : null;

    try {
      let graphRes: globalThis.Response;
      if (decoded && (body.mediaType === 'video' || decoded.mimeType.startsWith('video/'))) {
        const form = new FormData();
        form.append('access_token', targetPage.accessToken);
        if (message) form.append('description', message);
        const ext = decoded.mimeType.includes('webm') ? 'webm' : 'mp4';
        form.append(
          'source',
          new Blob([new Uint8Array(decoded.buffer)], { type: decoded.mimeType }),
          `product.${ext}`
        );
        graphRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(targetPage.id)}/videos`,
          { method: 'POST', body: form }
        );
      } else if (decoded) {
        const form = new FormData();
        form.append('access_token', targetPage.accessToken);
        if (message) form.append('caption', message);
        const ext = decoded.mimeType === 'image/png' ? 'png' : 'jpg';
        form.append(
          'source',
          new Blob([new Uint8Array(decoded.buffer)], { type: decoded.mimeType }),
          `product.${ext}`
        );
        graphRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(targetPage.id)}/photos`,
          { method: 'POST', body: form }
        );
      } else {
        const params = new URLSearchParams({
          access_token: targetPage.accessToken,
          message,
        });
        graphRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(targetPage.id)}/feed`,
          { method: 'POST', body: params }
        );
      }

      const graphJson = (await graphRes.json()) as {
        id?: string;
        post_id?: string;
        error?: { message?: string };
      };
      if (!graphRes.ok || (!graphJson.id && !graphJson.post_id)) {
        res.status(400).json({
          error: graphJson.error?.message || 'Facebook Graph API publish failed',
        });
        return;
      }

      const rawPostId = String(graphJson.post_id || graphJson.id || '').trim();
      const postId = /^[a-zA-Z0-9_-]{3,120}$/.test(rawPostId) ? rawPostId : '';
      res.json({
        ok: true,
        postId,
        postUrl: postId ? `https://www.facebook.com/${encodeURIComponent(postId)}` : 'https://www.facebook.com/',
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Facebook publish error',
      });
    }
  });

  app.post('/api/social/publish/instagram', async (req: Request, res: Response) => {
    const row = db
      .prepare("SELECT * FROM meta_connections WHERE id = 'primary'")
      .get() as MetaConnectionRow | undefined;
    if (!row) {
      res.status(401).json({ error: 'Instagram account not linked' });
      return;
    }

    let pages: StoredMetaPage[] = [];
    try {
      pages = JSON.parse(row.pages_json) as StoredMetaPage[];
    } catch {
      pages = [];
    }

    const body = req.body as {
      caption?: string;
      mediaDataUrl?: string;
      publishMode?: 'post' | 'reel';
      shareToFeed?: boolean;
      igAccountId?: string;
    };

    const targetIgId =
      body.igAccountId || row.selected_ig_id || pages.find((p) => p.igAccount)?.igAccount?.id;
    const owningPage = pages.find((p) => p.igAccount?.id === targetIgId);
    const accessToken = owningPage?.accessToken || row.user_access_token;

    if (!targetIgId || !accessToken) {
      res.status(400).json({
        error:
          'No Instagram Business/Creator account linked to your Facebook Pages was found.',
      });
      return;
    }

    const decoded =
      typeof body.mediaDataUrl === 'string' ? decodeDataUrlToBuffer(body.mediaDataUrl) : null;
    if (!decoded) {
      res.status(400).json({ error: 'Missing or invalid media payload' });
      return;
    }

    pruneTempMedia();
    const token = crypto.randomUUID();
    tempMediaStore.set(token, {
      buffer: decoded.buffer,
      mimeType: decoded.mimeType,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    const publicMediaUrl = `${getBaseAppUrl(req)}/api/media/temp/${token}`;
    const caption = (body.caption || '').trim();
    const isReel = body.publishMode === 'reel';

    try {
      const containerParams = new URLSearchParams({
        access_token: accessToken,
        caption,
      });

      if (isReel) {
        containerParams.set('media_type', 'REELS');
        containerParams.set('video_url', publicMediaUrl);
        containerParams.set('share_to_feed', body.shareToFeed === false ? 'false' : 'true');
      } else {
        containerParams.set('image_url', publicMediaUrl);
      }

      const containerRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(targetIgId)}/media`,
        { method: 'POST', body: containerParams }
      );
      const containerJson = (await containerRes.json()) as {
        id?: string;
        error?: { message?: string };
      };

      if (!containerRes.ok || !containerJson.id) {
        tempMediaStore.delete(token);
        res.status(400).json({
          error: containerJson.error?.message || 'Instagram media container creation failed',
        });
        return;
      }

      const creationId = containerJson.id;
      const maxAttempts = isReel ? 15 : 5;
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        await new Promise((r) => setTimeout(r, isReel ? 1800 : 800));
        const statusRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(
            creationId
          )}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
        );
        if (statusRes.ok) {
          const statusJson = (await statusRes.json()) as {
            status_code?: string;
            status?: string;
          };
          if (statusJson.status_code === 'FINISHED' || statusJson.status_code === 'PUBLISHED') {
            break;
          }
          if (statusJson.status_code === 'ERROR' || statusJson.status_code === 'EXPIRED') {
            tempMediaStore.delete(token);
            res.status(400).json({
              error: `Instagram processing failed (${statusJson.status || statusJson.status_code})`,
            });
            return;
          }
        }
      }

      const publishParams = new URLSearchParams({
        creation_id: creationId,
        access_token: accessToken,
      });
      const publishRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(targetIgId)}/media_publish`,
        { method: 'POST', body: publishParams }
      );
      const publishJson = (await publishRes.json()) as {
        id?: string;
        error?: { message?: string };
      };

      tempMediaStore.delete(token);

      if (!publishRes.ok || !publishJson.id) {
        res.status(400).json({
          error: publishJson.error?.message || 'Instagram publish failed',
        });
        return;
      }

      let permalink = 'https://www.instagram.com/';
      try {
        const linkRes = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(
            publishJson.id
          )}?fields=permalink&access_token=${encodeURIComponent(accessToken)}`
        );
        if (linkRes.ok) {
          const linkJson = (await linkRes.json()) as { permalink?: string };
          if (linkJson.permalink) permalink = linkJson.permalink;
        }
      } catch {
        // fallback to instagram.com
      }

      res.json({ ok: true, mediaId: publishJson.id, permalink });
    } catch (err) {
      tempMediaStore.delete(token);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Instagram publish error',
      });
    }
  });

  app.get('/api/exchange-rates', async (_req: Request, res: Response) => {
    const rates = await getActiveRatesFromMad();
    res.json({ base: 'MAD', rates });
  });

  app.get('/api/export/excel', async (req: Request, res: Response) => {
    const lang =
      req.query.lang === 'ar'
        ? 'ar'
        : req.query.lang === 'en'
          ? 'en'
          : req.query.lang === 'es'
            ? 'es'
            : 'fr';
    const settingsRow = db.prepare("SELECT value FROM shop_settings WHERE key = 'currency'").get() as
      | { value: string }
      | undefined;
    const currency = settingsRow?.value || 'MAD';
    const rates = await getActiveRatesFromMad();

    const rows = db.prepare('SELECT * FROM products ORDER BY code ASC').all() as ProductRow[];
    const products = mapProductsWithPhotos(rows).map((item) => localizeProduct(item, lang));
    const summary = getInventorySummary();

    const headers =
      lang === 'ar'
        ? [
            'الرمز',
            'رمز QR',
            'اسم المنتج',
            'الفئة',
            'اللون',
            'المستودع / المتجر',
            'المورد',
            'الوصف',
            'الطول (سم)',
            'العرض (سم)',
            'الارتفاع (سم)',
            'السماكة (سم)',
            'عدد القطع',
            'الكمية',
            `السعر المرجعي (${currency})`,
            `المصاريف (${currency})`,
            `سعر البيع (${currency})`,
            `القيمة الإجمالية (${currency})`,
            'عدد الصور',
            'تاريخ الإضافة',
          ]
        : lang === 'en'
          ? [
              'Code',
              'QR Code',
              'Name',
              'Category',
              'Color',
              'Warehouse',
              'Supplier',
              'Description',
              'Length (cm)',
              'Width (cm)',
              'Height (cm)',
              'Thickness (cm)',
              'Pieces',
              'Quantity',
              `Cost Price (${currency})`,
              `Expenses (${currency})`,
              `Selling Price (${currency})`,
              `Total Value (${currency})`,
              'Photos',
              'Date Added',
            ]
          : lang === 'es'
            ? [
                'Código',
                'Código QR',
                'Nombre',
                'Categoría',
                'Color',
                'Almacén',
                'Proveedor',
                'Descripción',
                'Largo (cm)',
                'Ancho (cm)',
                'Alto (cm)',
                'Grosor (cm)',
                'Piezas',
                'Cantidad',
                `Precio de compra (${currency})`,
                `Gastos (${currency})`,
                `Precio de venta (${currency})`,
                `Valor total (${currency})`,
                'Fotos',
                'Fecha de alta',
              ]
            : [
                'Code',
                'Code QR',
                'Nom',
                'Catégorie',
                'Couleur',
                'Entrepôt',
                'Fournisseur',
                'Description',
                'Longueur (cm)',
                'Largeur (cm)',
                'Hauteur (cm)',
                'Épaisseur (cm)',
                'Nombre de pièces',
                'Quantité',
                `Prix de référence (${currency})`,
                `Frais (${currency})`,
                `Prix de vente (${currency})`,
                `Valeur totale (${currency})`,
                'Nombre de photos',
                "Date d'ajout",
              ];

    const sheetRows: Array<Array<string | number>> = [headers];
    let totalPhotos = 0;

    for (const item of products) {
      totalPhotos += item.photos.length;
      sheetRows.push([
        item.code,
        item.qrToken || `GA-QR-${item.code}`,
        item.name,
        item.category || '',
        item.color || '',
        item.warehouseName || '',
        item.supplier || '',
        item.description || '',
        item.lengthCm,
        item.widthCm,
        item.heightCm,
        item.thicknessCm,
        item.piecesCount,
        item.quantity,
        convertServerAmountFromMad(item.referencePrice, currency, rates),
        convertServerAmountFromMad(item.expenses, currency, rates),
        convertServerAmountFromMad(item.sellingPrice, currency, rates),
        convertServerAmountFromMad(item.sellingPrice * item.quantity, currency, rates),
        item.photos.length,
        item.addedDate,
      ]);
    }

    sheetRows.push([
      lang === 'ar' ? 'المجموع' : 'TOTAL',
      '',
      lang === 'ar'
        ? `${summary.totalReferences} أصناف`
        : lang === 'en'
          ? `${summary.totalReferences} SKUs`
          : lang === 'es'
            ? `${summary.totalReferences} referencias`
            : `${summary.totalReferences} références`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      summary.totalUnits,
      convertServerAmountFromMad(summary.totalReferenceCost, currency, rates),
      '',
      '',
      convertServerAmountFromMad(summary.totalSellingValue, currency, rates),
      totalPhotos,
      '',
    ]);

    const workbook = XLSX.utils.book_new();
    if (lang === 'ar') {
      workbook.Workbook = { Views: [{ RTL: true }] };
    }

    const worksheet = XLSX.utils.aoa_to_sheet(sheetRows);
    worksheet['!cols'] = [
      { wch: 12 },
      { wch: 16 },
      { wch: 30 },
      { wch: 18 },
      { wch: 16 },
      { wch: 22 },
      { wch: 22 },
      { wch: 40 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 14 },
      { wch: 16 },
      { wch: 12 },
      { wch: 22 },
      { wch: 16 },
      { wch: 20 },
      { wch: 22 },
      { wch: 14 },
      { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Gestion Antiquites');

    const raw = XLSX.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx',
      compression: true,
    }) as Buffer;
    const buffer = Buffer.from(raw);
    const dateStamp = new Date().toISOString().slice(0, 10);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="gestion-antiquites-${dateStamp}.xlsx"`
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.end(buffer);
  });

  // Customer Management & Purchase History Routes
  app.get('/api/customers', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    let rows: CustomerRow[];
    if (q && category && category !== 'all') {
      const pattern = `%${q}%`;
      rows = db
        .prepare(
          `SELECT DISTINCT c.* FROM customers c
           LEFT JOIN customer_purchases cp ON cp.customer_id = c.id
           WHERE c.category = ?
             AND (
               c.name LIKE ? COLLATE NOCASE
               OR c.code LIKE ? COLLATE NOCASE
               OR c.phone LIKE ? COLLATE NOCASE
               OR c.city LIKE ? COLLATE NOCASE
               OR c.address LIKE ? COLLATE NOCASE
               OR c.facebook_url LIKE ? COLLATE NOCASE
               OR c.instagram_url LIKE ? COLLATE NOCASE
               OR c.website_url LIKE ? COLLATE NOCASE
               OR cp.product_name LIKE ? COLLATE NOCASE
               OR cp.product_code LIKE ? COLLATE NOCASE
             )
           ORDER BY c.created_at DESC`
        )
        .all(
          category,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern
        ) as CustomerRow[];
    } else if (q) {
      const pattern = `%${q}%`;
      rows = db
        .prepare(
          `SELECT DISTINCT c.* FROM customers c
           LEFT JOIN customer_purchases cp ON cp.customer_id = c.id
           WHERE c.name LIKE ? COLLATE NOCASE
              OR c.code LIKE ? COLLATE NOCASE
              OR c.phone LIKE ? COLLATE NOCASE
              OR c.city LIKE ? COLLATE NOCASE
              OR c.address LIKE ? COLLATE NOCASE
              OR c.facebook_url LIKE ? COLLATE NOCASE
              OR c.instagram_url LIKE ? COLLATE NOCASE
              OR c.website_url LIKE ? COLLATE NOCASE
              OR cp.product_name LIKE ? COLLATE NOCASE
              OR cp.product_code LIKE ? COLLATE NOCASE
           ORDER BY c.created_at DESC`
        )
        .all(
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern,
          pattern
        ) as CustomerRow[];
    } else if (category && category !== 'all') {
      rows = db
        .prepare('SELECT * FROM customers WHERE category = ? ORDER BY created_at DESC')
        .all(category) as CustomerRow[];
    } else {
      rows = db.prepare('SELECT * FROM customers ORDER BY created_at DESC').all() as CustomerRow[];
    }

    res.json({
      customers: mapCustomersWithPurchases(rows),
      summary: getCustomerSummary(),
    });
  });

  app.post('/api/customers', (req: Request, res: Response) => {
    const body = req.body as {
      name?: string;
      phone?: string;
      address?: string;
      city?: string;
      category?: string;
      notes?: string;
      facebookUrl?: string;
      instagramUrl?: string;
      websiteUrl?: string;
      creditEnabled?: boolean;
      creditLimitMad?: number;
      creditAlertThresholdPct?: number;
      creditConditions?: string;
      collateralCheckNumber?: string;
      collateralBankName?: string;
      collateralHolderName?: string;
      collateralAmountMad?: number;
      collateralIssueDate?: string;
      collateralDueDate?: string;
      collateralNotes?: string;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Customer name is required' });
      return;
    }

    const validCategories = new Set(['seller', 'hobbyist', 'regular', 'other']);
    const category =
      typeof body.category === 'string' && validCategories.has(body.category)
        ? body.category
        : 'regular';
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const code = generateNextCustomerCode();
    const creditLimitMad = Math.max(0, Math.round(toNumber(body.creditLimitMad, 0) * 100) / 100);
    const creditEnabled = Boolean(body.creditEnabled) || creditLimitMad > 0 ? 1 : 0;
    const rawThreshold = Math.round(toNumber(body.creditAlertThresholdPct, 80));
    const creditAlertThresholdPct =
      Number.isFinite(rawThreshold) && rawThreshold >= 50 && rawThreshold <= 99 ? rawThreshold : 80;
    const collateralAmountMad = Math.max(
      0,
      Math.round(toNumber(body.collateralAmountMad, 0) * 100) / 100
    );

    db.prepare(
      `INSERT INTO customers (
        id, code, name, phone, address, city, category, notes,
        facebook_url, instagram_url, website_url,
        credit_enabled, credit_limit_mad, credit_alert_threshold_pct, credit_conditions,
        collateral_check_number, collateral_bank_name, collateral_holder_name,
        collateral_amount_mad, collateral_issue_date, collateral_due_date, collateral_notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      code,
      name,
      typeof body.phone === 'string' ? body.phone.trim() : '',
      typeof body.address === 'string' ? body.address.trim() : '',
      typeof body.city === 'string' ? body.city.trim() : '',
      category,
      typeof body.notes === 'string' ? body.notes.trim() : '',
      typeof body.facebookUrl === 'string' ? body.facebookUrl.trim().slice(0, 240) : '',
      typeof body.instagramUrl === 'string' ? body.instagramUrl.trim().slice(0, 240) : '',
      typeof body.websiteUrl === 'string' ? body.websiteUrl.trim().slice(0, 240) : '',
      creditEnabled,
      creditLimitMad,
      creditAlertThresholdPct,
      typeof body.creditConditions === 'string' ? body.creditConditions.trim().slice(0, 500) : '',
      typeof body.collateralCheckNumber === 'string'
        ? body.collateralCheckNumber.trim().slice(0, 120)
        : '',
      typeof body.collateralBankName === 'string'
        ? body.collateralBankName.trim().slice(0, 140)
        : '',
      typeof body.collateralHolderName === 'string'
        ? body.collateralHolderName.trim().slice(0, 140)
        : '',
      collateralAmountMad,
      typeof body.collateralIssueDate === 'string' ? body.collateralIssueDate.trim().slice(0, 30) : '',
      typeof body.collateralDueDate === 'string' ? body.collateralDueDate.trim().slice(0, 30) : '',
      typeof body.collateralNotes === 'string' ? body.collateralNotes.trim().slice(0, 500) : '',
      now,
      now
    );

    const row = db.prepare('SELECT * FROM customers WHERE id = ?').get(id) as CustomerRow;
    res.status(201).json({
      customer: mapCustomersWithPurchases([row])[0],
      summary: getCustomerSummary(),
    });
  });

  app.put('/api/customers/:id', (req: Request, res: Response) => {
    const existing = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Customer not found' });
      return;
    }

    const body = req.body as {
      name?: string;
      phone?: string;
      address?: string;
      city?: string;
      category?: string;
      notes?: string;
      facebookUrl?: string;
      instagramUrl?: string;
      websiteUrl?: string;
      creditEnabled?: boolean;
      creditLimitMad?: number;
      creditAlertThresholdPct?: number;
      creditConditions?: string;
      collateralCheckNumber?: string;
      collateralBankName?: string;
      collateralHolderName?: string;
      collateralAmountMad?: number;
      collateralIssueDate?: string;
      collateralDueDate?: string;
      collateralNotes?: string;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Customer name is required' });
      return;
    }

    const validCategories = new Set(['seller', 'hobbyist', 'regular', 'other']);
    const category =
      typeof body.category === 'string' && validCategories.has(body.category)
        ? body.category
        : existing.category;
    const now = new Date().toISOString();
    const creditLimitMad =
      body.creditLimitMad !== undefined
        ? Math.max(0, Math.round(toNumber(body.creditLimitMad, 0) * 100) / 100)
        : Number(existing.credit_limit_mad) || 0;
    const creditEnabled =
      body.creditEnabled !== undefined
        ? Boolean(body.creditEnabled) || creditLimitMad > 0
          ? 1
          : 0
        : existing.credit_enabled || (creditLimitMad > 0 ? 1 : 0);
    const rawThreshold =
      body.creditAlertThresholdPct !== undefined
        ? Math.round(toNumber(body.creditAlertThresholdPct, 80))
        : Number(existing.credit_alert_threshold_pct) || 80;
    const creditAlertThresholdPct =
      Number.isFinite(rawThreshold) && rawThreshold >= 50 && rawThreshold <= 99 ? rawThreshold : 80;
    const collateralAmountMad =
      body.collateralAmountMad !== undefined
        ? Math.max(0, Math.round(toNumber(body.collateralAmountMad, 0) * 100) / 100)
        : Number(existing.collateral_amount_mad) || 0;

    db.prepare(
      `UPDATE customers SET
        name = ?, phone = ?, address = ?, city = ?, category = ?, notes = ?,
        facebook_url = ?, instagram_url = ?, website_url = ?,
        credit_enabled = ?, credit_limit_mad = ?, credit_alert_threshold_pct = ?, credit_conditions = ?,
        collateral_check_number = ?, collateral_bank_name = ?, collateral_holder_name = ?,
        collateral_amount_mad = ?, collateral_issue_date = ?, collateral_due_date = ?, collateral_notes = ?,
        updated_at = ?
       WHERE id = ?`
    ).run(
      name,
      typeof body.phone === 'string' ? body.phone.trim() : '',
      typeof body.address === 'string' ? body.address.trim() : '',
      typeof body.city === 'string' ? body.city.trim() : '',
      category,
      typeof body.notes === 'string' ? body.notes.trim() : '',
      typeof body.facebookUrl === 'string' ? body.facebookUrl.trim().slice(0, 240) : '',
      typeof body.instagramUrl === 'string' ? body.instagramUrl.trim().slice(0, 240) : '',
      typeof body.websiteUrl === 'string' ? body.websiteUrl.trim().slice(0, 240) : '',
      creditEnabled,
      creditLimitMad,
      creditAlertThresholdPct,
      typeof body.creditConditions === 'string'
        ? body.creditConditions.trim().slice(0, 500)
        : existing.credit_conditions || '',
      typeof body.collateralCheckNumber === 'string'
        ? body.collateralCheckNumber.trim().slice(0, 120)
        : existing.collateral_check_number || '',
      typeof body.collateralBankName === 'string'
        ? body.collateralBankName.trim().slice(0, 140)
        : existing.collateral_bank_name || '',
      typeof body.collateralHolderName === 'string'
        ? body.collateralHolderName.trim().slice(0, 140)
        : existing.collateral_holder_name || '',
      collateralAmountMad,
      typeof body.collateralIssueDate === 'string'
        ? body.collateralIssueDate.trim().slice(0, 30)
        : existing.collateral_issue_date || '',
      typeof body.collateralDueDate === 'string'
        ? body.collateralDueDate.trim().slice(0, 30)
        : existing.collateral_due_date || '',
      typeof body.collateralNotes === 'string'
        ? body.collateralNotes.trim().slice(0, 500)
        : existing.collateral_notes || '',
      now,
      req.params.id
    );

    const updated = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow;
    res.json({
      customer: mapCustomersWithPurchases([updated])[0],
      summary: getCustomerSummary(),
    });
  });

  app.delete('/api/customers/:id', (req: Request, res: Response) => {
    const result = db.prepare('DELETE FROM customers WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Customer not found' });
      return;
    }
    res.json({ ok: true, summary: getCustomerSummary() });
  });

  app.post('/api/customers/:id/purchases', (req: Request, res: Response) => {
    const customer = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow | undefined;
    if (!customer) {
      res.status(404).json({ error: 'Customer not found' });
      return;
    }

    const body = req.body as {
      productId?: string;
      productCode?: string;
      productName?: string;
      quantity?: number;
      unitPrice?: number;
      creditAmount?: number;
      purchaseDate?: string;
      paymentMethod?: string;
      paymentDetails?: unknown;
      paymentInstruments?: Array<{
        instrumentType?: string;
        holderName?: string;
        customerPhone?: string;
        bankName?: string;
        instrumentNumber?: string;
        amount?: number;
        blNumber?: string;
        receiptDate?: string;
        dueDate?: string;
        status?: string;
        notes?: string;
      }>;
      notes?: string;
    };
    const productName = typeof body?.productName === 'string' ? body.productName.trim() : '';
    if (!productName) {
      res.status(400).json({ error: 'Product name is required' });
      return;
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const qty = Math.max(1, toInt(body.quantity, 1));
    const unitPrice = toNumber(body.unitPrice, 0);
    const totalPrice = Math.round(qty * unitPrice * 100) / 100;
    const purchaseDate =
      typeof body.purchaseDate === 'string' && body.purchaseDate.trim()
        ? body.purchaseDate.trim()
        : now.slice(0, 10);
    const validPayments = new Set([
      'cash',
      'transfer',
      'wafacash',
      'cashplus',
      'chaabicash',
      'baridcash',
      'damancash',
      'check',
      'bill_of_exchange',
      'card',
      'credit',
      'mixed',
      'other',
    ]);
    const paymentMethod =
      typeof body.paymentMethod === 'string' && validPayments.has(body.paymentMethod)
        ? body.paymentMethod
        : 'cash';
    const paymentDetails = sanitizeServerPaymentDetails(body.paymentDetails, paymentMethod);
    const paymentDetailsJson = paymentDetails ? JSON.stringify(paymentDetails) : '';
    const cardDetails = sanitizeServerCardDetails((body as { cardDetails?: unknown }).cardDetails);
    const cardDetailsJson = cardDetails ? JSON.stringify(cardDetails) : '';
    const creditAmount =
      paymentMethod === 'credit'
        ? totalPrice
        : Math.min(totalPrice, Math.max(0, Math.round(toNumber(body.creditAmount, 0) * 100) / 100));

    db.prepare(
      `INSERT INTO customer_purchases (
        id, customer_id, product_id, product_code, product_name,
        quantity, unit_price, total_price, credit_amount, purchase_date, payment_method, payment_details_json, card_details_json, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      customer.id,
      typeof body.productId === 'string' ? body.productId.trim() : '',
      typeof body.productCode === 'string' ? body.productCode.trim() : '',
      productName,
      qty,
      unitPrice,
      totalPrice,
      creditAmount,
      purchaseDate,
      paymentMethod,
      paymentDetailsJson,
      cardDetailsJson,
      typeof body.notes === 'string' ? body.notes.trim() : '',
      now
    );
    stampAudit('customer_purchases', id);

    syncAutoPaymentInstrumentsForSource({
      sourceType: 'customer_purchase',
      sourceId: id,
      direction: 'incoming',
      partyRole: 'client',
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      paymentMethod,
      totalAmount: totalPrice,
      providedInstruments: body.paymentInstruments,
      defaultDate: purchaseDate,
      defaultReference: typeof body.productCode === 'string' ? body.productCode.trim() : customer.code,
      defaultNotes: `${productName}${typeof body.notes === 'string' && body.notes.trim() ? ` · ${body.notes.trim()}` : ''}`,
      now,
    });

    db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, customer.id);

    const updated = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(customer.id) as CustomerRow;
    res.status(201).json({
      customer: mapCustomersWithPurchases([updated])[0],
      summary: getCustomerSummary(),
    });
  });

  app.put('/api/customers/:id/purchases/:purchaseId', (req: Request, res: Response) => {
    const existingPurchase = db
      .prepare('SELECT * FROM customer_purchases WHERE id = ? AND customer_id = ?')
      .get(req.params.purchaseId, req.params.id) as CustomerPurchaseRow | undefined;
    if (!existingPurchase) {
      res.status(404).json({ error: 'Purchase record not found' });
      return;
    }

    const body = req.body as {
      productId?: string;
      productCode?: string;
      productName?: string;
      quantity?: number;
      unitPrice?: number;
      creditAmount?: number;
      purchaseDate?: string;
      paymentMethod?: string;
      paymentDetails?: unknown;
      paymentInstruments?: Array<{
        instrumentType?: string;
        holderName?: string;
        customerPhone?: string;
        bankName?: string;
        instrumentNumber?: string;
        amount?: number;
        blNumber?: string;
        receiptDate?: string;
        dueDate?: string;
        status?: string;
        notes?: string;
      }>;
      notes?: string;
    };
    const productName = typeof body?.productName === 'string' ? body.productName.trim() : '';
    if (!productName) {
      res.status(400).json({ error: 'Product name is required' });
      return;
    }

    const qty = Math.max(1, toInt(body.quantity, 1));
    const unitPrice = toNumber(body.unitPrice, 0);
    const totalPrice = Math.round(qty * unitPrice * 100) / 100;
    const purchaseDate =
      typeof body.purchaseDate === 'string' && body.purchaseDate.trim()
        ? body.purchaseDate.trim()
        : existingPurchase.purchase_date;
    const validPayments = new Set([
      'cash',
      'transfer',
      'wafacash',
      'cashplus',
      'chaabicash',
      'baridcash',
      'damancash',
      'check',
      'bill_of_exchange',
      'card',
      'credit',
      'mixed',
      'other',
    ]);
    const paymentMethod =
      typeof body.paymentMethod === 'string' && validPayments.has(body.paymentMethod)
        ? body.paymentMethod
        : existingPurchase.payment_method;
    const paymentDetails = sanitizeServerPaymentDetails(body.paymentDetails, paymentMethod);
    const paymentDetailsJson = paymentDetails ? JSON.stringify(paymentDetails) : '';
    const cardDetails = sanitizeServerCardDetails((body as { cardDetails?: unknown }).cardDetails);
    const cardDetailsJson = cardDetails ? JSON.stringify(cardDetails) : '';
    const creditAmount =
      paymentMethod === 'credit'
        ? totalPrice
        : Math.min(totalPrice, Math.max(0, Math.round(toNumber(body.creditAmount, 0) * 100) / 100));
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE customer_purchases SET
        product_id = ?, product_code = ?, product_name = ?,
        quantity = ?, unit_price = ?, total_price = ?, credit_amount = ?,
        purchase_date = ?, payment_method = ?, payment_details_json = ?, card_details_json = ?, notes = ?
       WHERE id = ? AND customer_id = ?`
    ).run(
      typeof body.productId === 'string' ? body.productId.trim() : '',
      typeof body.productCode === 'string' ? body.productCode.trim() : '',
      productName,
      qty,
      unitPrice,
      totalPrice,
      creditAmount,
      purchaseDate,
      paymentMethod,
      paymentDetailsJson,
      cardDetailsJson,
      typeof body.notes === 'string' ? body.notes.trim() : '',
      req.params.purchaseId,
      req.params.id
    );

    const customerRow = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow | undefined;
    const syncRes = syncAutoPaymentInstrumentsForSource({
      sourceType: 'customer_purchase',
      sourceId: req.params.purchaseId,
      direction: 'incoming',
      partyRole: 'client',
      customerId: req.params.id,
      customerName: customerRow?.name || '',
      customerPhone: customerRow?.phone || '',
      paymentMethod,
      totalAmount: totalPrice,
      providedInstruments: body.paymentInstruments,
      defaultDate: purchaseDate,
      defaultReference: typeof body.productCode === 'string' ? body.productCode.trim() : customerRow?.code || '',
      defaultNotes: `${productName}${typeof body.notes === 'string' && body.notes.trim() ? ` · ${body.notes.trim()}` : ''}`,
      now,
    });
    for (const delId of syncRes.deletedIds) {
      if (!syncRes.createdIds.includes(delId)) {
        recordServerDeletionTombstone('paymentInstruments', delId);
      }
    }

    db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, req.params.id);

    const updated = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow;
    res.json({
      customer: mapCustomersWithPurchases([updated])[0],
      summary: getCustomerSummary(),
    });
  });

  app.delete('/api/customers/:id/purchases/:purchaseId', (req: Request, res: Response) => {
    const result = db
      .prepare('DELETE FROM customer_purchases WHERE id = ? AND customer_id = ?')
      .run(req.params.purchaseId, req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Purchase record not found' });
      return;
    }
    const deletedInstIds = deleteLinkedPaymentInstrumentsBySource(req.params.purchaseId);
    for (const delId of deletedInstIds) {
      recordServerDeletionTombstone('paymentInstruments', delId);
    }

    const updated = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow;
    res.json({
      customer: mapCustomersWithPurchases([updated])[0],
      summary: getCustomerSummary(),
    });
  });

  app.post('/api/customers/:id/credit-transactions', (req: Request, res: Response) => {
    const customer = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow | undefined;
    if (!customer) {
      res.status(404).json({ error: 'Customer not found' });
      return;
    }

    const body = req.body as {
      txType?: string;
      amount?: number;
      txDate?: string;
      paymentMethod?: string;
      paymentInstruments?: Array<{
        instrumentType?: string;
        holderName?: string;
        customerPhone?: string;
        bankName?: string;
        instrumentNumber?: string;
        amount?: number;
        blNumber?: string;
        receiptDate?: string;
        dueDate?: string;
        status?: string;
        notes?: string;
      }>;
      reference?: string;
      notes?: string;
    };
    const txType = body?.txType === 'repayment' ? 'repayment' : 'loan';
    const amount = Math.round(toNumber(body?.amount, 0) * 100) / 100;
    if (!(amount > 0)) {
      res.status(400).json({ error: 'Valid amount greater than 0 is required' });
      return;
    }

    const now = new Date().toISOString();
    const txDate =
      typeof body.txDate === 'string' && body.txDate.trim()
        ? body.txDate.trim().slice(0, 30)
        : now.slice(0, 10);
    const validPayments = new Set([
      'cash',
      'transfer',
      'wafacash',
      'cashplus',
      'chaabicash',
      'baridcash',
      'damancash',
      'check',
      'bill_of_exchange',
      'card',
      'credit',
      'other',
    ]);
    const paymentMethod =
      typeof body.paymentMethod === 'string' && validPayments.has(body.paymentMethod)
        ? body.paymentMethod
        : 'cash';

    const creditTxId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO customer_credit_transactions (
        id, customer_id, tx_type, amount, tx_date, payment_method, reference, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      creditTxId,
      customer.id,
      txType,
      amount,
      txDate,
      paymentMethod,
      typeof body.reference === 'string' ? body.reference.trim().slice(0, 140) : '',
      typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '',
      now
    );
    stampAudit('customer_credit_transactions', creditTxId);

    syncAutoPaymentInstrumentsForSource({
      sourceType: 'customer_credit',
      sourceId: creditTxId,
      direction: txType === 'repayment' ? 'incoming' : 'outgoing',
      partyRole: txType === 'repayment' ? 'client' : 'administration',
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      paymentMethod,
      totalAmount: amount,
      providedInstruments: body.paymentInstruments,
      defaultDate: txDate,
      defaultReference: typeof body.reference === 'string' ? body.reference.trim() : customer.code,
      defaultNotes: typeof body.notes === 'string' ? body.notes.trim() : '',
      now,
    });

    db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, customer.id);

    const updated = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(customer.id) as CustomerRow;
    res.status(201).json({
      customer: mapCustomersWithPurchases([updated])[0],
      summary: getCustomerSummary(),
    });
  });

  app.delete('/api/customers/:id/credit-transactions/:txId', (req: Request, res: Response) => {
    const result = db
      .prepare('DELETE FROM customer_credit_transactions WHERE id = ? AND customer_id = ?')
      .run(req.params.txId, req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Credit transaction not found' });
      return;
    }
    const deletedInstIds = deleteLinkedPaymentInstrumentsBySource(req.params.txId);
    for (const delId of deletedInstIds) {
      recordServerDeletionTombstone('paymentInstruments', delId);
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, req.params.id);

    const updated = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow;
    res.json({
      customer: mapCustomersWithPurchases([updated])[0],
      summary: getCustomerSummary(),
    });
  });

  app.post('/api/customers/:id/gallery', async (req: Request, res: Response) => {
    const body = req.body as {
      items?: Array<{
        title?: string;
        source?: string;
        sourceUrl?: string;
        imageData?: string;
        imageUrl?: string;
      }>;
      title?: string;
      source?: string;
      sourceUrl?: string;
      imageData?: string;
      imageUrl?: string;
      customerSnapshot?: {
        code?: string;
        name?: string;
        phone?: string;
        address?: string;
        city?: string;
        category?: string;
        notes?: string;
        facebookUrl?: string;
        instagramUrl?: string;
        websiteUrl?: string;
      };
    };

    let customer = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow | undefined;
    if (!customer && typeof body?.customerSnapshot?.name === 'string' && body.customerSnapshot.name.trim()) {
      const snap = body.customerSnapshot;
      const snapName = snap.name!.trim();
      const nowSnap = new Date().toISOString();
      const validCategories = new Set(['seller', 'hobbyist', 'regular', 'other']);
      const snapCategory =
        typeof snap.category === 'string' && validCategories.has(snap.category)
          ? snap.category
          : 'regular';
      const snapCode =
        typeof snap.code === 'string' && snap.code.trim()
          ? snap.code.trim()
          : generateNextCustomerCode();
      db.prepare(
        `INSERT OR IGNORE INTO customers (
          id, code, name, phone, address, city, category, notes, facebook_url, instagram_url, website_url, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        req.params.id,
        snapCode,
        snapName,
        (snap.phone || '').trim(),
        (snap.address || '').trim(),
        (snap.city || '').trim(),
        snapCategory,
        (snap.notes || '').trim(),
        (snap.facebookUrl || '').trim().slice(0, 240),
        (snap.instagramUrl || '').trim().slice(0, 240),
        (snap.websiteUrl || '').trim().slice(0, 240),
        nowSnap,
        nowSnap
      );
      customer = db
        .prepare('SELECT * FROM customers WHERE id = ?')
        .get(req.params.id) as CustomerRow | undefined;
    }
    if (!customer) {
      res.status(404).json({ error: 'Customer not found' });
      return;
    }

    const rawItems = Array.isArray(body?.items)
      ? body.items
      : body?.imageData || body?.imageUrl
        ? [body]
        : [];

    if (rawItems.length === 0) {
      res.status(400).json({ error: 'No images provided' });
      return;
    }

    const validSources = new Set(['facebook', 'instagram', 'website', 'upload']);
    const insertStmt = db.prepare(
      `INSERT INTO customer_gallery (id, customer_id, title, source, source_url, image_data, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    let addedCount = 0;
    const now = new Date().toISOString();

    for (const item of rawItems.slice(0, 20)) {
      const source =
        typeof item.source === 'string' && validSources.has(item.source) ? item.source : 'upload';
      const title = typeof item.title === 'string' ? item.title.trim().slice(0, 140) : '';
      const sourceUrl = typeof item.sourceUrl === 'string' ? item.sourceUrl.trim().slice(0, 500) : '';

      let finalImageData = '';
      if (
        typeof item.imageData === 'string' &&
        (item.imageData.startsWith('data:image/') || item.imageData.startsWith('data:video/')) &&
        item.imageData.length <=
          (item.imageData.startsWith('data:video/') ? 85 * 1024 * 1024 : 8 * 1024 * 1024)
      ) {
        finalImageData = item.imageData;
      } else if (typeof item.imageUrl === 'string' && item.imageUrl.trim()) {
        const downloaded = await fetchRemoteImageAsDataUrl(item.imageUrl.trim(), sourceUrl || undefined, 64);
        if (downloaded) {
          finalImageData = downloaded.dataUrl;
        }
      }

      if (!finalImageData) continue;

      insertStmt.run(
        crypto.randomUUID(),
        customer.id,
        title || customer.name,
        source,
        sourceUrl || (typeof item.imageUrl === 'string' ? item.imageUrl.trim().slice(0, 500) : ''),
        finalImageData,
        now
      );
      addedCount += 1;
    }

    if (addedCount === 0) {
      res.status(400).json({ error: 'No valid images could be saved' });
      return;
    }

    db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, customer.id);
    const updated = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(customer.id) as CustomerRow;
    res.status(201).json({
      customer: mapCustomersWithPurchases([updated])[0],
      addedCount,
      summary: getCustomerSummary(),
    });
  });

  app.delete('/api/customers/:id/gallery/:imageId', (req: Request, res: Response) => {
    const result = db
      .prepare('DELETE FROM customer_gallery WHERE id = ? AND customer_id = ?')
      .run(req.params.imageId, req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Gallery image not found' });
      return;
    }

    const updated = db
      .prepare('SELECT * FROM customers WHERE id = ?')
      .get(req.params.id) as CustomerRow;
    res.json({
      customer: mapCustomersWithPurchases([updated])[0],
      summary: getCustomerSummary(),
    });
  });

  app.get('/api/export/customers/excel', async (req: Request, res: Response) => {
    const lang =
      req.query.lang === 'ar'
        ? 'ar'
        : req.query.lang === 'en'
          ? 'en'
          : req.query.lang === 'es'
            ? 'es'
            : 'fr';
    const customerId = typeof req.query.customerId === 'string' ? req.query.customerId.trim() : '';
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';

    const settingsRow = db.prepare("SELECT value FROM shop_settings WHERE key = 'currency'").get() as
      | { value: string }
      | undefined;
    const currency = settingsRow?.value || 'MAD';
    const rates = await getActiveRatesFromMad();

    const rows = customerId
      ? (db.prepare('SELECT * FROM customers WHERE id = ?').all(customerId) as CustomerRow[])
      : (db.prepare('SELECT * FROM customers ORDER BY code ASC').all() as CustomerRow[]);

    const customers = mapCustomersWithPurchases(rows).map((cust) => ({
      ...cust,
      purchases: cust.purchases.filter((p) => {
        if (startDate && p.purchaseDate < startDate) return false;
        if (endDate && p.purchaseDate > endDate) return false;
        return true;
      }),
    }));

    const catLabel = (cat: string) => {
      if (lang === 'ar') {
        if (cat === 'seller') return 'بائع / تاجر';
        if (cat === 'hobbyist') return 'هاوٍ / جامع تحف';
        if (cat === 'regular') return 'عميل دائم';
        return 'أخرى';
      }
      if (lang === 'en') {
        if (cat === 'seller') return 'Dealer / Reseller';
        if (cat === 'hobbyist') return 'Collector / Enthusiast';
        if (cat === 'regular') return 'Regular client';
        return 'Other';
      }
      if (lang === 'es') {
        if (cat === 'seller') return 'Vendedor / Revendedor';
        if (cat === 'hobbyist') return 'Aficionado / Coleccionista';
        if (cat === 'regular') return 'Cliente habitual';
        return 'Otro';
      }
      if (cat === 'seller') return 'Vendeur / Revendeur';
      if (cat === 'hobbyist') return 'Amateur / Collectionneur';
      if (cat === 'regular') return 'Client régulier';
      return 'Autre';
    };

    const payLabel = (method: string) => {
      if (lang === 'ar') {
        if (method === 'cash') return 'نقداً';
        if (method === 'transfer') return 'تحويل بنكي';
        if (method === 'wafacash') return 'وفاكاش (Wafacash)';
        if (method === 'cashplus') return 'كاش بلوس (Cashplus)';
        if (method === 'chaabicash') return 'شعبي كاش (Chaabicash)';
        if (method === 'baridcash') return 'بريد كاش (Baridcash)';
        if (method === 'damancash') return 'ضمان كاش (Damancash)';
        if (method === 'check') return 'شيك';
        if (method === 'bill_of_exchange') return 'كمبيالة';
        if (method === 'card') return 'بطاقة بنكية';
        if (method === 'credit') return 'سلف / دين';
        if (method === 'mixed') return 'مختلط';
        return 'أخرى';
      }
      if (lang === 'en') {
        if (method === 'cash') return 'Cash';
        if (method === 'transfer') return 'Bank Transfer';
        if (method === 'wafacash') return 'Wafacash';
        if (method === 'cashplus') return 'Cashplus';
        if (method === 'chaabicash') return 'Chaabicash';
        if (method === 'baridcash') return 'Baridcash';
        if (method === 'damancash') return 'Damancash';
        if (method === 'check') return 'Check';
        if (method === 'bill_of_exchange') return 'Bill of Exchange';
        if (method === 'card') return 'Bank Card';
        if (method === 'credit') return 'Credit';
        if (method === 'mixed') return 'Mixed';
        return 'Other';
      }
      if (lang === 'es') {
        if (method === 'cash') return 'Efectivo';
        if (method === 'transfer') return 'Transferencia bancaria';
        if (method === 'wafacash') return 'Wafacash';
        if (method === 'cashplus') return 'Cashplus';
        if (method === 'chaabicash') return 'Chaabicash';
        if (method === 'baridcash') return 'Baridcash';
        if (method === 'damancash') return 'Damancash';
        if (method === 'check') return 'Cheque';
        if (method === 'bill_of_exchange') return 'Letra de cambio';
        if (method === 'card') return 'Tarjeta bancaria';
        if (method === 'credit') return 'Crédito';
        if (method === 'mixed') return 'Mixto';
        return 'Otro';
      }
      if (method === 'cash') return 'Espèces';
      if (method === 'transfer') return 'Virement';
      if (method === 'wafacash') return 'Wafacash';
      if (method === 'cashplus') return 'Cashplus';
      if (method === 'chaabicash') return 'Chaabicash';
      if (method === 'baridcash') return 'Baridcash';
      if (method === 'damancash') return 'Damancash';
      if (method === 'check') return 'Chèque';
      if (method === 'bill_of_exchange') return 'Lettre de change';
      if (method === 'card') return 'Carte bancaire';
      if (method === 'credit') return 'Crédit';
      if (method === 'mixed') return 'Mixte';
      return 'Autre';
    };

    const profileHeaders =
      lang === 'ar'
        ? [
            'رمز العميل',
            'الاسم الكامل',
            'الفئة',
            'رقم الهاتف',
            'المدينة',
            'العنوان',
            'فيسبوك',
            'إنستغرام',
            'الموقع الإلكتروني',
            'عدد المشتريات',
            `إجمالي المشتريات (${currency})`,
            'آخر شراء',
            'ملاحظات',
          ]
        : lang === 'en'
          ? [
              'Customer Code',
              'Full Name',
              'Category',
              'Phone',
              'City',
              'Address',
              'Facebook',
              'Instagram',
              'Website',
              'Purchases',
              `Total Spent (${currency})`,
              'Last Purchase',
              'Notes',
            ]
          : lang === 'es'
            ? [
                'Código Cliente',
                'Nombre completo',
                'Categoría',
                'Teléfono',
                'Ciudad',
                'Dirección',
                'Facebook',
                'Instagram',
                'Sitio web',
                'N.º de compras',
                `Total comprado (${currency})`,
                'Última compra',
                'Notas',
              ]
            : [
                'Code Client',
                'Nom complet',
                'Catégorie',
                'Téléphone',
                'Ville',
                'Adresse',
                'Facebook',
                'Instagram',
                'Site web',
                "Nb d'achats",
                `Total acheté (${currency})`,
                'Dernier achat',
                'Notes',
              ];

    const profileRows: Array<Array<string | number>> = [profileHeaders];
    let grandPurchasesCount = 0;
    let grandRevenueMad = 0;

    for (const cust of customers) {
      const totalMad = cust.purchases.reduce((sum, p) => sum + (Number(p.totalPrice) || 0), 0);
      const lastDate =
        cust.purchases
          .map((p) => p.purchaseDate)
          .filter(Boolean)
          .sort()
          .pop() || '';
      grandPurchasesCount += cust.purchases.length;
      grandRevenueMad += totalMad;

      profileRows.push([
        cust.code,
        cust.name,
        catLabel(cust.category),
        cust.phone || '',
        cust.city || '',
        cust.address || '',
        cust.facebookUrl || '',
        cust.instagramUrl || '',
        cust.websiteUrl || '',
        cust.purchases.length,
        convertServerAmountFromMad(totalMad, currency, rates),
        lastDate,
        cust.notes || '',
      ]);
    }

    profileRows.push([
      lang === 'ar' ? 'المجموع' : 'TOTAL',
      lang === 'ar'
        ? `${customers.length} عملاء`
        : lang === 'en'
          ? `${customers.length} client(s)`
          : lang === 'es'
            ? `${customers.length} cliente(s)`
            : `${customers.length} client(s)`,
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      grandPurchasesCount,
      convertServerAmountFromMad(grandRevenueMad, currency, rates),
      '',
      '',
    ]);

    const purchaseHeaders =
      lang === 'ar'
        ? [
            'رمز العميل',
            'اسم العميل',
            'رقم الهاتف',
            'المدينة',
            'الفئة',
            'تاريخ الشراء',
            'رمز المنتج',
            'اسم المنتج',
            'الكمية',
            `سعر الوحدة (${currency})`,
            `المجموع (${currency})`,
            'طريقة الدفع',
            'تفاصيل',
          ]
        : lang === 'en'
          ? [
              'Customer Code',
              'Customer Name',
              'Phone',
              'City',
              'Category',
              'Purchase Date',
              'Product Code',
              'Product Name',
              'Qty',
              `Unit Price (${currency})`,
              `Total (${currency})`,
              'Payment',
              'Details',
            ]
          : lang === 'es'
            ? [
                'Código Cliente',
                'Nombre Cliente',
                'Teléfono',
                'Ciudad',
                'Categoría',
                'Fecha de compra',
                'Código Producto',
                'Nombre Producto',
                'Cantidad',
                `Precio unitario (${currency})`,
                `Total (${currency})`,
                'Pago',
                'Detalles',
              ]
            : [
                'Code Client',
                'Nom Client',
                'Téléphone',
                'Ville',
                'Catégorie',
                "Date d'achat",
                'Code Produit',
                'Nom Produit',
                'Quantité',
                `Prix unitaire (${currency})`,
                `Total (${currency})`,
                'Paiement',
                'Détails',
              ];

    const purchaseRows: Array<Array<string | number>> = [purchaseHeaders];
    let totalQty = 0;
    let totalPurchasesMad = 0;

    for (const cust of customers) {
      for (const p of cust.purchases) {
        totalQty += Number(p.quantity) || 0;
        totalPurchasesMad += Number(p.totalPrice) || 0;
        purchaseRows.push([
          cust.code,
          cust.name,
          cust.phone || '',
          cust.city || '',
          catLabel(cust.category),
          p.purchaseDate,
          p.productCode || '',
          p.productName,
          p.quantity,
          convertServerAmountFromMad(p.unitPrice, currency, rates),
          convertServerAmountFromMad(p.totalPrice, currency, rates),
          payLabel(p.paymentMethod),
          p.notes || '',
        ]);
      }
    }

    purchaseRows.push([
      lang === 'ar' ? 'المجموع' : 'TOTAL',
      '',
      '',
      '',
      '',
      '',
      '',
      lang === 'ar'
        ? `${grandPurchasesCount} عمليات`
        : lang === 'en'
          ? `${grandPurchasesCount} sale(s)`
          : lang === 'es'
            ? `${grandPurchasesCount} compra(s)`
            : `${grandPurchasesCount} achat(s)`,
      totalQty,
      '',
      convertServerAmountFromMad(totalPurchasesMad, currency, rates),
      '',
      '',
    ]);

    const workbook = XLSX.utils.book_new();
    if (lang === 'ar') {
      workbook.Workbook = { Views: [{ RTL: true }] };
    }

    const profileSheet = XLSX.utils.aoa_to_sheet(profileRows);
    profileSheet['!cols'] = [
      { wch: 13 },
      { wch: 24 },
      { wch: 22 },
      { wch: 18 },
      { wch: 16 },
      { wch: 30 },
      { wch: 24 },
      { wch: 22 },
      { wch: 26 },
      { wch: 14 },
      { wch: 20 },
      { wch: 14 },
      { wch: 30 },
    ];

    const purchaseSheet = XLSX.utils.aoa_to_sheet(purchaseRows);
    purchaseSheet['!cols'] = [
      { wch: 13 },
      { wch: 22 },
      { wch: 18 },
      { wch: 15 },
      { wch: 20 },
      { wch: 14 },
      { wch: 13 },
      { wch: 28 },
      { wch: 10 },
      { wch: 18 },
      { wch: 18 },
      { wch: 16 },
      { wch: 28 },
    ];

    XLSX.utils.book_append_sheet(
      workbook,
      profileSheet,
      lang === 'ar' ? 'ملفات العملاء' : lang === 'en' ? 'Customer Profiles' : lang === 'es' ? 'Perfiles Clientes' : 'Profils Clients'
    );
    XLSX.utils.book_append_sheet(
      workbook,
      purchaseSheet,
      lang === 'ar' ? 'سجل المشتريات' : lang === 'en' ? 'Purchase History' : lang === 'es' ? 'Historial Compras' : 'Historique Achats'
    );

    const raw = XLSX.write(workbook, {
      type: 'buffer',
      bookType: 'xlsx',
      compression: true,
    }) as Buffer;
    const buffer = Buffer.from(raw);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileLabel = customers.length === 1 && customerId ? customers[0].code.toLowerCase() : 'tous';

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="clients-achats-${fileLabel}-${dateStamp}.xlsx"`
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.end(buffer);
  });

  // Warehouse Routes
  app.get('/api/warehouses', (_req: Request, res: Response) => {
    ensureDefaultWarehouse();
    const rows = db
      .prepare('SELECT * FROM warehouses ORDER BY is_default DESC, created_at ASC')
      .all() as WarehouseRow[];
    res.json({ warehouses: rows.map(mapWarehouseRow) });
  });

  app.post('/api/warehouses', (req: Request, res: Response) => {
    const body = req.body as {
      name?: string;
      location?: string;
      address?: string;
      phone?: string;
      managerName?: string;
      notes?: string;
      isDefault?: boolean;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Warehouse name is required' });
      return;
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const code = generateNextWarehouseCode();
    const isDefault = Boolean(body.isDefault) ? 1 : 0;

    const tx = db.transaction(() => {
      if (isDefault) {
        db.prepare('UPDATE warehouses SET is_default = 0').run();
      }
      db.prepare(
        `INSERT INTO warehouses (
          id, code, name, location, address, phone, manager_name, notes, is_default, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        code,
        name,
        typeof body.location === 'string' ? body.location.trim() : '',
        typeof body.address === 'string' ? body.address.trim() : '',
        typeof body.phone === 'string' ? body.phone.trim() : '',
        typeof body.managerName === 'string' ? body.managerName.trim() : '',
        typeof body.notes === 'string' ? body.notes.trim() : '',
        isDefault,
        now,
        now
      );
    });
    tx();

    const row = db.prepare('SELECT * FROM warehouses WHERE id = ?').get(id) as WarehouseRow;
    res.status(201).json({ warehouse: mapWarehouseRow(row) });
  });

  app.put('/api/warehouses/:id', (req: Request, res: Response) => {
    const existing = db
      .prepare('SELECT * FROM warehouses WHERE id = ?')
      .get(req.params.id) as WarehouseRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Warehouse not found' });
      return;
    }

    const body = req.body as {
      name?: string;
      location?: string;
      address?: string;
      phone?: string;
      managerName?: string;
      notes?: string;
      isDefault?: boolean;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Warehouse name is required' });
      return;
    }

    const now = new Date().toISOString();
    const isDefault = body.isDefault !== undefined ? (body.isDefault ? 1 : 0) : existing.is_default;

    const tx = db.transaction(() => {
      if (isDefault) {
        db.prepare('UPDATE warehouses SET is_default = 0').run();
      }
      db.prepare(
        `UPDATE warehouses SET
          name = ?, location = ?, address = ?, phone = ?, manager_name = ?, notes = ?, is_default = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        name,
        typeof body.location === 'string' ? body.location.trim() : '',
        typeof body.address === 'string' ? body.address.trim() : '',
        typeof body.phone === 'string' ? body.phone.trim() : '',
        typeof body.managerName === 'string' ? body.managerName.trim() : '',
        typeof body.notes === 'string' ? body.notes.trim() : '',
        isDefault,
        now,
        req.params.id
      );
      db.prepare('UPDATE products SET warehouse_name = ? WHERE warehouse_id = ?').run(name, req.params.id);
    });
    tx();

    const updated = db.prepare('SELECT * FROM warehouses WHERE id = ?').get(req.params.id) as WarehouseRow;
    res.json({ warehouse: mapWarehouseRow(updated) });
  });

  app.delete('/api/warehouses/:id', (req: Request, res: Response) => {
    const existing = db
      .prepare('SELECT * FROM warehouses WHERE id = ?')
      .get(req.params.id) as WarehouseRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Warehouse not found' });
      return;
    }
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM warehouses WHERE id = ?').run(req.params.id);
      const def = ensureDefaultWarehouse();
      db.prepare('UPDATE products SET warehouse_id = ?, warehouse_name = ? WHERE warehouse_id = ?').run(
        def.id,
        def.name,
        req.params.id
      );
    });
    tx();
    res.json({ ok: true });
  });

  // Supplier Management Routes
  app.get('/api/suppliers', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    let rows: SupplierRow[];
    if (q && category && category !== 'all') {
      const pattern = `%${q}%`;
      rows = db
        .prepare(
          `SELECT DISTINCT s.* FROM suppliers s
           LEFT JOIN supplier_purchases sp ON sp.supplier_id = s.id
           WHERE s.category = ?
             AND (
               s.name LIKE ? COLLATE NOCASE
               OR s.code LIKE ? COLLATE NOCASE
               OR s.phone LIKE ? COLLATE NOCASE
               OR s.city LIKE ? COLLATE NOCASE
               OR s.address LIKE ? COLLATE NOCASE
               OR sp.product_name LIKE ? COLLATE NOCASE
               OR sp.product_code LIKE ? COLLATE NOCASE
             )
           ORDER BY s.created_at DESC`
        )
        .all(category, pattern, pattern, pattern, pattern, pattern, pattern, pattern) as SupplierRow[];
    } else if (q) {
      const pattern = `%${q}%`;
      rows = db
        .prepare(
          `SELECT DISTINCT s.* FROM suppliers s
           LEFT JOIN supplier_purchases sp ON sp.supplier_id = s.id
           WHERE s.name LIKE ? COLLATE NOCASE
              OR s.code LIKE ? COLLATE NOCASE
              OR s.phone LIKE ? COLLATE NOCASE
              OR s.city LIKE ? COLLATE NOCASE
              OR s.address LIKE ? COLLATE NOCASE
              OR sp.product_name LIKE ? COLLATE NOCASE
              OR sp.product_code LIKE ? COLLATE NOCASE
           ORDER BY s.created_at DESC`
        )
        .all(pattern, pattern, pattern, pattern, pattern, pattern, pattern) as SupplierRow[];
    } else if (category && category !== 'all') {
      rows = db
        .prepare('SELECT * FROM suppliers WHERE category = ? ORDER BY created_at DESC')
        .all(category) as SupplierRow[];
    } else {
      rows = db.prepare('SELECT * FROM suppliers ORDER BY created_at DESC').all() as SupplierRow[];
    }

    res.json({
      suppliers: mapSuppliersWithPurchases(rows),
      summary: getSupplierSummary(),
    });
  });

  app.post('/api/suppliers', (req: Request, res: Response) => {
    const body = req.body as {
      name?: string;
      phone?: string;
      address?: string;
      city?: string;
      category?: string;
      notes?: string;
      facebookUrl?: string;
      instagramUrl?: string;
      websiteUrl?: string;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Supplier name is required' });
      return;
    }

    const validCategories = new Set(['artisan', 'wholesaler', 'collector', 'other']);
    const category =
      typeof body.category === 'string' && validCategories.has(body.category) ? body.category : 'artisan';
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const code = generateNextSupplierCode();

    db.prepare(
      `INSERT INTO suppliers (
        id, code, name, phone, address, city, category, notes, facebook_url, instagram_url, website_url, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      code,
      name,
      typeof body.phone === 'string' ? body.phone.trim() : '',
      typeof body.address === 'string' ? body.address.trim() : '',
      typeof body.city === 'string' ? body.city.trim() : '',
      category,
      typeof body.notes === 'string' ? body.notes.trim() : '',
      typeof body.facebookUrl === 'string' ? body.facebookUrl.trim().slice(0, 240) : '',
      typeof body.instagramUrl === 'string' ? body.instagramUrl.trim().slice(0, 240) : '',
      typeof body.websiteUrl === 'string' ? body.websiteUrl.trim().slice(0, 240) : '',
      now,
      now
    );

    const row = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id) as SupplierRow;
    res.status(201).json({
      supplier: mapSuppliersWithPurchases([row])[0],
      summary: getSupplierSummary(),
    });
  });

  app.put('/api/suppliers/:id', (req: Request, res: Response) => {
    const existing = db
      .prepare('SELECT * FROM suppliers WHERE id = ?')
      .get(req.params.id) as SupplierRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Supplier not found' });
      return;
    }

    const body = req.body as {
      name?: string;
      phone?: string;
      address?: string;
      city?: string;
      category?: string;
      notes?: string;
      facebookUrl?: string;
      instagramUrl?: string;
      websiteUrl?: string;
    };
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) {
      res.status(400).json({ error: 'Supplier name is required' });
      return;
    }

    const validCategories = new Set(['artisan', 'wholesaler', 'collector', 'other']);
    const category =
      typeof body.category === 'string' && validCategories.has(body.category)
        ? body.category
        : existing.category;
    const now = new Date().toISOString();

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE suppliers SET
          name = ?, phone = ?, address = ?, city = ?, category = ?, notes = ?, facebook_url = ?, instagram_url = ?, website_url = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        name,
        typeof body.phone === 'string' ? body.phone.trim() : '',
        typeof body.address === 'string' ? body.address.trim() : '',
        typeof body.city === 'string' ? body.city.trim() : '',
        category,
        typeof body.notes === 'string' ? body.notes.trim() : '',
        typeof body.facebookUrl === 'string' ? body.facebookUrl.trim().slice(0, 240) : '',
        typeof body.instagramUrl === 'string' ? body.instagramUrl.trim().slice(0, 240) : '',
        typeof body.websiteUrl === 'string' ? body.websiteUrl.trim().slice(0, 240) : '',
        now,
        req.params.id
      );
      db.prepare('UPDATE products SET supplier = ? WHERE supplier_id = ?').run(name, req.params.id);
    });
    tx();

    const updated = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id) as SupplierRow;
    res.json({
      supplier: mapSuppliersWithPurchases([updated])[0],
      summary: getSupplierSummary(),
    });
  });

  app.delete('/api/suppliers/:id', (req: Request, res: Response) => {
    const result = db.prepare('DELETE FROM suppliers WHERE id = ?').run(req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Supplier not found' });
      return;
    }
    res.json({ ok: true, summary: getSupplierSummary() });
  });

  app.post('/api/suppliers/:id/purchases', (req: Request, res: Response) => {
    const supplier = db
      .prepare('SELECT * FROM suppliers WHERE id = ?')
      .get(req.params.id) as SupplierRow | undefined;
    if (!supplier) {
      res.status(404).json({ error: 'Supplier not found' });
      return;
    }

    const body = req.body as {
      productId?: string;
      productCode?: string;
      productName?: string;
      category?: string;
      warehouseId?: string;
      warehouseName?: string;
      quantity?: number;
      unitCost?: number;
      purchaseDate?: string;
      paymentMethod?: string;
      paymentBreakdown?: Array<{
        method?: string;
        amount?: number;
        transferDetails?: unknown;
      }>;
      paymentDetails?: unknown;
      paymentInstruments?: Array<{
        instrumentType?: string;
        holderName?: string;
        customerPhone?: string;
        bankName?: string;
        instrumentNumber?: string;
        amount?: number;
        blNumber?: string;
        receiptDate?: string;
        dueDate?: string;
        status?: string;
        notes?: string;
      }>;
      notes?: string;
    };
    const productName = typeof body?.productName === 'string' ? body.productName.trim() : '';
    if (!productName) {
      res.status(400).json({ error: 'Product name is required' });
      return;
    }

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const qty = Math.max(1, toInt(body.quantity, 1));
    const unitCost = toNumber(body.unitCost, 0);
    const totalCost = Math.round(qty * unitCost * 100) / 100;
    const purchaseDate =
      typeof body.purchaseDate === 'string' && body.purchaseDate.trim()
        ? body.purchaseDate.trim()
        : now.slice(0, 10);
    const validPayments = new Set([
      'cash',
      'transfer',
      'wafacash',
      'cashplus',
      'chaabicash',
      'baridcash',
      'damancash',
      'check',
      'bill_of_exchange',
      'card',
      'credit',
      'mixed',
      'other',
    ]);
    const paymentMethod =
      typeof body.paymentMethod === 'string' && validPayments.has(body.paymentMethod)
        ? body.paymentMethod
        : 'cash';
    const cleanBreakdown = Array.isArray(body.paymentBreakdown)
      ? body.paymentBreakdown
          .filter(
            (entry) =>
              entry &&
              typeof entry.method === 'string' &&
              entry.method !== 'mixed' &&
              validPayments.has(entry.method) &&
              Number(entry.amount) > 0
          )
          .map((entry) => {
            const m = String(entry.method);
            const td = sanitizeServerPaymentDetails(entry.transferDetails, m);
            return {
              method: m,
              amount: Math.round(Number(entry.amount) * 100) / 100,
              ...(td ? { transferDetails: td } : {}),
            };
          })
      : [];
    const paymentDetails =
      sanitizeServerPaymentDetails(body.paymentDetails, paymentMethod) ||
      cleanBreakdown.find((b) => b.transferDetails)?.transferDetails;
    const paymentDetailsJson = paymentDetails ? JSON.stringify(paymentDetails) : '';
    const paymentBreakdownJson = JSON.stringify(cleanBreakdown);

    db.prepare(
      `INSERT INTO supplier_purchases (
        id, supplier_id, product_id, product_code, product_name,
        category, warehouse_id, warehouse_name,
        quantity, unit_cost, total_cost, purchase_date, payment_method, payment_breakdown_json, payment_details_json, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      supplier.id,
      typeof body.productId === 'string' ? body.productId.trim() : '',
      typeof body.productCode === 'string' ? body.productCode.trim() : '',
      productName,
      typeof body.category === 'string' ? body.category.trim() : '',
      typeof body.warehouseId === 'string' ? body.warehouseId.trim() : '',
      typeof body.warehouseName === 'string' ? body.warehouseName.trim() : '',
      qty,
      unitCost,
      totalCost,
      purchaseDate,
      paymentMethod,
      paymentBreakdownJson,
      paymentDetailsJson,
      typeof body.notes === 'string' ? body.notes.trim() : '',
      now
    );
    stampAudit('supplier_purchases', id);

    syncAutoPaymentInstrumentsForSource({
      sourceType: 'supplier_purchase',
      sourceId: id,
      direction: 'outgoing',
      partyRole: 'administration',
      supplierId: supplier.id,
      supplierName: supplier.name,
      supplierPhone: supplier.phone,
      paymentMethod,
      totalAmount: totalCost,
      paymentBreakdown: cleanBreakdown,
      providedInstruments: body.paymentInstruments,
      defaultDate: purchaseDate,
      defaultReference: typeof body.productCode === 'string' ? body.productCode.trim() : supplier.code,
      defaultNotes: `${productName}${typeof body.notes === 'string' && body.notes.trim() ? ` · ${body.notes.trim()}` : ''}`,
      now,
    });

    db.prepare('UPDATE suppliers SET updated_at = ? WHERE id = ?').run(now, supplier.id);
    const updated = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(supplier.id) as SupplierRow;
    res.status(201).json({
      supplier: mapSuppliersWithPurchases([updated])[0],
      summary: getSupplierSummary(),
    });
  });

  app.put('/api/suppliers/:id/purchases/:purchaseId', (req: Request, res: Response) => {
    const existing = db
      .prepare('SELECT * FROM supplier_purchases WHERE id = ? AND supplier_id = ?')
      .get(req.params.purchaseId, req.params.id) as SupplierPurchaseRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Purchase record not found' });
      return;
    }

    const body = req.body as {
      productId?: string;
      productCode?: string;
      productName?: string;
      category?: string;
      warehouseId?: string;
      warehouseName?: string;
      quantity?: number;
      unitCost?: number;
      purchaseDate?: string;
      paymentMethod?: string;
      paymentBreakdown?: Array<{
        method?: string;
        amount?: number;
        transferDetails?: unknown;
      }>;
      paymentDetails?: unknown;
      paymentInstruments?: Array<{
        instrumentType?: string;
        holderName?: string;
        customerPhone?: string;
        bankName?: string;
        instrumentNumber?: string;
        amount?: number;
        blNumber?: string;
        receiptDate?: string;
        dueDate?: string;
        status?: string;
        notes?: string;
      }>;
      notes?: string;
    };
    const productName = typeof body?.productName === 'string' ? body.productName.trim() : '';
    if (!productName) {
      res.status(400).json({ error: 'Product name is required' });
      return;
    }

    const qty = Math.max(1, toInt(body.quantity, 1));
    const unitCost = toNumber(body.unitCost, 0);
    const totalCost = Math.round(qty * unitCost * 100) / 100;
    const purchaseDate =
      typeof body.purchaseDate === 'string' && body.purchaseDate.trim()
        ? body.purchaseDate.trim()
        : existing.purchase_date;
    const validPayments = new Set([
      'cash',
      'transfer',
      'wafacash',
      'cashplus',
      'chaabicash',
      'baridcash',
      'damancash',
      'check',
      'bill_of_exchange',
      'card',
      'credit',
      'mixed',
      'other',
    ]);
    const paymentMethod =
      typeof body.paymentMethod === 'string' && validPayments.has(body.paymentMethod)
        ? body.paymentMethod
        : existing.payment_method;
    const cleanBreakdown = Array.isArray(body.paymentBreakdown)
      ? body.paymentBreakdown
          .filter(
            (entry) =>
              entry &&
              typeof entry.method === 'string' &&
              entry.method !== 'mixed' &&
              validPayments.has(entry.method) &&
              Number(entry.amount) > 0
          )
          .map((entry) => {
            const m = String(entry.method);
            const td = sanitizeServerPaymentDetails(entry.transferDetails, m);
            return {
              method: m,
              amount: Math.round(Number(entry.amount) * 100) / 100,
              ...(td ? { transferDetails: td } : {}),
            };
          })
      : [];
    const paymentDetails =
      sanitizeServerPaymentDetails(body.paymentDetails, paymentMethod) ||
      cleanBreakdown.find((b) => b.transferDetails)?.transferDetails;
    const paymentDetailsJson = paymentDetails ? JSON.stringify(paymentDetails) : '';
    const paymentBreakdownJson = JSON.stringify(cleanBreakdown);
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE supplier_purchases SET
        product_id = ?, product_code = ?, product_name = ?,
        category = ?, warehouse_id = ?, warehouse_name = ?,
        quantity = ?, unit_cost = ?, total_cost = ?,
        purchase_date = ?, payment_method = ?, payment_breakdown_json = ?, payment_details_json = ?, notes = ?
       WHERE id = ? AND supplier_id = ?`
    ).run(
      typeof body.productId === 'string' ? body.productId.trim() : '',
      typeof body.productCode === 'string' ? body.productCode.trim() : '',
      productName,
      typeof body.category === 'string' ? body.category.trim() : existing.category,
      typeof body.warehouseId === 'string' ? body.warehouseId.trim() : existing.warehouse_id,
      typeof body.warehouseName === 'string' ? body.warehouseName.trim() : existing.warehouse_name,
      qty,
      unitCost,
      totalCost,
      purchaseDate,
      paymentMethod,
      paymentBreakdownJson,
      paymentDetailsJson,
      typeof body.notes === 'string' ? body.notes.trim() : '',
      req.params.purchaseId,
      req.params.id
    );

    const supplierRow = db
      .prepare('SELECT * FROM suppliers WHERE id = ?')
      .get(req.params.id) as SupplierRow | undefined;
    const syncRes = syncAutoPaymentInstrumentsForSource({
      sourceType: 'supplier_purchase',
      sourceId: req.params.purchaseId,
      direction: 'outgoing',
      partyRole: 'administration',
      supplierId: req.params.id,
      supplierName: supplierRow?.name || '',
      supplierPhone: supplierRow?.phone || '',
      paymentMethod,
      totalAmount: totalCost,
      paymentBreakdown: cleanBreakdown,
      providedInstruments: body.paymentInstruments,
      defaultDate: purchaseDate,
      defaultReference: typeof body.productCode === 'string' ? body.productCode.trim() : supplierRow?.code || '',
      defaultNotes: `${productName}${typeof body.notes === 'string' && body.notes.trim() ? ` · ${body.notes.trim()}` : ''}`,
      now,
    });
    for (const delId of syncRes.deletedIds) {
      if (!syncRes.createdIds.includes(delId)) {
        recordServerDeletionTombstone('paymentInstruments', delId);
      }
    }

    db.prepare('UPDATE suppliers SET updated_at = ? WHERE id = ?').run(now, req.params.id);
    const updated = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id) as SupplierRow;
    res.json({
      supplier: mapSuppliersWithPurchases([updated])[0],
      summary: getSupplierSummary(),
    });
  });

  app.delete('/api/suppliers/:id/purchases/:purchaseId', (req: Request, res: Response) => {
    const result = db
      .prepare('DELETE FROM supplier_purchases WHERE id = ? AND supplier_id = ?')
      .run(req.params.purchaseId, req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Purchase record not found' });
      return;
    }
    const deletedInstIds = deleteLinkedPaymentInstrumentsBySource(req.params.purchaseId);
    for (const delId of deletedInstIds) {
      recordServerDeletionTombstone('paymentInstruments', delId);
    }
    const updated = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id) as SupplierRow;
    res.json({
      supplier: mapSuppliersWithPurchases([updated])[0],
      summary: getSupplierSummary(),
    });
  });

  app.post('/api/suppliers/:id/gallery', async (req: Request, res: Response) => {
    const body = req.body as {
      items?: Array<{
        title?: string;
        source?: string;
        sourceUrl?: string;
        imageData?: string;
        imageUrl?: string;
      }>;
      title?: string;
      source?: string;
      sourceUrl?: string;
      imageData?: string;
      imageUrl?: string;
    };

    const supplier = db
      .prepare('SELECT * FROM suppliers WHERE id = ?')
      .get(req.params.id) as SupplierRow | undefined;
    if (!supplier) {
      res.status(404).json({ error: 'Supplier not found' });
      return;
    }

    const rawItems = Array.isArray(body?.items)
      ? body.items
      : body?.imageData || body?.imageUrl
        ? [body]
        : [];
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'No media provided' });
      return;
    }

    const validSources = new Set(['facebook', 'instagram', 'website', 'upload']);
    const insertStmt = db.prepare(
      `INSERT INTO supplier_gallery (id, supplier_id, title, source, source_url, image_data, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    let addedCount = 0;
    const now = new Date().toISOString();

    for (const item of rawItems.slice(0, 20)) {
      const source =
        typeof item.source === 'string' && validSources.has(item.source) ? item.source : 'upload';
      const title = typeof item.title === 'string' ? item.title.trim().slice(0, 140) : '';
      const sourceUrl = typeof item.sourceUrl === 'string' ? item.sourceUrl.trim().slice(0, 500) : '';

      let finalImageData = '';
      if (
        typeof item.imageData === 'string' &&
        (item.imageData.startsWith('data:image/') || item.imageData.startsWith('data:video/')) &&
        item.imageData.length <=
          (item.imageData.startsWith('data:video/') ? 85 * 1024 * 1024 : 8 * 1024 * 1024)
      ) {
        finalImageData = item.imageData;
      } else if (typeof item.imageUrl === 'string' && item.imageUrl.trim()) {
        const downloaded = await fetchRemoteImageAsDataUrl(item.imageUrl.trim(), sourceUrl || undefined, 64);
        if (downloaded) finalImageData = downloaded.dataUrl;
      }
      if (!finalImageData) continue;

      insertStmt.run(
        crypto.randomUUID(),
        supplier.id,
        title || supplier.name,
        source,
        sourceUrl || (typeof item.imageUrl === 'string' ? item.imageUrl.trim().slice(0, 500) : ''),
        finalImageData,
        now
      );
      addedCount += 1;
    }

    if (addedCount === 0) {
      res.status(400).json({ error: 'No valid media could be saved' });
      return;
    }

    db.prepare('UPDATE suppliers SET updated_at = ? WHERE id = ?').run(now, supplier.id);
    const updated = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(supplier.id) as SupplierRow;
    res.status(201).json({
      supplier: mapSuppliersWithPurchases([updated])[0],
      addedCount,
      summary: getSupplierSummary(),
    });
  });

  app.delete('/api/suppliers/:id/gallery/:imageId', (req: Request, res: Response) => {
    const result = db
      .prepare('DELETE FROM supplier_gallery WHERE id = ? AND supplier_id = ?')
      .run(req.params.imageId, req.params.id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Gallery item not found' });
      return;
    }
    const updated = db.prepare('SELECT * FROM suppliers WHERE id = ?').get(req.params.id) as SupplierRow;
    res.json({
      supplier: mapSuppliersWithPurchases([updated])[0],
      summary: getSupplierSummary(),
    });
  });

  // Inventory Deductions & Adjustments Routes
  app.get('/api/adjustments', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM inventory_adjustments ORDER BY adjustment_date DESC, created_at DESC')
      .all() as InventoryAdjustmentRow[];
    res.json({ adjustments: rows.map(mapAdjustmentRow) });
  });

  app.post('/api/adjustments', (_req: Request, res: Response) => {
    res.status(410).json({ error: 'FEATURE_DISABLED' });
  });

  app.delete('/api/adjustments/:id', (req: Request, res: Response) => {
    const existing = db
      .prepare('SELECT * FROM inventory_adjustments WHERE id = ?')
      .get(req.params.id) as InventoryAdjustmentRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Adjustment not found' });
      return;
    }
    db.prepare('DELETE FROM inventory_adjustments WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // --- Purchase Orders (BC - retired) ---
  app.get('/api/purchase-orders', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM purchase_orders ORDER BY order_date DESC, created_at DESC')
      .all() as PurchaseOrderRow[];
    res.json({ purchaseOrders: rows.map(mapPurchaseOrderRow) });
  });

  app.post('/api/purchase-orders', (_req: Request, res: Response) => {
    res.status(410).json({ error: 'FEATURE_DISABLED' });
  });

  app.delete('/api/purchase-orders/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(req.params.id) as PurchaseOrderRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Purchase order not found' });
      return;
    }
    db.prepare('DELETE FROM purchase_orders WHERE id = ?').run(req.params.id);
    db.prepare('DELETE FROM payment_instruments WHERE invoice_id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // --- Entry Slips (BE - retired) ---
  app.get('/api/entry-slips', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM entry_slips ORDER BY entry_date DESC, created_at DESC')
      .all() as EntrySlipRow[];
    res.json({ entrySlips: rows.map(mapEntrySlipRow) });
  });

  app.post('/api/entry-slips', (_req: Request, res: Response) => {
    res.status(410).json({ error: 'FEATURE_DISABLED' });
  });

  app.delete('/api/entry-slips/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT id FROM entry_slips WHERE id = ?').get(req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Entry slip not found' });
      return;
    }
    db.prepare('DELETE FROM entry_slips WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // --- Exit Slips (BS - Transferts d'entrepôts) ---
  app.get('/api/exit-slips', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM exit_slips ORDER BY exit_date DESC, created_at DESC')
      .all() as ExitSlipRow[];
    res.json({ exitSlips: rows.map(mapExitSlipRow) });
  });

  app.post('/api/exit-slips', (req: Request, res: Response) => {
    const body = req.body as {
      bsNumber?: string;
      exitDate?: string;
      bcNumber?: string;
      sourceWarehouseId?: string;
      targetWarehouseId?: string;
      clientLabel?: string;
      items?: Array<{ productId?: string; unit?: string; quantity?: number }>;
      notes?: string;
    };

    const rawItems = Array.isArray(body?.items) ? body.items : [];
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'At least one item is required' });
      return;
    }

    const sourceWh = body?.sourceWarehouseId
      ? (db.prepare('SELECT * FROM warehouses WHERE id = ?').get(body.sourceWarehouseId) as WarehouseRow | undefined)
      : undefined;
    const targetWh = body?.targetWarehouseId
      ? (db.prepare('SELECT * FROM warehouses WHERE id = ?').get(body.targetWarehouseId) as WarehouseRow | undefined)
      : undefined;

    const now = new Date().toISOString();
    const exitDate =
      typeof body?.exitDate === 'string' && body.exitDate.trim() ? body.exitDate.trim() : now.slice(0, 10);
    let bsNumber =
      typeof body?.bsNumber === 'string' && body.bsNumber.trim()
        ? body.bsNumber.trim().toUpperCase()
        : generateNextBsNumber(exitDate);
    if (db.prepare('SELECT id FROM exit_slips WHERE bs_number = ?').get(bsNumber)) {
      bsNumber = generateNextBsNumber(exitDate);
    }

    const resolvedItems: Array<{
      productRow: ProductRow;
      unit: string;
      quantity: number;
    }> = [];

    for (const item of rawItems) {
      const prod =
        typeof item?.productId === 'string'
          ? (db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId.trim()) as ProductRow | undefined)
          : undefined;
      if (!prod) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      const qty = Math.max(1, toInt(item.quantity, 1));
      if (prod.quantity < qty) {
        res.status(409).json({
          error: 'OUT_OF_STOCK',
          productCode: prod.code,
          availableQuantity: prod.quantity,
        });
        return;
      }
      resolvedItems.push({
        productRow: prod,
        unit: typeof item.unit === 'string' && item.unit.trim() ? item.unit.trim() : 'u',
        quantity: qty,
      });
    }

    const id = crypto.randomUUID();
    const clientLabel =
      typeof body?.clientLabel === 'string' && body.clientLabel.trim()
        ? body.clientLabel.trim()
        : targetWh?.name
          ? `Entrepôts ${targetWh.name}`
          : '';
    const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO exit_slips (
          id, bs_number, exit_date, bc_number,
          source_warehouse_id, source_warehouse_name,
          target_warehouse_id, target_warehouse_name,
          client_label, items_json, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        bsNumber,
        exitDate,
        typeof body?.bcNumber === 'string' ? body.bcNumber.trim() : '',
        sourceWh?.id || resolvedItems[0].productRow.warehouse_id || '',
        sourceWh?.name || resolvedItems[0].productRow.warehouse_name || '',
        targetWh?.id || '',
        targetWh?.name || clientLabel,
        clientLabel,
        JSON.stringify(
          resolvedItems.map((entry) => ({
            productId: entry.productRow.id,
            productCode: entry.productRow.code,
            productName: entry.productRow.name,
            unit: entry.unit,
            quantity: entry.quantity,
          }))
        ),
        notes,
        now
      );
      stampAudit('exit_slips', id);

      for (const entry of resolvedItems) {
        const prod = entry.productRow;

        if (targetWh) {
          db.prepare(
            'UPDATE products SET warehouse_id = ?, warehouse_name = ?, updated_at = ? WHERE id = ?'
          ).run(targetWh.id, targetWh.name, now, prod.id);
          logProductHistory(
            prod.id,
            'transferred',
            `${bsNumber} (${targetWh.name})`,
            `${sourceWh?.name || prod.warehouse_name || ''} → ${targetWh.name} · Qté ${entry.quantity}`,
            0,
            prod.quantity,
            now
          );
        } else {
          const nextQty = Math.max(0, prod.quantity - entry.quantity);
          db.prepare('UPDATE products SET quantity = ?, updated_at = ? WHERE id = ?').run(nextQty, now, prod.id);
          logProductHistory(
            prod.id,
            'adjusted',
            `${bsNumber} (-${entry.quantity})`,
            clientLabel || notes,
            -entry.quantity,
            nextQty,
            now
          );
        }
      }
    });
    tx();

    const created = db.prepare('SELECT * FROM exit_slips WHERE id = ?').get(id) as ExitSlipRow;
    res.status(201).json({
      exitSlip: mapExitSlipRow(created),
      summary: getInventorySummary(),
    });
  });

  app.delete('/api/exit-slips/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM exit_slips WHERE id = ?').get(req.params.id) as ExitSlipRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Exit slip not found' });
      return;
    }
    db.prepare('DELETE FROM exit_slips WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // --- Cash Vouchers (BCSS) ---
  app.get('/api/cash-vouchers', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM cash_vouchers ORDER BY voucher_date DESC, created_at DESC')
      .all() as CashVoucherRow[];
    res.json({ cashVouchers: rows.map(mapCashVoucherRow) });
  });

  app.post('/api/cash-vouchers', (req: Request, res: Response) => {
    const body = req.body as {
      bcssNumber?: string;
      voucherDate?: string;
      direction?: string;
      category?: string;
      items?: Array<{ quantity?: number; designation?: string; amount?: number }>;
      notes?: string;
    };

    const rawItems = Array.isArray(body?.items) ? body.items : [];
    const items = rawItems
      .filter((it) => it && typeof it.designation === 'string' && it.designation.trim())
      .map((it) => {
        const qty = Math.max(1, toInt(it.quantity, 1));
        const amount = Math.max(0, Math.round(toNumber(it.amount, 0) * 100) / 100);
        return {
          quantity: qty,
          designation: String(it.designation).trim(),
          amount,
          total: Math.round(qty * amount * 100) / 100,
        };
      });

    if (items.length === 0) {
      res.status(400).json({ error: 'At least one cash voucher line is required' });
      return;
    }

    const now = new Date().toISOString();
    const voucherDate =
      typeof body?.voucherDate === 'string' && body.voucherDate.trim() ? body.voucherDate.trim() : now.slice(0, 10);
    let bcssNumber =
      typeof body?.bcssNumber === 'string' && body.bcssNumber.trim()
        ? body.bcssNumber.trim().toUpperCase()
        : generateNextBcssNumber(voucherDate);
    if (db.prepare('SELECT id FROM cash_vouchers WHERE bcss_number = ?').get(bcssNumber)) {
      bcssNumber = generateNextBcssNumber(voucherDate);
    }

    const validCategories = new Set([
      'electricity',
      'phone',
      'supplier',
      'rent',
      'transport',
      'return',
      'other',
    ]);
    const category =
      typeof body?.category === 'string' && validCategories.has(body.category)
        ? body.category
        : 'other';
    const direction = body?.direction === 'in' ? 'in' : 'out';
    const totalAmount = Math.round(items.reduce((s, x) => s + x.total, 0) * 100) / 100;
    const id = crypto.randomUUID();

    db.prepare(
      `INSERT INTO cash_vouchers (
        id, bcss_number, voucher_date, direction, category, items_json, total_amount, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      bcssNumber,
      voucherDate,
      direction,
      category,
      JSON.stringify(items),
      totalAmount,
      typeof body?.notes === 'string' ? body.notes.trim() : '',
      now
    );
    stampAudit('cash_vouchers', id);

    const created = db.prepare('SELECT * FROM cash_vouchers WHERE id = ?').get(id) as CashVoucherRow;
    res.status(201).json({ cashVoucher: mapCashVoucherRow(created) });
  });

  app.delete('/api/cash-vouchers/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM cash_vouchers WHERE id = ?').get(req.params.id) as CashVoucherRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Cash voucher not found' });
      return;
    }
    db.prepare('DELETE FROM cash_vouchers WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // --- Credit Slips (BCRT) & Convert to Invoice ---
  app.get('/api/credit-slips', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM credit_slips ORDER BY slip_date DESC, created_at DESC')
      .all() as CreditSlipRow[];
    res.json({ creditSlips: rows.map(mapCreditSlipRow) });
  });

  app.post('/api/credit-slips', (req: Request, res: Response) => {
    const body = req.body as {
      bcrtNumber?: string;
      slipDate?: string;
      clientOrderNumber?: string;
      customerId?: string;
      items?: Array<{ productId?: string; unit?: string; quantity?: number; unitPrice?: number }>;
      notes?: string;
    };

    const customerId = typeof body?.customerId === 'string' ? body.customerId.trim() : '';
    const customer = customerId
      ? (db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId) as CustomerRow | undefined)
      : undefined;
    if (!customer) {
      res.status(404).json({ error: 'Customer not found' });
      return;
    }

    const rawItems = Array.isArray(body?.items) ? body.items : [];
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'At least one item is required' });
      return;
    }

    const resolvedItems: Array<{
      productRow: ProductRow;
      unit: string;
      quantity: number;
      unitPrice: number;
      totalPrice: number;
      purchasePrice: number;
    }> = [];
    const neededQty = new Map<string, number>();

    for (const rawItem of rawItems) {
      const prod =
        typeof rawItem?.productId === 'string'
          ? (db.prepare('SELECT * FROM products WHERE id = ?').get(rawItem.productId.trim()) as ProductRow | undefined)
          : undefined;
      if (!prod) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      const qty = Math.max(1, toInt(rawItem.quantity, 1));
      const nextNeeded = (neededQty.get(prod.id) || 0) + qty;
      if (prod.quantity < nextNeeded) {
        res.status(409).json({
          error: 'OUT_OF_STOCK',
          productCode: prod.code,
          availableQuantity: prod.quantity,
        });
        return;
      }
      neededQty.set(prod.id, nextNeeded);
      const unitPrice =
        typeof rawItem.unitPrice === 'number' && Number.isFinite(rawItem.unitPrice) && rawItem.unitPrice >= 0
          ? rawItem.unitPrice
          : prod.selling_price;
      resolvedItems.push({
        productRow: prod,
        unit: typeof rawItem.unit === 'string' && rawItem.unit.trim() ? rawItem.unit.trim() : 'u',
        quantity: qty,
        unitPrice: Math.round(unitPrice * 100) / 100,
        totalPrice: Math.round(qty * unitPrice * 100) / 100,
        purchasePrice: (Number(prod.reference_price) || 0) + (Number(prod.expenses) || 0),
      });
    }

    const now = new Date().toISOString();
    const slipDate =
      typeof body?.slipDate === 'string' && body.slipDate.trim() ? body.slipDate.trim() : now.slice(0, 10);
    let bcrtNumber =
      typeof body?.bcrtNumber === 'string' && body.bcrtNumber.trim()
        ? body.bcrtNumber.trim().toUpperCase()
        : generateNextBcrtNumber(slipDate);
    if (db.prepare('SELECT id FROM credit_slips WHERE bcrt_number = ?').get(bcrtNumber)) {
      bcrtNumber = generateNextBcrtNumber(slipDate);
    }

    const id = crypto.randomUUID();
    const totalAmount = Math.round(resolvedItems.reduce((s, x) => s + x.totalPrice, 0) * 100) / 100;
    const customerAddress = [customer.address, customer.city].filter(Boolean).join(', ');
    const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

    const tx = db.transaction(() => {
      for (const entry of resolvedItems) {
        const fresh = db
          .prepare('SELECT quantity FROM products WHERE id = ?')
          .get(entry.productRow.id) as { quantity: number };
        const nextQty = Math.max(0, fresh.quantity - entry.quantity);
        db.prepare('UPDATE products SET quantity = ?, updated_at = ? WHERE id = ?').run(
          nextQty,
          now,
          entry.productRow.id
        );
        logProductHistory(
          entry.productRow.id,
          'sold',
          `${bcrtNumber} (-${entry.quantity})`,
          `${customer.name} · Bon de crédit · ${entry.totalPrice} MAD`,
          -entry.quantity,
          nextQty,
          now
        );
      }

      db.prepare(
        `INSERT INTO credit_slips (
          id, bcrt_number, slip_date, client_order_number,
          customer_id, customer_name, customer_address, customer_phone,
          items_json, total_amount, returned_amount, converted_invoice_id, converted_invoice_number, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '', '', ?, ?)`
      ).run(
        id,
        bcrtNumber,
        slipDate,
        typeof body?.clientOrderNumber === 'string' ? body.clientOrderNumber.trim() : '',
        customer.id,
        customer.name,
        customerAddress,
        customer.phone || '',
        JSON.stringify(
          resolvedItems.map((entry) => ({
            productId: entry.productRow.id,
            productCode: entry.productRow.code,
            productName: entry.productRow.name,
            unit: entry.unit,
            quantity: entry.quantity,
            returnedQuantity: 0,
            unitPrice: entry.unitPrice,
            totalPrice: entry.totalPrice,
            purchasePrice: entry.purchasePrice,
          }))
        ),
        totalAmount,
        notes,
        now
      );
      stampAudit('credit_slips', id);

      const creditTxId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO customer_credit_transactions (
          id, customer_id, tx_type, amount, tx_date, payment_method, reference, notes, created_at
        ) VALUES (?, ?, 'loan', ?, ?, 'credit', ?, ?, ?)`
      ).run(
        creditTxId,
        customer.id,
        totalAmount,
        slipDate,
        bcrtNumber,
        notes || `Bon de crédit ${bcrtNumber}`,
        now
      );
      stampAudit('customer_credit_transactions', creditTxId);
      db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, customer.id);
    });
    tx();

    const created = db.prepare('SELECT * FROM credit_slips WHERE id = ?').get(id) as CreditSlipRow;
    res.status(201).json({
      creditSlip: mapCreditSlipRow(created),
      summary: getInventorySummary(),
    });
  });

  app.post('/api/credit-slips/convert-to-invoice', (_req: Request, res: Response) => {
    res.status(410).json({ error: 'FEATURE_DISABLED' });
  });

  app.delete('/api/credit-slips/:id', (req: Request, res: Response) => {
    const slip = db.prepare('SELECT * FROM credit_slips WHERE id = ?').get(req.params.id) as CreditSlipRow | undefined;
    if (!slip) {
      res.status(404).json({ error: 'Credit slip not found' });
      return;
    }
    const items = safeParseJsonArray<{ productId: string; quantity: number; returnedQuantity?: number }>(slip.items_json);
    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare('DELETE FROM credit_slips WHERE id = ?').run(slip.id);
      db.prepare('DELETE FROM customer_credit_transactions WHERE reference = ?').run(slip.bcrt_number);
      for (const item of items) {
        const netToRestore = Math.max(0, (Number(item.quantity) || 0) - (Number(item.returnedQuantity) || 0));
        if (netToRestore <= 0) continue;
        const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId) as ProductRow | undefined;
        if (prod) {
          const nextQty = prod.quantity + netToRestore;
          db.prepare('UPDATE products SET quantity = ?, updated_at = ? WHERE id = ?').run(nextQty, now, prod.id);
          logProductHistory(prod.id, 'restocked', `${slip.bcrt_number} (+${netToRestore})`, '', netToRestore, nextQty, now);
        }
      }
    });
    tx();
    res.json({ ok: true, summary: getInventorySummary() });
  });

  // --- Sales Quotes (Devis - retired) ---
  app.get('/api/sales-quotes', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM sales_quotes ORDER BY quote_date DESC, created_at DESC')
      .all() as SalesQuoteRow[];
    res.json({ salesQuotes: rows.map(mapSalesQuoteRow) });
  });

  app.post('/api/sales-quotes', (_req: Request, res: Response) => {
    res.status(410).json({ error: 'FEATURE_DISABLED' });
  });

  app.delete('/api/sales-quotes/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM sales_quotes WHERE id = ?').get(req.params.id) as SalesQuoteRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Quote not found' });
      return;
    }
    db.prepare('DELETE FROM sales_quotes WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // --- Return Slips (BR, BRC) ---
  app.get('/api/return-slips', (_req: Request, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM return_slips ORDER BY return_date DESC, created_at DESC')
      .all() as ReturnSlipRow[];
    res.json({ returnSlips: rows.map(mapReturnSlipRow) });
  });

  app.post('/api/return-slips', (req: Request, res: Response) => {
    const body = req.body as {
      returnType?: string;
      returnDate?: string;
      sourceDocumentId?: string;
      items?: Array<{ productId?: string; unit?: string; quantity?: number; unitPrice?: number }>;
      notes?: string;
    };

    if (body?.returnType === 'avoir') {
      res.status(410).json({ error: 'FEATURE_DISABLED' });
      return;
    }

    const returnType: 'retour' | 'retour_credit' =
      body?.returnType === 'retour_credit' ? 'retour_credit' : 'retour';

    const sourceId = typeof body?.sourceDocumentId === 'string' ? body.sourceDocumentId.trim() : '';
    if (!sourceId) {
      res.status(400).json({ error: 'Source document ID is required' });
      return;
    }

    let sourceDocNumber = '';
    let customerId = '';
    let customerName = '';
    let customerAddress = '';
    let customerPhone = '';
    let sourceItems: Array<{ productId: string; productCode: string; productName: string; quantity: number; unitPrice: number }> = [];
    let creditSlipRow: CreditSlipRow | undefined;

    if (returnType === 'retour_credit') {
      creditSlipRow = db.prepare('SELECT * FROM credit_slips WHERE id = ?').get(sourceId) as CreditSlipRow | undefined;
      if (!creditSlipRow) {
        res.status(404).json({ error: 'Source BCRT credit slip not found' });
        return;
      }
      sourceDocNumber = creditSlipRow.bcrt_number;
      customerId = creditSlipRow.customer_id;
      customerName = creditSlipRow.customer_name;
      customerAddress = creditSlipRow.customer_address;
      customerPhone = creditSlipRow.customer_phone;
      sourceItems = safeParseJsonArray(creditSlipRow.items_json);
    } else {
      const inv = db.prepare('SELECT * FROM sales_invoices WHERE id = ?').get(sourceId) as SalesInvoiceRow | undefined;
      if (!inv) {
        res.status(404).json({ error: 'Source document not found' });
        return;
      }
      sourceDocNumber = inv.bl_number || inv.invoice_number;
      customerId = inv.customer_id || '';
      customerName = inv.customer_name || '';
      customerAddress = inv.customer_address || '';
      customerPhone = inv.customer_phone || '';
      sourceItems = parseInvoiceItemsJson(inv);
    }

    const rawItems = Array.isArray(body?.items) ? body.items : [];
    const items = rawItems
      .filter((it) => it && typeof it.productId === 'string' && it.productId.trim() && toInt(it.quantity, 0) > 0)
      .map((it) => {
        const pid = String(it.productId).trim();
        const match = sourceItems.find((s) => s.productId === pid);
        const prod = db.prepare('SELECT id, code, name, selling_price FROM products WHERE id = ?').get(pid) as
          | { id: string; code: string; name: string; selling_price: number }
          | undefined;
        const qty = Math.max(1, toInt(it.quantity, 1));
        const unitPrice = Math.max(
          0,
          Math.round(toNumber(it.unitPrice, match?.unitPrice ?? prod?.selling_price ?? 0) * 100) / 100
        );
        return {
          productId: pid,
          productCode: match?.productCode || prod?.code || '',
          productName: match?.productName || prod?.name || '',
          unit: typeof it.unit === 'string' && it.unit.trim() ? it.unit.trim() : 'u',
          quantity: qty,
          unitPrice,
          totalPrice: Math.round(qty * unitPrice * 100) / 100,
        };
      });

    if (items.length === 0) {
      res.status(400).json({ error: 'At least one return item is required' });
      return;
    }

    const now = new Date().toISOString();
    const returnDate =
      typeof body?.returnDate === 'string' && body.returnDate.trim() ? body.returnDate.trim() : now.slice(0, 10);
    const returnNumber = generateNextReturnNumber(returnType, returnDate);
    const totalAmount = Math.round(items.reduce((s, x) => s + x.totalPrice, 0) * 100) / 100;
    const id = crypto.randomUUID();
    const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO return_slips (
          id, return_number, return_type, return_date, source_document_id, source_document_number,
          customer_id, customer_name, customer_address, customer_phone, items_json, total_amount, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        returnNumber,
        returnType,
        returnDate,
        sourceId,
        sourceDocNumber,
        customerId,
        customerName,
        customerAddress,
        customerPhone,
        JSON.stringify(items),
        totalAmount,
        notes,
        now
      );
      stampAudit('return_slips', id);

      for (const item of items) {
        const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId) as ProductRow | undefined;
        if (prod) {
          const nextQty = prod.quantity + item.quantity;
          db.prepare('UPDATE products SET quantity = ?, updated_at = ? WHERE id = ?').run(nextQty, now, prod.id);
          logProductHistory(
            prod.id,
            'restocked',
            `${returnNumber} (+${item.quantity})`,
            `${sourceDocNumber}${customerName ? ` · ${customerName}` : ''}`,
            item.quantity,
            nextQty,
            now
          );
        }
      }

      if (returnType === 'retour_credit' && creditSlipRow) {
        const updatedSlipItems = safeParseJsonArray<Record<string, unknown>>(creditSlipRow.items_json).map((line) => {
          const retMatch = items.find((i) => i.productId === line.productId);
          if (!retMatch) return line;
          const prevRet = Number(line.returnedQuantity) || 0;
          const maxQty = Number(line.quantity) || 0;
          return {
            ...line,
            returnedQuantity: Math.min(maxQty, prevRet + retMatch.quantity),
          };
        });
        const newReturnedAmount = Math.min(
          Number(creditSlipRow.total_amount) || 0,
          Math.round(((Number(creditSlipRow.returned_amount) || 0) + totalAmount) * 100) / 100
        );
        db.prepare('UPDATE credit_slips SET returned_amount = ?, items_json = ? WHERE id = ?').run(
          newReturnedAmount,
          JSON.stringify(updatedSlipItems),
          creditSlipRow.id
        );
        if (customerId) {
          const retTxId = crypto.randomUUID();
          db.prepare(
            `INSERT INTO customer_credit_transactions (
              id, customer_id, tx_type, amount, tx_date, payment_method, reference, notes, created_at
            ) VALUES (?, ?, 'repayment', ?, ?, 'other', ?, ?, ?)`
          ).run(
            retTxId,
            customerId,
            totalAmount,
            returnDate,
            returnNumber,
            `Retour crédit ${returnNumber} (${sourceDocNumber})`,
            now
          );
          stampAudit('customer_credit_transactions', retTxId);
          db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, customerId);
        }
      }
    });
    tx();

    const created = db.prepare('SELECT * FROM return_slips WHERE id = ?').get(id) as ReturnSlipRow;
    res.status(201).json({
      returnSlip: mapReturnSlipRow(created),
      summary: getInventorySummary(),
    });
  });

  app.delete('/api/return-slips/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM return_slips WHERE id = ?').get(req.params.id) as ReturnSlipRow | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Return slip not found' });
      return;
    }
    db.prepare('DELETE FROM return_slips WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // --- Shipments / Bons d'expédition (EXP) ---
  app.get('/api/shipments', (req: Request, res: Response) => {
    const invoiceId = typeof req.query.invoiceId === 'string' ? req.query.invoiceId.trim() : '';
    const productId = typeof req.query.productId === 'string' ? req.query.productId.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const carrier = typeof req.query.carrier === 'string' ? req.query.carrier.trim() : '';

    const conditions: string[] = [];
    const params: string[] = [];
    if (invoiceId) {
      conditions.push('invoice_id = ?');
      params.push(invoiceId);
    }
    if (status && VALID_SHIPPING_STATUSES.has(status as ShippingStatus)) {
      conditions.push('status = ?');
      params.push(status);
    }
    if (carrier && VALID_SHIPPING_CARRIERS.has(carrier as ShippingCarrier)) {
      conditions.push('carrier = ?');
      params.push(carrier);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(`SELECT * FROM shipments ${whereSql} ORDER BY shipping_date DESC, created_at DESC`)
      .all(...params) as ShipmentRow[];
    let mapped = rows.map(mapShipmentRow);
    if (productId) {
      mapped = mapped.filter((sh) => sh.items.some((item) => item.productId === productId));
    }
    res.json({ shipments: mapped });
  });

  app.post('/api/shipments', (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const now = new Date().toISOString();
    const shippingDate =
      typeof body?.shippingDate === 'string' && body.shippingDate.trim()
        ? body.shippingDate.trim().slice(0, 30)
        : now.slice(0, 10);
    const carrier: ShippingCarrier =
      typeof body?.carrier === 'string' && VALID_SHIPPING_CARRIERS.has(body.carrier as ShippingCarrier)
        ? (body.carrier as ShippingCarrier)
        : 'ctm';
    const carrierName =
      typeof body?.carrierName === 'string' ? body.carrierName.trim().slice(0, 140) : '';
    const trackingNumber =
      typeof body?.trackingNumber === 'string' ? body.trackingNumber.trim().slice(0, 140) : '';
    const status: ShippingStatus =
      typeof body?.status === 'string' && VALID_SHIPPING_STATUSES.has(body.status as ShippingStatus)
        ? (body.status as ShippingStatus)
        : 'preparing';
    const linkType: ShippingLinkType = body?.linkType === 'product' ? 'product' : 'bl';

    let invoiceId = typeof body?.invoiceId === 'string' ? body.invoiceId.trim().slice(0, 120) : '';
    let blNumber = typeof body?.blNumber === 'string' ? body.blNumber.trim().slice(0, 120) : '';
    let customerId = typeof body?.customerId === 'string' ? body.customerId.trim().slice(0, 120) : '';
    let recipientName =
      typeof body?.recipientName === 'string' ? body.recipientName.trim().slice(0, 180) : '';
    let recipientAddress =
      typeof body?.recipientAddress === 'string' ? body.recipientAddress.trim().slice(0, 300) : '';
    let recipientPhone =
      typeof body?.recipientPhone === 'string' ? body.recipientPhone.trim().slice(0, 80) : '';

    let cleanItems: ShipmentItem[] = Array.isArray(body?.items)
      ? body.items
          .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
          .map((it) => ({
            productId: typeof it.productId === 'string' ? it.productId.trim().slice(0, 120) : '',
            productCode: typeof it.productCode === 'string' ? it.productCode.trim().slice(0, 80) : '',
            productName: typeof it.productName === 'string' ? it.productName.trim().slice(0, 200) : '',
            quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
          }))
          .filter((it) => Boolean(it.productId || it.productName))
      : [];

    if (linkType === 'bl' && invoiceId) {
      const inv = db.prepare('SELECT * FROM sales_invoices WHERE id = ?').get(invoiceId) as
        | SalesInvoiceRow
        | undefined;
      if (!inv) {
        res.status(404).json({ error: 'BL not found' });
        return;
      }
      blNumber = blNumber || inv.bl_number || inv.invoice_number;
      customerId = customerId || inv.customer_id || '';
      if (!recipientName) recipientName = inv.customer_name || '';
      if (!recipientPhone) recipientPhone = inv.customer_phone || '';
      if (!recipientAddress) recipientAddress = inv.customer_address || '';
      if (cleanItems.length === 0) {
        const invItems = safeParseJsonArray<Record<string, unknown>>(inv.items_json);
        if (invItems.length > 0) {
          cleanItems = invItems.map((it) => ({
            productId: typeof it.productId === 'string' ? it.productId : '',
            productCode: typeof it.productCode === 'string' ? it.productCode : '',
            productName: typeof it.productName === 'string' ? it.productName : '',
            quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
          }));
        } else if (inv.product_id || inv.product_name) {
          cleanItems = [
            {
              productId: inv.product_id || '',
              productCode: inv.product_code || '',
              productName: inv.product_name || '',
              quantity: Math.max(1, Math.floor(Number(inv.quantity) || 1)),
            },
          ];
        }
      }
    }

    if (!recipientName) {
      res.status(400).json({ error: 'Recipient name is required' });
      return;
    }
    if ((linkType === 'bl' && !invoiceId) || (linkType === 'product' && cleanItems.length === 0)) {
      res.status(400).json({ error: 'A linked BL or at least one product is required' });
      return;
    }

    const shipmentNumber = generateNextShipmentNumber(shippingDate);
    const id = crypto.randomUUID();
    const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 500) : '';
    const includeProductQr = body?.includeProductQr === false ? 0 : 1;

    db.prepare(
      `INSERT INTO shipments (
        id, shipment_number, shipping_date, carrier, carrier_name, tracking_number, status,
        link_type, invoice_id, bl_number, customer_id, recipient_name, recipient_address,
        recipient_phone, items_json, include_product_qr, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      shipmentNumber,
      shippingDate,
      carrier,
      carrierName,
      trackingNumber,
      status,
      linkType,
      invoiceId,
      blNumber,
      customerId,
      recipientName,
      recipientAddress,
      recipientPhone,
      JSON.stringify(cleanItems),
      includeProductQr,
      notes,
      now,
      now
    );
    stampAudit('shipments', id);

    const created = db.prepare('SELECT * FROM shipments WHERE id = ?').get(id) as ShipmentRow;
    res.status(201).json({ shipment: mapShipmentRow(created) });
  });

  const handleUpdateShipment = (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM shipments WHERE id = ?').get(req.params.id) as
      | ShipmentRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Shipment not found' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const now = new Date().toISOString();
    const shippingDate =
      typeof body?.shippingDate === 'string' && body.shippingDate.trim()
        ? body.shippingDate.trim().slice(0, 30)
        : existing.shipping_date;
    const carrier: ShippingCarrier =
      typeof body?.carrier === 'string' && VALID_SHIPPING_CARRIERS.has(body.carrier as ShippingCarrier)
        ? (body.carrier as ShippingCarrier)
        : (existing.carrier as ShippingCarrier);
    const carrierName =
      typeof body?.carrierName === 'string'
        ? body.carrierName.trim().slice(0, 140)
        : existing.carrier_name;
    const trackingNumber =
      typeof body?.trackingNumber === 'string'
        ? body.trackingNumber.trim().slice(0, 140)
        : existing.tracking_number;
    const status: ShippingStatus =
      typeof body?.status === 'string' && VALID_SHIPPING_STATUSES.has(body.status as ShippingStatus)
        ? (body.status as ShippingStatus)
        : (existing.status as ShippingStatus);
    const recipientName =
      typeof body?.recipientName === 'string' && body.recipientName.trim()
        ? body.recipientName.trim().slice(0, 180)
        : existing.recipient_name;
    const recipientAddress =
      typeof body?.recipientAddress === 'string'
        ? body.recipientAddress.trim().slice(0, 300)
        : existing.recipient_address;
    const recipientPhone =
      typeof body?.recipientPhone === 'string'
        ? body.recipientPhone.trim().slice(0, 80)
        : existing.recipient_phone;
    const notes =
      typeof body?.notes === 'string' ? body.notes.trim().slice(0, 500) : existing.notes;
    const includeProductQr =
      typeof body?.includeProductQr === 'boolean'
        ? body.includeProductQr
          ? 1
          : 0
        : existing.include_product_qr === 0
          ? 0
          : 1;
    const itemsJson = Array.isArray(body?.items)
      ? JSON.stringify(
          body.items
            .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
            .map((it) => ({
              productId: typeof it.productId === 'string' ? it.productId.trim().slice(0, 120) : '',
              productCode: typeof it.productCode === 'string' ? it.productCode.trim().slice(0, 80) : '',
              productName: typeof it.productName === 'string' ? it.productName.trim().slice(0, 200) : '',
              quantity: Math.max(1, Math.floor(Number(it.quantity) || 1)),
            }))
        )
      : existing.items_json;

    db.prepare(
      `UPDATE shipments SET
        shipping_date = ?, carrier = ?, carrier_name = ?, tracking_number = ?, status = ?,
        recipient_name = ?, recipient_address = ?, recipient_phone = ?, items_json = ?, include_product_qr = ?, notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      shippingDate,
      carrier,
      carrierName,
      trackingNumber,
      status,
      recipientName,
      recipientAddress,
      recipientPhone,
      itemsJson,
      includeProductQr,
      notes,
      now,
      existing.id
    );
    const updated = db.prepare('SELECT * FROM shipments WHERE id = ?').get(existing.id) as ShipmentRow;
    res.json({ shipment: mapShipmentRow(updated) });
  };

  app.put('/api/shipments/:id', handleUpdateShipment);
  app.patch('/api/shipments/:id', handleUpdateShipment);

  app.delete('/api/shipments/:id', (req: Request, res: Response) => {
    const existing = db.prepare('SELECT * FROM shipments WHERE id = ?').get(req.params.id) as
      | ShipmentRow
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Shipment not found' });
      return;
    }
    db.prepare('DELETE FROM shipments WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  const guideRoot = process.env.APP_ROOT?.trim()
    ? path.resolve(process.env.APP_ROOT.trim())
    : process.cwd();
  const guideDir = path.join(guideRoot, 'docs', 'guide-utilisateur');
  if (fs.existsSync(guideDir)) {
    app.use('/guide-utilisateur', express.static(guideDir));
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const appRoot = process.env.APP_ROOT?.trim()
      ? path.resolve(process.env.APP_ROOT.trim())
      : process.cwd();
    // Serve generated/seeded local images in production builds
    app.use('/src/assets/images', express.static(path.join(appRoot, 'src', 'assets', 'images')));
    const distPath = path.join(appRoot, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
  fs.mkdirSync(BACKUPS_DIR, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(BACKUPS_DIR, 0o700);
  } catch {
    // Ignore chmod error on filesystems without POSIX permissions
  }
  let serverAutoBackupInFlight = false;

  const toLocalDateStr = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  const runServerAutoBackupIfDue = async () => {
    if (serverAutoBackupInFlight) return;
    try {
      const enabledRow = db
        .prepare("SELECT value FROM shop_settings WHERE key = 'auto_backup_enabled'")
        .get() as { value: string } | undefined;
      if (enabledRow?.value === '0') return;

      const timeRow = db
        .prepare("SELECT value FROM shop_settings WHERE key = 'auto_backup_time'")
        .get() as { value: string } | undefined;
      const targetTime = normalizeBackupTime(timeRow?.value);

      const now = new Date();
      const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      if (nowHHMM < targetTime) return;

      const lastRow = db
        .prepare("SELECT value FROM shop_settings WHERE key = 'server_last_auto_backup_at'")
        .get() as { value: string } | undefined;
      const todayKey = toLocalDateStr(now);
      if (lastRow?.value) {
        const lastDate = new Date(lastRow.value);
        if (!Number.isNaN(lastDate.getTime()) && toLocalDateStr(lastDate) === todayKey) {
          return;
        }
      }

      serverAutoBackupInFlight = true;
      const payload = collectFullBackupPayload();
      const zipBytes = await generateBackupZipUint8Array(payload);
      const filename = buildBackupFilename(now, 'sauvegarde-auto');
      fs.writeFileSync(resolveConfinedPath(BACKUPS_DIR, filename), Buffer.from(zipBytes));
      db.prepare(
        "INSERT OR REPLACE INTO shop_settings (key, value) VALUES ('server_last_auto_backup_at', ?)"
      ).run(now.toISOString());

      // Keep only the most recent 14 automatic server archives
      const archiveFiles = fs
        .readdirSync(BACKUPS_DIR)
        .filter((f) => f.endsWith('.zip'))
        .sort();
      while (archiveFiles.length > 14) {
        const oldest = archiveFiles.shift();
        if (oldest) {
          fs.unlinkSync(resolveConfinedPath(BACKUPS_DIR, oldest));
        }
      }
    } catch (err) {
      console.error('Automatic server backup check failed:', err);
    } finally {
      serverAutoBackupInFlight = false;
    }
  };

  setInterval(() => {
    void runServerAutoBackupIfDue();
  }, 60_000);
  setTimeout(() => {
    void runServerAutoBackupIfDue();
  }, 5000);

  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST?.trim() || '0.0.0.0';
  app.listen(port, host, () => {
    console.log(`Gestion Antiquités server listening on ${host}:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
