import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { ShareableMediaFile } from './image';

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to encode blob'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function copyTextWithFallback(text: string): Promise<boolean> {
  if (!text || typeof document === 'undefined') return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback below for iOS Safari / non-focused gesture restrictions
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

async function tryCopyText(text: string): Promise<boolean> {
  return copyTextWithFallback(text);
}

export async function tryCopyCardImageToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export async function saveOrShareBlob(
  blob: Blob,
  filename: string,
  shareTitle?: string,
  shareText?: string
): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const base64Data = await blobToBase64(blob);
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: shareTitle || filename,
      text: shareText,
      files: [saved.uri],
      dialogTitle: shareTitle || filename,
    });
    return;
  }

  // On iPhone/iPad Safari & Home Screen Web App, native Share Sheet lets users
  // print via AirPrint, save images to Photos, or save PDFs/Excel directly to Files.
  if (isIosDevice() && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], filename, {
        type: blob.type || 'application/octet-stream',
      });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: shareTitle || filename,
          ...(shareText ? { text: shareText } : {}),
          files: [file],
        });
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      // If NotAllowedError (e.g. gesture timeout after slow generation), fall through to browser download
    }
  }

  triggerBrowserDownload(blob, filename);
}

const DESKTOP_BACKUP_FOLDER_KEY = 'babsaida_desktop_backup_folder';
const BACKUP_HANDLE_DB = 'babsaida_backup_prefs';
const BACKUP_HANDLE_STORE = 'handles';
const BACKUP_DIR_KEY = 'backup_dir';

interface DesktopPcBridge {
  isDesktopPc?: boolean;
  selectBackupFolder?: () => Promise<string | null>;
  saveBackupToFolder?: (
    folderPath: string,
    filename: string,
    base64Data: string
  ) => Promise<{ ok: boolean; filePath?: string; error?: string }>;
}

