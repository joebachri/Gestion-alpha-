declare const __VENDOR_RECOVERY_PUBLIC_KEY__: string;
declare const __DEFAULT_APP_EDITION__: string;
declare const __DEFAULT_TRIAL_DAYS__: string;
declare const __DEFAULT_LICENSE_REMOTE_URL__: string;

export function getBuiltInVendorPublicKey(): string {
  return typeof __VENDOR_RECOVERY_PUBLIC_KEY__ !== 'undefined'
    ? String(__VENDOR_RECOVERY_PUBLIC_KEY__ || '').trim()
    : '';
}

export function getDefaultAppEdition(): string {
  const val =
    typeof __DEFAULT_APP_EDITION__ !== 'undefined'
      ? String(__DEFAULT_APP_EDITION__ || '').trim()
      : '';
  return sanitizeEditionLabel(val || 'ALPHA');
}

export function getBuiltInTrialDays(): number {
  const raw =
    typeof __DEFAULT_TRIAL_DAYS__ !== 'undefined'
      ? Number(String(__DEFAULT_TRIAL_DAYS__ || '').trim())
      : NaN;
  if (Number.isFinite(raw) && raw >= 1 && raw <= 365) {
    return Math.round(raw);
  }
  return 7;
}

export function isSafeHttpLicenseUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getBuiltInLicenseRemoteUrl(): string {
  const raw =
    typeof __DEFAULT_LICENSE_REMOTE_URL__ !== 'undefined'
      ? String(__DEFAULT_LICENSE_REMOTE_URL__ || '').trim()
      : '';
  return isSafeHttpLicenseUrl(raw) ? raw.replace(/\/+$/, '') : '';
}

export function sanitizeEditionLabel(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
  return cleaned || 'ALPHA';
}

export function normalizeBase64UrlToBytes(input: string): Uint8Array {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (b64.length % 4)) % 4;
  const padded = b64 + '='.repeat(pad);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function cleanInvisibleChars(raw: string): string {
  return String(raw || '').replace(/[\u200B-\u200F\u202A-\u202E\uFEFF\u00A0]/g, '');
}

export function parseVendorPublicKeySpkiBytes(rawInput: string): Uint8Array | null {
  const trimmed = cleanInvisibleChars(rawInput).trim();
  if (!trimmed) return null;

  try {
    if (trimmed.includes('BEGIN PUBLIC KEY')) {
      const body = trimmed
        .replace(/-----BEGIN PUBLIC KEY-----/g, '')
        .replace(/-----END PUBLIC KEY-----/g, '')
        .replace(/\s+/g, '');
      return normalizeBase64UrlToBytes(body);
    }
    const clean = trimmed.startsWith('GAPUB1.')
      ? trimmed.slice('GAPUB1.'.length).trim()
      : trimmed;
    if (!/^[A-Za-z0-9_-]{60,220}$/.test(clean)) return null;
    return normalizeBase64UrlToBytes(clean);
  } catch {
    return null;
  }
}

export function normalizeVendorPublicKeyStorageString(rawInput: string): string | null {
  const bytes = parseVendorPublicKeySpkiBytes(rawInput);
  if (!bytes || bytes.length < 40 || bytes.length > 160) return null;
  return `GAPUB1.${bytesToBase64Url(bytes)}`;
}

