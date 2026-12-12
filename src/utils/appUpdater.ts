import { Capacitor } from '@capacitor/core';
import type { Language } from '../types';

declare const __APP_VERSION__: string;
declare const __ANDROID_VERSION_CODE__: string;
declare const __UPDATE_MANIFEST_URL__: string;
declare const __DEFAULT_PUBLIC_APP_URL__: string;

export type AppRuntimePlatform = 'windows' | 'mac' | 'android' | 'ios' | 'web';

export interface RemotePlatformReleaseInfo {
  version: string;
  versionCode?: number;
  url: string;
  secondaryUrl?: string;
  releasePageUrl?: string;
}

export interface RemoteUpdateManifest {
  version: string;
  releasedAt?: string;
  notesFr?: string;
  notesEn?: string;
  notesEs?: string;
  notesAr?: string;
  mandatory?: boolean;
  platforms?: Partial<Record<'windows' | 'mac' | 'android' | 'web', RemotePlatformReleaseInfo>>;
}

export interface AppUpdateCheckResult {
  status: 'available' | 'up_to_date' | 'offline' | 'not_configured' | 'error';
  platform: AppRuntimePlatform;
  localVersion: string;
  localVersionCode: number;
  remoteVersion: string;
  downloadUrl: string;
  secondaryUrl: string;
  releasePageUrl: string;
  notes: string;
  releasedAt: string;
  mandatory: boolean;
  pwaWaiting?: boolean;
  errorMessage?: string;
}

const DISMISSED_UPDATE_KEY = 'babsaida_dismissed_update_version';

let pwaUpdateRunner: ((reloadPage?: boolean) => Promise<void>) | null = null;
let pwaUpdateWaitingFlag = false;

export function setPwaUpdateRunner(runner: (reloadPage?: boolean) => Promise<void>): void {
  pwaUpdateRunner = runner;
}

export function notifyPwaUpdateReady(): void {
  pwaUpdateWaitingFlag = true;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('app-pwa-update-ready'));
  }
}

export function isPwaUpdateWaiting(): boolean {
  return pwaUpdateWaitingFlag;
}

export async function applyPwaUpdateNow(): Promise<void> {
  if (pwaUpdateRunner) {
    await pwaUpdateRunner(true);
    return;
  }
  if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

export function detectRuntimePlatform(): AppRuntimePlatform {
  if (typeof window !== 'undefined') {
    const desktop = (
      window as unknown as { desktopPc?: { isDesktopPc?: boolean; platform?: string } }
    ).desktopPc;
    if (desktop?.isDesktopPc) {
      return desktop.platform === 'darwin' ? 'mac' : 'windows';
    }
  }
  if (Capacitor.isNativePlatform()) {
    const p = Capacitor.getPlatform();
    if (p === 'android') return 'android';
    if (p === 'ios') return 'ios';
  }
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || '';
    const isIosUa =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIosUa) return 'ios';
  }
  return 'web';
}

export async function getLocalAppVersion(): Promise<{
  version: string;
  versionCode: number;
}> {
  const embeddedVersion =
    typeof __APP_VERSION__ !== 'undefined' && String(__APP_VERSION__ || '').trim()
      ? String(__APP_VERSION__).trim()
      : '1.0.0';
  const embeddedCode =
    typeof __ANDROID_VERSION_CODE__ !== 'undefined'
      ? Number.parseInt(String(__ANDROID_VERSION_CODE__ || '0'), 10) || 0
      : 0;

  if (typeof window !== 'undefined') {
    const desktop = (
      window as unknown as {
        desktopPc?: { isDesktopPc?: boolean; getAppVersion?: () => Promise<string> };
      }
    ).desktopPc;
    if (desktop?.isDesktopPc && typeof desktop.getAppVersion === 'function') {
      try {
        const desktopVer = (await desktop.getAppVersion()) || '';
        if (desktopVer.trim()) {
          return {
            version: compareSemver(embeddedVersion, desktopVer.trim()) > 0
              ? embeddedVersion
              : desktopVer.trim(),
            versionCode: embeddedCode,
          };
        }
      } catch {
        // Fallback to embedded version
      }
    }
  }

  return {
    version: embeddedVersion,
    versionCode: embeddedCode,
  };
}

