import type {
  CardNetworkBrand,
  CardTerminalDetails,
  TpeProviderKind,
  TpeProviderStatus,
  TpeReaderDevice,
} from '../types';
import { apiFetch } from './api';
import {
  formatMaskedPanLast4,
  normalizeCardBrand,
  sanitizeCardTerminalDetails,
} from './paymentDetails';

interface SerialPortLike {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: {
    baudRate: number;
    dataBits?: number;
    stopBits?: number;
    parity?: 'none' | 'even' | 'odd';
  }): Promise<void>;
  close(): Promise<void>;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
}

interface NavigatorWithSerial {
  serial?: {
    requestPort(options?: { filters?: Array<{ usbVendorId?: number }> }): Promise<SerialPortLike>;
    getPorts(): Promise<SerialPortLike[]>;
  };
}

let activeSerialPort: SerialPortLike | null = null;
let activeSerialLabel = '';

export function isWebSerialSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof (navigator as unknown as NavigatorWithSerial).serial?.requestPort === 'function'
  );
}

export function isConcertSerialConnected(): boolean {
  return Boolean(activeSerialPort);
}

export function getConcertSerialLabel(): string {
  return activeSerialLabel;
}

export async function pairConcertSerialPort(
  baudRate = 9600
): Promise<{ ok: true; label: string } | { ok: false; reason: 'UNSUPPORTED' | 'CANCELLED' | 'FAILED' }> {
  if (!isWebSerialSupported()) {
    return { ok: false, reason: 'UNSUPPORTED' };
  }
  try {
    const serial = (navigator as unknown as NavigatorWithSerial).serial!;
    const port = await serial.requestPort();
    try {
      await port.open({
        baudRate: baudRate === 115200 ? 115200 : 9600,
        dataBits: 8,
        stopBits: 1,
        parity: 'none',
      });
      await port.close();
    } catch (openErr) {
      // Some already-open ports throw InvalidStateError; ignore if already open
      const msg = openErr instanceof Error ? openErr.message : '';
      if (!msg.toLowerCase().includes('already open')) {
        throw openErr;
      }
    }
    const info = port.getInfo?.();
    const vendor = info?.usbVendorId
      ? `USB ${info.usbVendorId.toString(16).toUpperCase().padStart(4, '0')}`
      : 'Concert USB/Série';
    activeSerialPort = port;
    activeSerialLabel = `TPE ${vendor}`;
    return { ok: true, label: activeSerialLabel };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotFoundError' || name === 'AbortError') {
      return { ok: false, reason: 'CANCELLED' };
    }
    return { ok: false, reason: 'FAILED' };
  }
}

export async function disconnectConcertSerialPort(): Promise<void> {
  if (activeSerialPort) {
    try {
      await activeSerialPort.close();
    } catch {
      // ignore
    }
  }
  activeSerialPort = null;
  activeSerialLabel = '';
}

const ISO_CURRENCY_NUMERIC: Record<string, string> = {
  EUR: '978',
  USD: '840',
  GBP: '826',
  CAD: '124',
  CHF: '756',
  MAD: '504',
  AUD: '036',
  SEK: '752',
  NOK: '578',
  DKK: '208',
};

export function getIsoNumericCurrencyCode(currencyCode: string): string {
  const norm = String(currencyCode || 'EUR').trim().toUpperCase();
  return ISO_CURRENCY_NUMERIC[norm] || '978';
}

export function inferBrandFromEmvAid(aid: string, fallbackText = ''): CardNetworkBrand {
  const cleanAid = String(aid || '').trim().toUpperCase();
  if (cleanAid.startsWith('A000000042')) return 'cb';
  if (cleanAid.startsWith('A0000000043060') || cleanAid.startsWith('A0000000046000')) {
    return 'maestro';
  }
  if (cleanAid.startsWith('A000000003')) return 'visa';
  if (cleanAid.startsWith('A000000004')) return 'mastercard';
  if (cleanAid.startsWith('A000000025')) return 'amex';
  if (cleanAid.startsWith('A000000152') || cleanAid.startsWith('A000000324')) return 'discover';
  if (cleanAid.startsWith('A000000333')) return 'unionpay';
  return normalizeCardBrand(fallbackText);
}

