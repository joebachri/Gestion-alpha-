declare const __VENDOR_RECOVERY_PUBLIC_KEY__: string;
declare const __DEFAULT_APP_EDITION__: string;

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

export function parseVendorPublicKeySpkiBytes(rawInput: string): Uint8Array | null {
  const trimmed = String(rawInput || '').trim();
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
  const compact = String(rawCode || '').replace(/\s+/g, '').trim();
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
