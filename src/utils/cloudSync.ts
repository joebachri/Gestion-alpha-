import JSZip from 'jszip';
import type {
  AppFullBackupPayload,
  ShopSettings,
  SyncConfig,
  SyncDeletionTombstone,
  SyncEnvelopePayload,
  SyncMergeStats,
} from '../types';
import { mergeAppPayloadsBidirectional } from './syncMerge';

const SYNC_CONFIG_STORAGE_KEY = 'babsaida_sync_config_v1';
const DEFAULT_GITHUB_BRANCH = 'main';
const DEFAULT_GITHUB_PATH = 'gestion-antiquites-sync.enc.json';

export function detectCurrentDeviceLabel(): string {
  if (typeof window === 'undefined') return 'Appareil';
  const desktopBridge = (window as Window & { desktopPc?: { isDesktopPc?: boolean; platform?: string } })
    .desktopPc;
  if (desktopBridge?.isDesktopPc) {
    return desktopBridge.platform === 'darwin' ? 'Mac Desktop' : 'PC Windows';
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone / iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'PC Windows';
  if (/Mac/i.test(ua)) return 'Mac';
  return 'Navigateur Web';
}

function generateLocalDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `dev-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `dev-${Math.random().toString(36).slice(2, 14)}`;
}

export function createDefaultSyncConfig(): SyncConfig {
  return {
    mode: 'off',
    autoSync: true,
    syncIntervalSec: 45,
    deviceId: generateLocalDeviceId(),
    deviceLabel: detectCurrentDeviceLabel(),
    githubOwner: '',
    githubRepo: '',
    githubBranch: DEFAULT_GITHUB_BRANCH,
    githubPath: DEFAULT_GITHUB_PATH,
    githubToken: '',
    passphrase: '',
    remoteUrl: '',
    remoteToken: '',
    lanServerUrl: '',
    lanPairToken: '',
    lastSyncAt: '',
    lastRemoteSha: '',
    lastSyncSummary: '',
  };
}

export function loadSyncConfig(): SyncConfig {
  const defaults = createDefaultSyncConfig();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(SYNC_CONFIG_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(SYNC_CONFIG_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<SyncConfig>;
    const merged: SyncConfig = {
      ...defaults,
      ...parsed,
      deviceId: (parsed.deviceId || '').trim() || defaults.deviceId,
      deviceLabel: (parsed.deviceLabel || '').trim() || defaults.deviceLabel,
      githubBranch: (parsed.githubBranch || '').trim() || DEFAULT_GITHUB_BRANCH,
      githubPath: (parsed.githubPath || '').trim() || DEFAULT_GITHUB_PATH,
      syncIntervalSec: Math.max(15, Math.min(600, Number(parsed.syncIntervalSec) || 45)),
    };
    return merged;
  } catch {
    return defaults;
  }
}

export function saveSyncConfig(next: SyncConfig): SyncConfig {
  const normalized: SyncConfig = {
    ...next,
    githubOwner: next.githubOwner.trim(),
    githubRepo: next.githubRepo.trim(),
    githubBranch: next.githubBranch.trim() || DEFAULT_GITHUB_BRANCH,
    githubPath: next.githubPath.trim() || DEFAULT_GITHUB_PATH,
    githubToken: next.githubToken.trim(),
    remoteUrl: next.remoteUrl.trim().replace(/\/+$/, ''),
    remoteToken: next.remoteToken.trim(),
    lanServerUrl: next.lanServerUrl.trim().replace(/\/+$/, ''),
    lanPairToken: next.lanPairToken.trim(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(SYNC_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore storage quota
    }
  }
  return normalized;
}

export function normalizeGithubRepoFields(
  ownerInput: string,
  repoInput: string
): { owner: string; repo: string } {
  let owner = ownerInput.trim().replace(/^@/, '');
  let repo = repoInput.trim();

  const urlMatch = /github\.com\/([^/\s]+)\/([^/\s#?]+)/i.exec(repo || owner);
  if (urlMatch) {
    owner = urlMatch[1].trim();
    repo = urlMatch[2].replace(/\.git$/i, '').trim();
    return { owner, repo };
  }

  if (repo.includes('/') && !owner) {
    const [o, r] = repo.split('/');
    return { owner: (o || '').trim(), repo: (r || '').replace(/\.git$/i, '').trim() };
  }
  if (repo.includes('/')) {
    const parts = repo.split('/').filter(Boolean);
    if (parts.length >= 2) {
      return { owner: parts[0].trim(), repo: parts[1].replace(/\.git$/i, '').trim() };
    }
  }
  if (owner.includes('/')) {
    const [o, r] = owner.split('/');
    owner = (o || '').trim();
    if (!repo && r) repo = r.replace(/\.git$/i, '').trim();
  }
  return { owner, repo: repo.replace(/\.git$/i, '').trim() };
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64u: string): string {
  let b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  return new TextDecoder().decode(base64ToBytes(b64));
}

export function buildCloudPairingQrString(cfg: SyncConfig): string {
  const payload =
    cfg.mode === 'github'
      ? {
          m: 'github',
          o: cfg.githubOwner,
          r: cfg.githubRepo,
          b: cfg.githubBranch || DEFAULT_GITHUB_BRANCH,
          p: cfg.githubPath || DEFAULT_GITHUB_PATH,
          t: cfg.githubToken,
          k: cfg.passphrase,
        }
      : cfg.mode === 'remote_server'
      ? {
          m: 'remote_server',
          u: cfg.remoteUrl,
          t: cfg.remoteToken,
        }
      : cfg.mode === 'lan_pc'
      ? {
          m: 'lan_pc',
          u: cfg.lanServerUrl,
          t: cfg.lanPairToken,
        }
      : null;
  if (!payload) return '';
  return `GASYNC1:${toBase64Url(JSON.stringify(payload))}`;
}

export function parseSyncPairingQrInput(
  rawInput: string
): Partial<SyncConfig> | null {
  const raw = (rawInput || '').trim();
  if (!raw) return null;

  if (raw.startsWith('GASYNC1:')) {
    try {
      const json = JSON.parse(fromBase64Url(raw.slice('GASYNC1:'.length))) as Record<
        string,
        unknown
      >;
      if (json.m === 'github') {
        return {
          mode: 'github',
          githubOwner: typeof json.o === 'string' ? json.o : '',
          githubRepo: typeof json.r === 'string' ? json.r : '',
          githubBranch: typeof json.b === 'string' ? json.b : DEFAULT_GITHUB_BRANCH,
          githubPath: typeof json.p === 'string' ? json.p : DEFAULT_GITHUB_PATH,
          githubToken: typeof json.t === 'string' ? json.t : '',
          passphrase: typeof json.k === 'string' ? json.k : '',
        };
      }
      if (json.m === 'remote_server') {
        return {
          mode: 'remote_server',
          remoteUrl: typeof json.u === 'string' ? json.u.replace(/\/+$/, '') : '',
          remoteToken: typeof json.t === 'string' ? json.t : '',
        };
      }
      if (json.m === 'lan_pc') {
        return {
          mode: 'lan_pc',
          lanServerUrl: typeof json.u === 'string' ? json.u.replace(/\/+$/, '') : '',
          lanPairToken: typeof json.t === 'string' ? json.t : '',
        };
      }
    } catch {
      return null;
    }
  }

  try {
    const parsed = new URL(raw);
    const lanPair = parsed.searchParams.get('lanPair') || parsed.searchParams.get('pairToken');
    if (lanPair && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) {
      return {
        mode: 'lan_pc',
        lanServerUrl: parsed.origin,
        lanPairToken: lanPair.trim(),
      };
    }
  } catch {
    // ignore non-url
  }

  return null;
}

interface EncryptedCloudBlob {
  v: 1;
  alg: 'AES-GCM-256-DEFLATE';
  salt: string;
  iv: string;
  ct: string;
  updatedAt: string;
  deviceLabel?: string;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  if (typeof globalThis.crypto?.subtle === 'undefined') {
    throw new Error('SYNC_CRYPTO_HTTPS_REQUIRED');
  }
  const secret = passphrase.trim();
  if (secret.length < 4) {
    throw new Error('SYNC_PASSPHRASE_TOO_SHORT');
  }
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 120_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptSyncEnvelope(
  envelope: SyncEnvelopePayload,
  passphrase: string
): Promise<EncryptedCloudBlob> {
  if (typeof globalThis.crypto?.subtle === 'undefined') {
    throw new Error('SYNC_CRYPTO_HTTPS_REQUIRED');
  }
  const zip = new JSZip();
  zip.file('sync-envelope.json', JSON.stringify(envelope));
  const compressed = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    compressed as BufferSource
  );

  return {
    v: 1,
    alg: 'AES-GCM-256-DEFLATE',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf)),
    updatedAt: envelope.exportedAt,
    deviceLabel: envelope.deviceLabel,
  };
}

export async function decryptSyncEnvelope(
  blob: EncryptedCloudBlob,
  passphrase: string
): Promise<SyncEnvelopePayload> {
  if (!blob || blob.v !== 1 || blob.alg !== 'AES-GCM-256-DEFLATE' || !blob.ct) {
    throw new Error('SYNC_INVALID_CLOUD_FORMAT');
  }
  const salt = base64ToBytes(blob.salt);
  const iv = base64ToBytes(blob.iv);
  const ct = base64ToBytes(blob.ct);
  const key = await deriveAesKey(passphrase, salt);

  let plainCompressed: ArrayBuffer;
  try {
    plainCompressed = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ct as BufferSource
    );
  } catch {
    throw new Error('SYNC_WRONG_PASSPHRASE');
  }

  const zip = await JSZip.loadAsync(plainCompressed);
  const entry = zip.file('sync-envelope.json');
  if (!entry) {
    throw new Error('SYNC_INVALID_CLOUD_FORMAT');
  }
  const text = await entry.async('string');
  const parsed = JSON.parse(text) as SyncEnvelopePayload;
  if (!parsed || parsed.format !== 'gestion-antiquites-sync' || !parsed.payload) {
    throw new Error('SYNC_INVALID_CLOUD_FORMAT');
  }
  return parsed;
}

function githubHeaders(token: string): Record<string, string> {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

function encodeGithubPath(filePath: string): string {
  return filePath
    .split('/')
    .map((seg) => seg.trim())
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export async function testGithubSyncConnection(cfg: SyncConfig): Promise<{
  ok: true;
  owner: string;
  repo: string;
  privateRepo: boolean;
  hasRemoteFile: boolean;
  remoteSha?: string;
}> {
  const { owner, repo } = normalizeGithubRepoFields(cfg.githubOwner, cfg.githubRepo);
  if (!owner || !repo || !cfg.githubToken.trim()) {
    throw new Error('SYNC_GITHUB_MISSING_FIELDS');
  }
  const repoRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    { headers: githubHeaders(cfg.githubToken), cache: 'no-store' }
  );
  if (repoRes.status === 401 || repoRes.status === 403) {
    throw new Error('SYNC_GITHUB_UNAUTHORIZED');
  }
  if (repoRes.status === 404) {
    throw new Error('SYNC_GITHUB_REPO_NOT_FOUND');
  }
  if (!repoRes.ok) {
    throw new Error(`SYNC_GITHUB_HTTP_${repoRes.status}`);
  }
  const repoJson = (await repoRes.json()) as {
    private?: boolean;
    permissions?: { push?: boolean };
  };
  if (repoJson.permissions && repoJson.permissions.push === false) {
    throw new Error('SYNC_GITHUB_READONLY_TOKEN');
  }

  const cleanPath = encodeGithubPath(cfg.githubPath || DEFAULT_GITHUB_PATH);
  const branch = encodeURIComponent(cfg.githubBranch.trim() || DEFAULT_GITHUB_BRANCH);
  const fileRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath}?ref=${branch}`,
    { headers: githubHeaders(cfg.githubToken), cache: 'no-store' }
  );
  if (fileRes.status === 404) {
    return {
      ok: true,
      owner,
      repo,
      privateRepo: Boolean(repoJson.private),
      hasRemoteFile: false,
    };
  }
  if (!fileRes.ok) {
    throw new Error(`SYNC_GITHUB_HTTP_${fileRes.status}`);
  }
  const fileJson = (await fileRes.json()) as { sha?: string };
  return {
    ok: true,
    owner,
    repo,
    privateRepo: Boolean(repoJson.private),
    hasRemoteFile: true,
    remoteSha: fileJson.sha || '',
  };
}