/**
 * Computes standard Concert E+ LRC (XOR of payload bytes after STX through ETX inclusive).
 */
export function computeConcertLrc(frameWithoutStx: Uint8Array): number {
  let lrc = 0;
  for (let i = 0; i < frameWithoutStx.length; i += 1) {
    lrc ^= frameWithoutStx[i];
  }
  return lrc & 0xff;
}

/**
 * Builds a standard Western Concert E+ payment request frame (Ingenico Telium/Tetra, Verifone, PAX).
 * Layout: <STX> + posId(2) + answerFlag(1) + amount(8 minor units) + paymentMode(1) + txType(1) + currency(3) + privateData(10) + <ETX> + <LRC>
 */
export function buildConcertPaymentFrame(options: {
  amountMinor: number;
  currencyCode: string;
  posId?: string;
  privateData?: string;
}): Uint8Array {
  const STX = 0x02;
  const ETX = 0x03;
  const posId = String(options.posId || '01').padStart(2, '0').slice(0, 2);
  const answerFlag = '1'; // Wait for full payment answer
  const amountStr = String(Math.max(1, Math.round(options.amountMinor)))
    .padStart(8, '0')
    .slice(-8);
  const paymentMode = '1'; // Bank card
  const txType = '0'; // Debit / Purchase
  const currencyNum = getIsoNumericCurrencyCode(options.currencyCode);
  const priv = String(options.privateData || 'E+').padEnd(10, ' ').slice(0, 10);

  const payload = `${posId}${answerFlag}${amountStr}${paymentMode}${txType}${currencyNum}${priv}`;
  const encoder = new TextEncoder();
  const payloadBytes = encoder.encode(payload);

  const bodyPlusEtx = new Uint8Array(payloadBytes.length + 1);
  bodyPlusEtx.set(payloadBytes, 0);
  bodyPlusEtx[payloadBytes.length] = ETX;
  const lrc = computeConcertLrc(bodyPlusEtx);

  const fullFrame = new Uint8Array(1 + bodyPlusEtx.length + 1);
  fullFrame[0] = STX;
  fullFrame.set(bodyPlusEtx, 1);
  fullFrame[fullFrame.length - 1] = lrc;
  return fullFrame;
}

/**
 * Parses a Concert E+ / Telium / Nexo-JSON response buffer into PCI-safe CardTerminalDetails.
 */