export function compareSemver(a: string, b: string): number {
  const parseParts = (raw: string): number[] => {
    const cleaned = String(raw || '')
      .trim()
      .replace(/^v/i, '')
      .split(/[+-]/)[0];
    return cleaned
      .split('.')
      .map((part) => Number.parseInt(part.replace(/[^\d]/g, ''), 10) || 0);
  };
  const pa = parseParts(a);
  const pb = parseParts(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function isSafeHttpsUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isPreviewOrLocalHost(hostname: string): boolean {
  const h = (hostname || '').trim().toLowerCase();
  return (
    !h ||
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    /^ais-(dev|pre)-/i.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  );
}

export function getUpdateManifestUrl(customPublicAppUrl?: string): string {
  const bakedManifestUrl =
    typeof __UPDATE_MANIFEST_URL__ !== 'undefined' ? String(__UPDATE_MANIFEST_URL__ || '').trim() : '';
  if (isSafeHttpsUrl(bakedManifestUrl)) {
    return bakedManifestUrl;
  }

  const candidatePublic =
    (customPublicAppUrl || '').trim() ||
    (typeof __DEFAULT_PUBLIC_APP_URL__ !== 'undefined'
      ? String(__DEFAULT_PUBLIC_APP_URL__ || '').trim()
      : '');
  if (candidatePublic) {
    try {
      const parsed = new URL(
        /^https?:\/\//i.test(candidatePublic) ? candidatePublic : `https://${candidatePublic}`
      );
      if (parsed.protocol === 'https:' && !isPreviewOrLocalHost(parsed.hostname)) {
        const cleanPath = parsed.pathname.replace(/\/index\.html$/i, '').replace(/\/+$/, '');
        return `${parsed.origin}${cleanPath}/version.json`;
      }
    } catch {
      // Ignore invalid URL
    }
  }

  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    if (!isPreviewOrLocalHost(window.location.hostname)) {
      const viteBase = (import.meta.env?.BASE_URL || '/').replace(/\/+$/, '');
      return `${window.location.origin}${viteBase}/version.json`;
    }
  }

  return '';
}

export function isUpdateVersionDismissed(version: string): boolean {
  try {
    return sessionStorage.getItem(DISMISSED_UPDATE_KEY) === version.trim();
  } catch {
    return false;
  }
}

export function dismissUpdateVersionForSession(version: string): void {
  try {
    sessionStorage.setItem(DISMISSED_UPDATE_KEY, version.trim());
  } catch {
    // Ignore storage errors
  }
}

export async function openSafeUpdateUrl(url: string): Promise<void> {
  if (!isSafeHttpsUrl(url)) return;
  if (typeof window !== 'undefined') {
    const desktop = (
      window as unknown as {
        desktopPc?: { isDesktopPc?: boolean; openExternal?: (target: string) => Promise<{ ok: boolean }> };
      }
    ).desktopPc;
    if (desktop?.isDesktopPc && typeof desktop.openExternal === 'function') {
      try {
        const res = await desktop.openExternal(url);
        if (res?.ok) return;
      } catch {
        // Fallback to anchor link
      }
    }
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }
}

export async function checkForAppUpdate(options?: {
  lang?: Language;
  publicAppUrl?: string;
  timeoutMs?: number;
  pwaWaiting?: boolean;
}): Promise<AppUpdateCheckResult> {
  const lang: Language =
    options?.lang === 'ar'
      ? 'ar'
      : options?.lang === 'en'
        ? 'en'
        : options?.lang === 'es'
          ? 'es'
          : 'fr';
  const platform = detectRuntimePlatform();
  const { version: localVersion, versionCode: localVersionCode } = await getLocalAppVersion();

  if (options?.pwaWaiting && (platform === 'ios' || platform === 'web')) {
    return {
      status: 'available',
      platform,
      localVersion,
      localVersionCode,
      remoteVersion: localVersion,
      downloadUrl: '',
      secondaryUrl: '',
      releasePageUrl: '',
      notes: '',
      releasedAt: new Date().toISOString(),
      mandatory: false,
      pwaWaiting: true,
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      platform,
      localVersion,
      localVersionCode,
      remoteVersion: localVersion,
      downloadUrl: '',
      secondaryUrl: '',
      releasePageUrl: '',
      notes: '',
      releasedAt: '',
      mandatory: false,
    };
  }

  const manifestUrl = getUpdateManifestUrl(options?.publicAppUrl);
  if (!manifestUrl) {
    return {
      status: 'not_configured',
      platform,
      localVersion,
      localVersionCode,
      remoteVersion: localVersion,
      downloadUrl: '',
      secondaryUrl: '',
      releasePageUrl: '',
      notes: '',
      releasedAt: '',
      mandatory: false,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 7000);
  try {
    const sep = manifestUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${manifestUrl}${sep}t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        status: 'error',
        platform,
        localVersion,
        localVersionCode,
        remoteVersion: localVersion,
        downloadUrl: '',
        secondaryUrl: '',
        releasePageUrl: '',
        notes: '',
        releasedAt: '',
        mandatory: false,
        errorMessage: `HTTP ${res.status}`,
      };
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType && !contentType.toLowerCase().includes('json')) {
      return {
        status: 'error',
        platform,
        localVersion,
        localVersionCode,
        remoteVersion: localVersion,
        downloadUrl: '',
        secondaryUrl: '',
        releasePageUrl: '',
        notes: '',
        releasedAt: '',
        mandatory: false,
        errorMessage: 'INVALID_MANIFEST_TYPE',
      };
    }

    const data = (await res.json()) as RemoteUpdateManifest;
    const platformKey: 'windows' | 'mac' | 'android' | 'web' =
      platform === 'ios' ? 'web' : platform;
    const platformEntry = data?.platforms?.[platformKey];
    const remoteVersion = String(platformEntry?.version || data?.version || '').trim();
    const remoteAndroidCode = Number(platformEntry?.versionCode || 0) || 0;

    if (!remoteVersion) {
      return {
        status: 'up_to_date',
        platform,
        localVersion,
        localVersionCode,
        remoteVersion: localVersion,
        downloadUrl: '',
        secondaryUrl: '',
        releasePageUrl: '',
        notes: '',
        releasedAt: String(data?.releasedAt || ''),
        mandatory: false,
      };
    }

    const semverNewer = compareSemver(remoteVersion, localVersion) > 0;
    const androidCodeNewer =
      platform === 'android' &&
      localVersionCode > 0 &&
      remoteAndroidCode > localVersionCode &&
      compareSemver(remoteVersion, localVersion) >= 0;

    const available = semverNewer || androidCodeNewer;
    const downloadUrl = isSafeHttpsUrl(platformEntry?.url) ? platformEntry.url : '';
    const secondaryUrl = isSafeHttpsUrl(platformEntry?.secondaryUrl)
      ? platformEntry.secondaryUrl
      : '';
    const releasePageUrl = isSafeHttpsUrl(platformEntry?.releasePageUrl)
      ? platformEntry.releasePageUrl
      : '';
    const notes =
      lang === 'ar'
        ? String(data?.notesAr || data?.notesEn || data?.notesEs || data?.notesFr || '').trim()
        : lang === 'en'
          ? String(data?.notesEn || data?.notesFr || data?.notesEs || data?.notesAr || '').trim()
          : lang === 'es'
            ? String(data?.notesEs || data?.notesFr || data?.notesEn || data?.notesAr || '').trim()
            : String(data?.notesFr || data?.notesEn || data?.notesEs || data?.notesAr || '').trim();

    return {
      status: available ? 'available' : 'up_to_date',
      platform,
      localVersion,
      localVersionCode,
      remoteVersion,
      downloadUrl,
      secondaryUrl,
      releasePageUrl,
      notes,
      releasedAt: String(data?.releasedAt || ''),
      mandatory: Boolean(data?.mandatory),
      pwaWaiting: Boolean(options?.pwaWaiting),
    };
  } catch (err) {
    return {
      status: 'error',
      platform,
      localVersion,
      localVersionCode,
      remoteVersion: localVersion,
      downloadUrl: '',
      secondaryUrl: '',
      releasePageUrl: '',
      notes: '',
      releasedAt: '',
      mandatory: false,
      errorMessage: err instanceof Error ? err.message : 'UPDATE_CHECK_FAILED',
    };
  } finally {
    clearTimeout(timer);
  }
}