export async function pullGithubSyncEnvelope(
  cfg: SyncConfig
): Promise<{ envelope: SyncEnvelopePayload | null; sha: string }> {
  const { owner, repo } = normalizeGithubRepoFields(cfg.githubOwner, cfg.githubRepo);
  if (!owner || !repo || !cfg.githubToken.trim()) {
    throw new Error('SYNC_GITHUB_MISSING_FIELDS');
  }
  const cleanPath = encodeGithubPath(cfg.githubPath || DEFAULT_GITHUB_PATH);
  const branch = encodeURIComponent(cfg.githubBranch.trim() || DEFAULT_GITHUB_BRANCH);
  const headers = githubHeaders(cfg.githubToken);

  const metaRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath}?ref=${branch}`,
    { headers, cache: 'no-store' }
  );
  if (metaRes.status === 404) {
    return { envelope: null, sha: '' };
  }
  if (metaRes.status === 401 || metaRes.status === 403) {
    throw new Error('SYNC_GITHUB_UNAUTHORIZED');
  }
  if (!metaRes.ok) {
    throw new Error(`SYNC_GITHUB_HTTP_${metaRes.status}`);
  }

  const metaJson = (await metaRes.json()) as {
    sha?: string;
    content?: string;
    encoding?: string;
    size?: number;
  };
  const sha = metaJson.sha || '';
  let base64Content = metaJson.content || '';

  // For payloads > 1 MB, Contents API omits content; retrieve via Git Blobs API (up to 100 MB)
  if (!base64Content && sha) {
    const blobRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(sha)}`,
      { headers, cache: 'no-store' }
    );
    if (!blobRes.ok) {
      throw new Error(`SYNC_GITHUB_HTTP_${blobRes.status}`);
    }
    const blobJson = (await blobRes.json()) as { content?: string };
    base64Content = blobJson.content || '';
  }

  if (!base64Content) {
    return { envelope: null, sha };
  }

  const rawText = new TextDecoder().decode(base64ToBytes(base64Content));
  const encrypted = JSON.parse(rawText) as EncryptedCloudBlob;
  const envelope = await decryptSyncEnvelope(encrypted, cfg.passphrase);
  return { envelope, sha };
}

