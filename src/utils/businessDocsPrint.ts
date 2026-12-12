import { formatCurrency, formatNumber, translations } from '../i18n';
import type {
  CashVoucher,
  CreditSlip,
  ExitSlip,
  Language,
  Product,
  ReturnSlip,
  Shipment,
  ShippingCarrier,
  ShippingStatus,
  ShopSettings,
} from '../types';
import {
  buildCompanyFooterLines,
  executeReportOutput,
  renderSpecToPdfBlob,
  tryPrintHtmlDocument,
  type PrintableReportSpec,
} from './printReports';
import { saveOrShareBlob } from './download';
import { buildProductQrUrl, generateQrDataUrl } from './qr';

function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function storeTitle(settings: Partial<ShopSettings> | undefined, lang: Language): string {
  return (settings?.storeName || '').trim() || (lang === 'ar' ? 'إدارة التحف' : 'Gestion Antiquités');
}

function paymentMethodLabel(method: string, lang: Language): string {
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  switch (method) {
    case 'cash':
      return isAr ? 'نقداً' : isEn ? 'Cash' : isEs ? 'Efectivo' : 'Espèces';
    case 'wafacash':
      return isAr ? 'وفاكاش (Wafacash)' : 'Wafacash';
    case 'cashplus':
      return isAr ? 'كاش بلوس (Cashplus)' : 'Cashplus';
    case 'chaabicash':
      return isAr ? 'شعبي كاش (Chaabicash)' : 'Chaabicash';
    case 'baridcash':
      return isAr ? 'بريد كاش (Baridcash)' : 'Baridcash';
    case 'damancash':
      return isAr ? 'ضمان كاش (Damancash)' : 'Damancash';
    case 'check':
      return isAr ? 'شيك' : isEn ? 'Check' : isEs ? 'Cheque' : 'Chèque';
    case 'bill_of_exchange':
      return isAr ? 'كمبيالة' : isEn ? 'Bill of exchange' : isEs ? 'Letra de cambio' : 'Lettre de change';
    case 'card':
      return isAr ? 'بطاقة بنكية' : isEn ? 'Bank card' : isEs ? 'Tarjeta bancaria' : 'Carte bancaire';
    case 'transfer':
      return isAr ? 'تحويل بنكي' : isEn ? 'Bank transfer' : isEs ? 'Transferencia bancaria' : 'Virement';
    case 'credit':
      return isAr ? 'آجل' : isEn ? 'Credit' : isEs ? 'Crédito' : 'Crédit';
    default:
      return isAr ? 'أخرى' : isEn ? 'Other' : isEs ? 'Otro' : 'Autre';
  }
}

export function expenseCategoryLabel(cat: string, lang: Language): string {
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  switch (cat) {
    case 'electricity':
      return isAr ? 'فاتورة الكهرباء' : isEn ? 'Electricity bill' : isEs ? 'Factura de electricidad' : "Facture d'électricité";
    case 'phone':
      return isAr ? 'فاتورة الهاتف' : isEn ? 'Phone bill' : isEs ? 'Factura de teléfono' : 'Facture de téléphone';
    case 'supplier':
      return isAr ? 'فاتورة المورد' : isEn ? 'Supplier invoice' : isEs ? 'Factura de proveedor' : 'Facture fournisseur';
    case 'rent':
      return isAr ? 'فاتورة الكراء' : isEn ? 'Rent bill' : isEs ? 'Factura de alquiler' : 'Facture de loyer';
    case 'transport':
      return isAr ? 'النقل' : isEn ? 'Transport' : isEs ? 'Transporte' : 'Transports';
    case 'return':
    case 'retour':
      return isAr ? 'إرجاع' : isEn ? 'RETURN' : isEs ? 'DEVOLUCIÓN' : 'RETOUR';
    default:
      return isAr ? 'أخرى' : isEn ? 'Other' : isEs ? 'Otro' : 'Autre';
  }
}

