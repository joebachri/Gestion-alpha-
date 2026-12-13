import { useEffect, useRef, useState } from 'react';
import { Bell, Building2, Camera, CheckCheck, Landmark, RefreshCw, Store, User } from 'lucide-react';
import type { AuthSessionInfo, Language, PaymentInstrument, SyncMode } from '../types';
import { formatCurrency, formatNumber, translations } from '../i18n';
import type { PortfolioAlertItem } from '../utils/portfolioNotifications';
import { AppAntiqueLogo } from './AppLogo';

interface HeaderProps {
  lang: Language;
  currency?: string;
  customLogo: string;
  storeName?: string;
  authInfo?: AuthSessionInfo | null;
  syncMode?: SyncMode;
  syncing?: boolean;
  syncHasError?: boolean;
  portfolioAlerts?: PortfolioAlertItem[];
  portfolioUnreadCount?: number;
  onOpenPortfolioAll?: () => void;
  onOpenPortfolioAlert?: (instrument: PaymentInstrument) => void;
  onMarkPortfolioAlertsSeen?: () => void;
  onGoHome: () => void;
  onOpenLogoSettings: () => void;
  onOpenUserSwitcher?: () => void;
  onOpenSyncModal?: () => void;
}

export function Header({
  lang,
  currency = 'MAD',
  customLogo,
  storeName,
  authInfo,
  syncMode = 'off',
  syncing = false,
  syncHasError = false,
  portfolioAlerts = [],
  portfolioUnreadCount = 0,
  onOpenPortfolioAll,
  onOpenPortfolioAlert,
  onMarkPortfolioAlertsSeen,
  onGoHome,
  onOpenLogoSettings,
  onOpenUserSwitcher,
  onOpenSyncModal,
}: HeaderProps) {
  const t = translations[lang];
  const [alertsOpen, setAlertsOpen] = useState(false);
  const alertsRef = useRef<HTMLDivElement | null>(null);
  const cleanStoreName = (storeName || '').trim();
  const showOperatorBadge =
    Boolean(onOpenUserSwitcher) &&
    Boolean(
      authInfo &&
        (authInfo.multiUserActive ||
          authInfo.branches.length > 0 ||
          authInfo.adminConfigured ||
          authInfo.activeUser)
    );

  useEffect(() => {
    if (!alertsOpen) return;
    const handlePointer = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAlertsOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [alertsOpen]);

  const severityLabel = (severity: PortfolioAlertItem['severity']) => {
    if (severity === 'bounced') return t.portfolioNotificationsBounced;
    if (severity === 'overdue') return t.portfolioNotificationsOverdue;
    if (severity === 'today') return t.portfolioNotificationsDueToday;
    return t.portfolioNotificationsDueSoon;
  };

  const severityClass = (severity: PortfolioAlertItem['severity']) => {
    if (severity === 'bounced' || severity === 'overdue') {
      return 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300';
    }
    if (severity === 'today') {
      return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
    }
    return 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300';
  };

  return (
    <header
      dir="ltr"
      className="pt-safe-compact sticky top-0 z-30 border-b border-[#DCE7E0] bg-white/95 backdrop-blur-md dark:border-[#1E3A2D] dark:bg-[#0A1812]/95"
    >
      <div className="mx-auto flex min-h-[64px] max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:gap-4 sm:px-6">
        {/* Application Logo & Name */}
        <button
          type="button"
          onClick={onGoHome}
          aria-label={t.launcherBackHome}
          className="flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-[#ECF7F1]/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E3B] dark:hover:bg-[#162E23]"
        >
          <AppAntiqueLogo size="md" />
          <span className="truncate font-display text-base font-bold tracking-tight text-[#0B1F16] sm:text-lg dark:text-[#F2F9F5]">
            {t.brandName}
          </span>
        </button>

        <div className="flex min-w-0 items-center gap-2">
          {onOpenPortfolioAll && (
            <div ref={alertsRef} className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((v) => !v)}
                aria-label={t.portfolioNotificationsBadgeLabel}
                title={t.portfolioNotificationsTitle}
                className={`relative flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border transition-colors ${
                  portfolioUnreadCount > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#115E3B] hover:border-[#115E3B]/45 hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]'
                }`}
              >
                <Bell className="h-4 w-4" />
                {portfolioUnreadCount > 0 && (
                  <span className="tabular-nums absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-extrabold text-white shadow-xs">
                    {portfolioUnreadCount > 99 ? '99+' : formatNumber(portfolioUnreadCount, lang)}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className="absolute right-0 mt-2 w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-[#DCE7E0] bg-white shadow-2xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#DCE7E0] px-4 py-3 dark:border-[#1E3A2D]">
                    <div className="flex items-center gap-2">
                      <Landmark className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
                      <h3 className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                        {t.portfolioNotificationsTitle}
                      </h3>
                    </div>
                    {portfolioUnreadCount > 0 && onMarkPortfolioAlertsSeen && (
                      <button
                        type="button"
                        onClick={() => {
                          onMarkPortfolioAlertsSeen();
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#115E3B] hover:underline dark:text-[#34D399]"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        <span>{t.portfolioNotificationsMarkSeen}</span>
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 divide-y divide-[#DCE7E0] overflow-y-auto dark:divide-[#1E3A2D]">
                    {portfolioAlerts.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-[#335947] dark:text-[#9EC0AE]">
                        {t.portfolioNotificationsEmpty}
                      </p>
                    ) : (
                      portfolioAlerts.slice(0, 12).map((alert) => {
                        const inst = alert.instrument;
                        const isOutgoing = inst.direction === 'outgoing';
                        const counterparty = isOutgoing
                          ? inst.supplierName || inst.holderName
                          : inst.customerName || inst.holderName;
                        const typeText =
                          inst.instrumentType === 'bill_of_exchange'
                            ? t.portfolioTypeBillOfExchange
                            : inst.instrumentType === 'card'
                            ? t.portfolioTypeCard
                            : t.portfolioTypeCheck;
                        return (
                          <button
                            key={inst.id}
                            type="button"
                            onClick={() => {
                              setAlertsOpen(false);
                              onOpenPortfolioAlert?.(inst);
                            }}
                            className="flex w-full flex-col gap-1 px-4 py-3 text-start transition-colors hover:bg-[#ECF7F1]/70 dark:hover:bg-[#132B20]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${severityClass(
                                  alert.severity
                                )}`}
                              >
                                {severityLabel(alert.severity)}
                              </span>
                              <span className="tabular-nums text-xs font-extrabold text-[#115E3B] dark:text-[#34D399]">
                                {formatCurrency(inst.amount, currency, lang)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                              <span className="truncate">
                                {typeText} #{inst.instrumentNumber || '—'} · {counterparty}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                              <span className="truncate">{inst.bankName || '—'}</span>
                              <span className="tabular-nums shrink-0 font-medium">
                                {inst.dueDate || inst.receiptDate}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="border-t border-[#DCE7E0] bg-[#F7FAF8] p-2.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
                    <button
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        onOpenPortfolioAll();
                      }}
                      className="min-h-[36px] w-full rounded-xl bg-[#115E3B] text-xs font-bold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                    >
                      {t.portfolioNotificationsOpenPortfolio}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {onOpenSyncModal && (
            <button
              type="button"
              onClick={onOpenSyncModal}
              title={t.syncModalTitle}
              aria-label={t.syncModalTitle}
              className="relative inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-2.5 py-1.5 text-xs font-bold text-[#115E3B] transition-colors hover:border-[#115E3B]/45 hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399] dark:hover:bg-[#162E23]"
            >
              <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{t.syncButtonLabel}</span>
              <span
                className={`h-2 w-2 rounded-full ${
                  syncHasError
                    ? 'bg-red-500'
                    : syncMode !== 'off'
                    ? 'bg-emerald-500'
                    : 'bg-slate-400'
                }`}
              />
            </button>
          )}
          {showOperatorBadge && authInfo && onOpenUserSwitcher && (
            <button
              type="button"
              onClick={onOpenUserSwitcher}
              title={t.switchUserTitle}
              className="flex min-h-[40px] max-w-[175px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-2.5 py-1 text-left transition-colors hover:border-[#115E3B]/45 hover:bg-[#ECF7F1] sm:max-w-[240px] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:hover:bg-[#162E23]"
            >
              <User className="h-3.5 w-3.5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-[11px] font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {authInfo.activeUser?.fullName ||
                    (authInfo.adminUnlocked ? t.loginAdminMode : t.noUserAssignedLabel)}
                </p>
                {authInfo.activeBranchName && (
                  <p className="flex items-center gap-0.5 truncate text-[10px] font-medium text-[#335947] dark:text-[#9EC0AE]">
                    <Building2 className="h-2.5 w-2.5 shrink-0" />
                    <span className="truncate">{authInfo.activeBranchName}</span>
                  </p>
                )}
              </div>
            </button>
          )}

          {/* User Name & Logo */}
          <button
            type="button"
            onClick={onOpenLogoSettings}
            title={t.customizeLogo}
            aria-label={t.customizeLogo}
            className="group flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1 text-right transition-colors hover:bg-[#ECF7F1]/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#115E3B] dark:hover:bg-[#162E23]"
          >
            <span className="hidden max-w-[140px] truncate font-display text-sm font-bold tracking-tight text-[#0B1F16] sm:inline sm:max-w-[220px] sm:text-base dark:text-[#F2F9F5]">
              {cleanStoreName || t.yourStoreFallback}
            </span>

            <div className="relative shrink-0">
              {customLogo ? (
                <img
                  src={customLogo}
                  alt={cleanStoreName || t.yourStoreFallback}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 rounded-xl border border-[#DCE7E0] object-cover sm:h-11 sm:w-11 dark:border-[#1E3A2D]"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-dashed border-[#115E3B]/40 bg-[#ECF7F1]/75 text-[#115E3B] transition-colors group-hover:border-[#115E3B] sm:h-11 sm:w-11 dark:border-[#34D399]/40 dark:bg-[#132B20]/80 dark:text-[#34D399]">
                  <Store className="h-5 w-5" />
                </div>
              )}
              <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#115E3B] text-white dark:border-[#0A1812] dark:bg-[#10B981] dark:text-[#052E1C]">
                <Camera className="h-2.5 w-2.5" />
              </span>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