export async function pushGithubSyncEnvelope(
  cfg: SyncConfig,
  envelope: SyncEnvelopePayload,
  expectedSha: string
): Promise<{ sha: string }> {
  const { owner, repo } = normalizeGithubRepoFields(cfg.githubOwner, cfg.githubRepo);
  const cleanPath = encodeGithubPath(cfg.githubPath || DEFAULT_GITHUB_PATH);
  const branch = cfg.githubBranch.trim() || DEFAULT_GITHUB_BRANCH;
  const headers = {
    ...githubHeaders(cfg.githubToken),
    'Content-Type': 'application/json',
  };

  const encrypted = await encryptSyncEnvelope(envelope, cfg.passphrase);
  const contentBase64 = bytesToBase64(new TextEncoder().encode(JSON.stringify(encrypted)));

  const body: Record<string, unknown> = {
    message: `sync: ${envelope.deviceLabel} (${envelope.exportedAt})`,
    content: contentBase64,
    branch,
  };
  if (expectedSha) {
    body.sha = expectedSha;
  }

  const putRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${cleanPath}`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify(body),
    }
  );
  if (putRes.status === 409 || putRes.status === 422) {
    throw new Error('SYNC_GITHUB_SHA_CONFLICT');
  }
  if (putRes.status === 401 || putRes.status === 403) {
    throw new Error('SYNC_GITHUB_UNAUTHORIZED');
  }
  if (!putRes.ok) {
    throw new Error(`SYNC_GITHUB_HTTP_${putRes.status}`);
  }
  const putJson = (await putRes.json()) as { content?: { sha?: string } };
  return { sha: putJson.content?.sha || '' };
}

export async function testRemoteSyncEndpoint(
  baseUrl: string,
  token: string
): Promise<{ ok: true; storeName?: string; totalProducts?: number }> {
  const cleanUrl = baseUrl.trim().replace(/\/+$/, '');
  if (!cleanUrl || !token.trim()) {
    throw new Error('SYNC_REMOTE_MISSING_FIELDS');
  }
  const res = await fetch(`${cleanUrl}/api/sync/ping`, {
    headers: { 'X-Sync-Token': token.trim() },
    cache: 'no-store',
  });
  if (res.status === 401 || res.status === 403) {
    throw new Error('SYNC_REMOTE_UNAUTHORIZED');
  }
  if (!res.ok) {
    throw new Error(`SYNC_REMOTE_HTTP_${res.status}`);
  }
  const data = (await res.json()) as {
    ok: true;
    storeName?: string;
    totalProducts?: number;
  };
  return data;
}

export async function runBidirectionalSync(
  cfg: SyncConfig,
  callbacks: {
    collectLocal: () => Promise<{
      payload: AppFullBackupPayload;
      tombstones: SyncDeletionTombstone[];
    }>;
    applyMerged: (
      mergedPayload: AppFullBackupPayload,
      mergedTombstones: SyncDeletionTombstone[]
    ) => Promise<ShopSettings>;
  }
): Promise<{
  config: SyncConfig;
  stats: SyncMergeStats;
  settings: ShopSettings | null;
  changedLocally: boolean;
}> {
  if (cfg.mode === 'off') {
    throw new Error('SYNC_NOT_CONFIGURED');
  }

  const localSnapshot = await callbacks.collectLocal();
  const localEnvelope: SyncEnvelopePayload = {
    format: 'gestion-antiquites-sync',
    version: 1,
    exportedAt: new Date().toISOString(),
    deviceId: cfg.deviceId,
    deviceLabel: cfg.deviceLabel,
    payload: localSnapshot.payload,
    tombstones: localSnapshot.tombstones,
  };

  if (cfg.mode === 'remote_server' || cfg.mode === 'lan_pc') {
    const baseUrl = (cfg.mode === 'lan_pc' ? cfg.lanServerUrl : cfg.remoteUrl)
      .trim()
      .replace(/\/+$/, '');
    const token = (cfg.mode === 'lan_pc' ? cfg.lanPairToken : cfg.remoteToken).trim();
    if (!baseUrl || !token) {
      throw new Error('SYNC_REMOTE_MISSING_FIELDS');
    }

    const res = await fetch(`${baseUrl}/api/sync/merge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sync-Token': token,
      },
      body: JSON.stringify(localEnvelope),
    });
    if (res.status === 401 || res.status === 403) {
      throw new Error('SYNC_REMOTE_UNAUTHORIZED');
    }
    if (!res.ok) {
      throw new Error(`SYNC_REMOTE_HTTP_${res.status}`);
    }
    const mergedRes = (await res.json()) as {
      ok: true;
      payload: AppFullBackupPayload;
      tombstones: SyncDeletionTombstone[];
      stats: SyncMergeStats;
    };

    const changedLocally =
      mergedRes.stats.added > 0 || mergedRes.stats.updated > 0 || mergedRes.stats.deleted > 0;
    const settings = changedLocally
      ? await callbacks.applyMerged(mergedRes.payload, mergedRes.tombstones || [])
      : null;

    const updatedCfg = saveSyncConfig({
      ...cfg,
      lastSyncAt: new Date().toISOString(),
      lastSyncSummary: `+${mergedRes.stats.added} / ~${mergedRes.stats.updated} / -${mergedRes.stats.deleted}`,
    });
    return {
      config: updatedCfg,
      stats: mergedRes.stats,
      settings,
      changedLocally,
    };
  }

  // GitHub Encrypted Cloud Sync with automatic conflict retry
  let attempt = 0;
  let lastError: unknown;
  while (attempt < 3) {
    attempt += 1;
    try {
      const pulled = await pullGithubSyncEnvelope(cfg);
      if (!pulled.envelope) {
        const pushed = await pushGithubSyncEnvelope(cfg, localEnvelope, '');
        const stats: SyncMergeStats = {
          added: 0,
          updated: 0,
          deleted: 0,
          totalRecords:
            localSnapshot.payload.products.length +
            localSnapshot.payload.customers.length +
            localSnapshot.payload.salesInvoices.length,
        };
        const updatedCfg = saveSyncConfig({
          ...cfg,
          lastSyncAt: new Date().toISOString(),
          lastRemoteSha: pushed.sha,
          lastSyncSummary: 'Initial cloud upload',
        });
        return { config: updatedCfg, stats, settings: null, changedLocally: false };
      }

      const { mergedPayload, mergedTombstones, stats } = mergeAppPayloadsBidirectional(
        localSnapshot.payload,
        pulled.envelope.payload,
        {
          localTombstones: localSnapshot.tombstones,
          remoteTombstones: pulled.envelope.tombstones,
        }
      );

      const mergedEnvelope: SyncEnvelopePayload = {
        format: 'gestion-antiquites-sync',
        version: 1,
        exportedAt: new Date().toISOString(),
        deviceId: cfg.deviceId,
        deviceLabel: cfg.deviceLabel,
        payload: mergedPayload,
        tombstones: mergedTombstones,
      };

      const changedLocally = stats.added > 0 || stats.updated > 0 || stats.deleted > 0;
      const settings = changedLocally
        ? await callbacks.applyMerged(mergedPayload, mergedTombstones)
        : null;

      // Always check if remote needs our local additions/updates before pushing
      const reverseDiff = mergeAppPayloadsBidirectional(
        pulled.envelope.payload,
        mergedPayload,
        {
          localTombstones: pulled.envelope.tombstones,
          remoteTombstones: mergedTombstones,
        }
      );
      const remoteNeedsUpdate =
        reverseDiff.stats.added > 0 ||
        reverseDiff.stats.updated > 0 ||
        reverseDiff.stats.deleted > 0 ||
        !pulled.sha;

      let nextSha = pulled.sha;
      if (remoteNeedsUpdate) {
        const pushed = await pushGithubSyncEnvelope(cfg, mergedEnvelope, pulled.sha);
        nextSha = pushed.sha || pulled.sha;
      }

      const updatedCfg = saveSyncConfig({
        ...cfg,
        lastSyncAt: new Date().toISOString(),
        lastRemoteSha: nextSha,
        lastSyncSummary: `+${stats.added} / ~${stats.updated} / -${stats.deleted}`,
      });
      return {
        config: updatedCfg,
        stats,
        settings,
        changedLocally,
      };
    } catch (err) {
      lastError = err;
      if (err instanceof Error && err.message === 'SYNC_GITHUB_SHA_CONFLICT' && attempt < 3) {
        continue;
      }
      throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('SYNC_FAILED');
}