interface DirectoryHandleLike {
  name: string;
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  getFileHandle: (
    name: string,
    opts?: { create?: boolean }
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

function getDesktopPcBridge(): DesktopPcBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { desktopPc?: DesktopPcBridge };
  return win.desktopPc || null;
}

function openBackupPrefsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(BACKUP_HANDLE_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BACKUP_HANDLE_STORE)) {
        db.createObjectStore(BACKUP_HANDLE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

async function getSavedWebDirectoryHandle(): Promise<DirectoryHandleLike | null> {
  try {
    const db = await openBackupPrefsDb();
    return await new Promise<DirectoryHandleLike | null>((resolve) => {
      const tx = db.transaction(BACKUP_HANDLE_STORE, 'readonly');
      const store = tx.objectStore(BACKUP_HANDLE_STORE);
      const req = store.get(BACKUP_DIR_KEY);
      req.onsuccess = () => resolve((req.result as DirectoryHandleLike) || null);
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

async function saveWebDirectoryHandle(handle: DirectoryHandleLike): Promise<void> {
  const db = await openBackupPrefsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(BACKUP_HANDLE_STORE, 'readwrite');
    const store = tx.objectStore(BACKUP_HANDLE_STORE);
    const req = store.put(handle, BACKUP_DIR_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Failed to save folder handle'));
    tx.oncomplete = () => db.close();
  });
}

async function clearWebDirectoryHandle(): Promise<void> {
  try {
    const db = await openBackupPrefsDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(BACKUP_HANDLE_STORE, 'readwrite');
      const store = tx.objectStore(BACKUP_HANDLE_STORE);
      store.delete(BACKUP_DIR_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // ignore
  }
}

function getPathBaseName(folderPath: string): string {
  const clean = folderPath.replace(/[\\/]+$/, '');
  const parts = clean.split(/[\\/]/);
  return parts[parts.length - 1] || clean;
}

export function isBackupFolderSelectionSupported(): boolean {
  const desktop = getDesktopPcBridge();
  if (desktop?.selectBackupFolder) return true;
  if (typeof window === 'undefined' || Capacitor.isNativePlatform()) return false;
  const win = window as unknown as { showDirectoryPicker?: unknown };
  return typeof win.showDirectoryPicker === 'function';
}

export async function getBackupFolderDisplay(): Promise<{
  custom: boolean;
  name: string;
  fullPath?: string;
}> {
  const desktop = getDesktopPcBridge();
  if (desktop?.selectBackupFolder && typeof localStorage !== 'undefined') {
    const savedPath = (localStorage.getItem(DESKTOP_BACKUP_FOLDER_KEY) || '').trim();
    if (savedPath) {
      return { custom: true, name: getPathBaseName(savedPath), fullPath: savedPath };
    }
    return { custom: false, name: '' };
  }
  const handle = await getSavedWebDirectoryHandle();
  if (handle?.name) {
    return { custom: true, name: handle.name };
  }
  return { custom: false, name: '' };
}

export async function pickBackupDestinationFolder(): Promise<{
  ok: boolean;
  name: string;
  fullPath?: string;
  canceled?: boolean;
  error?: string;
}> {
  const desktop = getDesktopPcBridge();
  if (desktop?.selectBackupFolder) {
    const chosen = await desktop.selectBackupFolder();
    if (!chosen) {
      return { ok: false, name: '', canceled: true };
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DESKTOP_BACKUP_FOLDER_KEY, chosen);
    }
    return { ok: true, name: getPathBaseName(chosen), fullPath: chosen };
  }

  const win =
    typeof window !== 'undefined'
      ? (window as unknown as {
          showDirectoryPicker?: (opts?: {
            id?: string;
            mode?: 'read' | 'readwrite';
          }) => Promise<DirectoryHandleLike>;
        })
      : null;

  if (!win?.showDirectoryPicker) {
    return { ok: false, name: '', error: 'UNSUPPORTED' };
  }

  try {
    const handle = await win.showDirectoryPicker({
      id: 'gestion-antiquites-backup',
      mode: 'readwrite',
    });
    await saveWebDirectoryHandle(handle);
    return { ok: true, name: handle.name || 'Backup' };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, name: '', canceled: true };
    }
    return { ok: false, name: '', error: err instanceof Error ? err.message : 'PICK_FAILED' };
  }
}

export async function resetBackupDestinationFolder(): Promise<void> {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(DESKTOP_BACKUP_FOLDER_KEY);
  }
  await clearWebDirectoryHandle();
}

export async function downloadZipToDownloads(
  blob: Blob,
  filename: string,
  options?: { shareTitle?: string; silentAuto?: boolean }
): Promise<'downloaded' | 'shared' | 'folder'> {
  const desktop = getDesktopPcBridge();
  if (desktop?.saveBackupToFolder && typeof localStorage !== 'undefined') {
    const folderPath = (localStorage.getItem(DESKTOP_BACKUP_FOLDER_KEY) || '').trim();
    if (folderPath) {
      try {
        const base64Data = await blobToBase64(blob);
        const result = await desktop.saveBackupToFolder(folderPath, filename, base64Data);
        if (result?.ok) {
          return 'folder';
        }
      } catch {
        // Fall through to standard download if custom folder fails
      }
    }
  }

  if (!Capacitor.isNativePlatform()) {
    const dirHandle = await getSavedWebDirectoryHandle();
    if (dirHandle) {
      try {
        let perm = dirHandle.queryPermission
          ? await dirHandle.queryPermission({ mode: 'readwrite' })
          : 'granted';
        if (perm === 'prompt' && !options?.silentAuto && dirHandle.requestPermission) {
          perm = await dirHandle.requestPermission({ mode: 'readwrite' });
        }
        if (perm === 'granted') {
          const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(blob);
          await writable.close();
          return 'folder';
        }
      } catch {
        // Fall back to standard browser download if permission or write fails
      }
    }
  }

  if (Capacitor.isNativePlatform()) {
    const base64Data = await blobToBase64(blob);
    try {
      await Filesystem.writeFile({
        path: `GestionAntiquites/${filename}`,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true,
      });
    } catch {
      // Fallback to Cache + Share when Documents permission is restricted
    }
    if (!options?.silentAuto) {
      const cached = await Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });
      await Share.share({
        title: options?.shareTitle || filename,
        files: [cached.uri],
        dialogTitle: options?.shareTitle || filename,
      });
      return 'shared';
    }
    return 'downloaded';
  }

  if (!options?.silentAuto && isIosDevice() && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], filename, { type: 'application/zip' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: options?.shareTitle || filename,
          files: [file],
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'shared';
      }
    }
  }

  triggerBrowserDownload(blob, filename);
  return 'downloaded';
}