export async function importVendorPublicKeyWeb(rawInput: string): Promise<CryptoKey | null> {
  const spki = parseVendorPublicKeySpkiBytes(rawInput);
  if (!spki || typeof window === 'undefined' || !window.crypto?.subtle) return null;
  try {
    return await window.crypto.subtle.importKey(
      'spki',
      spki.buffer.slice(spki.byteOffset, spki.byteOffset + spki.byteLength) as ArrayBuffer,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
  } catch {
    return null;
  }
}

export async function computeVendorPublicKeyFingerprintWeb(rawInput: string): Promise<string> {
  const spki = parseVendorPublicKeySpkiBytes(rawInput);
  if (!spki || typeof window === 'undefined' || !window.crypto?.subtle) return '';
  try {
    const digest = await window.crypto.subtle.digest(
      'SHA-256',
      spki.buffer.slice(spki.byteOffset, spki.byteOffset + spki.byteLength) as ArrayBuffer
    );
    const hex = Array.from(new Uint8Array(digest))
      .slice(0, 6)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    return `SHA256:${hex}`;
  } catch {
    return '';
  }
}

export function buildVendorCanonicalRecoveryMessage(params: {
  edition: string;
  installId: string;
  nonce: string;
  exp: number;
}): string {
  return `GA-VENDOR-RECOVER-V1|${params.edition}|${params.installId}|${params.nonce}|${params.exp}`;
}

export function parseVendorUnlockCode(rawCode: string): {
  nonce: string;
  exp: number;
  signatureBase64Url: string;
} | null {
  const cleaned = cleanInvisibleChars(rawCode);
  const embeddedMatch = cleaned.match(
    /OK1\.[A-Fa-f0-9]{12,32}\.\d+\.[A-Za-z0-9_-]{80,120}/i
  );
  const compact = (embeddedMatch ? embeddedMatch[0] : cleaned.replace(/\s+/g, '')).trim();
  const parts = compact.split('.');
  if (parts.length !== 4 || parts[0].toUpperCase() !== 'OK1') return null;
  const nonce = parts[1].toUpperCase();
  const exp = Number(parts[2]);
  const signatureBase64Url = parts[3];
  if (!/^[A-F0-9]{12,32}$/.test(nonce)) return null;
  if (!Number.isInteger(exp) || exp <= 0) return null;
  if (!/^[A-Za-z0-9_-]{80,120}$/.test(signatureBase64Url)) return null;
  return { nonce, exp, signatureBase64Url };
}

export async function verifyVendorUnlockCodeWeb(params: {
  publicKeyInput: string;
  edition: string;
  installId: string;
  unlockCode: string;
}): Promise<{ ok: true; nonce: string; exp: number } | { ok: false }> {
  const parsed = parseVendorUnlockCode(params.unlockCode);
  if (!parsed) return { ok: false };
  const pubKey = await importVendorPublicKeyWeb(params.publicKeyInput);
  if (!pubKey) return { ok: false };

  try {
    const sigBytes = normalizeBase64UrlToBytes(parsed.signatureBase64Url);
    if (sigBytes.length !== 64) return { ok: false };
    const message = buildVendorCanonicalRecoveryMessage({
      edition: sanitizeEditionLabel(params.edition),
      installId: params.installId,
      nonce: parsed.nonce,
      exp: parsed.exp,
    });
    const encoded = new TextEncoder().encode(message);
    const verified = await window.crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      sigBytes.buffer.slice(
        sigBytes.byteOffset,
        sigBytes.byteOffset + sigBytes.byteLength
      ) as ArrayBuffer,
      encoded
    );
    if (!verified) return { ok: false };
    return { ok: true, nonce: parsed.nonce, exp: parsed.exp };
  } catch {
    return { ok: false };
  }
}