function renderCustomHtmlShell(params: {
  title: string;
  lang: Language;
  bodyHtml: string;
}): string {
  const isAr = params.lang === 'ar';
  return `<!doctype html>
  <html dir="${isAr ? 'rtl' : 'ltr'}" lang="${params.lang}">
    <head>
      <meta charset="utf-8" />
      <title>${escapeHtml(params.title)}</title>
      <style>
        @page { size: A4 portrait; margin: 12mm; }
        * { box-sizing: border-box; }
        body {
          margin: 0; padding: 0; background: #fff; color: #0B1F16;
          font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
          font-size: 11px; line-height: 1.45;
        }
        .header {
          display: flex; justify-content: space-between; align-items: flex-start;
          border-bottom: 2px solid #115E3B; padding-bottom: 10px; margin-bottom: 12px;
        }
        .store { font-size: 12px; font-weight: 700; color: #115E3B; text-transform: uppercase; letter-spacing: .04em; }
        .doc-title { font-size: 19px; font-weight: 800; color: #0B1F16; margin: 2px 0 0; }
        .doc-sub { font-size: 12px; font-weight: 600; color: #335947; margin-top: 2px; }
        .meta-grid {
          display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 18px;
          padding: 9px 12px; background: #F7FAF8; border: 1px solid #DCE7E0;
          border-radius: 8px; margin-bottom: 12px;
        }
        .meta-label { font-weight: 700; color: #335947; }
        .meta-val { color: #0B1F16; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-variant-numeric: tabular-nums; }
        th {
          background: #115E3B; color: #fff; font-weight: 700; font-size: 10px;
          padding: 7px 6px; border: 1px solid #115E3B;
        }
        td { padding: 6px; border: 1px solid #DCE7E0; font-size: 10.5px; vertical-align: top; }
        tbody tr:nth-child(even) td { background: #F7FAF8; }
        tfoot td { background: #ECF7F1; font-weight: 800; color: #0B1F16; border-top: 2px solid #115E3B; }
        .totals-box {
          margin-top: 8px; display: flex; justify-content: flex-end;
        }
        .totals-inner {
          min-width: 280px; border: 1px solid #115E3B; border-radius: 6px; overflow: hidden;
        }
        .totals-row {
          display: flex; justify-content: space-between; gap: 16px;
          padding: 5px 10px; border-bottom: 1px solid #DCE7E0; font-variant-numeric: tabular-nums;
        }
        .totals-row:last-child { border-bottom: 0; background: #ECF7F1; font-weight: 800; font-size: 12px; color: #115E3B; }
        .signature-box {
          margin-top: 30mm; display: flex; justify-content: flex-end;
        }
        .signature-card {
          width: 230px; min-height: 76px; border: 1px dashed #6B8A79; border-radius: 8px;
          padding: 8px 10px; text-align: center; font-weight: 700; color: #335947; font-size: 10px;
        }
        .two-cols {
          display: grid; grid-template-columns: 1fr 1fr; gap: 14px; align-items: start;
        }
        .panel-title {
          font-size: 12.5px; font-weight: 800; color: #115E3B; margin: 0 0 6px;
          padding-bottom: 4px; border-bottom: 1.5px solid #115E3B; text-transform: uppercase;
        }
        .sub-title {
          font-size: 11px; font-weight: 700; color: #335947; margin: 12px 0 5px;
        }
        .company-footer {
          margin-top: 16px; padding-top: 8px; border-top: 1px solid #DCE7E0;
          text-align: center; color: #335947; font-size: 9.5px; line-height: 1.55;
        }
        .company-footer-first { font-weight: 700; color: #0B1F16; font-size: 10px; }
      </style>
    </head>
    <body>
      ${params.bodyHtml}
    </body>
  </html>`;
}

function renderCompanyFooterHtml(lines: string[]): string {
  if (!lines.length) return '';
  return `<div class="company-footer">${lines
    .map((line, i) => `<div class="${i === 0 ? 'company-footer-first' : ''}">${escapeHtml(line)}</div>`)
    .join('')}</div>`;
}

function buildAuditMetaPairs(
  doc: { createdByUserName?: string; branchName?: string },
  lang: Language
): Array<{ label: string; value: string }> {
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const pairs: Array<{ label: string; value: string }> = [];
  if (doc.createdByUserName) {
    pairs.push({
      label: isAr ? 'المستخدم' : isEn ? 'Operator' : isEs ? 'Operador' : 'Opérateur',
      value: doc.createdByUserName,
    });
  }
  if (doc.branchName) {
    pairs.push({
      label: isAr ? 'الفرع' : isEn ? 'Branch' : isEs ? 'Sucursal' : 'Succursale',
      value: doc.branchName,
    });
  }
  return pairs;
}


