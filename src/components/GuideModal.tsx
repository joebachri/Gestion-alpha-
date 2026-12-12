import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  HelpCircle,
  MessageSquare,
  PlusCircle,
  Search,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import type { Language } from '../types';
import { getIntlLocale } from '../i18n';
import {
  GUIDE_CHAPTERS,
  GUIDE_COLORS,
  GUIDE_FAQ_ITEMS,
  type GuideAnnotatedPlate,
  type GuideChapter,
  type GuideFaqItem,
  type GuideQuickAction,
} from '../data/guideManualData';

export type { GuideQuickAction };

export type GuideSectionId =
  | 'chap-1'
  | 'chap-2'
  | 'chap-3'
  | 'chap-4'
  | 'chap-5'
  | 'chap-6'
  | 'chap-7'
  | 'chap-8'
  | 'chap-9'
  | 'chap-10'
  | 'chap-11'
  | 'add-product'
  | 'add-logo'
  | 'change-currency'
  | 'link-accounts'
  | 'post-whatsapp'
  | 'post-facebook'
  | 'post-instagram'
  | 'search-export'
  | 'calculator'
  | 'customers'
  | 'customer-gallery'
  | 'qr-pos';

interface GuideModalProps {
  isOpen: boolean;
  lang: Language;
  initialSection?: GuideSectionId;
  initialTab?: 'manual' | 'discussion';
  onClose: () => void;
  onQuickAction?: (action: GuideQuickAction) => void;
}

interface ComputedLeaderArrow {
  stepNum: number;
  color: string;
  pathD: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  active: boolean;
  dimmed: boolean;
}

interface LocalDiscussionNote {
  id: string;
  author: string;
  topic: GuideFaqItem['category'];
  message: string;
  createdAt: string;
  resolved: boolean;
}

const DISCUSSION_STORAGE_KEY = 'ga_guide_discussion_notes_v1';

const CATEGORY_LABELS: Record<
  'all' | GuideFaqItem['category'],
  { fr: string; en: string; es: string; ar: string }
> = {
  all: { fr: 'Tout afficher', en: 'Show all', es: 'Mostrar todo', ar: 'جميع المواضيع' },
  qr: { fr: 'Codes QR & Liens', en: 'QR Codes & Links', es: 'Códigos QR y enlaces', ar: 'رموز QR والروابط' },
  inventory: { fr: 'Inventaire & Produits', en: 'Inventory & Items', es: 'Inventario y productos', ar: 'المخزون والمنتجات' },
  caisse: { fr: 'Caisse (POS) & BL', en: 'Cash (POS) & BL', es: 'Caja (POS) y albaranes', ar: 'الصندوق (POS) و BL' },
  sync: { fr: 'Synchronisation', en: 'Synchronization', es: 'Sincronización', ar: 'مزامنة الأجهزة' },
  security: { fr: 'Sécurité & Licence', en: 'Security & License', es: 'Seguridad y licencia', ar: 'الأمان والترخيص' },
  general: { fr: 'Rapports & Astuces', en: 'Reports & Tips', es: 'Informes y consejos', ar: 'التقارير والنصائح' },
};

function resolveChapterId(section?: GuideSectionId): string {
  if (!section) return GUIDE_CHAPTERS[0].id;
  if (section.startsWith('chap-')) {
    const found = GUIDE_CHAPTERS.find((c) => c.id === section);
    return found ? found.id : GUIDE_CHAPTERS[0].id;
  }
  switch (section) {
    case 'add-logo':
    case 'change-currency':
    case 'link-accounts':
      return 'chap-2';
    case 'search-export':
    case 'post-whatsapp':
    case 'post-facebook':
    case 'post-instagram':
      return 'chap-3';
    case 'add-product':
      return 'chap-4';
    case 'qr-pos':
      return 'chap-8';
    case 'customers':
    case 'customer-gallery':
      return 'chap-9';
    case 'calculator':
      return 'chap-11';
    default:
      return GUIDE_CHAPTERS[0].id;
  }
}

const STEP_BADGE_CLASSES = [
  'bg-[#059669]',
  'bg-[#D97706]',
  'bg-[#2563EB]',
  'bg-[#DC2626]',
  'bg-[#7C3AED]',
  'bg-[#0D9488]',
  'bg-[#B45309]',
] as const;

function getStepColor(stepNum: number): string {
  return GUIDE_COLORS[(stepNum - 1) % GUIDE_COLORS.length];
}

