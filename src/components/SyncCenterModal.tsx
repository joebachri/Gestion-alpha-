import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Archive,
  Camera,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  Link2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import type { LanSyncServerStatus, Language, SyncConfig } from '../types';
import { getIntlLocale, translations } from '../i18n';
import { generateQrDataUrl } from '../utils/qr';
import {
  buildCloudPairingQrString,
  normalizeGithubRepoFields,
  parseSyncPairingQrInput,
  saveSyncConfig,
  testGithubSyncConnection,
  testRemoteSyncEndpoint,
} from '../utils/cloudSync';
import { fetchLanSyncStatusApi, updateLanSyncConfigApi } from '../utils/api';

interface SyncCenterModalProps {
  isOpen: boolean;
  lang: Language;
  syncConfig: SyncConfig;
  syncing: boolean;
  lastError: string;
  onClose: () => void;
  onUpdateConfig: (next: SyncConfig) => void;
  onSyncNow: (overrideConfig?: SyncConfig) => Promise<void>;
  onExportZip: () => Promise<void> | void;
  onMergeZipFile: (file: File) => Promise<void>;
  onNotify?: (msg: string) => void;
}

function formatSyncErrorMessage(codeOrMsg: string, lang: Language): string {
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  switch (codeOrMsg) {
    case 'SYNC_GITHUB_MISSING_FIELDS':
      return isAr
        ? 'يرجى إدخال اسم الحساب، اسم المستودع الخاص، ورمز GitHub Token.'
        : isEn
          ? 'Please enter the GitHub account, private repository name, and GitHub Token.'
          : isEs
            ? 'Por favor, introduce la cuenta de GitHub, el repositorio privado y el Token de GitHub.'
            : 'Veuillez saisir le compte GitHub, le dépôt privé et le Token GitHub.';
    case 'SYNC_GITHUB_UNAUTHORIZED':
      return isAr
        ? 'رمز GitHub Token غير صالح أو لا يملك صلاحية الوصول إلى هذا المستودع.'
        : isEn
          ? 'GitHub Token rejected or expired. Check Contents (Read & Write) permissions.'
          : isEs
            ? 'Token de GitHub rechazado o caducado. Comprueba los permisos Contents (Read & Write).'
            : 'Token GitHub refusé ou expiré. Vérifiez les droits Contents (Read & Write).';
    case 'SYNC_GITHUB_REPO_NOT_FOUND':
      return isAr
        ? 'المستودع غير موجود على GitHub أو غير متاح بهذا الرمز.'
        : isEn
          ? 'GitHub repository not found. Check the exact name (e.g. joebachri/gestion-sync).'
          : isEs
            ? 'Repositorio de GitHub no encontrado. Comprueba el nombre exacto (ej: joebachri/gestion-sync).'
            : 'Dépôt GitHub introuvable. Vérifiez le nom exact (ex: joebachri/gestion-sync).';
    case 'SYNC_GITHUB_READONLY_TOKEN':
      return isAr
        ? 'هذا الرمز للقراءة فقط. يجب تفعيل صلاحية الكتابة (Contents: Read & Write).'
        : isEn
          ? 'This token is read-only. Enable Contents: Read & Write.'
          : isEs
            ? 'Este Token es de solo lectura. Activa Contents: Read & Write.'
            : 'Ce Token est en lecture seule. Activez Contents : Read & Write.';
    case 'SYNC_PASSPHRASE_TOO_SHORT':
      return isAr
        ? 'يجب أن تحتوي كلمة سر التشفير على 4 أحرف على الأقل.'
        : isEn
          ? 'Encryption passphrase must be at least 4 characters long.'
          : isEs
            ? 'La contraseña de cifrado debe tener al menos 4 caracteres.'
            : 'Le mot de passe de chiffrement doit contenir au moins 4 caractères.';
    case 'SYNC_WRONG_PASSPHRASE':
      return isAr
        ? 'كلمة سر التشفير غير مطابقة للبيانات السحابية. استعمل نفس كلمة السر في كل الأجهزة.'
        : isEn
          ? 'Incorrect encryption passphrase. Use the same passphrase on all your devices.'
          : isEs
            ? 'Contraseña de cifrado incorrecta. Usa la misma contraseña en todos tus dispositivos.'
            : 'Mot de passe de chiffrement incorrect. Utilisez le même mot de passe sur tous vos appareils.';
    case 'SYNC_CRYPTO_HTTPS_REQUIRED':
      return isAr
        ? 'يتطلب التشفير السحابي اتصال HTTPS آمن.'
        : isEn
          ? 'Cloud encryption requires a secure HTTPS page (or the PC/Android app).'
          : isEs
            ? 'El cifrado en la nube requiere una página HTTPS segura (o la app de PC/Android).'
            : 'Le chiffrement cloud nécessite une page sécurisée HTTPS (ou l’app PC/Android).';
    case 'SYNC_REMOTE_MISSING_FIELDS':
      return isAr
        ? 'يرجى إدخال رابط الخادم ورمز الربط.'
        : isEn
          ? 'Please enter the server address and pairing token.'
          : isEs
            ? 'Por favor, introduce la dirección del servidor y el código de vinculación.'
            : 'Veuillez saisir l’adresse du serveur et le code d’appairage.';
    case 'SYNC_REMOTE_UNAUTHORIZED':
      return isAr
        ? 'رمز الربط غير صحيح.'
        : isEn
          ? 'Pairing token rejected by the remote server / PC.'
          : isEs
            ? 'Código de vinculación rechazado por el servidor remoto / PC.'
            : 'Code d’appairage refusé par le serveur distant / PC.';
    default:
      if (/MIXED_CONTENT|Failed to fetch|NetworkError/i.test(codeOrMsg)) {
        return isAr
          ? 'تعذر الاتصال بالخادم. إذا كنت على Wi-Fi على iPhone Safari عبر GitHub، استعمل زر « فتح التطبيق مباشرة على الحاسوب » أو فعّل المزامنة السحابية 4G/5G.'
          : isEn
            ? 'Connection failed. On iPhone Safari (HTTPS) to a local Wi-Fi PC (HTTP), use "Open app live on PC" or enable 4G/5G Cloud sync.'
            : isEs
              ? 'Conexión imposible. En iPhone Safari (HTTPS) hacia un PC Wi-Fi local (HTTP), usa «Abrir la app en directo en el PC» o activa el modo Nube 4G/5G.'
              : 'Connexion impossible. Sur iPhone Safari (HTTPS) vers un PC Wi-Fi local (HTTP), utilisez « Ouvrir l’app en direct sur le PC » ou activez le mode Cloud 4G/5G.';
      }
      return (
        codeOrMsg ||
        (isAr
          ? 'خطأ في المزامنة.'
          : isEn
            ? 'Synchronization error.'
            : isEs
              ? 'Error de sincronización.'
              : 'Erreur de synchronisation.')
      );
  }
}

