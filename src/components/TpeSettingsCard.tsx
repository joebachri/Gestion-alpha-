import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Link2,
  RefreshCw,
  ShieldCheck,
  Unlink,
  Usb,
  Wifi,
} from 'lucide-react';
import type {
  Language,
  TpeProviderKind,
  TpeProviderStatus,
  TpeReaderDevice,
} from '../types';
import { translations } from '../i18n';
import { getTpeProviderLabel } from '../utils/paymentDetails';
import {
  disconnectConcertSerialPort,
  fetchTpeReadersApi,
  fetchTpeStatusApi,
  getConcertSerialLabel,
  isConcertSerialConnected,
  isWebSerialSupported,
  pairConcertSerialPort,
} from '../utils/tpeTerminal';

interface TpeSettingsCardProps {
  lang: Language;
  tpeProvider: TpeProviderKind;
  tpeReaderId: string;
  tpeReaderLabel: string;
  tpeCurrency: string;
  tpeSerialBaudRate: number;
  onSaveTpe: (next: {
    tpeProvider: TpeProviderKind;
    tpeReaderId: string;
    tpeReaderLabel: string;
    tpeCurrency: string;
    tpeSerialBaudRate: number;
  }) => Promise<void> | void;
  onNotify?: (msg: string) => void;
}

const TPE_CURRENCIES = ['EUR', 'USD', 'GBP', 'CAD', 'CHF', 'MAD'];