export function parseConcertResponseFrame(rawBytes: Uint8Array): CardTerminalDetails | null {
  if (!rawBytes || rawBytes.length === 0) return null;
  const text = new TextDecoder('ascii', { fatal: false }).decode(rawBytes);

  // Check if the TPE replied in JSON (Nexo Retailer / Adyen / PAX REST bridge)
  const trimmed = text.replace(/[\x00-\x1f]/g, '').trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const json = JSON.parse(trimmed) as Record<string, unknown>;
      const statusRaw = String(json.status || json.result || '').toLowerCase();
      const status =
        statusRaw === 'accepted' || statusRaw === 'approved' || statusRaw === 'success' || statusRaw === '0'
          ? 'accepted'
          : statusRaw === 'cancelled' || statusRaw === 'aborted'
            ? 'cancelled'
            : statusRaw === 'declined' || statusRaw === 'refused'
              ? 'declined'
              : 'accepted';
      return (
        sanitizeCardTerminalDetails({
          status,
          authorizationCode: String(json.authorizationCode || json.authCode || ''),
          transactionReference: String(json.transactionReference || json.txRef || json.id || ''),
          cardBrand: inferBrandFromEmvAid(String(json.aid || ''), String(json.cardBrand || json.brand || '')),
          maskedPanLast4: String(json.maskedPanLast4 || json.last4 || ''),
          terminalId: String(json.terminalId || ''),
          provider: 'concert_serial',
          aid: String(json.aid || ''),
          capturedAt: new Date().toISOString(),
        }) || null
      );
    } catch {
      // fall through to Concert ASCII parsing
    }
  }

  // Extract Concert STX...ETX ASCII body
  const stxIdx = rawBytes.indexOf(0x02);
  const etxIdx = rawBytes.lastIndexOf(0x03);
  const bodySlice =
    stxIdx >= 0 && etxIdx > stxIdx
      ? rawBytes.slice(stxIdx + 1, etxIdx)
      : rawBytes;
  const body = new TextDecoder('ascii', { fatal: false }).decode(bodySlice);

  // Standard Concert E+ response layout:
  // posId(2) + status(1: '0'=OK, '7'=cancelled, else refused) + amount(8) + private(10) + currency(3) + extended tags
  const statusChar = body.length >= 3 ? body.charAt(2) : '';
  const status =
    statusChar === '0'
      ? 'accepted'
      : statusChar === '7'
        ? 'cancelled'
        : statusChar
          ? 'declined'
          : 'pending';

  // Parse key=value or tag fields commonly returned by Concert E+ / Telium extensions
  const authMatch =
    body.match(/(?:AUTH|AUT|NA|APPR)[=:\s]*([A-Z0-9]{4,16})/i) ||
    body.match(/\b([A-Z0-9]{6})\b/);
  const refMatch = body.match(/(?:REF|TXN|TRN|NUM)[=:\s]*([A-Z0-9\-_]{4,40})/i);
  const aidMatch = body.match(/(?:AID)[=:\s]*(A[0-9A-F]{8,24})/i);
  const panMatch =
    body.match(/(?:PAN|MASK|CARD|CARTE)[=:\s]*[*Xx.\s-]*(\d{4})/i) ||
    body.match(/(?:\*{4}|XXXX)[-\s]?(\d{4})/);
  const brandMatch = body.match(/(VISA|MASTERCARD|CB|CARTES\s*BANCAIRES|AMEX|MAESTRO|DISCOVER)/i);

  const aid = aidMatch?.[1] || '';
  const cardBrand = inferBrandFromEmvAid(aid, brandMatch?.[1] || '');
  const last4 = panMatch?.[1] || '';
  const authCode = authMatch?.[1] || '';
  const txRef = refMatch?.[1] || (authCode ? `CONCERT-${authCode}` : '');

  return (
    sanitizeCardTerminalDetails({
      status,
      authorizationCode: authCode,
      transactionReference: txRef,
      cardBrand,
      maskedPanLast4: formatMaskedPanLast4(last4),
      provider: 'concert_serial',
      terminalId: activeSerialLabel || 'CONCERT-USB',
      aid,
      capturedAt: new Date().toISOString(),
    }) || null
  );
}

export async function executeConcertSerialCharge(options: {
  amountDisplay: number;
  currencyCode: string;
  baudRate?: number;
  timeoutMs?: number;
}): Promise<CardTerminalDetails> {
  if (!isWebSerialSupported()) {
    throw new Error('WEB_SERIAL_UNSUPPORTED');
  }
  if (!activeSerialPort) {
    const paired = await pairConcertSerialPort(options.baudRate || 9600);
    if (!paired.ok) {
      throw new Error(paired.reason === 'CANCELLED' ? 'TPE_PAIRING_CANCELLED' : 'TPE_PAIRING_FAILED');
    }
  }
  const port = activeSerialPort!;
  const baudRate = options.baudRate === 115200 ? 115200 : 9600;

  let openedHere = false;
  try {
    await port.open({ baudRate, dataBits: 8, stopBits: 1, parity: 'none' });
    openedHere = true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (!msg.toLowerCase().includes('already open')) {
      throw err;
    }
  }

  const amountMinor = Math.max(1, Math.round(Number(options.amountDisplay) * 100));
  const frame = buildConcertPaymentFrame({
    amountMinor,
    currencyCode: options.currencyCode,
  });

  const ENQ = new Uint8Array([0x05]);
  const ACK = new Uint8Array([0x06]);
  const timeoutMs = Math.max(15_000, Math.min(180_000, options.timeoutMs || 90_000));

  try {
    if (!port.writable || !port.readable) {
      throw new Error('TPE_SERIAL_STREAM_UNAVAILABLE');
    }

    const writer = port.writable.getWriter();
    const reader = port.readable.getReader();

    try {
      // 1. Send ENQ handshake and wait briefly for ACK (0x06) if terminal expects it
      await writer.write(ENQ);
      await writer.write(frame);

      const collected: number[] = [];
      const deadline = Date.now() + timeoutMs;

      while (Date.now() < deadline) {
        const readPromise = reader.read();
        const timerPromise = new Promise<{ done: true; value: undefined }>((resolve) =>
          setTimeout(() => resolve({ done: true, value: undefined }), Math.max(500, deadline - Date.now()))
        );
        const res = await Promise.race([readPromise, timerPromise]);
        if (res.done || !res.value) break;

        for (let i = 0; i < res.value.length; i += 1) {
          collected.push(res.value[i]);
        }

        // Acknowledge ENQ from TPE if received
        if (res.value.includes(0x05)) {
          await writer.write(ACK);
        }

        // Complete Concert frame ends with ETX (0x03) + 1 byte LRC
        const etxPos = collected.lastIndexOf(0x03);
        if (etxPos >= 0 && collected.length >= etxPos + 2) {
          await writer.write(ACK);
          break;
        }
        // Or JSON line terminated by newline
        if (collected.includes(0x7d) && collected.includes(0x0a)) {
          break;
        }
      }

      const parsed = parseConcertResponseFrame(new Uint8Array(collected));
      if (!parsed) {
        throw new Error('TPE_INVALID_OR_EMPTY_RESPONSE');
      }
      return parsed;
    } finally {
      try {
        reader.releaseLock();
      } catch {
        // ignore
      }
      try {
        writer.releaseLock();
      } catch {
        // ignore
      }
    }
  } finally {
    if (openedHere) {
      try {
        await port.close();
      } catch {
        // ignore
      }
    }
  }
}