export function SyncCenterModal({
  isOpen,
  lang,
  syncConfig,
  syncing,
  lastError,
  onClose,
  onUpdateConfig,
  onSyncNow,
  onExportZip,
  onMergeZipFile,
  onNotify,
}: SyncCenterModalProps) {
  const t = translations[lang];
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isEs = lang === 'es';

  const [tab, setTab] = useState<'cloud' | 'wifi' | 'zip'>(() =>
    syncConfig.mode === 'lan_pc' ? 'wifi' : 'cloud'
  );
  const [cloudKind, setCloudKind] = useState<'github' | 'remote_server'>(() =>
    syncConfig.mode === 'remote_server' ? 'remote_server' : 'github'
  );

  const [githubOwner, setGithubOwner] = useState(syncConfig.githubOwner);
  const [githubRepo, setGithubRepo] = useState(syncConfig.githubRepo);
  const [githubBranch, setGithubBranch] = useState(syncConfig.githubBranch || 'main');
  const [githubToken, setGithubToken] = useState(syncConfig.githubToken);
  const [passphrase, setPassphrase] = useState(syncConfig.passphrase);
  const [remoteUrl, setRemoteUrl] = useState(syncConfig.remoteUrl);
  const [remoteToken, setRemoteToken] = useState(syncConfig.remoteToken);
  const [lanServerUrl, setLanServerUrl] = useState(syncConfig.lanServerUrl);
  const [lanPairToken, setLanPairToken] = useState(syncConfig.lanPairToken);

  const [testing, setTesting] = useState(false);
  const [localError, setLocalError] = useState('');
  const [localSuccess, setLocalSuccess] = useState('');

  const [lanStatus, setLanStatus] = useState<LanSyncServerStatus | null>(null);
  const [lanBusy, setLanBusy] = useState(false);
  const [selectedLanIdx, setSelectedLanIdx] = useState(0);
  const [lanQrDataUrl, setLanQrDataUrl] = useState('');

  const [showPairQr, setShowPairQr] = useState(false);
  const [pairQrDataUrl, setPairQrDataUrl] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const [manualQrText, setManualQrText] = useState('');

  const [mergingZip, setMergingZip] = useState(false);
  const zipFileInputRef = useRef<HTMLInputElement | null>(null);
  const qrImgInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setScannerOpen(false);
      setLocalError('');
      setLocalSuccess('');
      return;
    }
    setGithubOwner(syncConfig.githubOwner);
    setGithubRepo(syncConfig.githubRepo);
    setGithubBranch(syncConfig.githubBranch || 'main');
    setGithubToken(syncConfig.githubToken);
    setPassphrase(syncConfig.passphrase);
    setRemoteUrl(syncConfig.remoteUrl);
    setRemoteToken(syncConfig.remoteToken);
    setLanServerUrl(syncConfig.lanServerUrl);
    setLanPairToken(syncConfig.lanPairToken);
    if (syncConfig.mode === 'remote_server') setCloudKind('remote_server');
    if (syncConfig.mode === 'github') setCloudKind('github');

    void fetchLanSyncStatusApi().then((st) => {
      setLanStatus(st);
      setSelectedLanIdx(0);
    });
  }, [isOpen, syncConfig]);

  const activeLanPairUrl = lanStatus?.pairUrls?.[selectedLanIdx] || lanStatus?.pairUrls?.[0] || '';
  const activeLanBaseUrl = lanStatus?.urls?.[selectedLanIdx] || lanStatus?.urls?.[0] || '';

  useEffect(() => {
    if (!isOpen || !lanStatus?.running || !activeLanPairUrl) {
      setLanQrDataUrl('');
      return;
    }
    let cancelled = false;
    void generateQrDataUrl(activeLanPairUrl, 200).then((url) => {
      if (!cancelled) setLanQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, lanStatus?.running, activeLanPairUrl]);

  useEffect(() => {
    if (!isOpen || !showPairQr) {
      setPairQrDataUrl('');
      return;
    }
    const qrText = buildCloudPairingQrString(syncConfig);
    if (!qrText) {
      setPairQrDataUrl('');
      return;
    }
    let cancelled = false;
    void generateQrDataUrl(qrText, 210).then((url) => {
      if (!cancelled) setPairQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, showPairQr, syncConfig]);

  const stopCamera = () => {
    if (streamRef.current) {
      for (const tr of streamRef.current.getTracks()) tr.stop();
      streamRef.current = null;
    }
  };

  const applyScannedQrText = (rawText: string) => {
    const parsed = parseSyncPairingQrInput(rawText);
    if (!parsed) {
      setScannerError(t.syncPairScanInvalid);
      return false;
    }
    stopCamera();
    setScannerOpen(false);
    setScannerError('');

    const nextCfg = saveSyncConfig({
      ...syncConfig,
      ...parsed,
      mode: parsed.mode || syncConfig.mode,
      autoSync: true,
    });
    onUpdateConfig(nextCfg);

    if (nextCfg.mode === 'github') {
      setTab('cloud');
      setCloudKind('github');
      setGithubOwner(nextCfg.githubOwner);
      setGithubRepo(nextCfg.githubRepo);
      setGithubBranch(nextCfg.githubBranch);
      setGithubToken(nextCfg.githubToken);
      setPassphrase(nextCfg.passphrase);
    } else if (nextCfg.mode === 'remote_server') {
      setTab('cloud');
      setCloudKind('remote_server');
      setRemoteUrl(nextCfg.remoteUrl);
      setRemoteToken(nextCfg.remoteToken);
    } else if (nextCfg.mode === 'lan_pc') {
      setTab('wifi');
      setLanServerUrl(nextCfg.lanServerUrl);
      setLanPairToken(nextCfg.lanPairToken);
    }

    setLocalSuccess(t.syncPairScanSuccess);
    onNotify?.(t.syncPairScanSuccess);
    void onSyncNow(nextCfg);
    return true;
  };

  useEffect(() => {
    if (!scannerOpen) {
      stopCamera();
      return;
    }
    let cancelled = false;
    let rafId = 0;

    const start = async () => {
      setScannerError('');
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setScannerError(t.cameraFallbackHint);
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          for (const tr of stream.getTracks()) tr.stop();
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const tick = () => {
          if (cancelled) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2 && v.videoWidth > 0 && ctx) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code?.data) {
              if (applyScannedQrText(code.data)) return;
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setScannerError(t.cameraFallbackHint);
        }
      }
    };

    void start();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [scannerOpen]);

  if (!isOpen) return null;

  const handleQrImagePick = async (file: File) => {
    setScannerError('');
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(bitmap, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imgData.data, imgData.width, imgData.height);
      if (code?.data) {
        applyScannedQrText(code.data);
      } else {
        setScannerError(t.syncPairScanInvalid);
      }
    } catch {
      setScannerError(t.syncPairScanInvalid);
    }
  };

  const handleSaveAndTestCloud = async () => {
    setTesting(true);
    setLocalError('');
    setLocalSuccess('');
    try {
      if (cloudKind === 'github') {
        const { owner, repo } = normalizeGithubRepoFields(githubOwner, githubRepo);
        setGithubOwner(owner);
        setGithubRepo(repo);
        if (passphrase.trim().length < 4) {
          throw new Error('SYNC_PASSPHRASE_TOO_SHORT');
        }
        const candidate = saveSyncConfig({
          ...syncConfig,
          mode: 'github',
          githubOwner: owner,
          githubRepo: repo,
          githubBranch: githubBranch.trim() || 'main',
          githubToken: githubToken.trim(),
          passphrase: passphrase.trim(),
        });
        await testGithubSyncConnection(candidate);
        onUpdateConfig(candidate);
        await onSyncNow(candidate);
        setLocalSuccess(t.syncSuccessToast);
      } else {
        const cleanUrl = remoteUrl.trim().replace(/\/+$/, '');
        const cleanToken = remoteToken.trim();
        await testRemoteSyncEndpoint(cleanUrl, cleanToken);
        const candidate = saveSyncConfig({
          ...syncConfig,
          mode: 'remote_server',
          remoteUrl: cleanUrl,
          remoteToken: cleanToken,
        });
        onUpdateConfig(candidate);
        await onSyncNow(candidate);
        setLocalSuccess(t.syncSuccessToast);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SYNC_FAILED';
      setLocalError(formatSyncErrorMessage(msg, lang));
    } finally {
      setTesting(false);
    }
  };

  const handleConnectLanClient = async () => {
    setTesting(true);
    setLocalError('');
    setLocalSuccess('');
    try {
      const cleanUrl = lanServerUrl.trim().replace(/\/+$/, '');
      const cleanToken = lanPairToken.trim();
      await testRemoteSyncEndpoint(cleanUrl, cleanToken);
      const candidate = saveSyncConfig({
        ...syncConfig,
        mode: 'lan_pc',
        lanServerUrl: cleanUrl,
        lanPairToken: cleanToken,
      });
      onUpdateConfig(candidate);
      await onSyncNow(candidate);
      setLocalSuccess(t.syncSuccessToast);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'SYNC_FAILED';
      setLocalError(formatSyncErrorMessage(msg, lang));
    } finally {
      setTesting(false);
    }
  };

  const handleToggleLanHost = async (enabled: boolean) => {
    setLanBusy(true);
    setLocalError('');
    try {
      const st = await updateLanSyncConfigApi({ enabled, port: lanStatus?.port || 3845 });
      setLanStatus(st);
      if (st.error) {
        setLocalError(st.error);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'LAN_CONFIG_FAILED');
    } finally {
      setLanBusy(false);
    }
  };

  const handleRegenerateLanToken = async () => {
    setLanBusy(true);
    try {
      const st = await updateLanSyncConfigApi({ regenerateToken: true });
      setLanStatus(st);
    } finally {
      setLanBusy(false);
    }
  };

  const handleDisableSync = () => {
    const next = saveSyncConfig({
      ...syncConfig,
      mode: 'off',
    });
    onUpdateConfig(next);
    setShowPairQr(false);
    setLocalSuccess('');
    setLocalError('');
  };

  const handleCopyText = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onNotify?.(t.copied);
    } catch {
      // ignore clipboard errors
    }
  };

  const isHttpsPage =
    typeof window !== 'undefined' && window.location.protocol === 'https:';
  const isHttpLanTarget = /^http:\/\//i.test(lanServerUrl.trim());
  const isCapacitorNative =
    typeof window !== 'undefined' &&
    Boolean((window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
  const hasMixedContentRisk = isHttpsPage && !isCapacitorNative && isHttpLanTarget;

  const effectiveError = localError || (lastError ? formatSyncErrorMessage(lastError, lang) : '');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-center-title"
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#DCE7E0] bg-white p-5 shadow-2xl sm:p-6 dark:border-[#1E3A2D] dark:bg-[#0D1E16]"
      >
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#ECF7F1] text-[#115E3B] dark:bg-[#143325] dark:text-[#34D399]">
              <RefreshCw className={`h-5 w-5 ${syncing ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <h2
                id="sync-center-title"
                className="font-display text-lg font-bold text-[#0B1F16] dark:text-[#F2F9F5]"
              >
                {t.syncModalTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[#335947] dark:text-[#9EC0AE]">
                {t.syncModalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE7E0] text-[#335947] hover:bg-[#F7FAF8] dark:border-[#1E3A2D] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Status Card */}
        <div className="mb-4 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    syncConfig.mode !== 'off'
                      ? 'bg-[#ECF7F1] text-[#115E3B] dark:bg-[#143325] dark:text-[#34D399]'
                      : 'bg-slate-200/70 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {syncing
                    ? t.syncStatusSyncing
                    : syncConfig.mode !== 'off'
                    ? `${t.syncStatusActive} (${
                        syncConfig.mode === 'github'
                          ? 'Cloud GitHub'
                          : syncConfig.mode === 'remote_server'
                          ? isAr
                            ? 'خادم HTTPS'
                            : isEn
                              ? 'HTTPS Server'
                              : isEs
                                ? 'Servidor HTTPS'
                                : 'Serveur HTTPS'
                          : 'Wi-Fi PC'
                      })`
                    : t.syncStatusOff}
                </span>
                <span className="text-[11px] font-medium text-[#335947] dark:text-[#9EC0AE]">
                  {t.syncDeviceLabelPrefix}{' '}
                  <strong className="text-[#0B1F16] dark:text-[#F2F9F5]">
                    {syncConfig.deviceLabel}
                  </strong>
                </span>
              </div>
              <p className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                {t.syncLastSyncLabel}{' '}
                {syncConfig.lastSyncAt
                  ? `${new Date(syncConfig.lastSyncAt).toLocaleString(
                      getIntlLocale(lang)
                    )}${syncConfig.lastSyncSummary ? ` (${syncConfig.lastSyncSummary})` : ''}`
                  : t.syncNeverLabel}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {syncConfig.mode !== 'off' && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void onSyncNow()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3.5 text-xs font-bold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  <span>{t.syncNowBtn}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setScannerOpen((v) => !v)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#115E3B]/35 bg-white px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#34D399]/35 dark:bg-[#0F2119] dark:text-[#34D399]"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>{t.syncScanPairQrBtn}</span>
              </button>
            </div>
          </div>

          {syncConfig.mode !== 'off' && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE7E0] pt-2.5 dark:border-[#1E3A2D]">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#0B1F16] dark:text-[#F2F9F5]">
                <input
                  type="checkbox"
                  checked={syncConfig.autoSync}
                  onChange={(e) => {
                    const next = saveSyncConfig({
                      ...syncConfig,
                      autoSync: e.target.checked,
                    });
                    onUpdateConfig(next);
                  }}
                  className="h-4 w-4 accent-[#115E3B] dark:accent-[#10B981]"
                />
                <span>{t.syncAutoLabel}</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPairQr((v) => !v)}
                  className="text-xs font-semibold text-[#115E3B] underline hover:opacity-80 dark:text-[#34D399]"
                >
                  {showPairQr ? t.syncHidePairQrBtn : t.syncShowPairQrBtn}
                </button>
                <button
                  type="button"
                  onClick={handleDisableSync}
                  className="text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
                >
                  {t.syncDisableBtn}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Camera QR Scanner Inline Drawer */}
        {scannerOpen && (
          <div className="mb-4 rounded-2xl border border-[#115E3B]/35 bg-[#ECF7F1]/70 p-4 dark:border-[#34D399]/35 dark:bg-[#10261C]">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
                <Camera className="h-4 w-4" />
                <span>{t.syncScanPairQrBtn}</span>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                className="text-xs font-semibold text-[#335947] hover:underline dark:text-[#9EC0AE]"
              >
                {t.close}
              </button>
            </div>

            <div className="relative overflow-hidden rounded-xl bg-black">
              <video
                ref={videoRef}
                muted
                playsInline
                className="max-h-56 w-full object-cover"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => qrImgInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t.importFromPhone}</span>
              </button>
              <input
                ref={qrImgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleQrImagePick(f);
                }}
              />
              <div className="flex flex-1 items-center gap-1.5">
                <input
                  type="text"
                  dir="ltr"
                  value={manualQrText}
                  onChange={(e) => setManualQrText(e.target.value)}
                  placeholder={
                    isAr
                      ? 'GASYNC1:... أو http://192.168...'
                      : isEn
                        ? 'GASYNC1:... or http://192.168...'
                        : isEs
                          ? 'GASYNC1:... o http://192.168...'
                          : 'GASYNC1:... ou http://192.168...'
                  }
                  className="min-h-[38px] flex-1 rounded-xl border border-[#DCE7E0] bg-white px-2.5 text-xs text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
                <button
                  type="button"
                  onClick={() => applyScannedQrText(manualQrText)}
                  className="min-h-[38px] rounded-xl bg-[#115E3B] px-3 text-xs font-bold text-white dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  OK
                </button>
              </div>
            </div>

            {scannerError && (
              <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">
                {scannerError}
              </p>
            )}
          </div>
        )}

        {/* Pairing QR Display */}
        {showPairQr && pairQrDataUrl && (
          <div className="mb-4 flex flex-col items-center rounded-2xl border border-[#115E3B]/30 bg-[#ECF7F1]/60 p-4 text-center dark:border-[#34D399]/30 dark:bg-[#10261C]">
            <img
              src={pairQrDataUrl}
              alt="QR Jumelage"
              className="h-44 w-44 rounded-xl border border-[#DCE7E0] bg-white p-2"
            />
            <p className="mt-2 max-w-md text-xs text-[#335947] dark:text-[#9EC0AE]">
              {t.syncPairQrHint}
            </p>
            <button
              type="button"
              onClick={() => void handleCopyText(buildCloudPairingQrString(syncConfig))}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#DCE7E0] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]"
            >
              <Copy className="h-3 w-3" />
              <span>{t.copyText}</span>
            </button>
          </div>
        )}

        {/* Error / Success feedback */}
        {effectiveError && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{effectiveError}</span>
          </div>
        )}
        {localSuccess && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{localSuccess}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setTab('cloud')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition-colors ${
              tab === 'cloud'
                ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]'
            }`}
          >
            <Cloud className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.syncTabCloud}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('wifi')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition-colors ${
              tab === 'wifi'
                ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]'
            }`}
          >
            <Wifi className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.syncTabWifi}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('zip')}
            className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition-colors ${
              tab === 'zip'
                ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]'
            }`}
          >
            <Archive className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.syncTabZip}</span>
          </button>
        </div>

        {/* TAB 1: CLOUD EN LIGNE (4G/5G — À DISTANCE) */}
        {tab === 'cloud' && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#115E3B]/25 bg-[#ECF7F1] p-3.5 text-xs text-[#0B1F16] dark:border-[#34D399]/30 dark:bg-[#112A1F] dark:text-[#F2F9F5]">
              <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
              <p className="leading-relaxed">{t.syncRemoteReadyNote}</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCloudKind('github')}
                className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold ${
                  cloudKind === 'github'
                    ? 'border-[#115E3B] bg-[#ECF7F1] text-[#115E3B] dark:border-[#34D399] dark:bg-[#143325] dark:text-[#34D399]'
                    : 'border-[#DCE7E0] bg-white text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]'
                }`}
              >
                {t.syncCloudTypeGithub}
              </button>
              <button
                type="button"
                onClick={() => setCloudKind('remote_server')}
                className={`min-h-[40px] rounded-xl border px-3 text-xs font-bold ${
                  cloudKind === 'remote_server'
                    ? 'border-[#115E3B] bg-[#ECF7F1] text-[#115E3B] dark:border-[#34D399] dark:bg-[#143325] dark:text-[#34D399]'
                    : 'border-[#DCE7E0] bg-white text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]'
                }`}
              >
                {t.syncCloudTypeRemote}
              </button>
            </div>

            {cloudKind === 'github' ? (
              <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
                <div className="rounded-xl border border-[#DCE7E0] bg-white p-3 text-[11px] leading-relaxed text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]">
                  <p className="font-bold text-[#115E3B] dark:text-[#34D399]">
                    {t.syncGithubGuideTitle}
                  </p>
                  <p className="mt-1">{t.syncGithubGuideText}</p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                      {t.syncGithubOwnerLabel}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={githubOwner}
                      onChange={(e) => setGithubOwner(e.target.value)}
                      placeholder="joebachri"
                      className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                      {t.syncGithubRepoLabel}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={githubRepo}
                      onChange={(e) => setGithubRepo(e.target.value)}
                      placeholder="gestion-sync"
                      className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                    {t.syncGithubTokenLabel}
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    value={githubToken}
                    onChange={(e) => setGithubToken(e.target.value)}
                    placeholder="github_pat_... / ghp_..."
                    className="font-mono min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#115E3B] dark:text-[#34D399]" />
                    <span>{t.syncPassphraseLabel}</span>
                  </label>
                  <input
                    type="password"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder={t.syncPassphrasePlaceholder}
                    className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                  />
                </div>

                <input type="hidden" value={githubBranch} />
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                    {t.syncRemoteUrlLabel}
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={remoteUrl}
                    onChange={(e) => setRemoteUrl(e.target.value)}
                    placeholder="https://mon-serveur.exemple.com"
                    className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                    {t.syncRemoteTokenLabel}
                  </label>
                  <input
                    type="password"
                    dir="ltr"
                    value={remoteToken}
                    onChange={(e) => setRemoteToken(e.target.value)}
                    className="font-mono min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={testing || syncing}
              onClick={() => void handleSaveAndTestCloud()}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-4 text-sm font-bold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              <Link2 className="h-4 w-4" />
              <span>{testing ? t.syncStatusSyncing : t.syncTestAndSaveBtn}</span>
            </button>
          </div>
        )}

        {/* TAB 2: WI-FI BOUTIQUE (PC SERVEUR CENTRAL) */}
        {tab === 'wifi' && (
          <div className="space-y-4">
            {lanStatus?.supported && (
              <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
                <div className="flex items-start gap-2.5">
                  <Laptop className="mt-0.5 h-5 w-5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                      {t.syncLanHostTitle}
                    </h3>
                    <p className="text-xs text-[#335947] dark:text-[#9EC0AE]">
                      {t.syncLanHostDesc}
                    </p>
                  </div>
                </div>

                <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-[#DCE7E0] bg-white px-3.5 py-2 text-xs font-bold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]">
                  <span>{t.syncLanEnableToggle}</span>
                  <input
                    type="checkbox"
                    disabled={lanBusy}
                    checked={Boolean(lanStatus.enabled)}
                    onChange={(e) => void handleToggleLanHost(e.target.checked)}
                    className="h-4 w-4 accent-[#115E3B] dark:accent-[#10B981]"
                  />
                </label>

                {lanStatus.running && (
                  <div className="space-y-3 rounded-xl border border-[#115E3B]/25 bg-white p-3.5 dark:border-[#34D399]/30 dark:bg-[#0F2119]">
                    {lanStatus.urls.length === 0 ? (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        {t.syncLanNoIpHint}
                      </p>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
                            {t.syncLanUrlsLabel}
                          </span>
                          {lanStatus.urls.length > 1 && (
                            <div className="flex flex-wrap gap-1">
                              {lanStatus.urls.map((u, idx) => (
                                <button
                                  key={u}
                                  type="button"
                                  onClick={() => setSelectedLanIdx(idx)}
                                  className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                                    selectedLanIdx === idx
                                      ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                                      : 'bg-[#F7FAF8] text-[#335947] dark:bg-[#091611] dark:text-[#9EC0AE]'
                                  }`}
                                >
                                  {lanStatus.ips[idx]}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-col items-center gap-3 sm:flex-row">
                          {lanQrDataUrl && (
                            <img
                              src={lanQrDataUrl}
                              alt="QR Wi-Fi PC"
                              className="h-40 w-40 shrink-0 rounded-xl border border-[#DCE7E0] bg-white p-2"
                            />
                          )}
                          <div className="min-w-0 flex-1 space-y-2 text-xs">
                            <div className="flex items-center gap-1.5">
                              <code
                                dir="ltr"
                                className="flex-1 truncate rounded-lg bg-[#F7FAF8] px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#0B1F16] dark:bg-[#091611] dark:text-[#F2F9F5]"
                              >
                                {activeLanBaseUrl}
                              </code>
                              <button
                                type="button"
                                onClick={() => void handleCopyText(activeLanBaseUrl)}
                                className="rounded-lg border border-[#DCE7E0] p-1.5 text-[#115E3B] dark:border-[#1E3A2D] dark:text-[#34D399]"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-[#335947] dark:text-[#9EC0AE]">
                                {t.syncLanTokenLabel}{' '}
                                <code className="font-mono font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                                  {lanStatus.token}
                                </code>
                              </span>
                              <button
                                type="button"
                                disabled={lanBusy}
                                onClick={() => void handleRegenerateLanToken()}
                                className="text-[11px] font-semibold text-[#115E3B] underline dark:text-[#34D399]"
                              >
                                {t.syncLanRegenerateToken}
                              </button>
                            </div>

                            <p className="text-[11px] leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                              • {t.syncLanIphoneTip}
                            </p>
                            <p className="text-[11px] leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                              • {t.syncLanAndroidTip}
                            </p>
                            <p className="text-[11px] leading-relaxed text-amber-700 dark:text-amber-300">
                              {t.syncLanFirewallNote}
                            </p>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Mobile / Client connection to LAN PC */}
            <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
                  <h3 className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                    {t.syncLanClientTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#ECF7F1] px-2.5 py-1.5 text-[11px] font-bold text-[#115E3B] dark:bg-[#143325] dark:text-[#34D399]"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>{t.syncScanPairQrBtn}</span>
                </button>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.syncLanClientUrlLabel}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={lanServerUrl}
                  onChange={(e) => setLanServerUrl(e.target.value)}
                  placeholder="http://192.168.1.45:3845"
                  className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.syncLanClientTokenLabel}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={lanPairToken}
                  onChange={(e) => setLanPairToken(e.target.value)}
                  className="font-mono min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
              </div>

              {hasMixedContentRisk && lanServerUrl.trim() && lanPairToken.trim() && (
                <a
                  href={`${lanServerUrl.trim().replace(/\/+$/, '')}/?lanPair=${encodeURIComponent(
                    lanPairToken.trim()
                  )}`}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#115E3B] bg-[#ECF7F1] px-4 text-xs font-bold text-[#115E3B] dark:border-[#34D399] dark:bg-[#143325] dark:text-[#34D399]"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>{t.syncLanOpenLiveBtn}</span>
                </a>
              )}

              <button
                type="button"
                disabled={testing || syncing}
                onClick={() => void handleConnectLanClient()}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#115E3B] px-4 text-sm font-bold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <Wifi className="h-4 w-4" />
                <span>{testing ? t.syncStatusSyncing : t.syncTestAndSaveBtn}</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: FUSION ZIP INTELLIGENTE */}
        {tab === 'zip' && (
          <div className="space-y-4 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
            <div>
              <h3 className="text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {t.syncZipTitle}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                {t.syncZipDesc}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void onExportZip()}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-[#115E3B] px-4 text-xs font-bold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>{t.syncZipExportBtn}</span>
              </button>

              <button
                type="button"
                disabled={mergingZip}
                onClick={() => zipFileInputRef.current?.click()}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border border-[#115E3B]/35 bg-white px-4 text-xs font-bold text-[#115E3B] hover:bg-[#ECF7F1] disabled:opacity-60 dark:border-[#34D399]/35 dark:bg-[#0F2119] dark:text-[#34D399]"
              >
                <Upload className="h-4 w-4 shrink-0" />
                <span>{mergingZip ? t.syncStatusSyncing : t.syncZipMergeBtn}</span>
              </button>
            </div>

            <input
              ref={zipFileInputRef}
              type="file"
              accept=".zip,application/zip,application/x-zip-compressed"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setMergingZip(true);
                setLocalError('');
                setLocalSuccess('');
                try {
                  await onMergeZipFile(file);
                  setLocalSuccess(t.syncSuccessToast);
                } catch (err) {
                  setLocalError(
                    err instanceof Error ? err.message : 'INVALID_BACKUP_ARCHIVE'
                  );
                } finally {
                  setMergingZip(false);
                }
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
