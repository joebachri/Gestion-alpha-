import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LifeBuoy,
  Lock,
  LogOut,
  MessageCircle,
  Settings,
  Shield,
  User,
  Users,
  X,
} from 'lucide-react';
import type { AuthSessionInfo, Language } from '../types';
import { translations } from '../i18n';
import {
  ApiError,
  createVendorRecoveryChallengeApi,
  lockAdminApi,
  loginAdminApi,
  loginUserApi,
  logoutUserApi,
  recoverAdminPasswordApi,
  switchBranchApi,
  vendorRecoverAdminPasswordApi,
} from '../utils/api';
import { buildSafeWhatsappUrl } from '../utils/vendorRecoveryCrypto';
import { AppAntiqueLogo } from './AppLogo';

interface AuthGateModalProps {
  isOpen: boolean;
  mode: 'gate' | 'switcher';
  lang: Language;
  storeName?: string;
  authInfo: AuthSessionInfo;
  onAuthenticated: (nextAuth: AuthSessionInfo) => Promise<void> | void;
  onChangeLang?: (lang: Language) => void;
  onOpenSettings?: () => void;
  onClose?: () => void;
}

export function AuthGateModal({
  isOpen,
  mode,
  lang,
  storeName,
  authInfo,
  onAuthenticated,
  onChangeLang,
  onOpenSettings,
  onClose,
}: AuthGateModalProps) {
  const t = translations[lang];
  const [loginKind, setLoginKind] = useState<'user' | 'admin'>(
    authInfo.usersSummary.length > 0 ? 'user' : 'admin'
  );
  const [selectedUserId, setSelectedUserId] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [branchId, setBranchId] = useState(
    authInfo.activeBranchId ||
      authInfo.branches.find((b) => b.isDefault)?.id ||
      authInfo.branches[0]?.id ||
      ''
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Forgot admin password recovery flow
  const [recoverOpen, setRecoverOpen] = useState(false);
  const [recoverMethod, setRecoverMethod] = useState<
    'security_question' | 'recovery_key' | 'vendor_support'
  >(authInfo.adminRecoveryQuestion ? 'security_question' : 'recovery_key');
  const [recoverAnswer, setRecoverAnswer] = useState('');
  const [recoverKey, setRecoverKey] = useState('');
  const [recoverNewPassword, setRecoverNewPassword] = useState('');
  const [recoverConfirmPassword, setRecoverConfirmPassword] = useState('');
  const [issuedRecoveryKey, setIssuedRecoveryKey] = useState('');
  const [pendingAuthAfterRecovery, setPendingAuthAfterRecovery] =
    useState<AuthSessionInfo | null>(null);
  const [vendorChallengeCode, setVendorChallengeCode] = useState('');
  const [vendorChallengeEdition, setVendorChallengeEdition] = useState('');
  const [vendorChallengeInstallId, setVendorChallengeInstallId] = useState('');
  const [vendorChallengeLoading, setVendorChallengeLoading] = useState(false);
  const [vendorChallengeCopied, setVendorChallengeCopied] = useState(false);
  const [vendorUnlockCode, setVendorUnlockCode] = useState('');

  const prevIsOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (!isOpen) return;

    if (justOpened) {
      setErrorMsg('');
      setPassword('');
      setUsernameInput('');
      setRecoverOpen(false);
      setRecoverMethod(authInfo.adminRecoveryQuestion ? 'security_question' : 'recovery_key');
      setIssuedRecoveryKey('');
      setPendingAuthAfterRecovery(null);
      setVendorChallengeCode('');
      setVendorUnlockCode('');
      setVendorChallengeCopied(false);
    }

    if (authInfo.usersSummary.length === 0) {
      setLoginKind('admin');
      if (selectedUserId) setSelectedUserId('');
      if (usernameInput) setUsernameInput('');
    } else {
      const selectedExists = authInfo.usersSummary.some((u) => u.id === selectedUserId);
      if (!selectedUserId || !selectedExists) {
        const firstUser = authInfo.usersSummary[0];
        setSelectedUserId(firstUser.id);
        setUsernameInput('');
        setLoginKind('user');
        setBranchId(
          firstUser.defaultBranchId ||
            authInfo.activeBranchId ||
            authInfo.branches.find((b) => b.isDefault)?.id ||
            authInfo.branches[0]?.id ||
            ''
        );
      } else if (justOpened) {
        const selectedUser = authInfo.usersSummary.find((u) => u.id === selectedUserId);
        setBranchId(
          selectedUser?.defaultBranchId ||
            authInfo.activeBranchId ||
            authInfo.branches.find((b) => b.isDefault)?.id ||
            authInfo.branches[0]?.id ||
            ''
        );
      }
    }
  }, [
    isOpen,
    authInfo.activeBranchId,
    authInfo.adminRecoveryQuestion,
    authInfo.branches,
    authInfo.usersSummary,
    selectedUserId,
    usernameInput,
  ]);

  if (!isOpen) return null;

  const activeBranches = authInfo.branches.filter((b) => b.isActive !== false);

  const handleSelectUser = (uid: string) => {
    setSelectedUserId(uid);
    setUsernameInput('');
    const found = authInfo.usersSummary.find((u) => u.id === uid);
    if (found?.defaultBranchId) {
      setBranchId(found.defaultBranchId);
    }
    setErrorMsg('');
  };

  const formatAuthError = (err: unknown, fallbackMessage: string): string => {
    const code = err instanceof Error ? err.message : '';
    const reason =
      err && typeof err === 'object' && 'reason' in err
        ? String((err as { reason?: string }).reason || '')
        : '';
    if (code === 'RATE_LIMITED_LOCKOUT') {
      const seconds = err instanceof ApiError && err.retryAfterSeconds ? err.retryAfterSeconds : 60;
      const mins = Math.max(1, Math.ceil(seconds / 60));
      return `${t.securityLockoutError} ${mins} min`;
    }
    if (code === 'RATE_LIMITED') return t.securityRateLimitError;
    if (code === 'WEAK_PASSWORD') return t.securityWeakPasswordError;
    if (code === 'PASSWORD_TOO_SHORT') return t.adminPasswordMinError;
    if (code === 'INVALID_VENDOR_UNLOCK_CODE') {
      if (reason === 'format_invalid') return t.vendorRecoverErrFormat;
      if (reason === 'challenge_missing') return t.vendorRecoverErrMissing;
      if (reason === 'challenge_expired') return t.vendorRecoverErrExpired;
      if (reason === 'challenge_mismatch') return t.vendorRecoverErrChallengeMismatch;
      if (reason === 'signature_mismatch') {
        return authInfo.vendorPublicKeyFingerprint
          ? `${t.vendorRecoverErrSignatureMismatch} (${authInfo.vendorPublicKeyFingerprint})`
          : t.vendorRecoverErrSignatureMismatch;
      }
      return t.vendorRecoverInvalidCodeError;
    }
    if (code === 'VENDOR_RECOVERY_NOT_CONFIGURED') return t.vendorAdminStatusMissing;
    return fallbackMessage;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (loginKind === 'user') {
        const effectiveUserId = authInfo.usersSummary.some((u) => u.id === selectedUserId)
          ? selectedUserId
          : authInfo.usersSummary[0]?.id || '';
        const trimmedUsername = usernameInput.trim();
        const res = await loginUserApi({
          userId: trimmedUsername ? undefined : effectiveUserId || undefined,
          username: trimmedUsername || undefined,
          password,
          branchId: branchId || undefined,
        });
        setPassword('');
        await onAuthenticated(res.auth);
        if (mode === 'switcher') onClose?.();
      } else {
        const res = await loginAdminApi(password, branchId || undefined);
        setPassword('');
        await onAuthenticated(res.auth);
        if (mode === 'switcher') onClose?.();
      }
    } catch (err) {
      setErrorMsg(
        formatAuthError(
          err,
          loginKind === 'admin' ? t.adminWrongPasswordError : t.loginErrorInvalid
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateVendorChallenge = async () => {
    setErrorMsg('');
    setVendorChallengeLoading(true);
    setVendorChallengeCopied(false);
    try {
      const res = await createVendorRecoveryChallengeApi();
      setVendorChallengeCode(res.challengeCode);
      setVendorChallengeEdition(res.edition);
      setVendorChallengeInstallId(res.installId);
    } catch (err) {
      setErrorMsg(formatAuthError(err, t.vendorAdminStatusMissing));
    } finally {
      setVendorChallengeLoading(false);
    }
  };

  const handleCopyVendorChallenge = async () => {
    if (!vendorChallengeCode) return;
    try {
      await navigator.clipboard?.writeText(vendorChallengeCode);
      setVendorChallengeCopied(true);
      setTimeout(() => setVendorChallengeCopied(false), 2500);
    } catch {
      // Clipboard fallback: user can select text directly
    }
  };

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (recoverNewPassword.length < 4) {
      setErrorMsg(t.adminPasswordMinError);
      return;
    }
    if (recoverNewPassword !== recoverConfirmPassword) {
      setErrorMsg(t.adminPasswordMismatchError);
      return;
    }
    setSubmitting(true);
    try {
      if (recoverMethod === 'vendor_support') {
        const res = await vendorRecoverAdminPasswordApi({
          unlockCode: vendorUnlockCode,
          newPassword: recoverNewPassword,
        });
        setIssuedRecoveryKey(res.recoveryKey || '');
        setPendingAuthAfterRecovery(res.auth);
        setVendorUnlockCode('');
        setVendorChallengeCode('');
      } else {
        const res = await recoverAdminPasswordApi({
          method: recoverMethod,
          answer: recoverMethod === 'security_question' ? recoverAnswer : undefined,
          recoveryKey: recoverMethod === 'recovery_key' ? recoverKey : undefined,
          newPassword: recoverNewPassword,
        });
        setIssuedRecoveryKey(res.recoveryKey || '');
        setPendingAuthAfterRecovery(res.auth);
        setRecoverAnswer('');
        setRecoverKey('');
      }
      setRecoverNewPassword('');
      setRecoverConfirmPassword('');
    } catch (err) {
      setErrorMsg(formatAuthError(err, t.adminRecoverError));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinishRecovery = async () => {
    if (pendingAuthAfterRecovery) {
      await onAuthenticated(pendingAuthAfterRecovery);
    }
    setIssuedRecoveryKey('');
    setPendingAuthAfterRecovery(null);
    setRecoverOpen(false);
    if (mode === 'switcher') onClose?.();
  };

  const handleSwitchBranch = async (nextBranchId: string) => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await switchBranchApi(nextBranchId);
      setBranchId(nextBranchId);
      await onAuthenticated(res.auth);
      if (mode === 'switcher') onClose?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message === 'FORBIDDEN_PERMISSION'
          ? t.permissionDeniedError
          : lang === 'en'
            ? 'Error'
            : lang === 'es'
              ? 'Error'
              : lang === 'ar'
                ? 'خطأ'
                : 'Erreur'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogoutAndLock = async () => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      let nextAuth = authInfo;
      if (authInfo.adminUnlocked) {
        const lockRes = await lockAdminApi();
        nextAuth = lockRes.auth;
      }
      if (authInfo.authenticated || authInfo.activeUser) {
        const outRes = await logoutUserApi();
        nextAuth = outRes.auth;
      }
      await onAuthenticated(nextAuth);
      onClose?.();
    } finally {
      setSubmitting(false);
    }
  };

  const canSwitchBranch =
    !authInfo.multiUserActive ||
    authInfo.adminUnlocked ||
    Boolean(authInfo.activeUser?.isAdmin) ||
    Boolean(authInfo.activeUser?.permissions?.canSwitchBranch);

  const isGate = mode === 'gate';

  return (
    <div
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#06140E]/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={isGate ? undefined : onClose}
    >
      <div
        className="pb-safe max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#DCE7E0] bg-white p-6 shadow-2xl sm:rounded-3xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
        onClick={(e) => e.stopPropagation()}
      >
        {!isGate && (
          <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#DCE7E0] sm:hidden dark:bg-[#1E3A2D]" />
        )}

        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <AppAntiqueLogo size="md" />
            <div className="min-w-0">
              <h2 className="truncate font-display text-lg font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                {isGate ? t.loginTitle : t.switchUserTitle}
              </h2>
              {storeName && (
                <p className="truncate text-xs font-medium text-[#335947] dark:text-[#9EC0AE]">
                  {storeName}
                </p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {onChangeLang && (
              <div
                role="group"
                aria-label={t.launcherLanguageLabel}
                className="flex items-center rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-0.5 dark:border-[#1E3A2D] dark:bg-[#091611]"
              >
                {(['fr', 'en', 'es', 'ar'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeLang(code)}
                    className={`min-h-[30px] rounded-lg px-2 text-[11px] font-bold transition-colors ${
                      lang === code
                        ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                        : 'text-[#335947] hover:text-[#0B1F16] dark:text-[#9EC0AE]'
                    }`}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
            )}
            {!isGate && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label={t.close}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>

        {/* Active session summary & Branch switcher when in switcher mode */}
        {!isGate && (
          <div className="mb-4 space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-3.5 dark:border-[#1E3A2D] dark:bg-[#091611]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.operatorLabel}
                </p>
                <p className="truncate text-sm font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {authInfo.activeUser
                    ? `${authInfo.activeUser.fullName} (${
                        authInfo.activeUser.gender === 'female'
                          ? t.userGenderFemale
                          : t.userGenderMale
                      })`
                    : authInfo.adminUnlocked
                    ? t.loginAdminMode
                    : t.noUserAssignedLabel}
                </p>
              </div>
              {authInfo.activeBranchName && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#115E3B]/25 bg-[#ECF7F1] px-2.5 py-1 text-xs font-semibold text-[#115E3B] dark:border-[#34D399]/30 dark:bg-[#132B20] dark:text-[#34D399]">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>{authInfo.activeBranchName}</span>
                </span>
              )}
            </div>

            {activeBranches.length > 0 && canSwitchBranch && (
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.activeBranchLabel}
                </label>
                <select
                  value={authInfo.activeBranchId || ''}
                  disabled={submitting}
                  onChange={(e) => void handleSwitchBranch(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-sm font-semibold text-[#0B1F16] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                >
                  {activeBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {onOpenSettings &&
                (!authInfo.activeUser ||
                  authInfo.activeUser.isAdmin ||
                  authInfo.adminUnlocked ||
                  authInfo.activeUser.permissions?.visibleSections?.settings) && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenSettings();
                    }}
                    className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>{t.settingsButtonLabel}</span>
                  </button>
                )}

              {(authInfo.authenticated || authInfo.adminUnlocked) && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleLogoutAndLock()}
                  className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t.logoutButton}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {isGate && (
          <p className="mb-4 text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
            {t.loginSubtitle}
          </p>
        )}

        {errorMsg && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {issuedRecoveryKey ? (
          <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700/60 dark:bg-amber-950/30">
            <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
              {t.adminRecoveryKeyBannerTitle}
            </p>
            <p className="text-xs text-amber-800 dark:text-amber-300">
              {t.adminRecoveryKeyBannerHint}
            </p>
            <p
              dir="ltr"
              className="font-mono-code select-all rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-center text-base font-bold tracking-wider text-[#0B1F16] dark:border-amber-700/60 dark:bg-[#0F2119] dark:text-[#F2F9F5]"
            >
              {issuedRecoveryKey}
            </p>
            <button
              type="button"
              onClick={() => void handleFinishRecovery()}
              className="min-h-[44px] w-full rounded-xl bg-[#115E3B] text-sm font-semibold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              {t.loginSubmitButton}
            </button>
          </div>
        ) : recoverOpen ? (
          <form onSubmit={handleRecoverSubmit} className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
                <KeyRound className="h-4 w-4" />
                <span>{t.adminRecoverTitle}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setRecoverOpen(false);
                  setErrorMsg('');
                }}
                className="text-xs font-semibold text-[#335947] underline dark:text-[#9EC0AE]"
              >
                {t.cancel}
              </button>
            </div>

            <div
              className={`grid gap-2 ${
                authInfo.adminRecoveryQuestion && authInfo.vendorRecoveryConfigured
                  ? 'grid-cols-3'
                  : authInfo.adminRecoveryQuestion || authInfo.vendorRecoveryConfigured
                    ? 'grid-cols-2'
                    : 'grid-cols-1'
              }`}
            >
              {authInfo.adminRecoveryQuestion && (
                <button
                  type="button"
                  onClick={() => {
                    setRecoverMethod('security_question');
                    setErrorMsg('');
                  }}
                  className={`min-h-[40px] rounded-xl border px-2 text-xs font-semibold ${
                    recoverMethod === 'security_question'
                      ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                      : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]'
                  }`}
                >
                  {t.adminRecoverMethodQuestion}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setRecoverMethod('recovery_key');
                  setErrorMsg('');
                }}
                className={`min-h-[40px] rounded-xl border px-2 text-xs font-semibold ${
                  recoverMethod === 'recovery_key'
                    ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]'
                }`}
              >
                {t.adminRecoverMethodKey}
              </button>
              {authInfo.vendorRecoveryConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setRecoverMethod('vendor_support');
                    setErrorMsg('');
                  }}
                  className={`flex min-h-[40px] items-center justify-center gap-1 rounded-xl border px-2 text-xs font-semibold ${
                    recoverMethod === 'vendor_support'
                      ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                      : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]'
                  }`}
                >
                  <LifeBuoy className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.adminRecoverMethodVendor}</span>
                </button>
              )}
            </div>

            {recoverMethod === 'security_question' ? (
              <div>
                <p className="mb-1 text-xs font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                  {authInfo.adminRecoveryQuestion}
                </p>
                <input
                  type="text"
                  required
                  value={recoverAnswer}
                  onChange={(e) => setRecoverAnswer(e.target.value)}
                  placeholder={t.adminRecoveryAnswerPlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-sm text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                />
              </div>
            ) : recoverMethod === 'recovery_key' ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.adminRecoveryKeyInputLabel}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={recoverKey}
                  onChange={(e) => setRecoverKey(e.target.value)}
                  placeholder="GA-XXXX-XXXX-XXXX"
                  className="font-mono-code min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-sm uppercase text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2 rounded-2xl border border-[#115E3B]/25 bg-[#ECF7F1]/70 p-3 dark:border-[#34D399]/30 dark:bg-[#091611]">
                  <p className="text-xs font-bold text-[#115E3B] dark:text-[#34D399]">
                    {t.vendorRecoverStep1Title}
                  </p>
                  <p className="text-[11px] leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                    {t.vendorRecoverStep1Hint}
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-[#0B1F16] dark:text-[#F2F9F5]">
                    <span>
                      {t.vendorRecoverEditionLabel}:{' '}
                      <strong className="font-mono-code">
                        {vendorChallengeEdition || authInfo.vendorAppEdition || 'ALPHA'}
                      </strong>
                    </span>
                    {(vendorChallengeInstallId || authInfo.vendorInstallId) && (
                      <span>
                        {t.vendorRecoverInstallIdLabel}:{' '}
                        <strong className="font-mono-code">
                          {vendorChallengeInstallId || authInfo.vendorInstallId}
                        </strong>
                      </span>
                    )}
                    {authInfo.vendorPublicKeyFingerprint && (
                      <span>
                        {t.vendorRecoverFingerprintLabel}:{' '}
                        <strong dir="ltr" className="font-mono-code">
                          {authInfo.vendorPublicKeyFingerprint}
                        </strong>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={vendorChallengeLoading}
                    onClick={() => void handleGenerateVendorChallenge()}
                    className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#115E3B]/40 bg-white px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] disabled:opacity-60 dark:border-[#34D399]/40 dark:bg-[#0F2119] dark:text-[#34D399]"
                  >
                    <LifeBuoy className="h-3.5 w-3.5" />
                    <span>{t.vendorRecoverGenerateChallengeBtn}</span>
                  </button>

                  {vendorChallengeCode && (
                    <div className="space-y-2">
                      <p
                        dir="ltr"
                        className="font-mono-code select-all break-all rounded-xl border border-[#DCE7E0] bg-white px-3 py-2 text-xs font-bold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                      >
                        {vendorChallengeCode}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyVendorChallenge()}
                          className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#115E3B] px-3 text-xs font-semibold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                        >
                          {vendorChallengeCopied ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {vendorChallengeCopied
                              ? t.vendorRecoverCopiedToast
                              : t.vendorRecoverCopyChallengeBtn}
                          </span>
                        </button>
                        {(() => {
                          const waUrl = buildSafeWhatsappUrl(
                            authInfo.vendorSupportWhatsapp || '',
                            `${storeName ? `[${storeName}] ` : ''}${vendorChallengeCode}`
                          );
                          if (!waUrl) return null;
                          return (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#115E3B]/35 bg-white px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#34D399]/35 dark:bg-[#0F2119] dark:text-[#34D399]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>{t.vendorRecoverSendWhatsappBtn}</span>
                            </a>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                    {t.vendorRecoverStep2Label}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={vendorUnlockCode}
                    onChange={(e) => setVendorUnlockCode(e.target.value)}
                    placeholder={t.vendorRecoverUnlockCodePlaceholder}
                    className="font-mono-code min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                {t.adminNewPasswordLabel}
              </label>
              <input
                type="password"
                required
                value={recoverNewPassword}
                onChange={(e) => setRecoverNewPassword(e.target.value)}
                placeholder={t.adminPasswordPlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-sm text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                {t.adminPasswordConfirmLabel}
              </label>
              <input
                type="password"
                required
                value={recoverConfirmPassword}
                onChange={(e) => setRecoverConfirmPassword(e.target.value)}
                placeholder={t.adminPasswordPlaceholder}
                className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-sm text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[46px] w-full rounded-xl bg-[#115E3B] text-sm font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              {t.adminRecoverSubmitButton}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            {!isGate && (
              <p className="text-xs font-bold text-[#335947] dark:text-[#9EC0AE]">
                {t.switchUserButton}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              {authInfo.usersSummary.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setLoginKind('user');
                    setErrorMsg('');
                  }}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold ${
                    loginKind === 'user'
                      ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                      : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>{t.loginUserMode}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setLoginKind('admin');
                  setErrorMsg('');
                }}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold ${
                  authInfo.usersSummary.length === 0 ? 'col-span-2' : ''
                } ${
                  loginKind === 'admin'
                    ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'border-[#DCE7E0] bg-[#F7FAF8] text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5]'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span>{t.loginAdminMode}</span>
              </button>
            </div>

            {loginKind === 'user' && authInfo.usersSummary.length > 0 && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                    {t.loginSelectUserLabel}
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#335947] dark:text-[#9EC0AE]" />
                    <select
                      value={selectedUserId}
                      onChange={(e) => handleSelectUser(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] pl-9 pr-3 text-sm font-semibold text-[#0B1F16] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                    >
                      {authInfo.usersSummary.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName} ({u.username})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <input
                    type="text"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    placeholder={t.loginUsernamePlaceholder}
                    className="min-h-[40px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                  />
                </div>
              </>
            )}

            {activeBranches.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {t.loginBranchSelectLabel}
                </label>
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] px-3 text-sm font-semibold text-[#0B1F16] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                >
                  {activeBranches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                {t.loginPasswordLabel}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#335947] dark:text-[#9EC0AE]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.adminPasswordPlaceholder}
                  className="min-h-[44px] w-full rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] pl-9 pr-11 text-sm text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:bg-white focus:outline-none dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981] dark:focus:bg-[#0D1E16]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {loginKind === 'admin' && authInfo.adminConfigured && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => {
                    setRecoverOpen(true);
                    setErrorMsg('');
                  }}
                  className="text-xs font-semibold text-[#115E3B] underline hover:text-[#0D4A2E] dark:text-[#34D399]"
                >
                  {t.adminForgotPasswordLink}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[46px] w-full rounded-xl bg-[#115E3B] text-sm font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
            >
              {t.loginSubmitButton}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