// --- Server-proxied Cloud & Local Network TPE APIs ---

export async function fetchTpeStatusApi(): Promise<TpeProviderStatus> {
  const res = await apiFetch('/api/tpe/status');
  if (!res.ok) throw new Error('TPE_STATUS_FAILED');
  return (await res.json()) as TpeProviderStatus;
}

export async function fetchTpeReadersApi(provider: TpeProviderKind): Promise<TpeReaderDevice[]> {
  const res = await apiFetch(`/api/tpe/readers?provider=${encodeURIComponent(provider)}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    throw new Error(err.message || err.error || 'TPE_READERS_FAILED');
  }
  const data = (await res.json()) as { readers?: TpeReaderDevice[] };
  return Array.isArray(data.readers) ? data.readers : [];
}

export async function startTpeChargeApi(payload: {
  provider: TpeProviderKind;
  amountDisplay: number;
  currency: string;
  readerId?: string;
  reference?: string;
  description?: string;
}): Promise<{
  sessionId: string;
  provider: TpeProviderKind;
  readerId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  cardDetails?: CardTerminalDetails;
}> {
  const res = await apiFetch('/api/tpe/charge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    throw new Error(err.message || err.error || 'TPE_CHARGE_START_FAILED');
  }
  return (await res.json()) as {
    sessionId: string;
    provider: TpeProviderKind;
    readerId: string;
    status: 'pending' | 'accepted' | 'declined' | 'cancelled';
    cardDetails?: CardTerminalDetails;
  };
}

export async function pollTpeChargeApi(params: {
  sessionId: string;
  provider: TpeProviderKind;
  readerId?: string;
}): Promise<{
  sessionId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  cardDetails?: CardTerminalDetails;
  message?: string;
}> {
  const q = new URLSearchParams({
    provider: params.provider,
    ...(params.readerId ? { readerId: params.readerId } : {}),
  });
  const res = await apiFetch(`/api/tpe/charge/${encodeURIComponent(params.sessionId)}?${q.toString()}`);
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    throw new Error(err.message || err.error || 'TPE_POLL_FAILED');
  }
  return (await res.json()) as {
    sessionId: string;
    status: 'pending' | 'accepted' | 'declined' | 'cancelled';
    cardDetails?: CardTerminalDetails;
    message?: string;
  };
}

export async function cancelTpeChargeApi(params: {
  sessionId: string;
  provider: TpeProviderKind;
  readerId?: string;
}): Promise<void> {
  await apiFetch('/api/tpe/cancel', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}