export function TpeSettingsCard({
  lang,
  tpeProvider,
  tpeReaderId,
  tpeReaderLabel,
  tpeCurrency,
  tpeSerialBaudRate,
  onSaveTpe,
  onNotify,
}: TpeSettingsCardProps) {
  const t = translations[lang];
  const [draftProvider, setDraftProvider] = useState<TpeProviderKind>(tpeProvider);
  const [draftReaderId, setDraftReaderId] = useState<string>(tpeReaderId);
  const [draftReaderLabel, setDraftReaderLabel] = useState<string>(tpeReaderLabel);
  const [draftCurrency, setDraftCurrency] = useState<string>(tpeCurrency || 'EUR');
  const [draftBaudRate, setDraftBaudRate] = useState<number>(tpeSerialBaudRate || 9600);
  const [serverStatus, setServerStatus] = useState<TpeProviderStatus | null>(null);
  const [readers, setReaders] = useState<TpeReaderDevice[]>([]);
  const [loadingReaders, setLoadingReaders] = useState(false);
  const [readersError, setReadersError] = useState('');
  const [serialConnected, setSerialConnected] = useState(isConcertSerialConnected());
  const [serialLabel, setSerialLabel] = useState(getConcertSerialLabel());
  const [serialNotice, setSerialNotice] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraftProvider(tpeProvider);
    setDraftReaderId(tpeReaderId);
    setDraftReaderLabel(tpeReaderLabel);
    setDraftCurrency(tpeCurrency || 'EUR');
    setDraftBaudRate(tpeSerialBaudRate || 9600);
  }, [tpeProvider, tpeReaderId, tpeReaderLabel, tpeCurrency, tpeSerialBaudRate]);

  useEffect(() => {
    let active = true;
    void fetchTpeStatusApi()
      .then((status) => {
        if (active) setServerStatus(status);
      })
      .catch(() => {
        // Offline or local-only mode
      });
    return () => {
      active = false;
    };
  }, []);

  const isCloudProvider =
    draftProvider === 'stripe_terminal' ||
    draftProvider === 'sumup_cloud' ||
    draftProvider === 'square_terminal';

  const isServerConfiguredForDraft = (() => {
    if (!serverStatus) return null;
    if (draftProvider === 'stripe_terminal') return serverStatus.stripeTerminal.configured;
    if (draftProvider === 'sumup_cloud') return serverStatus.sumupCloud.configured;
    if (draftProvider === 'square_terminal') return serverStatus.squareTerminal.configured;
    if (draftProvider === 'concert_local') return serverStatus.concertLocal.configured;
    return true;
  })();

  const handleRefreshReaders = async () => {
    setLoadingReaders(true);
    setReadersError('');
    try {
      const list = await fetchTpeReadersApi(draftProvider);
      setReaders(list);
      if (list.length > 0 && !draftReaderId) {
        setDraftReaderId(list[0].id);
        setDraftReaderLabel(list[0].label);
      }
    } catch (err) {
      setReaders([]);
      setReadersError(err instanceof Error ? err.message : t.tpeServerMissingEnvHint);
    } finally {
      setLoadingReaders(false);
    }
  };

  const handlePairSerial = async () => {
    setSerialNotice('');
    if (!isWebSerialSupported()) {
      setSerialNotice(t.tpeSerialUnsupported);
      return;
    }
    const res = await pairConcertSerialPort(draftBaudRate);
    if (!res.ok) {
      if (res.reason === 'UNSUPPORTED' || res.reason === 'FAILED') {
        setSerialNotice(t.tpeSerialUnsupported);
      }
      return;
    }
    setSerialConnected(true);
    setSerialLabel(res.label);
    setDraftProvider('concert_serial');
    setDraftReaderId('SERIAL-CONCERT');
    setDraftReaderLabel(res.label);
    await onSaveTpe({
      tpeProvider: 'concert_serial',
      tpeReaderId: 'SERIAL-CONCERT',
      tpeReaderLabel: res.label,
      tpeCurrency: draftCurrency,
      tpeSerialBaudRate: draftBaudRate,
    });
    onNotify?.(`${t.tpeConfigSavedToast} (${res.label})`);
  };

  const handleUnlinkSerial = async () => {
    await disconnectConcertSerialPort();
    setSerialConnected(false);
    setSerialLabel('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveTpe({
        tpeProvider: draftProvider,
        tpeReaderId: draftReaderId.trim(),
        tpeReaderLabel:
          draftReaderLabel.trim() || getTpeProviderLabel(draftProvider, lang),
        tpeCurrency: draftCurrency,
        tpeSerialBaudRate: draftBaudRate,
      });
      onNotify?.(t.tpeConfigSavedToast);
    } finally {
      setSaving(false);
    }
  };

  const providerOptions: Array<{
    id: TpeProviderKind;
    title: string;
    desc: string;
  }> = [
    {
      id: 'stripe_terminal',
      title: 'Stripe Terminal (WisePOS E, S700, WisePad 3)',
      desc:
        lang === 'ar'
          ? 'تواصل سحابي تلقائي عبر الواي فاي / الإيثرنت للأسواق الأوروبية والأمريكية'
          : lang === 'en'
            ? 'Automatic Wi-Fi / Ethernet cloud pairing (EU, UK, US, CA)'
            : lang === 'es'
              ? 'Conexión nube Wi-Fi / Ethernet automática (UE, UK, EE. UU.)'
              : 'Connexion cloud Wi-Fi / Ethernet automatique (UE, UK, US, CA)',
    },
    {
      id: 'sumup_cloud',
      title: 'SumUp Cloud API (SumUp Solo / Air)',
      desc:
        lang === 'ar'
          ? 'جهاز SumUp متصل بالشبكة عبر Cloud API'
          : lang === 'en'
            ? 'SumUp Solo direct Cloud API checkout'
            : lang === 'es'
              ? 'Cobro directo vía Cloud API para SumUp Solo'
              : 'Encaissement automatique SumUp Solo via Cloud API',
    },
    {
      id: 'square_terminal',
      title: 'Square Terminal API',
      desc:
        lang === 'ar'
          ? 'ربط تلقائي مع أجهزة Square Terminal'
          : lang === 'en'
            ? 'Automatic checkout via Square Terminal devices'
            : lang === 'es'
              ? 'Cobro automático con Square Terminal'
              : 'Encaissement automatique avec Square Terminal',
    },
    {
      id: 'concert_serial',
      title: getTpeProviderLabel('concert_serial', lang),
      desc:
        lang === 'ar'
          ? 'أجهزة Ingenico / Verifone / PAX عبر كابل USB أو سيريال (بروتوكول Concert E+)'
          : lang === 'en'
            ? 'Ingenico Telium/Tetra, Verifone, PAX over USB/Serial (Concert E+ protocol)'
            : lang === 'es'
              ? 'Ingenico Telium/Tetra, Verifone, PAX por USB/Serie (protocolo Concert E+)'
              : 'Ingenico (Desk/Move/Telium), Verifone, PAX en USB/Série (protocole Concert E+)',
    },
    {
      id: 'concert_local',
      title: getTpeProviderLabel('concert_local', lang),
      desc:
        lang === 'ar'
          ? 'جهاز TPE بنكي متصل عبر شبكة المحل المحلية (TCP/IP)'
          : lang === 'en'
            ? 'Local LAN TCP/IP POS terminal (Concert E+ / Nexo)'
            : lang === 'es'
              ? 'TPV bancario conectado por red local LAN (TCP/IP)'
              : 'TPE bancaire connecté au réseau local LAN (Concert IP)',
    },
    {
      id: 'manual_tpe',
      title: getTpeProviderLabel('manual_tpe', lang),
      desc:
        lang === 'ar'
          ? 'إدخال بيانات إيصال TPE يدوياً على وصل التسليم (يعمل مع أي جهاز بنكي)'
          : lang === 'en'
            ? 'Guided receipt capture onto BL (works with any standalone bank terminal)'
            : lang === 'es'
              ? 'Registro guiado del ticket TPV en el albarán (cualquier datáfono bancario)'
              : 'Saisie guidée du ticket TPE vers le BL (compatible tout TPE bancaire autonome)',
    },
  ];

  const inputClass =
    'min-h-[42px] w-full rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] placeholder:text-[#6B8A79] focus:border-[#115E3B] focus:outline-none dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5] dark:placeholder:text-[#8FB39E] dark:focus:border-[#10B981]';

  return (
    <div className="space-y-3 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#091611]">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
          <div>
            <p className="text-xs font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
              {t.tpeSectionTitle}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-[#335947] dark:text-[#9EC0AE]">
              {t.tpeSectionSubtitle}
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#10B981]/30 bg-[#ECF7F1] px-3 py-2 text-xs dark:border-[#10B981]/25 dark:bg-[#132B20]">
        <div className="flex min-w-0 items-center gap-1.5 text-[#115E3B] dark:text-[#34D399]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="truncate font-semibold">
            {getTpeProviderLabel(tpeProvider, lang)}
            {tpeReaderLabel ? ` · ${tpeReaderLabel}` : ''}
          </span>
        </div>
        {isServerConfiguredForDraft !== null && draftProvider !== 'manual_tpe' && draftProvider !== 'concert_serial' && (
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold ${
              isServerConfiguredForDraft
                ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
            }`}
          >
            <Wifi className="h-3 w-3" />
            <span>
              {isServerConfiguredForDraft ? t.tpeServerConfiguredBadge : 'Env requis'}
            </span>
          </span>
        )}
      </div>

      <div>
        <label className="mb-1.5 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
          {t.tpeProviderLabel}
        </label>
        <div className="grid grid-cols-1 gap-1.5">
          {providerOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setDraftProvider(opt.id);
                setReaders([]);
                setReadersError('');
                setSerialNotice('');
              }}
              className={`rounded-xl border px-3 py-2 text-start transition-colors ${
                draftProvider === opt.id
                  ? 'border-[#115E3B] bg-[#ECF7F1] text-[#0B1F16] dark:border-[#10B981] dark:bg-[#132B20] dark:text-[#F2F9F5]'
                  : 'border-[#DCE7E0] bg-white text-[#335947] hover:border-[#115E3B]/40 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]'
              }`}
            >
              <span className="block text-xs font-bold">{opt.title}</span>
              <span className="mt-0.5 block text-[11px] leading-snug opacity-85">{opt.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {isServerConfiguredForDraft === false && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {t.tpeServerMissingEnvHint}
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
            {t.tpeCurrencyLabel}
          </label>
          <select
            value={draftCurrency}
            onChange={(e) => setDraftCurrency(e.target.value)}
            className={inputClass}
          >
            {TPE_CURRENCIES.map((cur) => (
              <option key={cur} value={cur}>
                {cur}
              </option>
            ))}
          </select>
        </div>

        {draftProvider === 'concert_serial' ? (
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
              Baud Rate (Concert E+)
            </label>
            <select
              value={draftBaudRate}
              onChange={(e) => setDraftBaudRate(Number(e.target.value))}
              className={inputClass}
            >
              <option value={9600}>9600 bps (Standard)</option>
              <option value={115200}>115200 bps (USB High Speed)</option>
            </select>
          </div>
        ) : (
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#335947] dark:text-[#9EC0AE]">
              {t.tpeReaderIdLabel}
            </label>
            <input
              type="text"
              value={draftReaderId}
              onChange={(e) => setDraftReaderId(e.target.value)}
              placeholder={t.tpeReaderIdPlaceholder}
              maxLength={120}
              className={`${inputClass} font-mono-code`}
            />
          </div>
        )}
      </div>

      {isCloudProvider && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => void handleRefreshReaders()}
            disabled={loadingReaders}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#115E3B]/40 bg-white px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] disabled:opacity-60 dark:border-[#10B981]/40 dark:bg-[#0F2119] dark:text-[#34D399]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingReaders ? 'animate-spin' : ''}`} />
            <span>{t.tpeRefreshReadersBtn}</span>
          </button>

          {readersError && (
            <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
              {readersError}
            </p>
          )}

          {readers.length > 0 && (
            <div className="grid grid-cols-1 gap-1.5">
              {readers.map((reader) => (
                <button
                  key={reader.id}
                  type="button"
                  onClick={() => {
                    setDraftReaderId(reader.id);
                    setDraftReaderLabel(reader.label);
                  }}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-start text-xs ${
                    draftReaderId === reader.id
                      ? 'border-[#115E3B] bg-[#ECF7F1] font-bold text-[#0B1F16] dark:border-[#10B981] dark:bg-[#132B20] dark:text-[#F2F9F5]'
                      : 'border-[#DCE7E0] bg-white text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]'
                  }`}
                >
                  <span className="truncate">{reader.label}</span>
                  <span className="font-mono-code ml-2 shrink-0 text-[10px] opacity-80">
                    {reader.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {draftProvider === 'concert_serial' && (
        <div className="space-y-2">
          {serialConnected && (
            <div className="flex items-center justify-between rounded-xl border border-[#10B981]/35 bg-[#ECF7F1] px-3 py-2 text-xs text-[#115E3B] dark:border-[#10B981]/30 dark:bg-[#132B20] dark:text-[#34D399]">
              <span className="font-semibold">{serialLabel || 'TPE USB Connecté'}</span>
              <button
                type="button"
                onClick={() => void handleUnlinkSerial()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold hover:text-red-600 dark:hover:text-red-400"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>{t.tpeUnlinkSerialBtn}</span>
              </button>
            </div>
          )}
          {serialNotice && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              {serialNotice}
            </div>
          )}
          <button
            type="button"
            onClick={() => void handlePairSerial()}
            className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#115E3B] bg-white px-3 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#10B981] dark:bg-[#0F2119] dark:text-[#34D399]"
          >
            <Usb className="h-3.5 w-3.5" />
            <span>{t.tpePairSerialBtn}</span>
          </button>
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-[#DCE7E0] bg-white px-3 py-2 text-[11px] text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#115E3B] dark:text-[#34D399]" />
        <span>{t.cardDetailsPciNote}</span>
      </div>

      <button
        type="button"
        onClick={() => void handleSave()}
        disabled={saving}
        className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#115E3B] px-3 text-xs font-semibold text-white hover:bg-[#0D4A2E] disabled:opacity-60 dark:bg-[#10B981] dark:text-[#052E1C]"
      >
        <Link2 className="h-3.5 w-3.5" />
        <span>{saving ? t.saving : t.tpeSaveConfigBtn}</span>
      </button>
    </div>
  );
}
