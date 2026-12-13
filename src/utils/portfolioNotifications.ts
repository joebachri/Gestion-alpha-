import type { PaymentInstrument } from '../types';

export type PortfolioAlertSeverity = 'bounced' | 'overdue' | 'today' | 'due_soon';

export interface PortfolioAlertItem {
  instrument: PaymentInstrument;
  severity: PortfolioAlertSeverity;
  daysDiff: number;
}

export interface PortfolioAlertsSummary {
  alerts: PortfolioAlertItem[];
  unreadAlerts: PortfolioAlertItem[];
  overdueCount: number;
  dueTodayCount: number;
  dueSoonCount: number;
  bouncedCount: number;
  urgentCount: number;
}

function parseIsoDayMs(isoDate: string): number | null {
  const clean = (isoDate || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSeenPortfolioAlertsStorageKey(todayIso = getTodayIsoLocal()): string {
  return `babsaida_portfolio_notif_seen_${todayIso}`;
}

export function loadSeenPortfolioAlertIds(todayIso = getTodayIsoLocal()): Set<string> {
  if (typeof localStorage === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(getSeenPortfolioAlertsStorageKey(todayIso));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function saveSeenPortfolioAlertIds(ids: Set<string>, todayIso = getTodayIsoLocal()): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(getSeenPortfolioAlertsStorageKey(todayIso), JSON.stringify([...ids]));
  } catch {
    // ignore storage quota errors
  }
}

export function computePortfolioAlerts(
  instruments: PaymentInstrument[],
  seenIds?: Set<string>,
  todayIso = getTodayIsoLocal()
): PortfolioAlertsSummary {
  const todayMs = parseIsoDayMs(todayIso) ?? Date.now();
  const alerts: PortfolioAlertItem[] = [];
  let overdueCount = 0;
  let dueTodayCount = 0;
  let dueSoonCount = 0;
  let bouncedCount = 0;

  for (const inst of instruments) {
    if (inst.status === 'collected' || inst.status === 'cancelled') continue;

    const dueMs = parseIsoDayMs(inst.dueDate || inst.receiptDate);
    const daysDiff = dueMs !== null ? Math.round((dueMs - todayMs) / 86_400_000) : 999;

    if (inst.status === 'bounced') {
      bouncedCount += 1;
      alerts.push({ instrument: inst, severity: 'bounced', daysDiff });
      continue;
    }

    if (inst.status === 'pending' || inst.status === 'deposited') {
      if (daysDiff < 0) {
        overdueCount += 1;
        alerts.push({ instrument: inst, severity: 'overdue', daysDiff });
      } else if (daysDiff === 0) {
        dueTodayCount += 1;
        alerts.push({ instrument: inst, severity: 'today', daysDiff });
      } else if (daysDiff <= 7) {
        dueSoonCount += 1;
        alerts.push({ instrument: inst, severity: 'due_soon', daysDiff });
      }
    }
  }

  const severityRank: Record<PortfolioAlertSeverity, number> = {
    bounced: 0,
    overdue: 1,
    today: 2,
    due_soon: 3,
  };

  alerts.sort((a, b) => {
    const rankDiff = severityRank[a.severity] - severityRank[b.severity];
    if (rankDiff !== 0) return rankDiff;
    return (a.instrument.dueDate || '').localeCompare(b.instrument.dueDate || '');
  });

  const unreadAlerts = seenIds
    ? alerts.filter((a) => !seenIds.has(a.instrument.id))
    : alerts;

  return {
    alerts,
    unreadAlerts,
    overdueCount,
    dueTodayCount,
    dueSoonCount,
    bouncedCount,
    urgentCount: overdueCount + dueTodayCount + bouncedCount,
  };
}
