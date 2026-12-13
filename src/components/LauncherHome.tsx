import {
  AlertTriangle,
  Banknote,
  BookOpen,
  Calculator,
  Landmark,
  Package,
  PlusSquare,
  Printer,
  QrCode,
  Receipt,
  Send,
  Settings,
  Truck,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { AppSectionKey, Language } from '../types';
import { formatNumber, translations } from '../i18n';

interface LauncherHomeProps {
  lang: Language;
  totalProducts: number;
  totalCustomers: number;
  totalSuppliers: number;
  totalInvoices: number;
  totalShipments?: number;
  portfolioPendingCount?: number;
  portfolioUrgentCount?: number;
  visibleSections?: Record<AppSectionKey, boolean>;
  onOpenInventory: () => void;
  onOpenAddProduct: () => void;
  onOpenCaisse: () => void;
  onOpenInvoices: () => void;
  onOpenPortfolio?: (urgentOnly?: boolean) => void;
  onOpenShipments?: () => void;
  onOpenQrScanner: () => void;
  onOpenCustomers: () => void;
  onOpenSuppliers: () => void;
  onOpenReports: () => void;
  onOpenCalculator: () => void;
  onOpenSettings: () => void;
  onOpenGuide?: () => void;
}

interface LauncherAppItem {
  id: string;
  sectionKey?: AppSectionKey;
  label: string;
  subtitle?: string;
  badgeCount?: number;
  icon: LucideIcon;
  toneClass: string;
  disabled?: boolean;
  onClick: () => void;
}

export function LauncherHome({
  lang,
  totalProducts,
  totalCustomers,
  totalSuppliers,
  totalInvoices,
  totalShipments = 0,
  portfolioPendingCount = 0,
  portfolioUrgentCount = 0,
  visibleSections,
  onOpenInventory,
  onOpenAddProduct,
  onOpenCaisse,
  onOpenInvoices,
  onOpenPortfolio,
  onOpenShipments,
  onOpenQrScanner,
  onOpenCustomers,
  onOpenSuppliers,
  onOpenReports,
  onOpenCalculator,
  onOpenSettings,
  onOpenGuide,
}: LauncherHomeProps) {
  const t = translations[lang];

  const items: LauncherAppItem[] = [
    {
      id: 'inventory',
      sectionKey: 'inventory',
      label: t.tabInventory,
      subtitle: `${formatNumber(totalProducts, lang)} ${t.referencesUnit}`,
      icon: Package,
      toneClass:
        'border-[#115E3B]/20 bg-[#115E3B] text-white dark:border-[#10B981]/30 dark:bg-[#10B981] dark:text-[#052E1C]',
      onClick: onOpenInventory,
    },
    {
      id: 'add-product',
      sectionKey: 'addProduct',
      label: t.addProduct,
      icon: PlusSquare,
      toneClass:
        'border-[#115E3B]/25 bg-[#ECF7F1] text-[#115E3B] dark:border-[#10B981]/30 dark:bg-[#132B20] dark:text-[#34D399]',
      onClick: onOpenAddProduct,
    },
    {
      id: 'caisse',
      sectionKey: 'caisse',
      label: t.launcherCashierLabel,
      subtitle: t.launcherCashierSubtitle,
      icon: Banknote,
      toneClass:
        'border-[#047857]/25 bg-[#D1FAE5] text-[#065F46] dark:border-[#10B981]/30 dark:bg-[#0D2E22] dark:text-[#34D399]',
      onClick: onOpenCaisse,
    },
    {
      id: 'invoices',
      sectionKey: 'invoices',
      label: t.launcherInvoicesLabel,
      subtitle: `${formatNumber(totalInvoices, lang)} ${t.launcherInvoicesUnit}`,
      icon: Receipt,
      toneClass:
        'border-[#B45309]/25 bg-[#FEF3C7] text-[#92400E] dark:border-[#F59E0B]/30 dark:bg-[#2B1F0B] dark:text-[#FBBF24]',
      onClick: onOpenInvoices,
    },
    ...(onOpenPortfolio
      ? [
          {
            id: 'portfolio',
            sectionKey: 'portfolio' as AppSectionKey,
            label: t.portfolioNavLabel,
            subtitle:
              portfolioPendingCount > 0
                ? `${formatNumber(portfolioPendingCount, lang)} · ${t.portfolioLauncherSubtitle}`
                : t.portfolioLauncherSubtitle,
            badgeCount: portfolioUrgentCount,
            icon: Landmark,
            toneClass:
              'border-[#7C3AED]/25 bg-[#EDE9FE] text-[#5B21B6] dark:border-[#A78BFA]/30 dark:bg-[#231942] dark:text-[#C4B5FD]',
            onClick: () => onOpenPortfolio(false),
          },
        ]
      : []),
    ...(onOpenShipments
      ? [
          {
            id: 'shipments',
            sectionKey: 'shipments' as AppSectionKey,
            label: t.shipmentsTileTitle,
            subtitle:
              totalShipments > 0
                ? `${formatNumber(totalShipments, lang)} · ${t.shipmentsTileSubtitle}`
                : t.shipmentsTileSubtitle,
            icon: Send,
            toneClass:
              'border-[#0284C7]/25 bg-[#E0F2FE] text-[#0369A1] dark:border-[#38BDF8]/30 dark:bg-[#0B2233] dark:text-[#38BDF8]',
            onClick: onOpenShipments,
          },
        ]
      : []),
    {
      id: 'qr-scanner',
      sectionKey: 'qrScanner',
      label: t.qrScanButtonLabel,
      icon: QrCode,
      toneClass:
        'border-[#0F766E]/25 bg-[#CCFBF1] text-[#115E59] dark:border-[#2DD4BF]/30 dark:bg-[#0D2927] dark:text-[#5EEAD4]',
      onClick: onOpenQrScanner,
    },
    {
      id: 'customers',
      sectionKey: 'customers',
      label: t.tabCustomers,
      subtitle: `${formatNumber(totalCustomers, lang)} ${t.launcherCustomersUnit}`,
      icon: Users,
      toneClass:
        'border-[#1D4ED8]/20 bg-[#DBEAFE] text-[#1E40AF] dark:border-[#60A5FA]/30 dark:bg-[#10203A] dark:text-[#93C5FD]',
      onClick: onOpenCustomers,
    },
    {
      id: 'suppliers',
      sectionKey: 'suppliers',
      label: t.suppliersNavLabel,
      subtitle: `${formatNumber(totalSuppliers, lang)} ${t.launcherSuppliersUnit}`,
      icon: Truck,
      toneClass:
        'border-[#9A3412]/20 bg-[#FFEDD5] text-[#9A3412] dark:border-[#FB923C]/30 dark:bg-[#2C180B] dark:text-[#FDBA74]',
      onClick: onOpenSuppliers,
    },
    {
      id: 'reports',
      sectionKey: 'reports',
      label: t.reportsNavLabel,
      icon: Printer,
      toneClass:
        'border-[#4338CA]/20 bg-[#E0E7FF] text-[#3730A3] dark:border-[#818CF8]/30 dark:bg-[#171A38] dark:text-[#A5B4FC]',
      onClick: onOpenReports,
    },
    {
      id: 'calculator',
      sectionKey: 'calculator',
      label: t.calculatorButtonLabel,
      icon: Calculator,
      toneClass:
        'border-[#475569]/20 bg-[#F1F5F9] text-[#334155] dark:border-[#94A3B8]/25 dark:bg-[#18222B] dark:text-[#E2E8F0]',
      onClick: onOpenCalculator,
    },
    {
      id: 'settings',
      sectionKey: 'settings',
      label: t.settingsButtonLabel,
      icon: Settings,
      toneClass:
        'border-[#DCE7E0] bg-white text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]',
      onClick: onOpenSettings,
    },
    ...(onOpenGuide
      ? [
          {
            id: 'guide',
            label: t.guideButtonLabel,
            subtitle:
              lang === 'ar'
                ? '11 فصلاً · مصوّر + نقاش'
                : lang === 'en'
                  ? '11 ch. · Illustrated + Q&A'
                  : lang === 'es'
                    ? '11 cap. · Ilustrada + Preguntas'
                    : '11 ch. · FR / العربية',
            icon: BookOpen,
            toneClass:
              'border-[#0D9488]/25 bg-[#F0FDFA] text-[#0F766E] dark:border-[#2DD4BF]/30 dark:bg-[#0B2926] dark:text-[#5EEAD4]',
            onClick: onOpenGuide,
          },
        ]
      : []),
  ];

  const filteredItems = visibleSections
    ? items.filter((item) => !item.sectionKey || visibleSections[item.sectionKey] !== false)
    : items;

  const canSeePortfolio = !visibleSections || visibleSections.portfolio !== false;

  return (
    <section
      aria-label={t.launcherSectionTitle}
      className="mx-auto flex min-h-[calc(100dvh-110px)] max-w-5xl flex-col justify-center py-4 sm:py-8"
    >
      {canSeePortfolio && onOpenPortfolio && portfolioUrgentCount > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs shadow-xs dark:border-amber-800/70 dark:bg-amber-950/35">
          <div className="flex min-w-0 items-center gap-2.5 text-amber-900 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="font-semibold">
              {formatNumber(portfolioUrgentCount, lang)} {t.portfolioNotificationsStartupAlert}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenPortfolio(true)}
            className="min-h-[36px] shrink-0 rounded-xl bg-amber-600 px-3.5 text-xs font-bold text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-[#0B1F16]"
          >
            {t.portfolioNotificationsOpenPortfolio}
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 sm:gap-x-6 sm:gap-y-8 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-4">
        {filteredItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              disabled={item.disabled}
              className="group flex flex-col items-center rounded-2xl p-2 text-center transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E3B] disabled:opacity-60"
            >
              <span
                className={`relative flex h-16 w-16 items-center justify-center rounded-[22px] border shadow-xs transition-all duration-150 group-hover:-translate-y-0.5 group-hover:shadow-md sm:h-[74px] sm:w-[74px] sm:rounded-[24px] ${item.toneClass}`}
              >
                <Icon className="h-7 w-7 sm:h-8 sm:w-8" strokeWidth={2} />
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span className="tabular-nums absolute -top-1.5 -right-1.5 flex h-6 min-w-[24px] items-center justify-center rounded-full border-2 border-white bg-red-600 px-1.5 text-[11px] font-extrabold text-white dark:border-[#08130E]">
                    {item.badgeCount > 99 ? '99+' : formatNumber(item.badgeCount, lang)}
                  </span>
                )}
              </span>

              <span className="mt-2.5 line-clamp-2 max-w-[104px] text-xs font-semibold leading-snug text-[#0B1F16] sm:max-w-[128px] sm:text-sm dark:text-[#F2F9F5]">
                {item.label}
              </span>

              {item.subtitle && (
                <span className="tabular-nums mt-0.5 truncate max-w-[110px] text-[11px] font-medium text-[#335947] dark:text-[#9EC0AE]">
                  {item.subtitle}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