function getStepBadgeClass(stepNum: number): string {
  return STEP_BADGE_CLASSES[(stepNum - 1) % STEP_BADGE_CLASSES.length];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function loadDiscussionNotes(): LocalDiscussionNote[] {
  try {
    const raw = window.localStorage.getItem(DISCUSSION_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalDiscussionNote =>
        Boolean(item && typeof item.id === 'string' && typeof item.message === 'string')
    );
  } catch {
    return [];
  }
}

function saveDiscussionNotes(notes: LocalDiscussionNote[]) {
  try {
    window.localStorage.setItem(DISCUSSION_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // ignore storage quota failures
  }
}

export function GuideModal({
  isOpen,
  lang,
  initialSection,
  initialTab = 'manual',
  onClose,
  onQuickAction,
}: GuideModalProps) {
  const [guideLang, setGuideLang] = useState<Language>(lang);
  const [viewMode, setViewMode] = useState<'manual' | 'discussion'>(initialTab);
  const [selectedChapterId, setSelectedChapterId] = useState<string>(() =>
    resolveChapterId(initialSection)
  );
  const [selectedPlateId, setSelectedPlateId] = useState<string>(() => {
    const ch = GUIDE_CHAPTERS.find((c) => c.id === resolveChapterId(initialSection)) || GUIDE_CHAPTERS[0];
    return ch.plates[0].screenId;
  });
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [imageTick, setImageTick] = useState(0);

  // Discussion / Q&A space states
  const [faqSearch, setFaqSearch] = useState('');
  const [faqCategory, setFaqCategory] = useState<'all' | GuideFaqItem['category']>('all');
  const [notes, setNotes] = useState<LocalDiscussionNote[]>(() => loadDiscussionNotes());
  const [noteAuthor, setNoteAuthor] = useState('');
  const [noteTopic, setNoteTopic] = useState<GuideFaqItem['category']>('general');
  const [noteText, setNoteText] = useState('');

  // Dynamic curved SVG leader arrows state
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [leaderArrows, setLeaderArrows] = useState<ComputedLeaderArrow[]>([]);

  useEffect(() => {
    if (isOpen) {
      setGuideLang(lang);
      setViewMode(initialTab);
      const chId = resolveChapterId(initialSection);
      const ch = GUIDE_CHAPTERS.find((c) => c.id === chId) || GUIDE_CHAPTERS[0];
      setSelectedChapterId(ch.id);
      setSelectedPlateId(ch.plates[0].screenId);
      setActiveStep(null);
    }
  }, [isOpen, lang, initialSection, initialTab]);

  const isAr = guideLang === 'ar';
  const isEn = guideLang === 'en';
  const isEs = guideLang === 'es';

  const currentChapter: GuideChapter = useMemo(() => {
    return GUIDE_CHAPTERS.find((c) => c.id === selectedChapterId) || GUIDE_CHAPTERS[0];
  }, [selectedChapterId]);

  const currentPlate: GuideAnnotatedPlate = useMemo(() => {
    return (
      currentChapter.plates.find((p) => p.screenId === selectedPlateId) ||
      currentChapter.plates[0]
    );
  }, [currentChapter, selectedPlateId]);

  const allPlatesFlat = useMemo(() => {
    return GUIDE_CHAPTERS.flatMap((chap) =>
      chap.plates.map((plate) => ({ chapterId: chap.id, plate }))
    );
  }, []);

  const currentFlatIndex = useMemo(() => {
    const idx = allPlatesFlat.findIndex(
      (entry) =>
        entry.chapterId === currentChapter.id &&
        entry.plate.screenId === currentPlate.screenId
    );
    return Math.max(0, idx);
  }, [allPlatesFlat, currentChapter.id, currentPlate.screenId]);

  const selectChapter = (chapter: GuideChapter) => {
    setSelectedChapterId(chapter.id);
    setSelectedPlateId(chapter.plates[0].screenId);
    setActiveStep(null);
  };

  const selectPlate = (chapterId: string, screenId: string) => {
    setSelectedChapterId(chapterId);
    setSelectedPlateId(screenId);
    setActiveStep(null);
  };

  const handlePrevPlate = () => {
    const prevIdx = (currentFlatIndex - 1 + allPlatesFlat.length) % allPlatesFlat.length;
    const target = allPlatesFlat[prevIdx];
    selectPlate(target.chapterId, target.plate.screenId);
  };

  const handleNextPlate = () => {
    const nextIdx = (currentFlatIndex + 1) % allPlatesFlat.length;
    const target = allPlatesFlat[nextIdx];
    selectPlate(target.chapterId, target.plate.screenId);
  };

  const recomputeArrows = useCallback(() => {
    const wrap = splitContainerRef.current;
    if (!wrap || !isOpen || viewMode !== 'manual') {
      setLeaderArrows([]);
      return;
    }
    const wrapRect = wrap.getBoundingClientRect();
    if (wrapRect.width < 640) {
      setLeaderArrows([]);
      return;
    }

    const nextArrows: ComputedLeaderArrow[] = [];
    for (const step of currentPlate.steps) {
      const cardEl = wrap.querySelector<HTMLElement>(
        `[data-guide-card="${step.num}"]`
      );
      const anchorEl = wrap.querySelector<Element>(
        `[data-guide-anchor="${step.num}"]`
      );
      if (!cardEl || !anchorEl) continue;

      const cardRect = cardEl.getBoundingClientRect();
      const anchorRect = anchorEl.getBoundingClientRect();
      if (cardRect.width === 0 || anchorRect.width === 0) continue;

      // Determine relative horizontal side: card vs target anchor box
      const cardCenterX = cardRect.left + cardRect.width / 2;
      const anchorCenterX = anchorRect.left + anchorRect.width / 2;
      const cardOnLeft = cardCenterX < anchorCenterX;

      const startX = (cardOnLeft ? cardRect.right : cardRect.left) - wrapRect.left;
      const startY = cardRect.top + cardRect.height / 2 - wrapRect.top;

      const endX =
        (cardOnLeft ? anchorRect.left - 4 : anchorRect.right + 4) - wrapRect.left;
      const endY = anchorRect.top + anchorRect.height / 2 - wrapRect.top;

      const dx = Math.abs(endX - startX);
      const curvePull = clamp(dx * 0.48, 28, 120);
      const c1x = cardOnLeft ? startX + curvePull : startX - curvePull;
      const c2x = cardOnLeft ? endX - curvePull : endX + curvePull;

      const isStepActive = activeStep === step.num;
      const isStepDimmed = activeStep !== null && activeStep !== step.num;

      nextArrows.push({
        stepNum: step.num,
        color: getStepColor(step.num),
        pathD: `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${c1x.toFixed(1)} ${startY.toFixed(1)}, ${c2x.toFixed(1)} ${endY.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`,
        startX,
        startY,
        endX,
        endY,
        active: isStepActive,
        dimmed: isStepDimmed,
      });
    }
    setLeaderArrows(nextArrows);
  }, [activeStep, currentPlate.steps, isOpen, viewMode]);

  useEffect(() => {
    if (!isOpen || viewMode !== 'manual') return;
    const raf = window.requestAnimationFrame(recomputeArrows);
    const timer = window.setTimeout(recomputeArrows, 120);

    const wrap = splitContainerRef.current;
    let observer: ResizeObserver | null = null;
    if (wrap && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => recomputeArrows());
      observer.observe(wrap);
    }
    window.addEventListener('resize', recomputeArrows);

    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      observer?.disconnect();
      window.removeEventListener('resize', recomputeArrows);
    };
  }, [isOpen, viewMode, guideLang, selectedPlateId, activeStep, imageTick, recomputeArrows]);

  const filteredFaqs = useMemo(() => {
    const q = faqSearch.trim().toLowerCase();
    return GUIDE_FAQ_ITEMS.filter((item) => {
      if (faqCategory !== 'all' && item.category !== faqCategory) return false;
      if (!q) return true;
      const haystack = [
        item.questionFr,
        item.questionEn,
        item.questionEs,
        item.questionAr,
        item.answerFr,
        item.answerEn,
        item.answerEs,
        item.answerAr,
        ...item.bulletsFr,
        ...item.bulletsEn,
        ...item.bulletsEs,
        ...item.bulletsAr,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [faqCategory, faqSearch]);

  const suggestedFaqsForNote = useMemo(() => {
    const q = noteText.trim().toLowerCase();
    if (q.length < 3) return [];
    const tokens = q.split(/\s+/).filter((w) => w.length >= 3);
    if (tokens.length === 0) return [];
    return GUIDE_FAQ_ITEMS.filter((item) => {
      const haystack = [
        item.questionFr,
        item.questionEn,
        item.questionEs,
        item.questionAr,
        item.answerFr,
        item.answerEn,
        item.answerEs,
        item.answerAr,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.some((tok) => haystack.includes(tok));
    }).slice(0, 2);
  }, [noteText]);

  const handleAddNote = () => {
    const clean = noteText.trim();
    if (!clean) return;
    const entry: LocalDiscussionNote = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      author:
        noteAuthor.trim() ||
        (isAr ? 'مستخدم المتجر' : isEn ? 'Store Team' : isEs ? 'Equipo tienda' : 'Équipe boutique'),
      topic: noteTopic,
      message: clean,
      createdAt: new Date().toISOString(),
      resolved: false,
    };
    const next = [entry, ...notes];
    setNotes(next);
    saveDiscussionNotes(next);
    setNoteText('');
  };

  const handleToggleNoteResolved = (id: string) => {
    const next = notes.map((n) => (n.id === id ? { ...n, resolved: !n.resolved } : n));
    setNotes(next);
    saveDiscussionNotes(next);
  };

  const handleDeleteNote = (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    saveDiscussionNotes(next);
  };

  if (!isOpen) return null;

  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;
  const screenSrc = `/guide-utilisateur/screens/${isAr ? 'ar' : 'fr'}/${currentPlate.screenId}.webp`;

  const zoomSteps = currentPlate.steps.filter((s) =>
    isAr ? Boolean(s.zoomAr || s.zoom) : Boolean(s.zoom)
  );

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-3 lg:p-5"
      onClick={onClose}
    >
      <div
        className="flex h-[96dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-3xl border border-[#DCE7E0] bg-white shadow-2xl sm:h-[92dvh] sm:rounded-3xl dark:border-[#1E3A2D] dark:bg-[#0F2119]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#DCE7E0] px-4 py-3 sm:px-6 dark:border-[#1E3A2D]">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECF7F1] text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
              <BookOpen className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-bold text-[#0B1F16] sm:text-xl dark:text-[#F2F9F5]">
                {isAr
                  ? 'دليل الاستخدام الشامل — Gestion-Antiquités'
                  : isEn
                    ? 'Illustrated User Guide — Gestion-Antiquités'
                    : isEs
                      ? 'Guía de usuario ilustrada — Gestion-Antiquités'
                      : 'Guide d’utilisation illustré — Gestion-Antiquités'}
              </h2>
              <p className="hidden truncate text-xs text-[#335947] sm:block dark:text-[#9EC0AE]">
                {isAr
                  ? '11 فصلاً · 36 شاشة حقيقية مشروحة بالأسهم + فضاء الأسئلة والنقاش بالعربية'
                  : isEn
                    ? '11 chapters · 36 real annotated screens + Q&A & Discussion Space (FR / EN / ES / AR)'
                    : isEs
                      ? '11 capítulos · 36 pantallas reales anotadas + Espacio de preguntas y debate (FR / EN / ES / AR)'
                      : '11 chapitres · 36 écrans réels annotés + Espace Questions & Discussion (AR / FR / EN / ES)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Guide Language Switcher (FR / EN / ES / AR) */}
            <div
              role="group"
              aria-label={isAr ? 'لغة الدليل' : isEn ? 'Guide language' : isEs ? 'Idioma de la guía' : 'Langue du guide'}
              className="flex items-center rounded-xl border border-[#DCE7E0] bg-[#F7FAF8] p-1 dark:border-[#1E3A2D] dark:bg-[#091611]"
            >
              <button
                type="button"
                onClick={() => setGuideLang('fr')}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  guideLang === 'fr'
                    ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'text-[#335947] hover:text-[#0B1F16] dark:text-[#9EC0AE]'
                }`}
              >
                Français
              </button>
              <button
                type="button"
                onClick={() => setGuideLang('en')}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  guideLang === 'en'
                    ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'text-[#335947] hover:text-[#0B1F16] dark:text-[#9EC0AE]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setGuideLang('es')}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  guideLang === 'es'
                    ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'text-[#335947] hover:text-[#0B1F16] dark:text-[#9EC0AE]'
                }`}
              >
                Español
              </button>
              <button
                type="button"
                onClick={() => setGuideLang('ar')}
                className={`min-h-[34px] rounded-lg px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  guideLang === 'ar'
                    ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                    : 'text-[#335947] hover:text-[#0B1F16] dark:text-[#9EC0AE]'
                }`}
              >
                العربية
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : isEn ? 'Close' : isEs ? 'Cerrar' : 'Fermer'}
              className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl text-[#335947] hover:bg-[#ECF7F1] dark:text-[#9EC0AE] dark:hover:bg-[#162E23]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sub-Bar: Manual vs Discussion Space + Official PDF/HTML Downloads */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-[#DCE7E0] bg-[#F7FAF8] px-4 py-2 sm:flex-wrap sm:justify-between sm:px-6 dark:border-[#1E3A2D] dark:bg-[#0A1812]">
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode('manual')}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
                viewMode === 'manual'
                  ? 'bg-[#115E3B] text-white shadow-xs dark:bg-[#10B981] dark:text-[#052E1C]'
                  : 'border border-[#DCE7E0] bg-white text-[#335947] hover:bg-[#ECF7F1] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]'
              }`}
            >
              <BookOpen className="h-4 w-4 shrink-0" />
              <span>
                {isAr
                  ? 'الدليل المصوّر (36 شاشة)'
                  : isEn
                    ? 'Illustrated Guide (36 screens)'
                    : isEs
                      ? 'Guía ilustrada (36 pantallas)'
                      : 'Manuel illustré (36 écrans)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('discussion')}
              className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap ${
                viewMode === 'discussion'
                  ? 'bg-[#0F766E] text-white shadow-xs dark:bg-[#14B8A6] dark:text-[#052E1C]'
                  : 'border border-[#0D9488]/30 bg-[#F0FDFA] text-[#0F766E] hover:bg-[#CCFBF1] dark:border-[#2DD4BF]/30 dark:bg-[#0D2927] dark:text-[#5EEAD4]'
              }`}
            >
              <MessageSquare className="h-4 w-4 shrink-0" />
              <span>
                {isAr
                  ? 'فضاء الأسئلة والنقاش بالعربية'
                  : isEn
                    ? 'Q&A & Discussion Space'
                    : isEs
                      ? 'Preguntas y espacio de debate'
                      : 'Espace Discussion & Questions (العربية / FR)'}
              </span>
              <span className="tabular-nums rounded-md bg-black/10 px-1.5 py-0.5 text-[10px] font-bold dark:bg-white/15">
                {GUIDE_FAQ_ITEMS.length + notes.length}
              </span>
            </button>
          </div>

          {/* Direct PDF & HTML Downloads */}
          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={
                isAr
                  ? '/guide-utilisateur/guide-utilisateur-gestion-antiquites-ar.pdf'
                  : '/guide-utilisateur/guide-utilisateur-gestion-antiquites.pdf'
              }
              download={
                isAr
                  ? 'guide-utilisateur-gestion-antiquites-ar.pdf'
                  : 'guide-utilisateur-gestion-antiquites.pdf'
              }
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DCE7E0] bg-white px-2.5 text-[11px] font-semibold text-[#115E3B] hover:bg-[#ECF7F1] whitespace-nowrap dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isAr ? 'تحميل PDF (عربي)' : isEn ? 'Download PDF (FR)' : isEs ? 'Descargar PDF (FR)' : 'Télécharger PDF (FR)'}
              </span>
            </a>
            <a
              href={
                isAr
                  ? '/guide-utilisateur/guide-utilisateur-gestion-antiquites-ar.html'
                  : '/guide-utilisateur/guide-utilisateur-gestion-antiquites.html'
              }
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DCE7E0] bg-white px-2.5 text-[11px] font-semibold text-[#335947] hover:bg-[#ECF7F1] whitespace-nowrap dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isAr ? 'فتح النسخة التفاعلية HTML' : isEn ? 'Open Full HTML' : isEs ? 'Abrir HTML completo' : 'Ouvrir HTML complet'}
              </span>
            </a>
            <a
              href={
                isAr
                  ? '/guide-utilisateur/guide-utilisateur-gestion-antiquites.pdf'
                  : '/guide-utilisateur/guide-utilisateur-gestion-antiquites-ar.pdf'
              }
              download={
                isAr
                  ? 'guide-utilisateur-gestion-antiquites.pdf'
                  : 'guide-utilisateur-gestion-antiquites-ar.pdf'
              }
              className="hidden sm:flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DCE7E0] bg-white px-2.5 text-[11px] font-semibold text-[#335947] hover:bg-[#ECF7F1] whitespace-nowrap dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>{isAr ? 'PDF Français' : isEn ? 'PDF Arabic' : isEs ? 'PDF Árabe' : 'PDF العربية'}</span>
            </a>
          </div>
        </div>

        {/* CONTENT VIEW 1: MANUAL */}
        {viewMode === 'manual' ? (
          <>
            {/* Mobile Chapter Selector Strip */}
            <nav
              aria-label={isAr ? 'فصول الدليل' : isEn ? 'Guide chapters' : isEs ? 'Capítulos de la guía' : 'Chapitres du guide'}
              className="flex gap-2 overflow-x-auto border-b border-[#DCE7E0] bg-[#F7FAF8] px-4 py-2 md:hidden dark:border-[#1E3A2D] dark:bg-[#0A1812]"
            >
              {GUIDE_CHAPTERS.map((chapter) => {
                const active = chapter.id === currentChapter.id;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => selectChapter(chapter)}
                    className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'border-[#115E3B] bg-[#115E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#052E1C]'
                        : 'border-[#DCE7E0] bg-white text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]'
                    }`}
                  >
                    <span className="tabular-nums font-bold">{chapter.num}.</span>
                    <span>
                      {isAr ? chapter.navLabelAr : isEn ? chapter.navLabelEn : isEs ? chapter.navLabelEs : chapter.navLabelFr}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Body: Sidebar + Scrollable Annotated Plate Area */}
            <div className="flex min-h-0 flex-1 overflow-hidden">
              {/* Desktop Chapters Sidebar */}
              <aside
                aria-label={isAr ? 'فهرس الفصول' : isEn ? 'Chapters index' : isEs ? 'Índice de capítulos' : 'Index des chapitres'}
                className="hidden w-64 shrink-0 overflow-y-auto border-e border-[#DCE7E0] bg-[#F7FAF8] p-3 md:block dark:border-[#1E3A2D] dark:bg-[#0A1812]"
              >
                <div className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-[#335947] dark:text-[#9EC0AE]">
                  {isAr
                    ? 'فصول الدليل (11)'
                    : isEn
                      ? 'Contents (11 chapters)'
                      : isEs
                        ? 'Índice (11 capítulos)'
                        : 'Sommaire (11 chapitres)'}
                </div>
                <div className="space-y-1.5">
                  {GUIDE_CHAPTERS.map((chapter) => {
                    const active = chapter.id === currentChapter.id;
                    return (
                      <button
                        key={chapter.id}
                        type="button"
                        onClick={() => selectChapter(chapter)}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#115E3B] text-white dark:bg-[#10B981] dark:text-[#052E1C]'
                            : 'text-[#335947] hover:bg-[#ECF7F1] hover:text-[#0B1F16] dark:text-[#9EC0AE] dark:hover:bg-[#162E23] dark:hover:text-[#F2F9F5]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold ${
                              active
                                ? 'bg-white/20 text-white dark:bg-[#052E1C]/15 dark:text-[#052E1C]'
                                : 'bg-white text-[#115E3B] dark:bg-[#0F2119] dark:text-[#34D399]'
                            }`}
                          >
                            {chapter.num}
                          </span>
                          <span className="truncate">
                            {isAr
                              ? chapter.navLabelAr
                              : isEn
                                ? chapter.navLabelEn
                                : isEs
                                  ? chapter.navLabelEs
                                  : chapter.navLabelFr}
                          </span>
                        </div>
                        <span
                          className={`tabular-nums shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            active
                              ? 'bg-white/20 text-white dark:bg-[#052E1C]/15 dark:text-[#052E1C]'
                              : 'bg-[#ECF7F1] text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]'
                          }`}
                        >
                          {chapter.plates.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Main Plate Content Area */}
              <div className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
                {/* Chapter Header Card */}
                <div className="rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 dark:border-[#1E3A2D] dark:bg-[#0A1812]">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#115E3B] dark:text-[#34D399]">
                        {isAr
                          ? `الفصل ${currentChapter.num} من ${GUIDE_CHAPTERS.length}`
                          : isEn
                            ? `Chapter ${currentChapter.num} of ${GUIDE_CHAPTERS.length}`
                            : isEs
                              ? `Capítulo ${currentChapter.num} de ${GUIDE_CHAPTERS.length}`
                              : `Chapitre ${currentChapter.num} sur ${GUIDE_CHAPTERS.length}`}
                      </span>
                      <h3 className="mt-0.5 font-display text-lg font-bold text-[#0B1F16] sm:text-xl dark:text-[#F2F9F5]">
                        {isAr
                          ? currentChapter.titleAr
                          : isEn
                            ? currentChapter.titleEn
                            : isEs
                              ? currentChapter.titleEs
                              : currentChapter.titleFr}
                      </h3>
                    </div>
                    <span className="tabular-nums rounded-xl border border-[#DCE7E0] bg-white px-2.5 py-1 text-xs font-bold text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]">
                      {currentFlatIndex + 1} / {allPlatesFlat.length}
                    </span>
                  </div>

                  <p className="mt-1.5 text-xs leading-relaxed text-[#335947] sm:text-sm dark:text-[#9EC0AE]">
                    {isAr
                      ? currentChapter.introAr
                      : isEn
                        ? currentChapter.introEn
                        : isEs
                          ? currentChapter.introEs
                          : currentChapter.introFr}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {(isAr
                      ? currentChapter.highlightsAr
                      : isEn
                        ? currentChapter.highlightsEn
                        : isEs
                          ? currentChapter.highlightsEs
                          : currentChapter.highlightsFr
                    ).map((h, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B1F16] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#34D399]" />
                        <span>{h}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Chapter 8 QR Mandatory Conditions Warning Box */}
                {currentChapter.qrWarningBox && (
                  <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700/50 dark:bg-amber-950/30">
                    <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300">
                      <AlertTriangle className="h-5 w-5 shrink-0" />
                      <h4 className="text-sm font-bold">
                        {isAr
                          ? currentChapter.qrWarningBox.titleAr
                          : isEn
                            ? currentChapter.qrWarningBox.titleEn
                            : isEs
                              ? currentChapter.qrWarningBox.titleEs
                              : currentChapter.qrWarningBox.titleFr}
                      </h4>
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs text-amber-950 dark:text-amber-100">
                      {(isAr
                        ? currentChapter.qrWarningBox.itemsAr
                        : isEn
                          ? currentChapter.qrWarningBox.itemsEn
                          : isEs
                            ? currentChapter.qrWarningBox.itemsEs
                            : currentChapter.qrWarningBox.itemsFr
                      ).map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 leading-relaxed">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600 dark:bg-amber-400" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Sub-plates Strip inside Chapter */}
                {currentChapter.plates.length > 1 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {currentChapter.plates.map((plate) => {
                      const active = plate.screenId === currentPlate.screenId;
                      const label = isAr
                        ? plate.titleAr
                        : isEn
                          ? plate.titleEn
                          : isEs
                            ? plate.titleEs
                            : plate.titleFr;
                      return (
                        <button
                          key={plate.screenId}
                          type="button"
                          onClick={() => selectPlate(currentChapter.id, plate.screenId)}
                          className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-start text-xs font-semibold transition-colors ${
                            active
                              ? 'border-[#115E3B] bg-[#ECF7F1] text-[#115E3B] dark:border-[#10B981] dark:bg-[#132B20] dark:text-[#34D399]'
                              : 'border-[#DCE7E0] bg-white text-[#335947] hover:bg-[#F7FAF8] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Active Plate Title */}
                <div className="mt-5 mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#DCE7E0] pb-2.5 dark:border-[#1E3A2D]">
                  <div>
                    <h4 className="font-display text-base font-bold text-[#0B1F16] sm:text-lg dark:text-[#F2F9F5]">
                      {isAr
                        ? currentPlate.titleAr
                        : isEn
                          ? currentPlate.titleEn
                          : isEs
                            ? currentPlate.titleEs
                            : currentPlate.titleFr}
                    </h4>
                    <p className="text-xs text-[#335947] dark:text-[#9EC0AE]">
                      {isAr
                        ? currentPlate.subtitleAr
                        : isEn
                          ? currentPlate.subtitleEn
                          : isEs
                            ? currentPlate.subtitleEs
                            : currentPlate.subtitleFr}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-[#335947] dark:text-[#9EC0AE]">
                    {isAr
                      ? 'اضغط على أي خطوة أو مربع لتمييزه'
                      : isEn
                        ? 'Tap any step or box to highlight it'
                        : isEs
                          ? 'Pulsa un paso o recuadro para resaltarlo'
                          : 'Touchez une étape ou un cadre pour le cibler'}
                  </span>
                </div>

                {/* Annotated Split Stage: Explanation Cards + Real Phone Frame + SVG Leader Arrows */}
                <div
                  ref={splitContainerRef}
                  className="relative grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_306px]"
                >
                  {/* Dynamic Cross-Panel SVG Arrows (Desktop lg+) */}
                  {leaderArrows.length > 0 && (
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-20 hidden h-full w-full overflow-visible lg:block"
                    >
                      <defs>
                        {leaderArrows.map((arrow) => (
                          <marker
                            key={`mk-${arrow.stepNum}`}
                            id={`guide-arrow-head-${arrow.stepNum}`}
                            markerWidth="8"
                            markerHeight="8"
                            refX="6.5"
                            refY="4"
                            orient="auto"
                          >
                            <path d="M 0 0 L 8 4 L 0 8 z" fill={arrow.color} />
                          </marker>
                        ))}
                      </defs>
                      {leaderArrows.map((arrow) => (
                        <g
                          key={`arr-${arrow.stepNum}`}
                          opacity={arrow.dimmed ? 0.25 : 0.94}
                        >
                          <circle
                            cx={arrow.startX}
                            cy={arrow.startY}
                            r={arrow.active ? 4.5 : 3.5}
                            fill={arrow.color}
                          />
                          <path
                            d={arrow.pathD}
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth={arrow.active ? 5 : 4}
                            strokeLinecap="round"
                            opacity={0.75}
                          />
                          <path
                            d={arrow.pathD}
                            fill="none"
                            stroke={arrow.color}
                            strokeWidth={arrow.active ? 3 : 2.3}
                            strokeLinecap="round"
                            markerEnd={`url(#guide-arrow-head-${arrow.stepNum})`}
                          />
                        </g>
                      ))}
                    </svg>
                  )}

                  {/* Column 1: Numbered Explanation Cards */}
                  <div className="order-2 space-y-2.5 lg:order-1">
                    {currentPlate.steps.map((step) => {
                      const badgeBg = getStepBadgeClass(step.num);
                      const isSelected = activeStep === step.num;
                      const isDimmed = activeStep !== null && !isSelected;

                      return (
                        <button
                          key={step.num}
                          type="button"
                          data-guide-card={step.num}
                          onClick={() =>
                            setActiveStep(isSelected ? null : step.num)
                          }
                          className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-start transition-all ${
                            isSelected
                              ? 'border-[#115E3B] bg-[#ECF7F1]/80 shadow-sm dark:border-[#10B981] dark:bg-[#132B20]'
                              : 'border-[#DCE7E0] bg-white hover:border-[#115E3B]/45 hover:bg-[#F7FAF8] dark:border-[#1E3A2D] dark:bg-[#091611] dark:hover:border-[#10B981]/45'
                          } ${isDimmed ? 'opacity-60' : 'opacity-100'}`}
                        >
                          <span
                            className={`tabular-nums flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs ${badgeBg}`}
                          >
                            {step.num}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[#0B1F16] sm:text-sm dark:text-[#F2F9F5]">
                              {isAr ? step.titleAr : isEn ? step.titleEn : isEs ? step.titleEs : step.titleFr}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                              {isAr ? step.textAr : isEn ? step.textEn : isEs ? step.textEs : step.textFr}
                            </p>
                          </div>
                        </button>
                      );
                    })}

                    {/* Magnified Zoom Loupes for tiny buttons */}
                    {zoomSteps.length > 0 && (
                      <div className="pt-2">
                        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#335947] dark:text-[#9EC0AE]">
                          <ZoomIn className="h-3.5 w-3.5" />
                          <span>
                            {isAr
                              ? 'تكبير التفاصيل الدقيقة'
                              : isEn
                                ? 'Zoomed Details (UI callouts)'
                                : isEs
                                  ? 'Ampliaciones (detalles de pantalla)'
                                  : 'Agrandissements (détails de l’écran)'}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {zoomSteps.map((step) => {
                            const zoom =
                              isAr && step.zoomAr ? step.zoomAr : step.zoom!;
                            const color = getStepColor(step.num);
                            const badgeBg = getStepBadgeClass(step.num);
                            return (
                              <button
                                key={`zoom-${step.num}`}
                                type="button"
                                onClick={() =>
                                  setActiveStep(
                                    activeStep === step.num ? null : step.num
                                  )
                                }
                                className="flex flex-col overflow-hidden rounded-2xl border border-[#DCE7E0] bg-white p-2 text-start transition-colors hover:border-[#115E3B]/45 dark:border-[#1E3A2D] dark:bg-[#091611]"
                              >
                                <div className="mb-1.5 flex items-center gap-1.5">
                                  <span
                                    className={`tabular-nums flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${badgeBg}`}
                                  >
                                    {step.num}
                                  </span>
                                  <span className="truncate text-[11px] font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                                    {isAr ? zoom.captionAr : isEn ? zoom.captionEn : isEs ? zoom.captionEs : zoom.captionFr}
                                  </span>
                                </div>
                                <svg
                                  viewBox={`${zoom.x} ${zoom.y} ${zoom.w} ${zoom.h}`}
                                  className="h-20 w-full rounded-xl border border-[#DCE7E0] bg-white dark:border-[#1E3A2D]"
                                  preserveAspectRatio="xMidYMid meet"
                                >
                                  <image
                                    href={screenSrc}
                                    x="0"
                                    y="0"
                                    width="390"
                                    height="844"
                                  />
                                  <rect
                                    x={zoom.x + 1.5}
                                    y={zoom.y + 1.5}
                                    width={Math.max(4, zoom.w - 3)}
                                    height={Math.max(4, zoom.h - 3)}
                                    rx="4"
                                    fill="none"
                                    stroke={color}
                                    strokeWidth="2.5"
                                  />
                                </svg>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Column 2: Real Mobile Phone Mockup with Annotated Boxes */}
                  <div className="order-1 flex justify-center lg:order-2 lg:sticky lg:top-2">
                    <div className="w-full max-w-[292px] rounded-[30px] border-[7px] border-[#1F2421] bg-[#1F2421] p-1 shadow-xl dark:border-[#2C3631]">
                      <div className="relative aspect-[390/844] w-full overflow-hidden rounded-[22px] bg-white">
                        <img
                          src={screenSrc}
                          alt={
                            isAr
                              ? currentPlate.titleAr
                              : isEn
                                ? currentPlate.titleEn
                                : isEs
                                  ? currentPlate.titleEs
                                  : currentPlate.titleFr
                          }
                          onLoad={() => setImageTick((n) => n + 1)}
                          className="block h-full w-full select-none object-cover"
                          draggable={false}
                        />
                        <svg
                          viewBox="0 0 390 844"
                          className="absolute inset-0 h-full w-full"
                        >
                          {currentPlate.steps.map((step) => {
                            const rect =
                              isAr && step.rectAr ? step.rectAr : step.rect;
                            const color = getStepColor(step.num);
                            const isSelected = activeStep === step.num;
                            const isDimmed =
                              activeStep !== null && !isSelected;

                            const badgeX = clamp(rect.x - 2, 12, 376);
                            const badgeY = clamp(rect.y - 2, 12, 830);

                            return (
                              <g
                                key={`box-${step.num}`}
                                opacity={isDimmed ? 0.25 : 1}
                                className="cursor-pointer"
                                onClick={() =>
                                  setActiveStep(isSelected ? null : step.num)
                                }
                              >
                                <rect
                                  data-guide-anchor={step.num}
                                  x={rect.x}
                                  y={rect.y}
                                  width={rect.w}
                                  height={rect.h}
                                  rx="9"
                                  fill={color}
                                  fillOpacity={isSelected ? 0.16 : 0.08}
                                  stroke="#FFFFFF"
                                  strokeWidth={isSelected ? 5.5 : 4}
                                  strokeOpacity={0.85}
                                />
                                <rect
                                  x={rect.x}
                                  y={rect.y}
                                  width={rect.w}
                                  height={rect.h}
                                  rx="9"
                                  fill="none"
                                  stroke={color}
                                  strokeWidth={isSelected ? 3.5 : 2.5}
                                />
                                <circle
                                  cx={badgeX}
                                  cy={badgeY}
                                  r={isSelected ? 12.5 : 11}
                                  fill={color}
                                  stroke="#FFFFFF"
                                  strokeWidth="2"
                                />
                                <text
                                  x={badgeX}
                                  y={badgeY + 4}
                                  textAnchor="middle"
                                  fill="#FFFFFF"
                                  fontSize="12"
                                  fontWeight="800"
                                >
                                  {step.num}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* CONTENT VIEW 2: ARABIC & FRENCH DISCUSSION / Q&A SPACE */
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {/* Hero Header */}
            <div className="rounded-2xl border border-[#0D9488]/25 bg-[#F0FDFA] p-4 sm:p-5 dark:border-[#2DD4BF]/25 dark:bg-[#0D2927]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[#0F766E] dark:text-[#5EEAD4]">
                    <MessageSquare className="h-5 w-5 shrink-0" />
                    <h3 className="font-display text-base font-bold sm:text-lg">
                      {isAr
                        ? 'فضاء الأسئلة والنقاش بالعربية — إرشادات تفاعلية خطوة بخطوة'
                        : isEn
                          ? 'Q&A & Help Space — Step-by-Step Interactive Answers'
                          : isEs
                            ? 'Espacio de preguntas y ayuda — Respuestas interactivas paso a paso'
                            : 'Espace Discussion & Entraide (العربية / Français)'}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#115E59] sm:text-sm dark:text-[#99F6E4]">
                    {isAr
                      ? 'ابحث عن أي مشكلة أو تساؤل بالعربية، وانتقل بضغطة واحدة إلى الشاشة الحقيقية المشروحة بالأسهم، أو احفظ أسئلة وملاحظات فريق المتجر هنا.'
                      : isEn
                        ? 'Search any practical question (QR, Inventory, POS, Sync, License...), jump straight to the matching annotated screen, or save notes for your store team.'
                        : isEs
                          ? 'Busca cualquier duda práctica (QR, Inventario, Caja POS, Sincronización, Licencia...), abre directamente la pantalla anotada o guarda notas para tu equipo.'
                          : 'Recherchez n’importe quelle question pratique (QR, Stock, Caisse POS, Synchronisation, Licence…), ouvrez l’écran réel annoté correspondant ou notez les questions de votre équipe.'}
                  </p>
                </div>

                {guideLang !== 'ar' && (
                  <button
                    type="button"
                    onClick={() => setGuideLang('ar')}
                    className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 text-xs font-bold text-white hover:bg-[#115E59] whitespace-nowrap dark:bg-[#14B8A6] dark:text-[#052E1C]"
                  >
                    <span>عرض الفضاء بالعربية</span>
                  </button>
                )}
              </div>

              {/* Search & Category Filter */}
              <div className="mt-4 flex flex-col gap-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F766E] dark:text-[#5EEAD4]" />
                  <input
                    type="text"
                    value={faqSearch}
                    onChange={(e) => setFaqSearch(e.target.value)}
                    placeholder={
                      isAr
                        ? 'ابحث هنا مثلاً: رمز QR، إضافة صورة، المزامنة، الصندوق POS، كلمة المرور...'
                        : isEn
                          ? 'Search topics: QR code, photo, sync, POS register, password...'
                          : isEs
                            ? 'Buscar temas: código QR, foto, sincronización, caja POS, contraseña...'
                            : 'Rechercher un sujet : QR code, photo, sync, caisse POS, mot de passe, العنوان...'
                    }
                    className="min-h-[44px] w-full rounded-xl border border-[#0D9488]/30 bg-white ps-10 pe-4 text-xs font-medium text-[#0B1F16] outline-none focus:border-[#0F766E] sm:text-sm dark:border-[#2DD4BF]/30 dark:bg-[#091611] dark:text-[#F2F9F5]"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>).map(
                    (catKey) => {
                      const active = faqCategory === catKey;
                      return (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() => setFaqCategory(catKey)}
                          className={`min-h-[34px] rounded-xl border px-3 text-xs font-semibold transition-colors ${
                            active
                              ? 'border-[#0F766E] bg-[#0F766E] text-white dark:border-[#14B8A6] dark:bg-[#14B8A6] dark:text-[#052E1C]'
                              : 'border-[#0D9488]/25 bg-white text-[#115E59] hover:bg-[#CCFBF1]/60 dark:border-[#2DD4BF]/25 dark:bg-[#091611] dark:text-[#99F6E4]'
                          }`}
                        >
                          {isAr
                            ? CATEGORY_LABELS[catKey].ar
                            : isEn
                              ? CATEGORY_LABELS[catKey].en
                              : isEs
                                ? CATEGORY_LABELS[catKey].es
                                : CATEGORY_LABELS[catKey].fr}
                        </button>
                      );
                    }
                  )}
                </div>
              </div>
            </div>

            {/* Official Curated Q&A Cards */}
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredFaqs.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-dashed border-[#DCE7E0] bg-[#F7FAF8] p-6 text-center text-xs text-[#335947] dark:border-[#1E3A2D] dark:bg-[#0A1812] dark:text-[#9EC0AE]">
                  {isAr
                    ? 'لم يتم العثور على سؤال مطابق لهذا البحث. جرّب كلمة أخرى أو أضف ملاحظة لفريقك بالأسفل.'
                    : isEn
                      ? 'No matching question found. Try another keyword or leave a team note below.'
                      : isEs
                        ? 'No se encontró ninguna pregunta coincidente. Prueba otra palabra clave o deja una nota abajo.'
                        : 'Aucune question ne correspond à cette recherche. Essayez un autre mot-clé ou ajoutez une note ci-dessous.'}
                </div>
              ) : (
                filteredFaqs.map((faq) => {
                  const catLabel = isAr
                    ? CATEGORY_LABELS[faq.category].ar
                    : isEn
                      ? CATEGORY_LABELS[faq.category].en
                      : isEs
                        ? CATEGORY_LABELS[faq.category].es
                        : CATEGORY_LABELS[faq.category].fr;
                  return (
                    <article
                      key={faq.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#DCE7E0] bg-white p-4 shadow-xs transition-colors hover:border-[#0F766E]/40 dark:border-[#1E3A2D] dark:bg-[#091611]"
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-[#ECF7F1] px-2 py-0.5 text-[11px] font-bold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                            <HelpCircle className="h-3 w-3" />
                            <span>{catLabel}</span>
                          </span>
                        </div>

                        <h4 className="text-sm font-bold leading-snug text-[#0B1F16] dark:text-[#F2F9F5]">
                          {isAr ? faq.questionAr : isEn ? faq.questionEn : isEs ? faq.questionEs : faq.questionFr}
                        </h4>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#335947] dark:text-[#9EC0AE]">
                          {isAr ? faq.answerAr : isEn ? faq.answerEn : isEs ? faq.answerEs : faq.answerFr}
                        </p>

                        <ul className="mt-2.5 space-y-1.5 rounded-xl bg-[#F7FAF8] p-3 text-xs text-[#0B1F16] dark:bg-[#0F2119] dark:text-[#E2F3EA]">
                          {(isAr
                            ? faq.bulletsAr
                            : isEn
                              ? faq.bulletsEn
                              : isEs
                                ? faq.bulletsEs
                                : faq.bulletsFr
                          ).map((b, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="tabular-nums flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#115E3B] text-[10px] font-bold text-white dark:bg-[#10B981] dark:text-[#052E1C]">
                                {i + 1}
                              </span>
                              <span className="leading-relaxed">{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-[#DCE7E0] dark:border-[#1E3A2D]">
                        <button
                          type="button"
                          onClick={() => {
                            selectPlate(faq.linkedChapterId, faq.linkedPlateId);
                            setViewMode('manual');
                          }}
                          className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#ECF7F1] px-3 text-xs font-bold text-[#115E3B] hover:bg-[#D1FAE5] dark:bg-[#132B20] dark:text-[#34D399]"
                        >
                          <BookOpen className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {isAr
                              ? 'عرض الشاشة التوضيحية'
                              : isEn
                                ? 'View illustrated screen'
                                : isEs
                                  ? 'Ver pantalla ilustrada'
                                  : 'Voir l’écran illustré'}
                          </span>
                        </button>

                        {faq.quickAction && onQuickAction && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onQuickAction(faq.quickAction!);
                            }}
                            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-3 text-xs font-bold text-white hover:bg-[#0D4A2E] dark:bg-[#10B981] dark:text-[#052E1C]"
                          >
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {isAr ? 'افتح في التطبيق' : isEn ? 'Try in app' : isEs ? 'Probar en la app' : 'Essayer'}
                            </span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {/* Store Team Questions & Discussion Log (Saved locally on device) */}
            <div className="mt-6 rounded-2xl border border-[#DCE7E0] bg-[#F7FAF8] p-4 sm:p-5 dark:border-[#1E3A2D] dark:bg-[#0A1812]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#115E3B] dark:text-[#34D399]" />
                  <h4 className="font-display text-sm font-bold text-[#0B1F16] sm:text-base dark:text-[#F2F9F5]">
                    {isAr
                      ? 'مساحة استفسارات وملاحظات الفريق (تُحفظ محلياً على الجهاز)'
                      : isEn
                        ? 'Team Questions & Notes Board (Saved locally on device)'
                        : isEs
                          ? 'Tablón de preguntas y notas del equipo (Guardado en el dispositivo)'
                          : 'Tableau de questions & notes d’équipe (Enregistré sur l’appareil)'}
                  </h4>
                </div>
                <span className="tabular-nums text-xs font-semibold text-[#335947] dark:text-[#9EC0AE]">
                  {notes.length} {isAr ? 'ملاحظة' : isEs ? 'nota(s)' : 'note(s)'}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={noteAuthor}
                  onChange={(e) => setNoteAuthor(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اسم البائع / المرسل (اختياري)'
                      : isEn
                        ? 'Seller name (optional)'
                        : isEs
                          ? 'Nombre del vendedor (opcional)'
                          : 'Nom du vendeur (optionnel)'
                  }
                  className="min-h-[42px] rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs text-[#0B1F16] outline-none focus:border-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
                <select
                  value={noteTopic}
                  onChange={(e) => setNoteTopic(e.target.value as GuideFaqItem['category'])}
                  aria-label={isAr ? 'الموضوع' : isEn ? 'Category' : isEs ? 'Categoría' : 'Catégorie'}
                  className="min-h-[42px] rounded-xl border border-[#DCE7E0] bg-white px-3 text-xs font-semibold text-[#0B1F16] outline-none focus:border-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                >
                  {(Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>)
                    .filter((k): k is GuideFaqItem['category'] => k !== 'all')
                    .map((catKey) => (
                      <option key={catKey} value={catKey}>
                        {isAr
                          ? CATEGORY_LABELS[catKey].ar
                          : isEn
                            ? CATEGORY_LABELS[catKey].en
                            : isEs
                              ? CATEGORY_LABELS[catKey].es
                              : CATEGORY_LABELS[catKey].fr}
                      </option>
                    ))}
                </select>
              </div>

              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                <textarea
                  rows={2}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder={
                    isAr
                      ? 'اكتب سؤالك أو ملاحظتك بالعربية لفريق المتجر (مثال: كيفية تعديل سعر قطعة أو طباعة تقرير)...'
                      : isEn
                        ? 'Write a question or practical note for your store team...'
                        : isEs
                          ? 'Escribe una pregunta o nota práctica para el equipo de la tienda...'
                          : 'Écrivez une question ou note pratique pour l’équipe du magasin...'
                  }
                  className="min-h-[60px] flex-1 rounded-xl border border-[#DCE7E0] bg-white p-3 text-xs text-[#0B1F16] outline-none focus:border-[#115E3B] dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5]"
                />
                <button
                  type="button"
                  onClick={handleAddNote}
                  disabled={!noteText.trim()}
                  className="flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#115E3B] px-4 text-xs font-bold text-white hover:bg-[#0D4A2E] disabled:opacity-45 dark:bg-[#10B981] dark:text-[#052E1C]"
                >
                  <PlusCircle className="h-4 w-4 shrink-0" />
                  <span>
                    {isAr ? 'إضافة للسجل' : isEn ? 'Add note' : isEs ? 'Añadir nota' : 'Ajouter la note'}
                  </span>
                </button>
              </div>

              {/* Instant local topic match helper while typing */}
              {suggestedFaqsForNote.length > 0 && (
                <div className="mt-2.5 rounded-xl border border-[#0D9488]/25 bg-[#F0FDFA] p-2.5 text-xs dark:border-[#2DD4BF]/25 dark:bg-[#0D2927]">
                  <span className="font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                    {isAr
                      ? 'إجابات جاهزة مرتبطة بموضوعك:'
                      : isEn
                        ? 'Suggested guide answers matching your note:'
                        : isEs
                          ? 'Respuestas sugeridas de la guía para tu nota:'
                          : 'Réponses du guide liées à votre saisie :'}
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {suggestedFaqsForNote.map((match) => (
                      <button
                        key={match.id}
                        type="button"
                        onClick={() => {
                          selectPlate(match.linkedChapterId, match.linkedPlateId);
                          setViewMode('manual');
                        }}
                        className="rounded-lg border border-[#0D9488]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#115E3B] hover:bg-[#ECF7F1] dark:border-[#2DD4BF]/30 dark:bg-[#091611] dark:text-[#5EEAD4]"
                      >
                        {isAr ? match.questionAr : isEn ? match.questionEn : isEs ? match.questionEs : match.questionFr}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {notes.length > 0 && (
                <div className="mt-3 space-y-2">
                  {notes.map((note) => {
                    const catLabel = isAr
                      ? CATEGORY_LABELS[note.topic].ar
                      : isEn
                        ? CATEGORY_LABELS[note.topic].en
                        : isEs
                          ? CATEGORY_LABELS[note.topic].es
                          : CATEGORY_LABELS[note.topic].fr;
                    return (
                      <div
                        key={note.id}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[#DCE7E0] bg-white p-3 dark:border-[#1E3A2D] dark:bg-[#0F2119]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-bold text-[#0B1F16] dark:text-[#F2F9F5]">
                              {note.author}
                            </span>
                            <span className="rounded-md bg-[#ECF7F1] px-2 py-0.5 font-semibold text-[#115E3B] dark:bg-[#132B20] dark:text-[#34D399]">
                              {catLabel}
                            </span>
                            <span className="text-[#335947] dark:text-[#9EC0AE]">
                              {new Date(note.createdAt).toLocaleDateString(
                                getIntlLocale(guideLang)
                              )}
                            </span>
                          </div>
                          <p
                            className={`mt-1 text-xs leading-relaxed ${
                              note.resolved
                                ? 'line-through text-[#6B8778] dark:text-[#6E8F7E]'
                                : 'text-[#0B1F16] dark:text-[#F2F9F5]'
                            }`}
                          >
                            {note.message}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleNoteResolved(note.id)}
                            className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold ${
                              note.resolved
                                ? 'bg-[#D1FAE5] text-[#065F46] dark:bg-[#132B20] dark:text-[#34D399]'
                                : 'border border-[#DCE7E0] bg-[#F7FAF8] text-[#335947] dark:border-[#1E3A2D] dark:bg-[#091611] dark:text-[#9EC0AE]'
                            }`}
                          >
                            {note.resolved
                              ? isAr
                                ? 'تمت الإجابة'
                                : isEn
                                  ? 'Resolved'
                                  : isEs
                                    ? 'Resuelto'
                                    : 'Résolu'
                              : isAr
                                ? 'تحديد كمجاب'
                                : isEn
                                  ? 'Mark resolved'
                                  : isEs
                                    ? 'Marcar resuelto'
                                    : 'Marquer résolu'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            aria-label={isAr ? 'حذف' : isEn ? 'Delete' : isEs ? 'Eliminar' : 'Supprimer'}
                            className="flex min-h-[32px] min-w-[32px] items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Navigation & Quick Action */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#DCE7E0] bg-[#F7FAF8] px-4 py-3 sm:px-6 dark:border-[#1E3A2D] dark:bg-[#0A1812]">
          {viewMode === 'manual' ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrevPlate}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-semibold text-[#0B1F16] hover:bg-[#ECF7F1] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5] dark:hover:bg-[#162E23]"
              >
                <PrevIcon className="h-4 w-4" />
                <span>
                  {isAr ? 'الشاشة السابقة' : isEn ? 'Previous screen' : isEs ? 'Pantalla anterior' : 'Écran précédent'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleNextPlate}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-semibold text-[#0B1F16] hover:bg-[#ECF7F1] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#F2F9F5] dark:hover:bg-[#162E23]"
              >
                <span>
                  {isAr ? 'الشاشة التالية' : isEn ? 'Next screen' : isEs ? 'Siguiente pantalla' : 'Écran suivant'}
                </span>
                <NextIcon className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setViewMode('manual')}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DCE7E0] bg-white px-3.5 text-xs font-semibold text-[#115E3B] hover:bg-[#ECF7F1] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#34D399]"
            >
              <BookOpen className="h-4 w-4" />
              <span>
                {isAr
                  ? 'العودة إلى الدليل المصوّر'
                  : isEn
                    ? 'Back to Illustrated Guide'
                    : isEs
                      ? 'Volver a la guía ilustrada'
                      : 'Retour au manuel illustré'}
              </span>
            </button>
          )}

          <div className="flex items-center gap-2">
            {viewMode === 'manual' && currentPlate.quickAction && onQuickAction && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onQuickAction(currentPlate.quickAction!);
                }}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#115E3B] px-4 text-xs font-semibold text-white hover:bg-[#0D4A2E] whitespace-nowrap shrink-0 dark:bg-[#10B981] dark:text-[#052E1C]"
              >
                <span>
                  {isAr ? 'جرّب الآن في التطبيق' : isEn ? 'Try it now' : isEs ? 'Probar ahora' : 'Essayer maintenant'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[42px] items-center rounded-xl border border-[#DCE7E0] bg-white px-4 text-xs font-semibold text-[#335947] hover:bg-[#ECF7F1] whitespace-nowrap shrink-0 dark:border-[#1E3A2D] dark:bg-[#0F2119] dark:text-[#9EC0AE]"
            >
              {isAr ? 'إغلاق' : isEn ? 'Close' : isEs ? 'Cerrar' : 'Fermer'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
