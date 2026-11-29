export function getYYMM(dateStr?: string): string {
  const clean = (dateStr || '').trim();
  const match = /^(\d{4})-(\d{2})/.exec(clean);
  if (match) {
    return `${match[1].slice(-2)}${match[2]}`;
  }
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  return `${yy}${mm}`;
}

export function generateMonthlyDocNumber(
  prefix: string,
  existingNumbers: string[],
  dateStr?: string
): string {
  const yymm = getYYMM(dateStr);
  const fullPrefix = `${prefix}${yymm}`;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escaped}(\\d{4})(\\d+)$`, 'i');
  let maxSeq = 0;

  for (const num of existingNumbers) {
    const clean = (num || '').trim();
    const match = pattern.exec(clean);
    if (match && match[1] === yymm) {
      const parsed = Number.parseInt(match[2], 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }

  return `${fullPrefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function extractSeqFromMonthlyNumber(
  value: string,
  prefix: string
): number | null {
  const clean = (value || '').trim();
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const monthly = new RegExp(`^${escaped}\\d{4}(\\d+)$`, 'i').exec(clean);
  if (monthly) {
    const n = Number.parseInt(monthly[1], 10);
    return Number.isFinite(n) && n >= 1 ? n : null;
  }
  const simple = /(\d+)$/.exec(clean);
  if (simple) {
    const n = Number.parseInt(simple[1], 10);
    return Number.isFinite(n) && n >= 1 ? n : null;
  }
  return null;
}