export async function downloadBlobs(
  files: Array<{ blob: Blob; filename: string }>,
  shareTitle?: string,
  shareText?: string
): Promise<void> {
  if (files.length === 0) return;

  if (Capacitor.isNativePlatform() || (isIosDevice() && canWebShareFiles())) {
    await shareProductMediaAndText({
      files: files.map((f) => ({
        blob: f.blob,
        filename: f.filename,
        mimeType: f.blob.type || 'image/jpeg',
      })),
      title: shareTitle || files[0].filename,
      text: shareText || '',
      dialogTitle: shareTitle,
    });
    return;
  }

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    if (i > 0) {
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
    triggerBrowserDownload(file.blob, file.filename);
  }
}

export type ShareOutcome = 'shared' | 'downloaded' | 'copied' | 'canceled';

export function canWebShareFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (typeof navigator.canShare !== 'function') {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0])], 'probe.jpg', { type: 'image/jpeg' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareProductMediaAndText(options: {
  files: ShareableMediaFile[];
  title: string;
  text: string;
  dialogTitle?: string;
}): Promise<{ outcome: ShareOutcome; copiedText: boolean }> {
  const { files, title, text, dialogTitle } = options;

  // Always place caption on clipboard best-effort so apps like Facebook
  // (which strip EXTRA_TEXT when receiving images) let the merchant paste immediately.
  const copiedText = await tryCopyText(text);

  if (Capacitor.isNativePlatform()) {
    const batchId = Date.now();
    const uris: string[] = [];

    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      const base64Data = await blobToBase64(f.blob);
      const saved = await Filesystem.writeFile({
        path: `share/${batchId}/${i + 1}-${f.filename}`,
        data: base64Data,
        directory: Directory.Cache,
        recursive: true,
      });
      uris.push(saved.uri);
    }

    try {
      await Share.share({
        title,
        text,
        ...(uris.length > 0 ? { files: uris } : {}),
        dialogTitle: dialogTitle || title,
      });
      return { outcome: 'shared', copiedText };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('cancel') || msg.includes('abort')) {
        return { outcome: 'canceled', copiedText };
      }
      throw err;
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const webFiles = files.map(
      (f) => new File([f.blob], f.filename, { type: f.mimeType || f.blob.type || 'image/jpeg' })
    );

    if (webFiles.length > 0 && navigator.canShare?.({ files: webFiles })) {
      try {
        await navigator.share({ title, text, files: webFiles });
        return { outcome: 'shared', copiedText };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { outcome: 'canceled', copiedText };
        }
        // Some browsers disallow >1 file even when canShare({ files }) returns true:
        // try at least primary photo before falling back to downloads.
        if (webFiles.length > 1 && navigator.canShare?.({ files: [webFiles[0]] })) {
          try {
            await navigator.share({ title, text, files: [webFiles[0]] });
            return { outcome: 'shared', copiedText };
          } catch (singleErr) {
            if (singleErr instanceof DOMException && singleErr.name === 'AbortError') {
              return { outcome: 'canceled', copiedText };
            }
          }
        }
      }
    }
  }

  // Fallback (e.g. desktop browsers without navigator.share({ files })):
  // download every product photo and keep text copied to clipboard.
  if (files.length > 0) {
    await downloadBlobs(files, title, text);
    return { outcome: 'downloaded', copiedText };
  }

  return { outcome: copiedText ? 'copied' : 'canceled', copiedText };
}