// 3. BON DE SORTIE (BS)
export async function printExitSlipDocument(
  bs: ExitSlip,
  settings: Partial<ShopSettings> | undefined,
  lang: Language
): Promise<'printed' | 'pdf_exported' | 'pdf_fallback'> {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const sName = storeTitle(settings, lang);
  const items = bs.items || [];
  const totalQty = items.reduce((s, i) => s + (Number(i.quantity) || 0), 0);
  const clientWarehouseDisplay =
    (bs.clientLabel || bs.targetWarehouseName || '')
      .replace(/^CLIENT\s*:\s*Entrepôts?\s*:?\s*/i, '')
      .trim() ||
    bs.targetWarehouseName ||
    '—';
  const docHeading = isEn ? `EXIT SLIP ${bs.bsNumber}` : isEs ? `ALBARÁN DE SALIDA ${bs.bsNumber}` : `BON DE SORTIE ${bs.bsNumber}`;
  const spec: PrintableReportSpec = {
    title: docHeading,
    subtitle: '',
    storeName: sName,
    generatedDate: bs.exitDate,
    metaPairs: [
      { label: isEn ? 'Purchase order No.' : isEs ? 'N.º de orden de compra' : 'N° de bon de commande', value: bs.bcNumber || '—' },
      { label: isEn ? 'Source warehouse' : isEs ? 'Almacén de origen' : 'Entrepôt source', value: bs.sourceWarehouseName || '—' },
      { label: isEn ? 'CUSTOMER : Warehouses' : isEs ? 'CLIENTE : Almacenes' : 'CLIENT : Entrepôts', value: clientWarehouseDisplay },
      ...buildAuditMetaPairs(bs, lang),
    ],
    kpis: [],
    tables: [
      {
        columns: [
          { label: isEs ? 'Código' : 'Code', widthWeight: 1.2 },
          { label: isEn ? 'Description' : isEs ? 'Descripción' : 'Désignation', widthWeight: 2.6 },
          { label: isEn ? 'Unit' : isEs ? 'Unidad' : 'Unité', align: 'center', widthWeight: 0.8 },
          { label: isEn ? 'Quantity' : isEs ? 'Cantidad' : 'Quantité', align: 'right', widthWeight: 1.0 },
        ],
        rows: items.map((item) => [
          item.productCode || '—',
          item.productName,
          item.unit || 'U',
          formatNumber(item.quantity, lang),
        ]),
        totalsRow: [
          'TOTAL',
          `${items.length} ${isEn ? 'item(s)' : isEs ? 'artículo(s)' : 'article(s)'}`,
          '',
          formatNumber(totalQty, lang),
        ],
      },
    ],
    companyFooterLines: buildCompanyFooterLines(settings, sName, lang),
    footerNote: docHeading,
  };
  return executeReportOutput({
    mode: 'print',
    spec,
    filename: `${bs.bsNumber}.pdf`,
    lang,
  });
}

// 4. BON DE CAISSE (BCSS)
export async function printCashVoucherDocument(
  bcss: CashVoucher,
  settings: Partial<ShopSettings> | undefined,
  currency: string,
  lang: Language
): Promise<'printed' | 'pdf_exported' | 'pdf_fallback'> {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const sName = storeTitle(settings, lang);
  const items =
    bcss.items && bcss.items.length > 0
      ? bcss.items
      : [
          {
            quantity: 1,
            designation: bcss.notes || expenseCategoryLabel(bcss.category, lang),
            amount: bcss.totalAmount,
            total: bcss.totalAmount,
          },
        ];

  const docHeading = isEn ? `CASH VOUCHER ${bcss.bcssNumber}` : isEs ? `VALE DE CAJA ${bcss.bcssNumber}` : `BON DE CAISSE ${bcss.bcssNumber}`;
  const spec: PrintableReportSpec = {
    title: docHeading,
    subtitle: bcss.voucherDate,
    storeName: sName,
    generatedDate: '',
    metaPairs: [
      { label: isEn ? 'Cash voucher No.' : isEs ? 'N.º de vale de caja' : 'N° de bon de caisse', value: bcss.bcssNumber },
      {
        label: isEn ? 'Operation' : isEs ? 'Operación' : 'Opération',
        value:
          bcss.direction === 'in'
            ? isEn
              ? 'Cash receipt'
              : isEs
                ? 'Cobro de caja'
                : 'Recette caisse'
            : isEn
              ? 'Cash disbursement'
              : isEs
                ? 'Salida de caja'
                : 'Sortie de caisse',
      },
      { label: isEn ? 'Category' : isEs ? 'Categoría' : 'Catégorie', value: expenseCategoryLabel(bcss.category, lang) },
      ...(bcss.notes
        ? [{ label: isEn ? 'Reason / Counterparty' : isEs ? 'Motivo / Contrapartida' : 'Motif / Contrepartie', value: bcss.notes }]
        : []),
      ...buildAuditMetaPairs(bcss, lang),
    ],
    kpis: [{ label: 'TOTAL', value: formatCurrency(bcss.totalAmount, currency, lang) }],
    tables: [
      {
        columns: [
          { label: isEn ? 'QTY' : isEs ? 'CANT' : 'QNT', align: 'right', widthWeight: 0.8 },
          { label: isEn ? 'DESCRIPTION' : isEs ? 'DESCRIPCIÓN' : 'DESIGNATION', widthWeight: 2.8 },
          { label: isEn ? 'AMOUNT' : isEs ? 'IMPORTE' : 'MONTANT', align: 'right', widthWeight: 1.2 },
          { label: 'TOTAL', align: 'right', widthWeight: 1.3 },
        ],
        rows: items.map((line) => [
          formatNumber(line.quantity, lang),
          line.designation,
          formatCurrency(line.amount, currency, lang),
          formatCurrency(line.total, currency, lang),
        ]),
        totalsRow: [
          formatNumber(items.reduce((s, l) => s + (Number(l.quantity) || 0), 0), lang),
          'TOTAL',
          '',
          formatCurrency(bcss.totalAmount, currency, lang),
        ],
      },
    ],
    companyFooterLines: buildCompanyFooterLines(settings, sName, lang),
    footerNote: docHeading,
  };
  return executeReportOutput({
    mode: 'print',
    spec,
    filename: `${bcss.bcssNumber}.pdf`,
    lang,
  });
}