export function buildSafeWhatsappUrl(rawPhone: string, message: string): string {
  const digits = String(rawPhone || '').replace(/\D+/g, '');
  if (digits.length < 6) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export type LicenseTokenPlan = 'FULL' | 'SUB' | 'TRIAL_EXT';

export interface ParsedLicenseToken {
  edition: string;
  targetId: string;
  plan: LicenseTokenPlan;
  exp: number;
  issued: number;
  nonce: string;
  signatureBase64Url: string;
}

export function buildLicenseCanonicalMessage(params: {
  edition: string;
  targetId: string;
  plan: LicenseTokenPlan;
  exp: number;
  issued: number;
  nonce: string;
}): string {
  return `GA-LICENSE-V1|${params.edition}|${params.targetId}|${params.plan}|${params.exp}|${params.issued}|${params.nonce}`;
}

export function parseVendorLicenseCode(rawCode: string): ParsedLicenseToken | null {
  const cleaned = cleanInvisibleChars(rawCode);
  const embeddedMatch = cleaned.match(
    /LIC1\.[^.\s]+\.[^.\s]+\.[A-Za-z_]+\.\d+\.\d+\.[A-Fa-f0-9]{8,32}\.[A-Za-z0-9_-]{80,120}/i
  );
  const compact = (embeddedMatch ? embeddedMatch[0] : cleaned.replace(/\s+/g, '')).trim();
  const parts = compact.split('.');
  if (parts.length !== 8 || parts[0].toUpperCase() !== 'LIC1') return null;

  const rawEdition = parts[1].trim();
  const edition = rawEdition === '*' ? '*' : sanitizeEditionLabel(rawEdition);
  const targetId = parts[2].trim().toUpperCase();
  const plan = parts[3].trim().toUpperCase();
  const exp = Number(parts[4]);
  const issued = Number(parts[5]);
  const nonce = parts[6].trim().toUpperCase();
  const signatureBase64Url = parts[7];

  if (!edition) return null;
  if (!(targetId === '*' || /^[A-Z0-9][A-Z0-9-]{6,24}$/.test(targetId))) return null;
  if (plan !== 'FULL' && plan !== 'SUB' && plan !== 'TRIAL_EXT') return null;
  if (!Number.isInteger(exp) || exp < 0) return null;
  if (plan !== 'FULL' && exp <= 0) return null;
  if (!Number.isInteger(issued) || issued <= 0) return null;
  if (!/^[A-F0-9]{8,32}$/.test(nonce)) return null;
  if (!/^[A-Za-z0-9_-]{80,120}$/.test(signatureBase64Url)) return null;

  return {
    edition,
    targetId,
    plan,
    exp,
    issued,
    nonce,
    signatureBase64Url,
  };
}

export async function verifyVendorLicenseCodeWeb(params: {
  publicKeyInput: string;
  edition: string;
  installId: string;
  licenseCode: string;
  nowUnix?: number;
}): Promise<
  | { ok: true; parsed: ParsedLicenseToken }
  | {
      ok: false;
      reason:
        | 'FORMAT'
        | 'NO_KEY'
        | 'EDITION_MISMATCH'
        | 'INSTALL_MISMATCH'
        | 'EXPIRED'
        | 'INVALID_SIGNATURE';
    }
> {
  const parsed = parseVendorLicenseCode(params.licenseCode);
  if (!parsed) return { ok: false, reason: 'FORMAT' };

  const pubKey = await importVendorPublicKeyWeb(params.publicKeyInput);
  if (!pubKey) return { ok: false, reason: 'NO_KEY' };

  const currentEdition = sanitizeEditionLabel(params.edition);
  if (parsed.edition !== '*' && parsed.edition !== currentEdition) {
    return { ok: false, reason: 'EDITION_MISMATCH' };
  }

  const currentInstallId = String(params.installId || '').trim().toUpperCase();
  if (parsed.targetId !== '*' && parsed.targetId !== currentInstallId) {
    return { ok: false, reason: 'INSTALL_MISMATCH' };
  }

  try {
    const sigBytes = normalizeBase64UrlToBytes(parsed.signatureBase64Url);
    if (sigBytes.length !== 64) return { ok: false, reason: 'INVALID_SIGNATURE' };
    const message = buildLicenseCanonicalMessage({
      edition: parsed.edition,
      targetId: parsed.targetId,
      plan: parsed.plan,
      exp: parsed.exp,
      issued: parsed.issued,
      nonce: parsed.nonce,
    });
    const encoded = new TextEncoder().encode(message);
    const verified = await window.crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      sigBytes.buffer.slice(
        sigBytes.byteOffset,
        sigBytes.byteOffset + sigBytes.byteLength
      ) as ArrayBuffer,
      encoded
    );
    if (!verified) return { ok: false, reason: 'INVALID_SIGNATURE' };

    const nowUnix = params.nowUnix ?? Math.floor(Date.now() / 1000);
    if (parsed.exp > 0 && nowUnix > parsed.exp) {
      return { ok: false, reason: 'EXPIRED' };
    }
    return { ok: true, parsed };
  } catch {
    return { ok: false, reason: 'INVALID_SIGNATURE' };
  }
}