// 5. LE BILAN JOURNALIER DE LA CAISSE (2 parties : Les dépenses à gauche | LES Ventes + Mode de paiement à droite)
export interface DailyCashBalanceReportData {
  dateLabel: string;
  expensesRows: Array<{ qnt: number; designation: string; total: number }>;
  expensesTotal: number;
  salesRows: Array<{ qnt: number; designation: string; total: number }>;
  salesTotal: number;
  paymentRows: Array<{ qnt: number; designation: string; total: number }>;
  paymentTotal: number;
}

export async function printDailyCashBalanceDocument(
  data: DailyCashBalanceReportData,
  settings: Partial<ShopSettings> | undefined,
  currency: string,
  lang: Language
): Promise<'printed' | 'pdf_exported' | 'pdf_fallback'> {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const sName = storeTitle(settings, lang);
  const footerLines = buildCompanyFooterLines(settings, sName, lang);
  const docTitleLabel = isEn
    ? 'Daily Cash Register Balance'
    : isEs
      ? 'Balance diario de caja'
      : 'le bilan journalier de la caisse';
  const expensesHeading = isEn ? 'Expenses' : isEs ? 'Gastos' : 'Les dépenses';
  const salesHeading = isEn ? 'Sales' : isEs ? 'Ventas' : 'LES Ventes';
  const paymentHeading = isEn ? 'Payment method' : isEs ? 'Método de pago' : 'Mode de paiement';
  const qntCol = isEn ? 'QTY' : isEs ? 'CANT' : 'QNT';
  const descCol = isEn ? 'DESCRIPTION' : isEs ? 'DESCRIPCIÓN' : 'DESIGNATION';
  const title = `${docTitleLabel} — ${data.dateLabel}`;

  const mapRows = (rows: Array<{ qnt: number; designation: string; total: number }>) =>
    rows.length > 0
      ? rows
          .map(
            (r) => `
          <tr>
            <td style="text-align:right">${escapeHtml(formatNumber(r.qnt, lang))}</td>
            <td>${escapeHtml(r.designation)}</td>
            <td style="text-align:right">${escapeHtml(formatCurrency(r.total, currency, lang))}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="3" style="text-align:center;color:#6B8A79">—</td></tr>`;

  const bodyHtml = `
    <div class="header">
      <div>
        <div class="store">${escapeHtml(sName)}</div>
        <h1 class="doc-title">${escapeHtml(docTitleLabel)}</h1>
        <div class="doc-sub">Date : ${escapeHtml(data.dateLabel)}</div>
      </div>
    </div>
    <div class="two-cols">
      <div>
        <h2 class="panel-title">${escapeHtml(expensesHeading)}</h2>
        <table>
          <thead>
            <tr>
              <th style="text-align:right;width:54px">${qntCol}</th>
              <th>${descCol}</th>
              <th style="text-align:right;width:110px">TOTAL</th>
            </tr>
          </thead>
          <tbody>${mapRows(data.expensesRows)}</tbody>
          <tfoot>
            <tr>
              <td style="text-align:right">${escapeHtml(formatNumber(data.expensesRows.reduce((s, r) => s + r.qnt, 0), lang))}</td>
              <td>TOTAL</td>
              <td style="text-align:right">${escapeHtml(formatCurrency(data.expensesTotal, currency, lang))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <div>
        <h2 class="panel-title">${escapeHtml(salesHeading)}</h2>
        <table>
          <thead>
            <tr>
              <th style="text-align:right;width:54px">${qntCol}</th>
              <th>${descCol}</th>
              <th style="text-align:right;width:110px">TOTAL</th>
            </tr>
          </thead>
          <tbody>${mapRows(data.salesRows)}</tbody>
          <tfoot>
            <tr>
              <td style="text-align:right">${escapeHtml(formatNumber(data.salesRows.reduce((s, r) => s + r.qnt, 0), lang))}</td>
              <td>TOTAL</td>
              <td style="text-align:right">${escapeHtml(formatCurrency(data.salesTotal, currency, lang))}</td>
            </tr>
          </tfoot>
        </table>
        <div class="sub-title">${escapeHtml(paymentHeading)}</div>
        <table>
          <thead>
            <tr>
              <th style="text-align:right;width:54px">${qntCol}</th>
              <th>${descCol}</th>
              <th style="text-align:right;width:110px">TOTAL</th>
            </tr>
          </thead>
          <tbody>${mapRows(data.paymentRows)}</tbody>
          <tfoot>
            <tr>
              <td style="text-align:right">${escapeHtml(formatNumber(data.paymentRows.reduce((s, r) => s + r.qnt, 0), lang))}</td>
              <td>TOTAL</td>
              <td style="text-align:right">${escapeHtml(formatCurrency(data.paymentTotal, currency, lang))}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
    ${renderCompanyFooterHtml(footerLines)}
  `;

  const html = renderCustomHtmlShell({ title, lang, bodyHtml });
  const printed = await tryPrintHtmlDocument(html);
  if (printed) return 'printed';

  const spec: PrintableReportSpec = {
    title: docTitleLabel,
    subtitle: data.dateLabel,
    storeName: sName,
    generatedDate: data.dateLabel,
    kpis: [
      { label: salesHeading, value: formatCurrency(data.salesTotal, currency, lang) },
      { label: expensesHeading, value: formatCurrency(data.expensesTotal, currency, lang) },
      {
        label: isEn ? 'Net balance' : isEs ? 'Saldo neto' : 'Solde net',
        value: formatCurrency(data.salesTotal - data.expensesTotal, currency, lang),
      },
    ],
    tables: [
      {
        heading: salesHeading,
        columns: [
          { label: qntCol, align: 'right', widthWeight: 0.7 },
          { label: descCol, widthWeight: 2.3 },
          { label: 'TOTAL', align: 'right', widthWeight: 1.2 },
        ],
        rows: data.salesRows.map((r) => [
          formatNumber(r.qnt, lang),
          r.designation,
          formatCurrency(r.total, currency, lang),
        ]),
        totalsRow: [
          formatNumber(data.salesRows.reduce((s, r) => s + r.qnt, 0), lang),
          'TOTAL',
          formatCurrency(data.salesTotal, currency, lang),
        ],
      },
      {
        heading: paymentHeading,
        columns: [
          { label: qntCol, align: 'right', widthWeight: 0.7 },
          { label: descCol, widthWeight: 2.3 },
          { label: 'TOTAL', align: 'right', widthWeight: 1.2 },
        ],
        rows: data.paymentRows.map((r) => [
          formatNumber(r.qnt, lang),
          r.designation,
          formatCurrency(r.total, currency, lang),
        ]),
        totalsRow: [
          formatNumber(data.paymentRows.reduce((s, r) => s + r.qnt, 0), lang),
          'TOTAL',
          formatCurrency(data.paymentTotal, currency, lang),
        ],
      },
      {
        heading: expensesHeading,
        columns: [
          { label: qntCol, align: 'right', widthWeight: 0.7 },
          { label: descCol, widthWeight: 2.3 },
          { label: 'TOTAL', align: 'right', widthWeight: 1.2 },
        ],
        rows: data.expensesRows.map((r) => [
          formatNumber(r.qnt, lang),
          r.designation,
          formatCurrency(r.total, currency, lang),
        ]),
        totalsRow: [
          formatNumber(data.expensesRows.reduce((s, r) => s + r.qnt, 0), lang),
          'TOTAL',
          formatCurrency(data.expensesTotal, currency, lang),
        ],
      },
    ],
    companyFooterLines: footerLines,
    footerNote: title,
  };
  const blob = await renderSpecToPdfBlob(spec, lang);
  await saveOrShareBlob(blob, `bilan-caisse-${data.dateLabel.replace(/[^0-9a-zA-Z_-]+/g, '_')}.pdf`, title);
  return 'pdf_fallback';
}

// 6. BON DE CRÉDIT (BCRT)
export async function printCreditSlipDocument(
  slip: CreditSlip,
  settings: Partial<ShopSettings> | undefined,
  currency: string,
  lang: Language
): Promise<'printed' | 'pdf_exported' | 'pdf_fallback'> {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const sName = storeTitle(settings, lang);
  const net = Math.max(0, (Number(slip.totalAmount) || 0) - (Number(slip.returnedAmount) || 0));
  const docHeading = isEn ? `CREDIT SLIP ${slip.bcrtNumber}` : isEs ? `VALE DE CRÉDITO ${slip.bcrtNumber}` : `BON DE CRÉDIT ${slip.bcrtNumber}`;
  const spec: PrintableReportSpec = {
    title: docHeading,
    subtitle: slip.slipDate,
    storeName: sName,
    generatedDate: slip.slipDate,
    metaPairs: [
      { label: isEs ? 'Fecha' : 'Date', value: slip.slipDate },
      { label: isEn ? 'Credit slip No.' : isEs ? 'N.º de vale de CRÉDITO' : 'N° de bon CREDIT', value: slip.bcrtNumber },
      {
        label: isEn ? 'Order No. (customer)' : isEs ? 'N.º de PEDIDO (cliente)' : 'N° de bon COMMANDE (client)',
        value: slip.clientOrderNumber || '—',
      },
      { label: isEn ? 'Customer' : isEs ? 'Cliente' : 'Client', value: slip.customerName },
      ...(slip.customerAddress
        ? [{ label: isEn ? 'Address' : isEs ? 'Dirección' : 'Adresse', value: slip.customerAddress }]
        : []),
      ...(slip.customerPhone
        ? [{ label: isEn ? 'Phone' : isEs ? 'Teléfono' : 'Téléphone', value: slip.customerPhone }]
        : []),
      ...buildAuditMetaPairs(slip, lang),
    ],
    kpis: [
      { label: 'Total BCRT', value: formatCurrency(slip.totalAmount, currency, lang) },
      ...(slip.returnedAmount > 0
        ? [
            {
              label: isEn ? 'Credit return' : isEs ? 'Devolución de crédito' : 'Retour crédit',
              value: formatCurrency(-slip.returnedAmount, currency, lang),
            },
            { label: isEn ? 'Net payable' : isEs ? 'Neto a pagar' : 'Net à payer', value: formatCurrency(net, currency, lang) },
          ]
        : []),
    ],
    tables: [
      {
        columns: [
          { label: isEn ? 'Description' : isEs ? 'Descripción' : 'Désignation', widthWeight: 2.5 },
          { label: isEn ? 'Unit' : isEs ? 'Unidad' : 'Unité', align: 'center', widthWeight: 0.7 },
          { label: isEn ? 'Quantity' : isEs ? 'Cantidad' : 'Quantité', align: 'right', widthWeight: 0.8 },
          { label: isEn ? 'Unit price' : isEs ? 'Precio unitario' : 'Prix unitaire', align: 'right', widthWeight: 1.2 },
          { label: isEn ? 'Total price' : isEs ? 'Precio total' : 'Prix total', align: 'right', widthWeight: 1.3 },
        ],
        rows: (slip.items || []).map((item) => [
          item.productCode ? `${item.productCode} · ${item.productName}` : item.productName,
          item.unit || 'U',
          formatNumber(item.quantity, lang),
          formatCurrency(item.unitPrice, currency, lang),
          formatCurrency(item.totalPrice, currency, lang),
        ]),
        totalsRow: [
          'TOTAL',
          '',
          formatNumber((slip.items || []).reduce((s, i) => s + (Number(i.quantity) || 0), 0), lang),
          '',
          formatCurrency(slip.totalAmount, currency, lang),
        ],
      },
    ],
    companyFooterLines: buildCompanyFooterLines(settings, sName, lang),
    footerNote: docHeading,
  };
  return executeReportOutput({
    mode: 'print',
    spec,
    filename: `${slip.bcrtNumber}.pdf`,
    lang,
  });
}

// RETOUR (BR) / RETOUR CREDIT (BRC)
export async function printReturnSlipDocument(
  ret: ReturnSlip,
  settings: Partial<ShopSettings> | undefined,
  currency: string,
  lang: Language,
  warehouseName?: string
): Promise<'printed' | 'pdf_exported' | 'pdf_fallback'> {
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const sName = storeTitle(settings, lang);
  const isCreditReturn = ret.returnType === 'retour_credit';
  const titleLabel = isEn
    ? isCreditReturn
      ? 'CREDIT RETURN'
      : 'RETURN'
    : isEs
      ? isCreditReturn
        ? 'DEVOLUCIÓN A CRÉDITO'
        : 'DEVOLUCIÓN'
      : isCreditReturn
        ? 'RETOUR CREDIT'
        : 'RETOUR';
  const numLabel = isEn
    ? isCreditReturn
      ? 'Credit return No.'
      : 'Return No.'
    : isEs
      ? isCreditReturn
        ? 'N.º devolución crédito'
        : 'N.º devolución'
      : isCreditReturn
        ? 'N° retour crédit'
        : 'N° retour';
  const srcLabel = isEn
    ? isCreditReturn
      ? 'BCRT No.'
      : 'BL No.'
    : isEs
      ? isCreditReturn
        ? 'N.º BCRT'
        : 'N.º BL'
      : isCreditReturn
        ? 'N° BCRT'
        : 'N° BL';
  const totalQty = (ret.items || []).reduce((s, i) => s + (Number(i.quantity) || 0), 0);

  const spec: PrintableReportSpec = {
    title: `${titleLabel} — ${ret.returnNumber}`,
    subtitle: ret.returnDate,
    storeName: sName,
    generatedDate: ret.returnDate,
    metaPairs: [
      { label: isEs ? 'Fecha' : 'Date', value: ret.returnDate },
      { label: numLabel, value: ret.returnNumber },
      { label: srcLabel, value: ret.sourceDocumentNumber || '—' },
      {
        label: isEn ? 'Customer' : isEs ? 'Cliente' : 'Client',
        value: ret.customerName
          ? `${ret.customerName}${ret.customerPhone ? ` (${ret.customerPhone})` : ''}`
          : isEn
            ? 'Walk-in customer'
            : isEs
              ? 'Cliente de paso'
              : 'Client de passage',
      },
      ...(ret.customerAddress
        ? [{ label: isEn ? 'Address' : isEs ? 'Dirección' : 'Adresse', value: ret.customerAddress }]
        : []),
      ...(warehouseName ? [{ label: isEn ? 'Warehouse' : isEs ? 'Almacén' : 'Entrepôt', value: warehouseName }] : []),
      ...(ret.notes ? [{ label: isEs ? 'Notas' : 'Notes', value: ret.notes }] : []),
      ...buildAuditMetaPairs(ret, lang),
    ],
    kpis: [
      { label: isEn ? 'Items' : isEs ? 'Artículos' : 'Articles', value: formatNumber((ret.items || []).length, lang) },
      { label: isEn ? 'Quantity' : isEs ? 'Cantidad' : 'Quantité', value: formatNumber(totalQty, lang) },
    ],
    tables: [
      {
        columns: [
          { label: isEs ? 'Código' : 'Code', widthWeight: 1.0 },
          { label: isEn ? 'Item' : isEs ? 'Artículo' : 'Article', widthWeight: 2.3 },
          { label: isEn ? 'Qty' : isEs ? 'Cant.' : 'Qté', align: 'right', widthWeight: 0.7 },
          { label: isEn ? 'Unit Price' : 'P.U.', align: 'right', widthWeight: 1.2 },
          { label: 'Total', align: 'right', widthWeight: 1.3 },
        ],
        rows: (ret.items || []).map((item) => [
          item.productCode || '—',
          item.productName,
          formatNumber(item.quantity, lang),
          formatCurrency(item.unitPrice, currency, lang),
          formatCurrency(item.totalPrice, currency, lang),
        ]),
        totalsRow: [
          'TOTAL',
          `${(ret.items || []).length} ${isEn ? 'item(s)' : isEs ? 'artículo(s)' : 'article(s)'}`,
          formatNumber(totalQty, lang),
          '',
          formatCurrency(ret.totalAmount, currency, lang),
        ],
      },
    ],
    paymentSummaryLines: [`TOTAL ${titleLabel} = ${formatCurrency(ret.totalAmount, currency, lang)}`],
    companyFooterLines: buildCompanyFooterLines(settings, sName, lang),
    footerNote: `${titleLabel} ${ret.returnNumber}`,
  };
  return executeReportOutput({
    mode: 'print',
    spec,
    filename: `${ret.returnNumber}.pdf`,
    lang,
  });
}

export function getShippingCarrierLabel(
  carrier: ShippingCarrier | string,
  lang: Language
): string {
  const t = translations[lang];
  switch (carrier) {
    case 'ctm':
      return t.shipmentsCarrierCtm;
    case 'cashplus':
      return t.shipmentsCarrierCashplus;
    case 'chaabicash':
      return t.shipmentsCarrierChaabicash;
    case 'wafacash':
      return t.shipmentsCarrierWafacash;
    case 'amana':
      return t.shipmentsCarrierAmana;
    case 'wafacash_amana':
      return t.shipmentsCarrierWafacashAmana;
    case 'public_transport':
      return t.shipmentsCarrierPublicTransport;
    case 'transport_company':
      return t.shipmentsCarrierTransportCompany;
    default:
      return t.shipmentsCarrierOther;
  }
}

export function getShippingStatusLabel(
  status: ShippingStatus | string,
  lang: Language
): string {
  const t = translations[lang];
  if (status === 'shipped') return t.shipmentsStatusShipped;
  if (status === 'delivered') return t.shipmentsStatusDelivered;
  return t.shipmentsStatusPreparing;
}

export async function printShipmentDocument(
  shipment: Shipment,
  settings: Partial<ShopSettings> | undefined,
  lang: Language,
  mode: 'print' | 'pdf' = 'print',
  options?: { products?: Product[]; includeProductQr?: boolean }
): Promise<'printed' | 'pdf_exported' | 'pdf_fallback'> {
  const t = translations[lang];
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const sName = storeTitle(settings, lang);
  const baseCarrier = getShippingCarrierLabel(shipment.carrier, lang);
  const customAgency = (shipment.carrierName || '').trim();
  const carrierText =
    customAgency && customAgency.toLowerCase() !== baseCarrier.toLowerCase()
      ? `${baseCarrier} — ${customAgency}`
      : baseCarrier;
  const statusText = getShippingStatusLabel(shipment.status, lang);
  const items = shipment.items || [];
  const totalQty = items.reduce(
    (sum, it) => sum + Math.max(1, Number(it.quantity) || 1),
    0
  );
  const articleWord = isAr
    ? t.articlesUnit
    : isEn
      ? totalQty <= 1
        ? 'item'
        : 'items'
      : isEs
        ? totalQty <= 1
          ? 'artículo'
          : 'artículos'
        : totalQty <= 1
          ? 'article'
          : 'articles';
  const tableTotalWord = isAr
    ? t.articlesUnit
    : isEn
      ? items.length <= 1
        ? 'item'
        : 'items'
      : isEs
        ? items.length <= 1
          ? 'artículo'
          : 'artículos'
        : items.length <= 1
          ? 'article'
          : 'articles';

  const shouldIncludeQr = options?.includeProductQr ?? Boolean(shipment.includeProductQr);
  let qrCodes: Array<{ code: string; name: string; dataUrl: string }> | undefined;
  if (shouldIncludeQr && items.length > 0) {
    const productById = new Map((options?.products || []).map((p) => [p.id, p]));
    const productByCode = new Map(
      (options?.products || []).map((p) => [p.code.trim().toLowerCase(), p])
    );
    const seenKeys = new Set<string>();
    const generated: Array<{ code: string; name: string; dataUrl: string }> = [];
    for (const item of items) {
      const code = (item.productCode || '').trim();
      const dedupeKey = item.productId || code || item.productName;
      if (!dedupeKey || seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const matched =
        (item.productId ? productById.get(item.productId) : undefined) ||
        (code ? productByCode.get(code.toLowerCase()) : undefined);
      const targetProd = matched || {
        id: item.productId || code || shipment.id,
        code: code || shipment.shipmentNumber,
        name: item.productName || code || shipment.shipmentNumber,
        qrToken: code ? `GA-QR-${code}` : undefined,
      };

      try {
        const qrUrl = buildProductQrUrl(targetProd, {
          storeName: settings?.storeName,
          whatsappPhone: settings?.whatsappPhone,
          publicAppUrl: settings?.publicAppUrl,
        });
        const dataUrl = await generateQrDataUrl(qrUrl, 220);
        generated.push({
          code: targetProd.code || code || '—',
          name: item.productName || targetProd.name || '',
          dataUrl,
        });
      } catch {
        // skip QR entry if generation fails for malformed data
      }
    }
    if (generated.length > 0) {
      qrCodes = generated;
    }
  }

  const spec: PrintableReportSpec = {
    title: `${t.shipmentsDocTitle} — ${shipment.shipmentNumber}`,
    subtitle: `${carrierText}${shipment.trackingNumber ? ` · ${t.shipmentsTrackingShort}: ${shipment.trackingNumber}` : ''}`,
    storeName: sName,
    generatedDate: shipment.shippingDate,
    metaPairs: [
      { label: t.shipmentsDateLabel, value: shipment.shippingDate },
      { label: isAr ? 'رقم الإرسالية' : isEn ? 'Shipment No.' : isEs ? 'N.º Envío' : 'N° Expédition', value: shipment.shipmentNumber },
      { label: t.shipmentsCarrierLabel, value: carrierText },
      { label: t.shipmentsTrackingShort, value: shipment.trackingNumber || '—' },
      { label: t.shipmentsStatusLabel, value: statusText },
      {
        label: t.shipmentsLinkTypeLabel,
        value:
          shipment.linkType === 'bl' && shipment.blNumber
            ? `BL ${shipment.blNumber}`
            : t.shipmentsLinkProducts,
      },
      { label: t.shipmentsRecipientNameLabel, value: shipment.recipientName || '—' },
      { label: t.shipmentsRecipientPhoneLabel, value: shipment.recipientPhone || '—' },
      { label: t.shipmentsRecipientAddressLabel, value: shipment.recipientAddress || '—' },
      ...(shipment.notes ? [{ label: t.shipmentsNotesLabel, value: shipment.notes }] : []),
      ...buildAuditMetaPairs(shipment, lang),
    ],
    kpis: [
      { label: t.shipmentsStatusLabel, value: statusText },
      { label: t.shipmentsTrackingShort, value: shipment.trackingNumber || '—' },
      {
        label: t.shipmentsLinkedItemsTitle,
        value: `${formatNumber(totalQty, lang)} ${articleWord}`,
      },
    ],
    tables: [
      {
        heading: t.shipmentsLinkedItemsTitle,
        columns: [
          { label: isAr ? 'الرمز' : isEs ? 'Código' : 'Code', widthWeight: 1.1 },
          {
            label: isAr ? 'المنتج / البضاعة' : isEn ? 'Item / Goods' : isEs ? 'Artículo / Mercancía' : 'Désignation / Article',
            widthWeight: 3.0,
          },
          { label: isAr ? 'الكمية' : isEn ? 'Qty' : isEs ? 'Cant.' : 'Qté', align: 'right', widthWeight: 0.9 },
        ],
        rows: items.map((item) => [
          item.productCode || '—',
          item.productName || '—',
          formatNumber(item.quantity, lang),
        ]),
        totalsRow: [
          'TOTAL',
          `${formatNumber(items.length, lang)} ${tableTotalWord}`,
          formatNumber(totalQty, lang),
        ],
      },
    ],
    qrSectionHeading: qrCodes ? t.shipmentsQrSectionHeading : undefined,
    qrCodes,
    signatureLine: isAr
      ? 'توقيع وختم المرسل / الناقل والمستلم'
      : isEn
        ? 'Signature / Stamp — Sender, carrier & recipient'
        : isEs
          ? 'Firma / Sello remitente, transportista y destinatario'
          : 'Signature / Cachet expéditeur, transporteur & destinataire',
    signatureOffsetMm: 22,
    companyFooterLines: buildCompanyFooterLines(settings, sName, lang),
    footerNote: `${t.shipmentsDocTitle} ${shipment.shipmentNumber}`,
  };

  return executeReportOutput({
    mode,
    spec,
    filename: `${shipment.shipmentNumber}.pdf`,
    lang,
  });
}
