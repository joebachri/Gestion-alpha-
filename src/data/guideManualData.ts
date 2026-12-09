export interface GuideRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GuideZoom {
  x: number;
  y: number;
  w: number;
  h: number;
  captionFr: string;
  captionAr: string;
}

export type GuideQuickAction =
  | 'add-product'
  | 'open-settings'
  | 'open-calculator'
  | 'open-qr-scanner'
  | 'open-caisse'
  | 'open-reports';

export interface GuideAnnotatedStep {
  num: number;
  titleFr: string;
  titleAr: string;
  textFr: string;
  textAr: string;
  rect: GuideRect;
  rectAr?: GuideRect;
  zoom?: GuideZoom;
  zoomAr?: GuideZoom;
}

export interface GuideAnnotatedPlate {
  screenId: string;
  titleFr: string;
  titleAr: string;
  subtitleFr: string;
  subtitleAr: string;
  quickAction?: GuideQuickAction;
  steps: GuideAnnotatedStep[];
}

export interface GuideWarningBox {
  titleFr: string;
  titleAr: string;
  itemsFr: string[];
  itemsAr: string[];
}

export interface GuideChapter {
  id: string;
  num: number;
  navLabelFr: string;
  navLabelAr: string;
  titleFr: string;
  titleAr: string;
  introFr: string;
  introAr: string;
  highlightsFr: string[];
  highlightsAr: string[];
  qrWarningBox?: GuideWarningBox;
  plates: GuideAnnotatedPlate[];
}

export interface GuideFaqItem {
  id: string;
  category: 'qr' | 'inventory' | 'caisse' | 'sync' | 'security' | 'general';
  questionFr: string;
  questionAr: string;
  answerFr: string;
  answerAr: string;
  bulletsFr: string[];
  bulletsAr: string[];
  linkedChapterId: string;
  linkedPlateId: string;
  quickAction?: GuideQuickAction;
}

export const GUIDE_COLORS = [
  '#059669',
  '#D97706',
  '#2563EB',
  '#DC2626',
  '#7C3AED',
  '#0D9488',
  '#B45309',
] as const;

export const GUIDE_CHAPTERS: GuideChapter[] = [
  {
    id: 'chap-1',
    num: 1,
    navLabelFr: 'Découverte & Connexion',
    navLabelAr: 'اكتشاف التطبيق والدخول',
    titleFr: 'Découverte de l’application & Connexion',
    titleAr: 'اكتشاف التطبيق وتسجيل الدخول',
    introFr:
      'Gestion-Antiquités remplace les cahiers papier sur votre téléphone : inventaire photo, caisse POS, bons de livraison, expéditions, QR codes et rapports d’impression en un seul endroit.',
    introAr:
      'يعوّض تطبيق Gestion-Antiquités الدفاتر الورقية على هاتفك: المخزون بالصور، الصندوق (POS)، بيانات التسليم، الإرساليات، رموز QR وتقارير الطباعة في مكان واحد.',
    highlightsFr: [
      'Connexion simple par vendeur ou Administrateur',
      'Récupération sécurisée du mot de passe Admin',
      'Installation directe sur l’écran d’accueil du téléphone',
    ],
    highlightsAr: [
      'دخول سهل بحساب المستخدم أو المسؤول',
      'استرجاع آمن لكلمة مرور المسؤول',
      'تثبيت مباشر على الشاشة الرئيسية للهاتف',
    ],
    plates: [
      {
        screenId: '01-login',
        titleFr: '1.1 — Se connecter à l’application sur téléphone',
        titleAr: '1.1 — تسجيل الدخول إلى التطبيق من الهاتف',
        subtitleFr: 'Choisissez votre profil et votre succursale au lancement.',
        subtitleAr: 'اختر حسابك ونقطة البيع عند فتح التطبيق.',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir votre mode de connexion',
            titleAr: 'اختيار نوع الدخول',
            textFr:
              'Appuyez sur « Compte Utilisateur » pour un vendeur, ou sur « Administrateur » pour accéder aux paramètres complets.',
            textAr:
              'اضغط على «حساب مستخدم» للبائع، أو «المسؤول» للوصول إلى جميع الإعدادات والإدارة الكاملة.',
            rect: { x: 25, y: 441, w: 340, h: 42 },
          },
          {
            num: 2,
            titleFr: 'Sélectionner votre nom',
            titleAr: 'اختيار اسم المستخدم',
            textFr:
              'Touchez la liste déroulante pour choisir votre nom (ou tapez votre identifiant juste en dessous).',
            textAr:
              'اضغط على القائمة لاختيار اسمك، أو اكتب الرمز التعريفي في الخانة الموجودة أسفلها.',
            rect: { x: 25, y: 517, w: 340, h: 44 },
          },
          {
            num: 3,
            titleFr: 'Choisir la succursale',
            titleAr: 'تحديد الفرع / نقطة البيع',
            textFr: 'Sélectionnez le point de vente où vous travaillez (ex. Succursale Principale).',
            textAr: 'اختر المتجر أو الفرع الذي تعمل فيه اليوم.',
            rect: { x: 25, y: 649, w: 340, h: 44 },
          },
          {
            num: 4,
            titleFr: 'Mot de passe et validation',
            titleAr: 'إدخال كلمة المرور والدخول',
            textFr:
              'Entrez votre mot de passe (l’icône œil permet de vérifier la saisie) puis touchez « Accéder à l’application ».',
            textAr:
              'أدخل كلمة المرور (أيقونة العين لإظهارها) ثم اضغط على الزر الأخضر «الدخول إلى التطبيق».',
            rect: { x: 25, y: 727, w: 340, h: 104 },
            zoom: {
              x: 315,
              y: 727,
              w: 50,
              h: 44,
              captionFr: 'Icône œil pour afficher le mot de passe',
              captionAr: 'أيقونة العين لإظهار كلمة المرور',
            },
            zoomAr: {
              x: 25,
              y: 727,
              w: 50,
              h: 44,
              captionFr: 'Icône œil',
              captionAr: 'أيقونة العين لإظهار كلمة المرور',
            },
          },
        ],
      },
      {
        screenId: '02-login-recovery',
        titleFr: '1.2 — Récupérer un mot de passe Administrateur oublié',
        titleAr: '1.2 — استرجاع كلمة مرور المسؤول عند نسيانها',
        subtitleFr: 'Trois méthodes sécurisées existent sans perdre vos données.',
        subtitleAr: 'ثلاث طرق آمنة لاستعادة الدخول دون فقدان أي بيانات.',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir la méthode de récupération',
            titleAr: 'اختيار طريقة الاسترجاع',
            textFr:
              'Utilisez votre « Question secrète », votre « Clé secours » hors-ligne, ou « Clé Éditeur » avec code support.',
            textAr:
              'اختر «سؤال الأمان»، أو «مفتاح الطوارئ»، أو «مفتاح الناشر» بمساعدة مزوّد التطبيق.',
            rect: { x: 24, y: 316, w: 342, h: 44 },
          },
          {
            num: 2,
            titleFr: 'Répondre ou coller le jeton',
            titleAr: 'الإجابة أو لصق رمز الاسترجاع',
            textFr:
              'Saisissez la réponse à la question de sécurité ou le jeton généré par votre console éditeur.',
            textAr:
              'أجب عن سؤال الأمان أو الصق رمز الاسترجاع الموقّع من وحدة تحكم الناشر.',
            rect: { x: 24, y: 400, w: 342, h: 92 },
          },
          {
            num: 3,
            titleFr: 'Définir le nouveau mot de passe',
            titleAr: 'تعيين كلمة مرور جديدة',
            textFr: 'Tapez puis confirmez le nouveau mot de passe et appuyez sur « Réinitialiser ».',
            textAr: 'اكتب كلمة المرور الجديدة وأكّدها ثم اضغط «تحديث كلمة المرور».',
            rect: { x: 24, y: 505, w: 342, h: 215 },
          },
        ],
      },
      {
        screenId: '03-home',
        titleFr: '1.3 — L’écran d’accueil principal (Menu tactile)',
        titleAr: '1.3 — الشاشة الرئيسية ولوحة الأيقونات',
        subtitleFr: 'Chaque tuile colorée ouvre directement une fonction sur téléphone.',
        subtitleAr: 'كل أيقونة تفتح قسماً مباشراً من أقسام التطبيق على هاتفك.',
        steps: [
          {
            num: 1,
            titleFr: 'Logo Boutique (Retour Accueil)',
            titleAr: 'شعار التطبيق (العودة للرئيسية)',
            textFr: 'En haut à gauche, touchez le logo à tout moment pour revenir sur cet écran.',
            textAr: 'في أعلى اليسار، اضغط على الشعار في أي وقت للرجوع إلى هذه الشاشة.',
            rect: { x: 16, y: 10, w: 126, h: 52 },
            rectAr: { x: 16, y: 10, w: 107, h: 52 },
            zoom: {
              x: 16,
              y: 12,
              w: 46,
              h: 46,
              captionFr: 'Bouton Accueil',
              captionAr: 'زر الشعار للعودة',
            },
          },
          {
            num: 2,
            titleFr: 'Icône Essai / Licence (Horloge)',
            titleAr: 'أيقونة الترخيص وفترة التجربة (الساعة)',
            textFr:
              'Affiche l’état de votre essai gratuit ou licence active. Touchez-la pour saisir une clé d’activation.',
            textAr:
              'تعرض حالة الفترة التجريبية أو الترخيص الكامل. اضغط عليها لإدخال مفتاح التفعيل.',
            rect: { x: 150, y: 16, w: 36, h: 40 },
            rectAr: { x: 131, y: 16, w: 36, h: 40 },
            zoom: {
              x: 148,
              y: 14,
              w: 40,
              h: 44,
              captionFr: 'Badge Essai / Licence',
              captionAr: 'أيقونة الساعة للتجربة والترخيص',
            },
            zoomAr: {
              x: 129,
              y: 14,
              w: 40,
              h: 44,
              captionFr: 'Badge Essai / Licence',
              captionAr: 'أيقونة الساعة للتجربة والترخيص',
            },
          },
          {
            num: 3,
            titleFr: 'Synchronisation & Installer sur téléphone',
            titleAr: 'المزامنة وتثبيت التطبيق على الهاتف',
            textFr:
              'Les flèches ouvrent la synchronisation entre appareils ; la flèche vers le bas installe l’icône sur votre téléphone.',
            textAr:
              'الأسهم الدائرية تفتح المزامنة بين الأجهزة، والسهم للأسفل يثبت التطبيق على شاشة هاتفك.',
            rect: { x: 194, y: 16, w: 94, h: 40 },
            rectAr: { x: 175, y: 16, w: 94, h: 40 },
            zoom: {
              x: 192,
              y: 14,
              w: 98,
              h: 44,
              captionFr: 'Sync + Installer PWA',
              captionAr: 'المزامنة والتثبيت على الهاتف',
            },
            zoomAr: {
              x: 173,
              y: 14,
              w: 98,
              h: 44,
              captionFr: 'Sync + Installer PWA',
              captionAr: 'المزامنة والتثبيت على الهاتف',
            },
          },
          {
            num: 4,
            titleFr: 'Profil actif & Succursale',
            titleAr: 'اسم المستخدم والفرع النشط',
            textFr: 'En haut à droite, touchez votre nom pour changer de vendeur ou verrouiller l’app.',
            textAr: 'في أعلى اليمين، اضغط على اسمك لتبديل الحساب أو الفرع أو قفل التطبيق.',
            rect: { x: 296, y: 16, w: 90, h: 40 },
            rectAr: { x: 277, y: 16, w: 108, h: 40 },
          },
          {
            num: 5,
            titleFr: 'Les 12 tuiles de navigation',
            titleAr: 'أيقونات الأقسام الرئيسية الـ 12',
            textFr:
              'Inventaire, Nouvel article, Caisse (POS), BL, Expéditions, Scanner QR, Clients, Fournisseurs, Rapports, Calculatrice, Paramètres et Guide.',
            textAr:
              'المخزون، إضافة منتج، الصندوق POS، بيانات التسليم، الإرساليات، مسح QR، العملاء، الموردون، التقارير، الآلة الحاسبة، الإعدادات والدليل.',
            rect: { x: 16, y: 175, w: 358, h: 571 },
          },
        ],
      },
      {
        screenId: '04-install-pwa',
        titleFr: '1.4 — Installer l’application sur l’écran d’accueil',
        titleAr: '1.4 — تثبيت التطبيق على شاشة الهاتف الرئيسية',
        subtitleFr: 'Utilisez l’app en plein écran comme une application native Android ou iPhone.',
        subtitleAr: 'استعمل التطبيق بملء الشاشة مثل أي تطبيق أصلي على أندرويد أو آيفون.',
        steps: [
          {
            num: 1,
            titleFr: 'Suivre les étapes Android / Chrome',
            titleAr: 'خطوات التثبيت على أندرويد / iPhone',
            textFr:
              'Touchez le bouton « Installer sur cet appareil » (ou « Partager → Sur l’écran d’accueil » sur iPhone).',
            textAr:
              'اضغط «تثبيت على هذا الجهاز» في أندرويد، أو «مشاركة ← إضافة إلى الشاشة الرئيسية» في آيفون.',
            rect: { x: 24, y: 240, w: 342, h: 265 },
          },
          {
            num: 2,
            titleFr: 'Copier ou partager le QR d’installation',
            titleAr: 'مشاركة رابط أو رمز QR للتثبيت',
            textFr:
              'Faites scanner ce QR par le téléphone d’un employé pour qu’il installe immédiatement l’application.',
            textAr:
              'يمكن لموظفيك مسح هذا الرمز بهواتفهم لفتح التطبيق وتثبيته مباشرة.',
            rect: { x: 24, y: 515, w: 342, h: 235 },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-2',
    num: 2,
    navLabelFr: 'Paramètres & Sync',
    navLabelAr: 'الإعدادات والمزامنة والترخيص',
    titleFr: 'Paramètres, Synchronisation, Essai gratuit & Mises à jour',
    titleAr: 'الإعدادات، المزامنة، الترخيص والتحديثات',
    introFr:
      'Personnalisez votre boutique (nom, logo, devise, réseaux sociaux, URL publique pour QR), gérez utilisateurs/succursales, configurez la synchronisation multi-appareils et activez votre licence.',
    introAr:
      'خصص متجرك (الاسم، الشعار، العملة، الشبكات الاجتماعية والرابط العام لرموز QR)، وأدر الفروع والمستخدمين، والمزامنة بين الأجهزة، والتفعيل بعد التجربة المجانية والتحديثات.',
    highlightsFr: [
      'Boutique, Logo, Devise & URL publique QR',
      'Synchronisation Cloud / Wi-Fi / ZIP multi-appareils',
      'Récupération Admin, Licence & Mises à jour',
    ],
    highlightsAr: [
      'المتجر، الشعار، العملة والرابط العام QR',
      'المزامنة السحابية / Wi-Fi / ZIP بين عدة أجهزة',
      'استرجاع كلمة المرور، التفعيل والتحديثات',
    ],
    plates: [
      {
        screenId: '05-settings-general-top',
        titleFr: '2.1 — Paramètres : Accès rapide & Identité Boutique',
        titleAr: '2.1 — الإعدادات: الوصول السريع وهوية المتجر',
        subtitleFr: 'Changez de langue, de thème, nom de boutique, logo et devise.',
        subtitleAr: 'بدّل اللغة والمظهر الداكن وأدخل اسم متجرك وشعاره وعملته.',
        quickAction: 'open-settings',
        steps: [
          {
            num: 1,
            titleFr: 'Boutons Guide, Langue & Thème',
            titleAr: 'أزرار الدليل، اللغة والمظهر',
            textFr:
              'Les 3 boutons en haut ouvrent ce Guide, basculent entre Français / العربية et activent le mode sombre.',
            textAr:
              'الأزرار الثلاثة في الأعلى تفتح الدليل، وتبدّل بين العربية والفرنسية، وتفعّل الوضع الداكن.',
            rect: { x: 24, y: 245, w: 342, h: 105 },
          },
          {
            num: 2,
            titleFr: 'Nom, Téléphone WhatsApp & Devise',
            titleAr: 'اسم المتجر، هاتف واتساب والعملة',
            textFr:
              'Saisissez le nom du magasin, le numéro WhatsApp pour les fiches clients QR et choisissez la devise (MAD, DH, EUR, USD...).',
            textAr:
              'أدخل اسم المتجر ورقم واتساب للتواصل مع الزبائن واختر عملة العرض (MAD، DH، EUR، USD...).',
            rect: { x: 24, y: 365, w: 342, h: 255 },
          },
          {
            num: 3,
            titleFr: 'Importer ou photographier le logo',
            titleAr: 'استيراد أو تصوير شعار المتجر',
            textFr: 'Ajoutez le logo de votre enseigne : il apparaît sur vos reçus et fiches QR.',
            textAr: 'أضف شعار متجرك ليظهر على الوصولات وبطاقات المشاركة وملفات QR.',
            rect: { x: 24, y: 630, w: 342, h: 185 },
          },
        ],
      },
      {
        screenId: '06-settings-general-bottom',
        titleFr: '2.2 — Paramètres : Réseaux sociaux, URL QR, Sync & Mises à jour',
        titleAr: '2.2 — الإعدادات: رابط QR العام، النسخ الاحتياطي والتحديثات',
        subtitleFr: 'Faites défiler Paramètres vers le bas pour ces réglages essentiels.',
        subtitleAr: 'مرّر للأسفل داخل الإعدادات للوصول إلى هذه الأدوات المهمة.',
        steps: [
          {
            num: 1,
            titleFr: 'URL publique pour les liens QR',
            titleAr: 'الرابط العام لفتح بطاقات QR',
            textFr:
              'Indispensable pour vos clients : vérifiez l’adresse Web publique qui sera encodée dans chaque étiquette QR.',
            textAr:
              'ضروري لزبائنك: تأكد من كتابة الرابط العام الحقيقي هنا ليعمل رمز QR عند المسح.',
            rect: { x: 24, y: 120, w: 342, h: 135 },
          },
          {
            num: 2,
            titleFr: 'Centre de Synchronisation & Sauvegarde ZIP',
            titleAr: 'مركز المزامنة والنسخ الاحتياطي ZIP',
            textFr:
              'Ouvrez la synchronisation entre téléphones/PC ou exportez/restaurez une sauvegarde complète .zip.',
            textAr:
              'افتح المزامنة بين الهواتف والحاسوب أو صدّر/استعد نسخة احتياطية كاملة بصيغة ZIP.',
            rect: { x: 24, y: 265, w: 342, h: 230 },
          },
          {
            num: 3,
            titleFr: 'Vérifier et installer les mises à jour',
            titleAr: 'التحقق من التحديثات وتثبيتها',
            textFr:
              'Appuyez sur « Vérifier mise à jour » pour obtenir la dernière version sans perdre aucune donnée.',
            textAr:
              'اضغط «التحقق من التحديثات» للحصول على آخر نسخة متاحة دون فقدان بياناتك.',
            rect: { x: 24, y: 510, w: 342, h: 195 },
          },
        ],
      },
      {
        screenId: '07-sync-center',
        titleFr: '2.3 — Synchronisation multi-appareils (Cloud, Wi-Fi & ZIP)',
        titleAr: '2.3 — مزامنة الأجهزة المتعددة (سحابي، Wi-Fi و ZIP)',
        subtitleFr: 'Travaillez sur plusieurs téléphones et PC sans perdre aucune vente.',
        subtitleAr: 'اعمل من عدة هواتف وحواسيب في نفس الوقت مع دمج ذكي للبيانات.',
        steps: [
          {
            num: 1,
            titleFr: 'Scanner un QR de jumelage',
            titleAr: 'مسح رمز QR لربط الهاتف',
            textFr:
              'Si le PC principal est déjà configuré, scannez son QR avec votre téléphone pour copier toute la config Cloud.',
            textAr:
              'إذا كان الحاسوب مضبوطاً مسبقاً، امسح رمز QR بهاتفك لنسخ إعدادات المزامنة فوراً دون كتابة.',
            rect: { x: 50, y: 255, w: 222, h: 38 },
            rectAr: { x: 204, y: 217, w: 140, h: 43 },
          },
          {
            num: 2,
            titleFr: 'Mode 1 : Cloud En ligne (4G/5G / Wi-Fi)',
            titleAr: 'الوضع 1: المزامنة السحابية عن بُعد',
            textFr:
              'Synchronise même hors boutique via un dépôt privé chiffré GitHub gratuit ou un serveur HTTPS.',
            textAr: 'تزامن حتى خارج المتجر عبر مستودع GitHub خاص مشفّر ومجاني أو خادم HTTPS.',
            rect: { x: 33, y: 318, w: 103, h: 44 },
            rectAr: { x: 254, y: 281, w: 103, h: 44 },
          },
          {
            num: 3,
            titleFr: 'Mode 2 : Wi-Fi Boutique (Sans Internet)',
            titleAr: 'الوضع 2: شبكة الواي فاي داخل المتجر',
            textFr: 'Connecte vos téléphones directement au PC du magasin sur le même Wi-Fi.',
            textAr: 'يربط الهواتف مباشرة بحاسوب المتجر على نفس شبكة الواي فاي دون إنترنت.',
            rect: { x: 144, y: 318, w: 103, h: 44 },
            rectAr: { x: 144, y: 281, w: 103, h: 44 },
          },
          {
            num: 4,
            titleFr: 'Mode 3 : Fusion ZIP manuelle',
            titleAr: 'الوضع 3: دمج ملف ZIP يدوياً',
            textFr: 'Fusionne intelligemment une sauvegarde ZIP provenant d’un autre appareil.',
            textAr: 'يدمج بذكاء ملف ZIP منقول من جهاز آخر دون مسح المبيعات الحديثة.',
            rect: { x: 254, y: 318, w: 103, h: 44 },
            rectAr: { x: 33, y: 281, w: 103, h: 44 },
          },
        ],
      },
      {
        screenId: '08-settings-branches',
        titleFr: '2.4 — Gérer vos Succursales / Points de vente',
        titleAr: '2.4 — إدارة الفروع ونقاط البيع',
        subtitleFr: 'Onglet Succursales dans Paramètres.',
        subtitleAr: 'من تبويب «الفروع» داخل نافذة الإعدادات.',
        steps: [
          {
            num: 1,
            titleFr: 'Ajouter une nouvelle succursale',
            titleAr: 'إضافة فرع جديد',
            textFr:
              'Touchez « + Nouvelle succursale », donnez un nom, code (ex. SUC0002) et liez un entrepôt.',
            textAr: 'اضغط «+ فرع جديد» وأدخل الاسم والرمز واربطه بالمستودع المناسب.',
            rect: { x: 42, y: 441, w: 164, h: 44 },
            rectAr: { x: 250, y: 441, w: 112, h: 44 },
          },
          {
            num: 2,
            titleFr: 'Modifier ou supprimer un point de vente',
            titleAr: 'تعديل أو حذف فرع',
            textFr: 'Chaque fiche affiche le responsable, l’adresse et les boutons crayon / corbeille.',
            textAr: 'كل بطاقة تعرض تفاصيل الفرع مع أزرار التعديل (القلم) أو الحذف.',
            rect: { x: 30, y: 515, w: 330, h: 250 },
          },
        ],
      },
      {
        screenId: '09-settings-users',
        titleFr: '2.5 — Comptes Utilisateurs & Permissions',
        titleAr: '2.5 — حسابات المستخدمين والصلاحيات',
        subtitleFr: 'Contrôlez exactement ce que chaque vendeur peut voir ou modifier.',
        subtitleAr: 'تحكم بدقة في الأقسام والأزرار المسموح لكل بائع استخدامها.',
        steps: [
          {
            num: 1,
            titleFr: 'Créer un compte vendeur',
            titleAr: 'إنشاء حساب بائع جديد',
            textFr:
              'Touchez « + Nouvel utilisateur » pour définir identifiant, mot de passe, rôle et succursale.',
            textAr: 'اضغط «+ مستخدم جديد» لتحديد الاسم، كلمة المرور، الدور والفرع.',
            rect: { x: 35, y: 400, w: 185, h: 44 },
            rectAr: { x: 220, y: 400, w: 140, h: 44 },
          },
          {
            num: 2,
            titleFr: 'Ajuster les permissions par utilisateur',
            titleAr: 'ضبط الصلاحيات الخاصة',
            textFr:
              'Activez ou masquez les modules, l’accès aux prix d’achat et la suppression des ventes.',
            textAr: 'فعّل أو أخفِ الأقسام، إظهار سعر الشراء أو صلاحية الحذف والتعديل.',
            rect: { x: 30, y: 470, w: 330, h: 295 },
          },
        ],
      },
      {
        screenId: '10-settings-security',
        titleFr: '2.6 — Sécurité, Question Secrète & Protection Admin',
        titleAr: '2.6 — الأمان، سؤال الاسترجاع وحماية المسؤول',
        subtitleFr: 'Protégez les réglages critiques contre tout accès non autorisé.',
        subtitleAr: 'احمِ بيانات المتجر والإعدادات الحساسة بكلمة مرور المسؤول.',
        steps: [
          {
            num: 1,
            titleFr: 'Changer le mot de passe Administrateur',
            titleAr: 'تغيير كلمة مرور المسؤول',
            textFr: 'Mettez à jour votre mot de passe Admin et configurez votre question secrète.',
            textAr: 'حدّث كلمة مرور المسؤول واكتب سؤال الأمان السري الخاص بك.',
            rect: { x: 30, y: 310, w: 330, h: 225 },
          },
          {
            num: 2,
            titleFr: 'Sessions actives & Journal d’activité',
            titleAr: 'الجلسات النشطة وسجل العمليات',
            textFr: 'Surveillez les connexions actives et bloquez immédiatement une session suspecte.',
            textAr: 'راقب الأجهزة المتصلة ويمكنك إنهاء أي جلسة أو مراقبة محاولات الدخول.',
            rect: { x: 30, y: 550, w: 330, h: 220 },
          },
        ],
      },
      {
        screenId: '10b-settings-security-vendor',
        titleFr: '2.7 — Récupération Admin via Clé Éditeur',
        titleAr: '2.7 — استرجاع كلمة مرور المسؤول عبر مفتاح الناشر',
        subtitleFr: 'En bas de l’onglet Sécurité, gérez la clé de secours hors-ligne et clé éditeur.',
        subtitleAr: 'أسفل تبويب الأمان تجد مفتاح الطوارئ ورابط الاسترجاع من الناشر.',
        steps: [
          {
            num: 1,
            titleFr: 'Générer une clé de secours personnelle',
            titleAr: 'توليد مفتاح طوارئ شخصي',
            textFr: 'Notez ce code sur papier ou en lieu sûr pour débloquer l’Admin hors connexion.',
            textAr: 'احتفظ بهذا المفتاح في مكان آمن لفتح حساب المسؤول حتى بدون إنترنت.',
            rect: { x: 30, y: 245, w: 330, h: 210 },
          },
          {
            num: 2,
            titleFr: 'Récupération signée par l’éditeur',
            titleAr: 'التحقق عبر مفتاح الناشر الموقّع',
            textFr:
              'En cas de blocage complet, transmettez le défi affiché à l’éditeur pour recevoir un jeton de déblocage.',
            textAr:
              'عند نسيان كل البيانات، أرسل رمز الطلب للناشر لتحصل على رمز إعادة التعيين الآمن.',
            rect: { x: 30, y: 470, w: 330, h: 240 },
          },
        ],
      },
      {
        screenId: '11-license-modal',
        titleFr: '2.8 — Essai gratuit & Activation de licence après essai',
        titleAr: '2.8 — الفترة التجريبية وتفعيل الترخيص الكامل',
        subtitleFr:
          'À la fin de l’essai gratuit, activez l’accès complet avec votre clé fournie par l’éditeur.',
        subtitleAr:
          'بعد انتهاء أيام التجربة المجانية، فعّل النسخة الكاملة عبر مفتاح التفعيل أو الإنترنت.',
        steps: [
          {
            num: 1,
            titleFr: 'Statut & Jours restants',
            titleAr: 'حالة الترخيص والمدة المتبقية',
            textFr: 'Indique « Essai gratuit en cours » (avec date de fin) ou « Licence active ».',
            textAr: 'يوضح ما إذا كان التطبيق في فترة التجربة المجانية أو مفعّلاً بالكامل.',
            rect: { x: 52, y: 274, w: 286, h: 70 },
            rectAr: { x: 52, y: 295, w: 286, h: 85 },
          },
          {
            num: 2,
            titleFr: 'Copier votre ID Installation unique',
            titleAr: 'نسخ معرف التثبيت الفريد الخاص بك',
            textFr: 'Touchez l’icône copier à droite pour envoyer votre ID à l’éditeur.',
            textAr: 'اضغط على أيقونة النسخ بجانب المعرف لإرساله إلى موزع التطبيق.',
            rect: { x: 52, y: 348, w: 286, h: 42 },
            rectAr: { x: 52, y: 386, w: 286, h: 52 },
            zoom: {
              x: 292,
              y: 346,
              w: 44,
              h: 40,
              captionFr: 'Copier votre ID Installation',
              captionAr: 'زر نسخ معرف التثبيت',
            },
            zoomAr: {
              x: 42,
              y: 392,
              w: 48,
              h: 44,
              captionFr: 'Copier votre ID Installation',
              captionAr: 'زر نسخ معرف التثبيت',
            },
          },
          {
            num: 3,
            titleFr: 'Coller la clé reçue et Activer',
            titleAr: 'لصق مفتاح الترخيص والتفعيل',
            textFr:
              'Collez la clé (LIC1...) dans le champ puis touchez « Activer l’accès complet ». Le bouton WhatsApp prépare la demande automatiquement.',
            textAr:
              'الصق المفتاح (LIC1...) ثم اضغط «تفعيل الوصول الكامل». زر واتساب يجهز رسالة الطلب تلقائياً.',
            rect: { x: 52, y: 455, w: 286, h: 205 },
            rectAr: { x: 52, y: 455, w: 286, h: 230 },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-3',
    num: 3,
    navLabelFr: 'Inventaire & Entrepôts',
    navLabelAr: 'المخزون والمستودعات',
    titleFr: 'Inventaire (Gestion des produits), Entrepôts & Bons de sortie',
    titleAr: 'إدارة المخزون، المستودعات ووصل الإخراج (BS)',
    introFr:
      'Visualisez tout votre stock en temps réel, filtrez par entrepôt/catégorie/couleur, modifiez ou supprimez un article, transférez vers un autre dépôt avec un Bon de Sortie (BS) et exportez vers Excel.',
    introAr:
      'تابع مخزونك لحظياً، وابحث بالاسم أو الرمز، وصفّ حسب المستودع أو الفئة أو اللون، وافتح بطاقة كل تحفة لتعديلها أو نقلها بوصل إخراج (BS) أو تصدير اللائحة إلى Excel.',
    highlightsFr: [
      'Recherche instantanée par nom ou code (ex. L0002)',
      'Gestion multi-entrepôts & Bons de sortie (BS)',
      'Modification, partage, QR et suppression sécurisée',
    ],
    highlightsAr: [
      'بحث فوري بالاسم أو الرمز (مثل L0002)',
      'إدارة عدة مستودعات وإصدار وصل الإخراج (BS)',
      'تعديل، مشاركة، ملصق QR أو حذف أي قطعة بسهولة',
    ],
    plates: [
      {
        screenId: '12-inventory-top',
        titleFr: '3.1 — Tableau de bord Inventaire & Filtres',
        titleAr: '3.1 — واجهة المخزون والفلاتر والإحصائيات',
        subtitleFr: 'Retrouvez vos totaux, recherche et raccourcis du bas sur mobile.',
        subtitleAr: 'الإحصائيات الإجمالية، شريط البحث، الفلاتر والأزرار السفلية.',
        steps: [
          {
            num: 1,
            titleFr: 'Accès rapide Entrepôts & Bon de Sortie (BS)',
            titleAr: 'المستودعات ووصل الإخراج (BS) والإرساليات',
            textFr: 'Ouvrez directement vos magasins/dépôts ou créez un Bon de Sortie (BS).',
            textAr: 'تنقل مباشرة لإدارة المستودعات أو إنشاء وصل إخراج (BS) أو فتح الإرساليات.',
            rect: { x: 16, y: 102, w: 358, h: 175 },
          },
          {
            num: 2,
            titleFr: 'Statistiques, Recherche & Onglets En stock / Vendus',
            titleAr: 'الإحصائيات، البحث وتبويب المتوفر / المباع',
            textFr:
              'Consultez la valeur totale du stock, tapez un code/nom et basculez entre « En stock » et « Vendus ».',
            textAr:
              'شاهد عدد القطع والقيمة الإجمالية، ابحث بالرمز أو الاسم، وبدّل بين المتوفر والمباع.',
            rect: { x: 16, y: 295, w: 358, h: 310 },
          },
          {
            num: 3,
            titleFr: 'Barre du bas : Ajouter, QR & Export Excel',
            titleAr: 'الشريط السفلي: إضافة منتج، QR و Excel',
            textFr:
              'Importez un fichier Excel, exportez le catalogue, scannez un QR ou ajoutez un nouvel article.',
            textAr:
              'استورد أو صدّر ملف Excel، افتح ماسح QR أو أضف قطعة جديدة بالزر الأخضر.',
            rect: { x: 14, y: 785, w: 362, h: 52 },
          },
        ],
      },
      {
        screenId: '13-inventory-cards',
        titleFr: '3.2 — Liste des produits (Fiches illustrées)',
        titleAr: '3.2 — قائمة البطاقات المصوّرة للمنتجات',
        subtitleFr: 'Chaque article affiche sa photo, son code, son prix et sa quantité.',
        subtitleAr: 'كل بطاقة تعرض الصورة، الرمز، السعر والكمية المتوفرة.',
        steps: [
          {
            num: 1,
            titleFr: 'Ouvrir les détails complets',
            titleAr: 'فتح التفاصيل الكاملة للمنتج',
            textFr: 'Touchez n’importe quelle carte produit pour afficher sa fiche complète et l’éditer.',
            textAr: 'اضغط على أي بطاقة منتج لفتح نافذة التفاصيل وتعديله أو مشاركته.',
            rect: { x: 16, y: 120, w: 358, h: 420 },
          },
          {
            num: 2,
            titleFr: 'Actions rapides sur chaque carte',
            titleAr: 'الأزرار السريعة أسفل البطاقة',
            textFr: 'Partagez sur WhatsApp, ouvrez le QR ou cliquez sur la carte pour voir les options.',
            textAr: 'يمكنك مشاركة البطاقة أو فتح ملصق QR أو عرض كامل التفاصيل مباشرة.',
            rect: { x: 16, y: 550, w: 358, h: 220 },
          },
        ],
      },
      {
        screenId: '14-product-detail',
        titleFr: '3.3 — Fiche détaillée d’un produit & Actions',
        titleAr: '3.3 — بطاقة تفاصيل المنتج وأزرار الإجراءات',
        subtitleFr: 'Consultez toutes les données puis partagez, imprimez, modifiez ou supprimez.',
        subtitleAr: 'استعرض كل المواصفات ثم شارك أو اطبع أو عدّل أو احذف.',
        steps: [
          {
            num: 1,
            titleFr: 'Photo, Prix de vente & Stock',
            titleAr: 'الصورة، سعر البيع والكمية',
            textFr: 'Vérifiez d’un coup d’œil la photo, le prix de vente et la quantité disponible.',
            textAr: 'تحقق من الصورة، سعر البيع والكمية المتوفرة في المخزون.',
            rect: { x: 20, y: 164, w: 350, h: 362 },
          },
          {
            num: 2,
            titleFr: 'Description, Catégorie, Entrepôt & Fournisseur',
            titleAr: 'الوصف، الفئة، المستودع والمورد',
            textFr: 'Faites défiler pour voir dimensions (cm), fournisseur, coût d’achat et expéditions.',
            textAr: 'مرّر للأسفل لمشاهدة الأبعاد (سم)، الفئة، المورد، سعر الشراء والإرساليات.',
            rect: { x: 20, y: 534, w: 350, h: 180 },
          },
          {
            num: 3,
            titleFr: 'Fiche QR, Code QR, Imprimer & Expédier',
            titleAr: 'ملف QR، ملصق QR، طباعة وإرسال',
            textFr:
              'Ouvrez la fiche client QR, affichez l’étiquette QR à coller, imprimez le rapport ou créez une expédition.',
            textAr:
              'افتح ملف الزبون الرقمي، اعرض ملصق QR للطباعة، اطبع التقرير أو أنشئ شحنة.',
            rect: { x: 21, y: 727, w: 345, h: 48 },
            zoom: {
              x: 132,
              y: 725,
              w: 108,
              h: 52,
              captionFr: 'Boutons QR & Imprimer',
              captionAr: 'زرا ملصق QR والطباعة',
            },
            zoomAr: {
              x: 158,
              y: 725,
              w: 108,
              h: 52,
              captionFr: 'Boutons QR & Imprimer',
              captionAr: 'زرا ملصق QR والطباعة',
            },
          },
          {
            num: 4,
            titleFr: 'Partager, Modifier ou Supprimer',
            titleAr: 'مشاركة، تعديل أو حذف القطعة',
            textFr:
              '« Partager » prépare WhatsApp/Facebook/Instagram ; « Modifier » ouvre le formulaire ; la corbeille rouge supprime.',
            textAr:
              '«مشاركة» ترسل البطاقة لواتساب/فيسبوك/إنستغرام، «تعديل» يفتح نموذج التحديث، والسلة الحمراء للحذف.',
            rect: { x: 21, y: 784, w: 345, h: 48 },
          },
        ],
      },
      {
        screenId: '15-warehouses',
        titleFr: '3.4 — Entrepôts & Magasins de stockage',
        titleAr: '3.4 — إدارة المستودعات والمتاجر',
        subtitleFr: 'Répartissez vos pièces entre plusieurs locaux ou réserves.',
        subtitleAr: 'نظّم قطعك بين المحل الرئيسي والمستودعات الإضافية.',
        steps: [
          {
            num: 1,
            titleFr: 'Créer un nouvel entrepôt',
            titleAr: 'إضافة مستودع جديد',
            textFr: 'Remplissez nom, ville, adresse, téléphone puis enregistrez votre dépôt.',
            textAr: 'أدخل اسم المستودع والمدينة والعنوان ثم احفظ.',
            rect: { x: 24, y: 175, w: 342, h: 310 },
          },
          {
            num: 2,
            titleFr: 'Suivre les articles et valeurs par dépôt',
            titleAr: 'مراقبة الكميات والقيمة في كل مستودع',
            textFr: 'Chaque dépôt affiche le nombre de références, la quantité et la valeur totale.',
            textAr: 'تعرض كل بطاقة عدد الأصناف والكميات والقيمة الإجمالية داخل المستودع.',
            rect: { x: 24, y: 500, w: 342, h: 270 },
          },
        ],
      },
      {
        screenId: '16-exit-slips',
        titleFr: '3.5 — Bons de Sortie (BS) & Transferts entre dépôts',
        titleAr: '3.5 — وصل الإخراج (BS) ونقل المخزون بين المستودعات',
        subtitleFr: 'Document officiel de sortie ou de transfert de marchandises.',
        subtitleAr: 'وثيقة رسمية لتسجيل خروج البضاعة أو نقلها إلى مستودع آخر.',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir le dépôt source & destination',
            titleAr: 'تحديد مستودع المصدر والمستودع المستلم',
            textFr: 'Sélectionnez le magasin d’origine, la destination et la date du BS.',
            textAr: 'اختر المستودع المرسِل والوجهة وتاريخ وصل الإخراج.',
            rect: { x: 24, y: 185, w: 342, h: 280 },
          },
          {
            num: 2,
            titleFr: 'Ajouter les pièces et imprimer le BS',
            titleAr: 'إضافة القطع وطباعة الوصل',
            textFr: 'Choisissez les articles et quantités, validez puis imprimez le BS officiel.',
            textAr: 'أضف المنتجات والكميات المطلوبة ثم احفظ واطبع وصل الإخراج الرسمي.',
            rect: { x: 24, y: 475, w: 342, h: 315 },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-4',
    num: 4,
    navLabelFr: 'Nouvel article',
    navLabelAr: 'إضافة منتج جديد',
    titleFr: 'Nouvel article (Ajouter ou modifier un produit)',
    titleAr: 'إضافة منتج جديد (أو تعديل منتج)',
    introFr:
      'Ajoutez une nouvelle pièce en moins d’une minute : prenez une photo directement avec la caméra du téléphone ou choisissez depuis votre galerie, puis saisissez nom, dimensions et prix.',
    introAr:
      'أضف أي تحفة أو منتج في أقل من دقيقة: التقط صوراً أو فيديو مباشرة بكاميرا الهاتف أو استوردها من المعرض، ثم أدخل الاسم والمقاسات والأسعار واحفظ.',
    highlightsFr: [
      'Prise de photo/vidéo directe via caméra téléphone',
      'Importation rapide depuis la galerie / fichiers',
      'Calcul automatique de la marge & code produit unique',
    ],
    highlightsAr: [
      'تصوير مباشر للصور والفيديو بكاميرا الهاتف',
      'استيراد سريع لعدة ملفات من معرض الهاتف',
      'حساب تلقائي للربح وتوليد رمز فريد للقطعة',
    ],
    plates: [
      {
        screenId: '17-product-form-top',
        titleFr: '4.1 — Médias (Caméra / Galerie) & Identification',
        titleAr: '4.1 — الصور والفيديو والبيانات الأساسية',
        subtitleFr: 'Commencez par photographier la pièce puis saisissez ses informations.',
        subtitleAr: 'ابدأ بتصوير القطعة ثم اكتب اسمها وصنفها ومستودعها.',
        quickAction: 'add-product',
        steps: [
          {
            num: 1,
            titleFr: 'Prendre une photo ou vidéo avec la caméra',
            titleAr: 'التصوير المباشر بكاميرا الهاتف',
            textFr: 'Appuyez sur le bouton vert « Caméra (Photo / Vidéo) » pour capturer plusieurs vues.',
            textAr: 'اضغط على الزر الأخضر «الكاميرا (صورة / فيديو)» لفتح الكاميرا والتقاط عدة صور.',
            rect: { x: 21, y: 183, w: 348, h: 48 },
          },
          {
            num: 2,
            titleFr: 'Importer depuis la galerie du téléphone',
            titleAr: 'الاستيراد من معرض أو ملفات الهاتف',
            textFr: 'Touchez « Importer (Photo / Vidéo) » pour sélectionner des fichiers existants.',
            textAr: 'اضغط «استيراد (صورة / فيديو)» لاختيار صور أو فيديوهات محفوظة في هاتفك.',
            rect: { x: 21, y: 241, w: 348, h: 48 },
          },
          {
            num: 3,
            titleFr: 'Aperçu & Code automatique',
            titleAr: 'معاينة الصور والرمز التلقائي',
            textFr: 'Vos photos apparaissent ici ; l’étoile permet de définir l’image principale.',
            textAr: 'تظهر الصور المضافة هنا ويمكنك الضغط على النجمة لتحديد الصورة الرئيسية.',
            rect: { x: 21, y: 300, w: 348, h: 130 },
          },
          {
            num: 4,
            titleFr: 'Nom, Catégorie, Couleur & Entrepôt',
            titleAr: 'الاسم، الفئة، اللون والمستودع',
            textFr: 'Saisissez le nom (obligatoire *), catégorie, couleur et entrepôt de stockage.',
            textAr: 'أدخل اسم المنتج (إلزامي *) واختر الفئة واللون والمستودع المخزّن فيه.',
            rect: { x: 21, y: 445, w: 348, h: 335 },
          },
        ],
      },
      {
        screenId: '18-product-form-bottom',
        titleFr: '4.2 — Dimensions, Prix d’achat/vente & Sauvegarde',
        titleAr: '4.2 — الأبعاد، الأسعار وحفظ المنتج',
        subtitleFr: 'Complétez le bas du formulaire puis appuyez sur Enregistrer.',
        subtitleAr: 'أكمل المقاسات وأسعار الشراء والبيع ثم اضغط حفظ.',
        steps: [
          {
            num: 1,
            titleFr: 'Dimensions, Pièces & Stock initial',
            titleAr: 'المقاسات (سم) والكمية في المخزون',
            textFr: 'Indiquez longueur, largeur, hauteur, épaisseur (cm), pièces et quantité.',
            textAr: 'أدخل الطول، العرض، الارتفاع، السمك والكمية المتوفرة.',
            rect: { x: 21, y: 120, w: 348, h: 250 },
          },
          {
            num: 2,
            titleFr: 'Prix d’achat, Frais & Prix de vente',
            titleAr: 'سعر الشراء، المصاريف وسعر البيع',
            textFr: 'Saisissez vos coûts et le prix de vente client : la marge nette est calculée automatiquement.',
            textAr: 'أدخل ثمن الشراء والمصاريف وثمن البيع؛ يحسب التطبيق صافي الربح تلقائياً.',
            rect: { x: 21, y: 380, w: 348, h: 260 },
          },
          {
            num: 3,
            titleFr: 'Bon d’entrée (BE) & Bouton Enregistrer',
            titleAr: 'وصل الدخول (BE) وزر الحفظ النهائي',
            textFr: 'Option BE si souhaité, puis touchez le bouton vert « Enregistrer le produit ».',
            textAr: 'يمكنك تفعيل وصل الدخول (BE) اختيارياً ثم الضغط على «حفظ المنتج».',
            rect: { x: 21, y: 650, w: 348, h: 175 },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-5',
    num: 5,
    navLabelFr: 'Caisse (POS) & Ventes',
    navLabelAr: 'الصندوق (POS) والمبيعات',
    titleFr: 'Caisse (POS) & Gestion des ventes',
    titleAr: 'الصندوق (POS) وإدارة المبيعات',
    introFr:
      'Enregistrez vos ventes au comptoir en quelques secondes : scannez ou cherchez un article, ajustez les prix ou remises, choisissez un paiement simple ou mixte et imprimez le ticket / BL.',
    introAr:
      'سجّل مبيعات المتجر في ثوانٍ: ابحث عن القطعة أو امسح رمز QR، عدّل الثمن أو الخصم، اختر طريقة الدفع البسيطة أو المختلطة وأصدر بيان التسليم (BL).',
    highlightsFr: [
      'Ajout produits par recherche, clavier ou QR Code',
      'Paiement simple ou combiné (Espèces, Carte, Virement, Crédit...)',
      'Bilan journalier, Bon de caisse (BCSS), BCRT & Retours',
    ],
    highlightsAr: [
      'إضافة المنتجات بالبحث السريع أو مسح QR',
      'دفع فردي أو مختلط (نقدي، بطاقة، تحويل، آجل...)',
      'التقرير اليومي، سند الصندوق BCSS، الائتمان والمرتجعات',
    ],
    plates: [
      {
        screenId: '19-caisse-top',
        titleFr: '5.1 — Tableau de bord Caisse (POS) & Opérations',
        titleAr: '5.1 — واجهة الصندوق والإحصائيات والعمليات',
        subtitleFr: 'Suivez la recette du jour et accédez aux bons de caisse, crédit ou retours.',
        subtitleAr: 'راقب مبيعات اليوم والربح وافتح سندات الصندوق والمرتجعات.',
        quickAction: 'open-caisse',
        steps: [
          {
            num: 1,
            titleFr: 'Chiffres du jour (BL, Recette, Marge)',
            titleAr: 'مؤشرات اليوم (عدد BL، المبيعات والربح)',
            textFr: 'Affiche le nombre de ventes du jour, le chiffre d’affaires et la marge estimée.',
            textAr: 'تعرض عدد الفواتير اليومية، مجموع المبيعات والربح التقديري.',
            rect: { x: 24, y: 120, w: 342, h: 175 },
          },
          {
            num: 2,
            titleFr: 'Client, Historique BL & Bilan journalier',
            titleAr: 'رقم BL، العميل، السجل والتقرير اليومي',
            textFr: 'Consultez le n° de BL, ouvrez les anciens reçus ou le bilan détaillé de la caisse.',
            textAr: 'عرض رقم BL أو اختيار العميل أو مراجعة سجل المبيعات والتقرير اليومي.',
            rect: { x: 28, y: 325, w: 230, h: 202 },
            rectAr: { x: 162, y: 325, w: 202, h: 202 },
          },
          {
            num: 3,
            titleFr: 'BCSS, BCRT, Retours & Expédition',
            titleAr: 'سند الصندوق BCSS، الائتمان، المرتجعات والشحن',
            textFr: 'Enregistrez une dépense/recette de caisse (BCSS), un bon de crédit (BCRT) ou un retour.',
            textAr: 'سجّل مصاريف الصندوق (BCSS)، أو وصل ائتمان (BCRT)، أو إرجاع قطعة.',
            rect: { x: 28, y: 534, w: 334, h: 190 },
          },
        ],
      },
      {
        screenId: '20-caisse-cart',
        titleFr: '5.2 — Panier de vente multi-articles & Validation',
        titleAr: '5.2 — سلة البيع متعددة القطع وتعديل الأسعار',
        subtitleFr: 'Ajoutez un ou plusieurs produits avant d’encaisser.',
        subtitleAr: 'أضف منتجاً أو عدة منتجات، عدّل السعر أو الخصم ثم أكّد البيع.',
        steps: [
          {
            num: 1,
            titleFr: 'Chercher et ajouter des articles',
            titleAr: 'البحث عن المنتجات وإضافتها',
            textFr: 'Tapez le nom ou code produit (ex. C0001) ou utilisez « QR Code » pour ajouter.',
            textAr: 'اكتب رمز أو اسم القطعة في خانة البحث أو امسح رمز QR لإضافتها.',
            rect: { x: 24, y: 145, w: 342, h: 255 },
          },
          {
            num: 2,
            titleFr: 'Quantités, Remises & Total BL',
            titleAr: 'الكميات، التخفيض والمجموع الإجمالي',
            textFr: 'Ajustez quantité, prix unitaire ou remise (%) puis vérifiez le total net.',
            textAr: 'تحكم في الكمية، سعر الوحدة أو نسبة الخصم ثم راجع المجموع النهائي.',
            rect: { x: 24, y: 410, w: 342, h: 195 },
          },
          {
            num: 3,
            titleFr: 'Valider & Passer au paiement',
            titleAr: 'تأكيد البيع وطباعة الوصل',
            textFr:
              'Touchez le bouton vert « Valider + Imprimer Ticket + Ouvrir Tiroir » pour choisir le paiement.',
            textAr: 'اضغط «تأكيد + طباعة الوصل + فتح الدرج» للانتقال لاختيار طريقة الدفع.',
            rect: { x: 24, y: 620, w: 342, h: 175 },
          },
        ],
      },
      {
        screenId: '21-caisse-payment',
        titleFr: '5.3 — Validation & Modes de paiement (Simple ou Combiné)',
        titleAr: '5.3 — تأكيد البيع وطرق الدفع (بسيط أو مختلط)',
        subtitleFr: 'Choisissez comment le client règle son achat avant de clôturer le BL.',
        subtitleAr: 'اختر وسيلة الأداء ثم أكد لإصدار بيان التسليم وخصم المخزون.',
        steps: [
          {
            num: 1,
            titleFr: 'Paiement simple ou Paiement combiné (mixte)',
            titleAr: 'دفع بسيط أو دفع مختلط',
            textFr:
              'Utilisez « Paiement simple » pour un seul moyen, ou « Paiement combiné » pour diviser (ex. Espèces + Carte).',
            textAr:
              'اختر «دفع بسيط» لوسيلة واحدة، أو «دفع مختلط» لتقسيم المبلغ (نقدي + بطاقة).',
            rect: { x: 26, y: 237, w: 338, h: 40 },
          },
          {
            num: 2,
            titleFr: 'Choisir le moyen de règlement',
            titleAr: 'تحديد وسيلة الدفع',
            textFr:
              'Espèces, Wafacash, Cashplus, Chaabicash, Baridcash, Damancash, Carte bancaire, Virement ou Crédit/Différé.',
            textAr:
              'نقداً، وفاكاش، كاش بلوس، شعبي كاش، بريد كاش، ضمان كاش، بطاقة بنكية، تحويل أو دين/آجل.',
            rect: { x: 21, y: 290, w: 348, h: 296 },
          },
          {
            num: 3,
            titleFr: 'Option Expédition & Confirmation finale',
            titleAr: 'خيار الشحن والتأكيد النهائي',
            textFr:
              'Cochez la case bleue pour créer directement une expédition, puis touchez « Valider + Imprimer ».',
            textAr:
              'علّم المربع الأزرق إذا أردت إنشاء إرسالية بعد البيع مباشرة، ثم اضغط زر التأكيد الأخضر.',
            rect: { x: 21, y: 710, w: 348, h: 128 },
          },
        ],
      },
      {
        screenId: '22-caisse-daily-balance',
        titleFr: '5.4 — Bilan journalier de la caisse',
        titleAr: '5.4 — التقرير اليومي للصندوق',
        subtitleFr: 'Contrôlez vos encaissements et sorties par moyen de paiement en fin de journée.',
        subtitleAr: 'راجع إجمالي المداخيل والمصاريف والرصيد الصافي حسب كل وسيلة دفع.',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir la date & consulter le solde',
            titleAr: 'اختيار اليوم ومعاينة ملخص الصندوق',
            textFr: 'Sélectionnez le jour et vérifiez recettes, dépenses BCSS et solde net.',
            textAr: 'حدد التاريخ وشاهد المداخيل والمصاريف والرصيد الصافي في الصندوق.',
            rect: { x: 24, y: 185, w: 342, h: 290 },
          },
          {
            num: 2,
            titleFr: 'Détail par méthode & Impression',
            titleAr: 'تفصيل وسائل الدفع والطباعة',
            textFr: 'Consultez la répartition Espèces / Carte / Virement puis imprimez la clôture.',
            textAr: 'اطلع على المبالغ مقسمة حسب نوع الدفع ثم اطبع ملخص الصندوق اليومي.',
            rect: { x: 24, y: 490, w: 342, h: 280 },
          },
        ],
      },
      {
        screenId: '23-caisse-bcss',
        titleFr: '5.5 — Bons de caisse (BCSS) — Dépenses & Mouvements',
        titleAr: '5.5 — سندات الصندوق (BCSS) للمصاريف والمداخيل',
        subtitleFr: 'Notez chaque sortie ou entrée d’espèces hors ventes (emballage, transport...).',
        subtitleAr: 'سجّل أي مصروف أو دخل نقدي خارج الفواتير (التغليف، النقل، اللوازم...).',
        steps: [
          {
            num: 1,
            titleFr: 'Type d’opération & Catégorie',
            titleAr: 'نوع العملية والتصنيف',
            textFr: 'Choisissez Sortie (Dépense) ou Entrée (Recette) et indiquez la catégorie.',
            textAr: 'اختر مصروف (إخراج) أو مدخول (إيداع) ثم حدد الفئة والبيان.',
            rect: { x: 24, y: 175, w: 342, h: 265 },
          },
          {
            num: 2,
            titleFr: 'Lignes de frais, Enregistrer & Historique',
            titleAr: 'تفاصيل المبالغ والحفظ والسجل',
            textFr: 'Saisissez désignation et montant, enregistrez et imprimez le reçu BCSS.',
            textAr: 'أدخل الوصف والمبلغ ثم احفظ السند أو اطبعه من قائمة السجل بالأسفل.',
            rect: { x: 24, y: 455, w: 342, h: 330 },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-6',
    num: 6,
    navLabelFr: 'Bons de livraison',
    navLabelAr: 'بيانات التسليم (BL)',
    titleFr: 'Bons de livraison (BL) — Historique & Suivi des ventes',
    titleAr: 'بيانات التسليم (BL) — السجل والتتبع والطباعة',
    introFr:
      'Retrouvez toutes les ventes passées par la caisse ou le scanner QR : recherchez par numéro BL ou client, imprimez l’original/copie, téléchargez l’image PNG ou annulez une vente.',
    introAr:
      'ستجد هنا كل المبيعات المسجلة من الصندوق أو مسح QR: ابحث برقم BL أو اسم العميل، اطبع النسخة الأصلية، حمّل الإيصال بصيغة PNG، أنشئ إرسالية أو ألغِ البيع.',
    highlightsFr: [
      'Filtrage avancé par date, client ou entrepôt',
      'Réimpression BL (Original / Copie) et export PNG',
      'Lien direct vers l’expédition & annulation avec retour en stock',
    ],
    highlightsAr: [
      'فلترة متقدمة حسب التاريخ، العميل أو المستودع',
      'إعادة طباعة BL أو تحميله كصورة PNG لإرسالها عبر واتساب',
      'ربط مباشر بالإرسالية أو إلغاء الفاتورة وإرجاع المخزون',
    ],
    plates: [
      {
        screenId: '24-invoices-bl',
        titleFr: '6.1 — Consulter, filtrer, imprimer et gérer vos BL',
        titleAr: '6.1 — تصفح وفلترة وطباعة بيانات التسليم (BL)',
        subtitleFr: 'Tous les bons de livraison validés sont archivés ici.',
        subtitleAr: 'جميع بيانات التسليم المؤكدة تُحفظ هنا مع كامل تفاصيل الدفع والشحن.',
        steps: [
          {
            num: 1,
            titleFr: 'Filtres, Bilan & Export Excel',
            titleAr: 'الفلاتر والتقرير التفصيلي وتصدير Excel',
            textFr:
              'Filtrez par dates/client/entrepôt, ouvrez le « Bilan détaillé », imprimez des BL agrégés ou exportez vers Excel.',
            textAr:
              'صفّ حسب التاريخ أو العميل، افتح التقرير التفصيلي للمبيعات أو صدّر الكل إلى Excel.',
            rect: { x: 17, y: 371, w: 356, h: 172 },
            rectAr: { x: 17, y: 138, w: 356, h: 162 },
          },
          {
            num: 2,
            titleFr: 'Détail du BL & Lien d’expédition',
            titleAr: 'تفاصيل بيان التسليم ورمز الشحنة',
            textFr:
              'Chaque carte affiche le N° BL, le badge d’expédition, les articles, le paiement et le client.',
            textAr: 'تعرض كل بطاقة رقم BL، وشارة الشحنة (EXP)، والقطع، والدفع واسم العميل.',
            rect: { x: 17, y: 554, w: 356, h: 214 },
            rectAr: { x: 17, y: 318, w: 356, h: 205 },
          },
          {
            num: 3,
            titleFr: 'Expédier, Fiche QR, Imprimer, PNG & Annuler',
            titleAr: 'شحن، ملف QR، طباعة، PNG وإلغاء',
            textFr:
              'Créez une expédition, imprimez le BL, téléchargez le reçu en PNG ou annulez la vente.',
            textAr:
              'أنشئ إرسالية، اطبع بيان التسليم، نزّل الإيصال كصورة PNG أو ألغِ الفاتورة عند الحاجة.',
            rect: { x: 28, y: 778, w: 334, h: 52 },
            rectAr: { x: 38, y: 525, w: 318, h: 108 },
            zoom: {
              x: 28,
              y: 775,
              w: 120,
              h: 52,
              captionFr: 'Télécharger PNG & Annuler BL',
              captionAr: 'تنزيل PNG وإلغاء الفاتورة',
            },
            zoomAr: {
              x: 46,
              y: 528,
              w: 145,
              h: 48,
              captionFr: 'Télécharger PNG & Imprimer',
              captionAr: 'زر تنزيل PNG والطباعة',
            },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-7',
    num: 7,
    navLabelFr: 'Expéditions',
    navLabelAr: 'الإرساليات والشحن',
    titleFr: 'Expéditions & Suivi des colis',
    titleAr: 'الإرساليات وتتبع الطرود',
    introFr:
      'Suivez vos colis confiés aux transporteurs (CTM, Amana, Ghazal, DHL, Arams...) : associez l’expédition à un BL ou produit, suivez le numéro de tracking et imprimez le bordereau.',
    introAr:
      'تتبع طرودك مع شركات النقل (CTM، أمانة، الغزال، DHL، أرامكس...) مع حفظ رقم التتبع، مدينة الوجهة، تكلفة الشحن وطباعة ورقة الإرسالية.',
    highlightsFr: [
      'Suivi par transporteur (CTM, Amana, DHL, FedEx...)',
      'Statuts en temps réel : Préparation, En transit, Livrée',
      'Lien direct avec le BL et le téléphone du destinataire',
    ],
    highlightsAr: [
      'اختيار شركة النقل (CTM، أمانة، DHL، فيديكس...)',
      'تحديث حالة الطرد: قيد التحضير، في الطريق، تم التسليم',
      'ربط مباشر برقم BL ورقم هاتف المستلم والوجهة',
    ],
    plates: [
      {
        screenId: '25-shipments',
        titleFr: '7.1 — Créer et suivre vos expéditions (EXP)',
        titleAr: '7.1 — إنشاء وتتبع الإرساليات (EXP)',
        subtitleFr: 'Centralisez tous vos envois clients en boutique ou à distance.',
        subtitleAr: 'جميع شحنات الزبائن منظمة برقم تتبع وحالة قابلة للتحديث.',
        steps: [
          {
            num: 1,
            titleFr: 'Créer une nouvelle expédition',
            titleAr: 'إنشاء إرسالية جديدة',
            textFr:
              'Touchez « + Nouvelle expédition », choisissez le transporteur, la ville, le n° de suivi et liez un BL ou article.',
            textAr: 'اضغط «+ إرسالية جديدة» وحدد الناقل والمدينة ورقم التتبع واربطها بـ BL أو منتج.',
            rect: { x: 21, y: 135, w: 155, h: 46 },
            rectAr: { x: 205, y: 135, w: 165, h: 46 },
          },
          {
            num: 2,
            titleFr: 'Filtrer et mettre à jour le statut du colis',
            titleAr: 'فلترة وتحديث حالة الطرد',
            textFr:
              'Suivez « En transit » ou « Livrée », imprimez le bon d’expédition ou ouvrez WhatsApp du destinataire.',
            textAr:
              'حدّث حالة الطرد (قيد التحضير ← تم التسليم)، واطبع وصل الإرسالية أو تواصل مع المستلم.',
            rect: { x: 21, y: 310, w: 348, h: 465 },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-8',
    num: 8,
    navLabelFr: 'Codes QR & Scanner',
    navLabelAr: 'رموز QR والماسح الضوئي',
    titleFr: 'Codes QR, Scanner QR & Vue Client en boutique',
    titleAr: 'رموز QR، الماسح الضوئي وواجهة العميل الرقمية',
    introFr:
      'Chaque produit reçoit un QR Code unique. Imprimez-le en étiquette à coller sur la pièce : lorsque vous ou un client le scannez avec un téléphone, la fiche complète avec photos et prix s’ouvre instantanément.',
    introAr:
      'يحصل كل منتج على رمز QR فريد. يمكنك طباعته ولصقه على التحفة: عند مسحه بكاميرا أي هاتف، تظهر البطاقة الرقمية بالصور والسعر وزر التواصل عبر واتساب فوراً.',
    highlightsFr: [
      'Impression d’étiquettes QR selon le stock exact',
      'Scanner intégré à 2 modes : Consulter ou Vendre (POS)',
      'Double vue : Interface Client publique vs Interface Gestion privée',
    ],
    highlightsAr: [
      'طباعة ملصقات QR حسب الكمية المتوفرة',
      'ماسح مدمج بخيارين: عرض المعلومات أو البيع المباشر POS',
      'واجهتان: واجهة الزبون العامة وواجهة الإدارة الخاصة بالمتجر',
    ],
    qrWarningBox: {
      titleFr: 'Conditions indispensables pour que le lien QR fonctionne sur le téléphone du client',
      titleAr: 'شروط ضرورية لكي يفتح رابط QR بنجاح على هاتف الزبون',
      itemsFr: [
        '1. Renseignez une URL publique accessible dans Paramètres → Boutique → « URL publique de l’application » (par exemple votre adresse GitHub Pages ou HTTPS publique — évitez « localhost » qui ne fonctionne que sur votre PC).',
        '2. Si l’app tourne uniquement sur Wi-Fi local, le client doit être sur le même Wi-Fi ; pour qu’un client en 4G/5G ouvre la fiche n’importe où, publiez l’app sur une adresse HTTPS publique et synchronisez les données.',
        '3. Vérifiez l’adresse affichée en clair juste sous le QR Code avant d’imprimer vos étiquettes.',
      ],
      itemsAr: [
        '1. أدخل رابطاً عاماً متاحاً عبر الإنترنت في الإعدادات ← المتجر ← «الرابط العام للتطبيق» (مثل رابط GitHub Pages أو رابط HTTPS — تجنّب «localhost» لأنه يعمل على جهازك فقط).',
        '2. إذا كنت تعمل على شبكة Wi-Fi محلية فقط، يجب أن يتصل الزبون بنفس الشبكة؛ أما إذا أردت أن يفتح الرابط عند الزبون ببيانات الهاتف 4G/5G في أي مكان، فانشر التطبيق على رابط HTTPS عام وقم بالمزامنة.',
        '3. راجع الرابط المكتوب أسفل رمز QR مباشرة قبل طباعة الملصقات للتأكد من صحته.',
      ],
    },
    plates: [
      {
        screenId: '26-qr-display',
        titleFr: '8.1 — Générer, afficher et imprimer l’étiquette QR',
        titleAr: '8.1 — توليد وعرض وطباعة ملصق QR للمنتج',
        subtitleFr: 'Depuis la fiche produit, touchez l’icône QR pour générer l’étiquette.',
        subtitleAr: 'من تفاصيل المنتج اضغط على أيقونة QR لعرض الملصق الجاهز للطباعة.',
        steps: [
          {
            num: 1,
            titleFr: 'Le QR Code & le lien encodé vérifiable',
            titleAr: 'رمز QR والرابط المدمج داخله',
            textFr:
              'Affiche le code unique (ex. GA-QR-L0002), le prix et en dessous l’URL exacte qui s’ouvrira au scan.',
            textAr: 'يعرض الرمز الفريد والسعر، وأسفله الرابط الفعلي الذي سيفتح عند مسح الكاميرا.',
            rect: { x: 25, y: 210, w: 340, h: 336 },
          },
          {
            num: 2,
            titleFr: 'Quantité d’étiquettes & Configuration imprimante',
            titleAr: 'عدد الملصقات وإعدادات الطابعة',
            textFr: 'Réglez le nombre d’étiquettes (+ / -) et le format papier via « Modifier ».',
            textAr: 'حدد عدد الملصقات المطلوب (+ / -) واضبط مقاس الورق عبر «تعديل».',
            rect: { x: 25, y: 555, w: 340, h: 155 },
          },
          {
            num: 3,
            titleFr: 'Imprimer, Télécharger PNG, Copier lien & Fiche QR',
            titleAr: 'طباعة، تنزيل PNG، نسخ الرابط أو معاينة الملف',
            textFr:
              'Imprimez vos étiquettes, enregistrez le PNG, copiez le lien pour WhatsApp ou ouvrez la Fiche QR.',
            textAr:
              'اطبع الملصقات أو احفظ الصورة بصيغة PNG أو انسخ الرابط لإرساله عبر واتساب.',
            rect: { x: 25, y: 722, w: 340, h: 112 },
          },
        ],
      },
      {
        screenId: '27-qr-scanner',
        titleFr: '8.2 — Utiliser le Scanner QR du téléphone (Consulter ou Vendre)',
        titleAr: '8.2 — استخدام ماسح QR بالكاميرا (للعرض أو البيع المباشر)',
        subtitleFr: 'Ouvrez « Scanner QR » depuis l’accueil et pointez la caméra.',
        subtitleAr: 'افتح «مسح QR» من الشاشة الرئيسية ووجّه كاميرا الهاتف نحو الملصق.',
        quickAction: 'open-qr-scanner',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir le mode avant ou après scan',
            titleAr: 'اختيار وضع المسح (عرض أو بيع)',
            textFr:
              'Mode 1 : consulter uniquement la fiche ; Mode 2 : produit vendu (retire du stock et prépare le BL).',
            textAr:
              'الخيار 1: عرض معلومات القطعة فقط؛ الخيار 2: بيع المنتج وخصمه من المخزون تلقائياً.',
            rect: { x: 24, y: 185, w: 342, h: 120 },
          },
          {
            num: 2,
            titleFr: 'Cadre de visée caméra & Saisie manuelle',
            titleAr: 'إطار الكاميرا أو الإدخال اليدوي',
            textFr:
              'Visez le QR Code dans le cadre ou saisissez le code manuellement en bas si la lumière est faible.',
            textAr: 'ضع رمز QR داخل الإطار أو اكتب رمز المنتج يدوياً أسفل الشاشة.',
            rect: { x: 24, y: 315, w: 342, h: 445 },
          },
        ],
      },
      {
        screenId: '28-digital-client',
        titleFr: '8.3 — Ce que voit le client (Interface Client via QR)',
        titleAr: '8.3 — ما يراه الزبون عند مسح الرمز (واجهة العميل)',
        subtitleFr:
          'Lorsque le client scanne le code avec son téléphone, cette vitrine sécurisée s’ouvre.',
        subtitleAr: 'عندما يمسح الزبون الرمز بهاتفه تفتح هذه الصفحة الواضحة والآمنة.',
        steps: [
          {
            num: 1,
            titleFr: 'Photos/Vidéos haute qualité & Prix public',
            titleAr: 'معرض الصور والفيديو والسعر',
            textFr:
              'Le client parcourt les photos, voit les dimensions, la description et le prix (jamais votre prix d’achat).',
            textAr:
              'يشاهد الزبون الصور والمقاسات والوصف وسعر البيع فقط (دون إظهار سعر الشراء السري).',
            rect: { x: 24, y: 175, w: 342, h: 420 },
          },
          {
            num: 2,
            titleFr: 'Bouton WhatsApp direct boutique',
            titleAr: 'زر التواصل المباشر عبر واتساب',
            textFr:
              'En un clic, le client vous écrit sur WhatsApp avec la référence exacte de l’article.',
            textAr: 'بضغطة واحدة يتواصل معك الزبون عبر واتساب ومعه رمز القطعة جاهزاً.',
            rect: { x: 24, y: 615, w: 342, h: 190 },
          },
        ],
      },
      {
        screenId: '29-digital-management',
        titleFr: '8.4 — Interface Gestion privée (sur votre téléphone)',
        titleAr: '8.4 — واجهة الإدارة الخاصة (لصاحب المتجر فقط)',
        subtitleFr: 'Visible uniquement lorsque vous êtes connecté à votre boutique.',
        subtitleAr: 'تظهر لك فقط عند تسجيل الدخول وتكشف البيانات المالية والمخزون.',
        steps: [
          {
            num: 1,
            titleFr: 'Basculer entre Vue Client et Vue Gestion',
            titleAr: 'التبديل بين واجهة العميل وواجهة الإدارة',
            textFr: 'Touchez l’onglet « Interface Gestion » pour voir vos données confidentielles.',
            textAr: 'اضغط على تبويب «واجهة الإدارة» للاطلاع على التكلفة والمورد والمخزون.',
            rect: { x: 24, y: 145, w: 342, h: 56 },
          },
          {
            num: 2,
            titleFr: 'Prix d’achat, Marge, Stock & Ventes liées',
            titleAr: 'سعر الشراء، المورد، المخزون وسجل المبيعات',
            textFr: 'Consultez prix de revient, fournisseur, mouvements et historique BL.',
            textAr: 'اعرض سعر الشراء، المورد، الكميات المتوفرة وسجل المبيعات وبيانات التسليم.',
            rect: { x: 24, y: 215, w: 342, h: 580 },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-9',
    num: 9,
    navLabelFr: 'Clients & Ventes',
    navLabelAr: 'العملاء والمبيعات',
    titleFr: 'Clients & Ventes',
    titleAr: 'العملاء والمبيعات',
    introFr:
      'Enregistrez vos clients particuliers, collectionneurs ou revendeurs : suivez leur historique d’achats, contactez-les sur WhatsApp, conservez une galerie photo dédiée et exportez en Excel.',
    introAr:
      'سجّل ملفات عملائك (تاجر، هاوٍ، عميل دائم) وتابع مشترياتهم وديونهم، وتواصل معهم عبر واتساب، واحفظ صوراً وفيديوهات خاصة في معرض كل عميل وصدّر اللائحة إلى Excel.',
    highlightsFr: [
      'Ajout rapide & recherche instantanée par nom/tél',
      'Bouton WhatsApp direct & réseaux sociaux du client',
      'Historique des achats, crédit & galerie photos/vidéos',
    ],
    highlightsAr: [
      'إضافة عميل جديد والبحث السريع بالاسم أو الهاتف',
      'اتصال مباشر عبر واتساب وروابط شبكات العميل',
      'سجل المشتريات، الرصيد الآجل ومعرض صور خاص بكل عميل',
    ],
    plates: [
      {
        screenId: '30-customers',
        titleFr: '9.1 — Répertoire Clients, Filtres & Actions mobiles',
        titleAr: '9.1 — دليل العملاء، الفلاتر والإجراءات',
        subtitleFr: 'Retrouvez rapidement un client par son nom, code ou téléphone.',
        subtitleAr: 'ابحث عن أي عميل بالاسم أو الرمز أو الهاتف وصنّفه حسب الفئة.',
        steps: [
          {
            num: 1,
            titleFr: 'Statistiques & Recherche Client',
            titleAr: 'الإحصائيات وشريط البحث عن العملاء',
            textFr: 'Consultez le total clients/chiffre d’affaires et recherchez par nom, code ou tél.',
            textAr: 'راجع عدد العملاء وإجمالي المبيعات وابحث بالاسم أو الرمز (CL0003) أو الهاتف.',
            rect: { x: 16, y: 155, w: 358, h: 355 },
          },
          {
            num: 2,
            titleFr: 'Filtrer par catégorie & Bilan des achats',
            titleAr: 'الفلترة حسب الفئة وتقرير المشتريات',
            textFr: 'Filtrez Vendeur, Amateur ou Régulier et ouvrez le Bilan ou Export Excel.',
            textAr: 'صفّ حسب بائع/هاوٍ/دائم وافتح التقرير التفصيلي أو التصدير إلى Excel.',
            rect: { x: 16, y: 525, w: 358, h: 175 },
          },
          {
            num: 3,
            titleFr: 'Exporter Excel & + Nouveau client',
            titleAr: 'تصدير Excel وإضافة + عميل جديد',
            textFr: 'Touchez « + Nouveau client » en bas pour créer une fiche complète.',
            textAr: 'اضغط «+ عميل جديد» في الشريط السفلي لإنشاء بطاقة عميل جديدة.',
            rect: { x: 16, y: 780, w: 358, h: 55 },
          },
        ],
      },
      {
        screenId: '31-customer-detail',
        titleFr: '9.2 — Fiche Client : Coordonnées, Ventes, Galerie & Modification',
        titleAr: '9.2 — ملف العميل: البيانات، المبيعات، المعرض والتعديل',
        subtitleFr: 'Touchez une fiche client pour voir son dossier complet.',
        subtitleAr: 'اضغط على أي عميل لعرض ملفه وتعديل بياناته أو تسجيل مبيعات له.',
        steps: [
          {
            num: 1,
            titleFr: 'Coordonnées, WhatsApp & Réseaux',
            titleAr: 'معلومات التواصل وواتساب والشبكات',
            textFr: 'Touchez le numéro pour lancer WhatsApp, modifiez la fiche ou supprimez.',
            textAr: 'اضغط على الهاتف لفتح واتساب أو عدّل البيانات أو احذف الملف.',
            rect: { x: 24, y: 145, w: 342, h: 255 },
          },
          {
            num: 2,
            titleFr: 'Historique achats, Crédit & Galerie client',
            titleAr: 'سجل المشتريات، الرصيد الآجل ومعرض العميل',
            textFr: 'Ajoutez une vente, gérez les acomptes ou importez photos/vidéos dans sa galerie.',
            textAr: 'أضف عملية بيع، راقب الدفعات الآجلة أو أضف صوراً وفيديوهات في معرض العميل.',
            rect: { x: 24, y: 415, w: 342, h: 375 },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-10',
    num: 10,
    navLabelFr: 'Fournisseurs',
    navLabelAr: 'الموردون والحرفيون',
    titleFr: 'Fournisseurs & Artisans',
    titleAr: 'الموردون والحرفيون',
    introFr:
      'Centralisez vos maâlems, artisans et grossistes : conservez leurs coordonnées, suivez vos achats et pièces fournies, gérez les acomptes et stockez leurs photos d’atelier.',
    introAr:
      'أدر حسابات الحرفيين والموردين: احفظ أرقامهم وعناوينهم، تابع فواتير الشراء والقطع المستلمة، وسجّل الأقساط أو التوريدات مع معرض صور لكل مورد.',
    highlightsFr: [
      'Catégories : Artisan, Grossiste, Collectionneur',
      'Suivi des achats, règlements et solde fournisseur',
      'Galerie photos/vidéos & export Excel dédié',
    ],
    highlightsAr: [
      'تصنيف الموردين: حرفي، تاجر جملة، جامع تحف',
      'متابعة المشتريات والمدفوعات والرصيد المتبقي',
      'معرض صور وفيديوهات وتصدير Excel خاص بكل مورد',
    ],
    plates: [
      {
        screenId: '32-suppliers',
        titleFr: '10.1 — Liste des Fournisseurs & Nouveau fournisseur',
        titleAr: '10.1 — قائمة الموردين وإضافة مورد جديد',
        subtitleFr: 'Retrouvez et classez tous vos partenaires d’approvisionnement.',
        subtitleAr: 'ابحث عن الموردين بالاسم أو الهاتف وأضف موردين جدد من الشريط السفلي.',
        steps: [
          {
            num: 1,
            titleFr: 'Statistiques, Recherche & Catégories',
            titleAr: 'الإحصائيات والبحث والفلاتر',
            textFr: 'Filtrez par Artisan / Grossiste / Collectionneur ou recherchez par téléphone.',
            textAr: 'صفّ حسب الفئة (حرفي، جملة...) أو ابحث بالاسم أو الهاتف.',
            rect: { x: 16, y: 155, w: 358, h: 430 },
          },
          {
            num: 2,
            titleFr: 'Ajouter un fournisseur & Export Excel',
            titleAr: 'إضافة مورد جديد وتصدير Excel',
            textFr: 'Touchez « + Nouveau fournisseur » en bas à droite pour enregistrer un contact.',
            textAr: 'اضغط «+ مورد جديد» بالأسفل لإضافة حرفي أو مورد جديد.',
            rect: { x: 16, y: 780, w: 358, h: 55 },
          },
        ],
      },
      {
        screenId: '33-supplier-detail',
        titleFr: '10.2 — Fiche Fournisseur, Achats & Galerie',
        titleAr: '10.2 — ملف المورد، المشتريات ومعرض الأعمال',
        subtitleFr: 'Suivez chaque commande et pièce achetée auprès du fournisseur.',
        subtitleAr: 'تابع المشتريات والأقساط والصور المرتبطة بكل مورد.',
        steps: [
          {
            num: 1,
            titleFr: 'Fiche d’identité & WhatsApp direct',
            titleAr: 'بيانات المورد والاتصال عبر واتساب',
            textFr: 'Contactez le fournisseur sur WhatsApp, modifiez ou exportez sa fiche.',
            textAr: 'تواصل مباشرة مع المورد عبر واتساب أو عدّل بياناته.',
            rect: { x: 24, y: 145, w: 342, h: 255 },
          },
          {
            num: 2,
            titleFr: 'Historique achats & Galerie d’atelier',
            titleAr: 'سجل التوريدات ومعرض صور المورد',
            textFr: 'Ajoutez un achat, suivez les paiements ou archivez des photos de ses créations.',
            textAr: 'سجّل طلبات الشراء والدفعات أو احفظ صوراً لأعماله داخل المعرض.',
            rect: { x: 24, y: 415, w: 342, h: 375 },
          },
        ],
      },
    ],
  },
  {
    id: 'chap-11',
    num: 11,
    navLabelFr: 'Rapports & Calculatrice',
    navLabelAr: 'التقارير والآلة الحاسبة',
    titleFr: 'Centre d’Impression (11 Rapports) & Calculatrice',
    titleAr: 'مركز التقارير والطباعة (11 تقريراً) والآلة الحاسبة',
    introFr:
      'Générez et imprimez 11 documents professionnels prêts pour le papier ou le PDF, et utilisez la calculatrice de caisse avec conversion directe des devises.',
    introAr:
      'أنشئ واطبع 11 تقريراً رسمياً للورق أو PDF، واستعمل الآلة الحاسبة السريعة لحساب الخصومات وتحويل العملات مباشرة داخل المحل.',
    highlightsFr: [
      '11 modèles : BL, Inventaire, Clients, Fournisseurs, Catalogue, Caisse, EXP',
      'Filtres avancés par période, entrepôt et catégorie',
      'Calculatrice boutique avec remises % et conversion MAD/EUR/USD',
    ],
    highlightsAr: [
      '11 نموذجاً: بيانات التسليم، الجرد، العملاء، الموردين، الكتالوج، الصندوق، الإرساليات',
      'فلاتر متقدمة حسب الفترة الزمنية والمستودع والفئة',
      'آلة حاسبة للخصومات (%) والتحويل الفوري للعملات',
    ],
    plates: [
      {
        screenId: '34-reports',
        titleFr: '11.1 — Centre d’Impression & 11 Rapports officiels',
        titleAr: '11.1 — مركز التقارير والطباعة (11 نموذجاً)',
        subtitleFr: 'Sélectionnez le document voulu puis filtrez et imprimez.',
        subtitleAr: 'اختر التقرير المطلوب من القائمة ثم حدد الفلاتر واضغط طباعة.',
        quickAction: 'open-reports',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir parmi les 11 types de rapports',
            titleAr: 'اختيار واحد من 11 تقريراً احترافياً',
            textFr:
              '1. BL individuel, 2. BL agrégés, 3. État d’inventaire, 4. Clients, 5. Fournisseurs, 6. Ventes, 7. Catalogue, 8. Fiche produit, 9. Entrepôts, 10. Recette caisse, 11. Expéditions.',
            textAr:
              '1. BL فردي، 2. BL مجمّعة، 3. جرد المخزون، 4. العملاء، 5. الموردين، 6. المبيعات، 7. الكتالوج، 8. منتج فردي، 9. المستودعات، 10. الصندوق، 11. الإرساليات.',
            rect: { x: 20, y: 175, w: 350, h: 610 },
          },
          {
            num: 2,
            titleFr: 'Affiner avec les Filtres avancés & Imprimer',
            titleAr: 'التصفية المتقدمة والطباعة أو التنزيل',
            textFr:
              'Filtrez par entrepôt, catégorie ou période (du... au...), puis faites défiler tout en bas pour « Imprimer ».',
            textAr:
              'صفّ حسب المستودع أو الفئة أو التاريخ ثم مرّر للأسفل للطباعة أو الحفظ PDF.',
            rect: { x: 20, y: 795, w: 350, h: 42 },
          },
        ],
      },
      {
        screenId: '35-calculator',
        titleFr: '11.2 — Calculatrice rapide & Conversion devises',
        titleAr: '11.2 — الآلة الحاسبة وتحويل العملات الفوري',
        subtitleFr: 'Calculez vos remises et voyez immédiatement l’équivalent en EUR / USD.',
        subtitleAr: 'احسب الأسعار والخصومات وشاهد التحويل الفوري بين MAD و EUR و USD.',
        quickAction: 'open-calculator',
        steps: [
          {
            num: 1,
            titleFr: 'Écran de calcul & Conversion directe',
            titleAr: 'شاشة الحساب والتحويل المباشر للعملات',
            textFr: 'Affiche le montant calculé et son équivalence instantanée en MAD / EUR / USD.',
            textAr: 'تعرض النتيجة الحالية مع التحويل التلقائي للعملات الأخرى ومفتاح نسخ النتيجة.',
            rect: { x: 24, y: 195, w: 342, h: 175 },
          },
          {
            num: 2,
            titleFr: 'Pavé tactile & Bouton remise (%)',
            titleAr: 'لوحة المفاتيح وحساب نسبة الخصم (%)',
            textFr: 'Effectuez des calculs ou remises (ex. 1000 − 15%) et consultez l’historique.',
            textAr: 'نفّذ العمليات الحسابية أو الخصومات مثل 1000 − 15% بسهولة.',
            rect: { x: 24, y: 385, w: 342, h: 375 },
          },
        ],
      },
    ],
  },
];

export const GUIDE_FAQ_ITEMS: GuideFaqItem[] = [
  {
    id: 'faq-qr-client',
    category: 'qr',
    questionFr: 'Pourquoi le lien QR ne s’ouvre-t-il pas sur le téléphone du client ?',
    questionAr: 'لماذا لا يفتح رابط QR عند الزبون في هاتفه وما هي شروط نجاحه؟',
    answerFr:
      'Pour qu’un client en boutique ou en 4G/5G voie la fiche photo du produit en scannant le QR, l’adresse enregistrée dans les paramètres ne doit jamais être « localhost ».',
    answerAr:
      'لكي تفتح صفحة المنتج والصور عند الزبون بمجرد مسح رمز QR بهاتفه، يجب أن يكون الرابط المدمج في الرمز رابطاً عاماً حقيقياً وليس عنواناً محلياً (localhost).',
    bulletsFr: [
      'Ouvrez Paramètres → Boutique et remplissez « URL publique de l’application » avec votre adresse Web publique (HTTPS).',
      'Si vous travaillez sans Internet en Wi-Fi local, le client doit être connecté au même Wi-Fi que votre ordinateur.',
      'Pour un accès public en 4G/5G, publiez l’application en ligne et activez la synchronisation Cloud avant d’imprimer vos étiquettes.',
    ],
    bulletsAr: [
      'افتح الإعدادات ← المتجر وأدخل رابطاً عاماً متاحاً (HTTPS) في خانة «الرابط العام للتطبيق».',
      'إذا كنت تستخدم شبكة الواي فاي المحلية فقط، يجب أن يتصل الزبون بنفس الواي فاي ليفتح الرابط.',
      'لعمل الرابط عبر 4G/5G في أي وقت، انشر التطبيق على رابط عام وقم بالمزامنة السحابية قبل طباعة ملصقات QR.',
    ],
    linkedChapterId: 'chap-8',
    linkedPlateId: '26-qr-display',
    quickAction: 'open-settings',
  },
  {
    id: 'faq-add-photo',
    category: 'inventory',
    questionFr: 'Comment photographier un article ou choisir une image depuis mon téléphone ?',
    questionAr: 'كيف أضيف منتجاً جديداً وألتقط له صوراً بالكاميرا أو أختارها من الهاتف؟',
    answerFr:
      'Dans « Nouvel article », vous pouvez prendre plusieurs photos/vidéos avec la caméra du téléphone ou importer depuis votre galerie.',
    answerAr:
      'من قسم «إضافة منتج»، يمكنك التقاط صور أو فيديو مباشرة بكاميرا الهاتف أو اختيار ملفات جاهزة من المعرض مع تعيين صورة رئيسية.',
    bulletsFr: [
      'Appuyez sur la tuile « Nouvel article » depuis l’accueil.',
      'Touchez le bouton vert « Caméra (Photo / Vidéo) » ou « Importer (Photo / Vidéo) ».',
      'Tapez le nom (*), la catégorie, l’entrepôt et le prix de vente puis touchez « Enregistrer ».',
    ],
    bulletsAr: [
      'اضغط على أيقونة «إضافة منتج» من الشاشة الرئيسية.',
      'اختر «الكاميرا (صورة / فيديو)» للتصوير المباشر أو «استيراد» لاختيار صور من الهاتف.',
      'أدخل الاسم (*) والفئة والمستودع وسعر البيع ثم اضغط «حفظ».',
    ],
    linkedChapterId: 'chap-4',
    linkedPlateId: '17-product-form-top',
    quickAction: 'add-product',
  },
  {
    id: 'faq-trial-license',
    category: 'security',
    questionFr: 'Comment activer l’application après la fin de l’essai gratuit ?',
    questionAr: 'ماذا أفعل عند انتهاء الفترة التجريبية المجانية وكيف أُفعّل التطبيق؟',
    answerFr:
      'À la fin des jours d’essai gratuit, aucun article ni aucune vente n’est perdu : il suffit de copier votre ID Installation et d’entrer votre clé d’activation.',
    answerAr:
      'عند انتهاء أيام التجربة المجانية تبقى جميع بياناتك محفوظة بالكامل؛ ما عليك سوى إرسال معرف التثبيت للموزع ولصق مفتاح التفعيل.',
    bulletsFr: [
      'Touchez l’icône Horloge en haut de l’écran (ou ouvrez Paramètres → Licence).',
      'Copiez votre « ID Installation » et envoyez-le à votre éditeur (bouton WhatsApp inclus).',
      'Collez le code reçu (LIC1...) et appuyez sur « Activer l’accès complet ».',
    ],
    bulletsAr: [
      'اضغط على أيقونة الساعة الصفراء في أعلى الشاشة (أو من الإعدادات ← الترخيص).',
      'انسخ «معرف التثبيت» وأرسله عبر واتساب إلى موزع التطبيق.',
      'الصق مفتاح التفعيل المستلم (LIC1...) واضغط «تفعيل الوصول الكامل».',
    ],
    linkedChapterId: 'chap-2',
    linkedPlateId: '11-license-modal',
  },
  {
    id: 'faq-admin-recover',
    category: 'security',
    questionFr: 'Mot de passe Administrateur oublié : comment récupérer l’accès ?',
    questionAr: 'نسيت كلمة مرور المسؤول، كيف أسترجع الدخول بأمان؟',
    answerFr:
      'Sur l’écran de connexion Admin, cliquez sur « Mot de passe oublié ? » pour réinitialiser via votre question secrète, clé de secours ou clé éditeur.',
    answerAr:
      'من شاشة تسجيل الدخول، اضغط «نسيت كلمة المرور؟» واختر سؤال الأمان أو مفتاح الطوارئ أو رمز الاسترجاع الموقّع من الناشر.',
    bulletsFr: [
      'Choisissez l’onglet « Administrateur » puis touchez « Mot de passe oublié ? ».',
      'Sélectionnez Question secrète, Clé secours ou Clé Éditeur selon ce que vous avez configuré.',
      'Saisissez votre nouveau mot de passe deux fois puis validez.',
    ],
    bulletsAr: [
      'اختر تبويب «المسؤول» ثم اضغط «نسيت كلمة المرور؟».',
      'اختر الطريقة المناسبة: سؤال الأمان، مفتاح الطوارئ، أو مفتاح الناشر.',
      'أدخل كلمة المرور الجديدة وأكدها لإعادة فتح الحساب فوراً.',
    ],
    linkedChapterId: 'chap-1',
    linkedPlateId: '02-login-recovery',
  },
  {
    id: 'faq-multi-sync',
    category: 'sync',
    questionFr: 'Comment synchroniser mes données entre mon PC et plusieurs téléphones ?',
    questionAr: 'كيف أزامن نفس المخزون والمبيعات بين الحاسوب وهواتف البائعين؟',
    answerFr:
      'Utilisez le Centre de Synchronisation (icône flèches en haut) avec le mode Cloud GitHub chiffré, Wi-Fi Boutique ou transfert ZIP sans perte.',
    answerAr:
      'استعمل «مركز المزامنة» في أعلى الشاشة لربط الحاسوب بالهواتف عبر السحابة المشفرة مجاناً (تعمل حتى بالإنترنت عن بُعد) أو شبكة Wi-Fi المحلية.',
    bulletsFr: [
      'Configurez une seule fois le Cloud GitHub chiffré sur votre PC principal.',
      'Sur chaque téléphone, ouvrez Sync et appuyez sur « Scanner un QR de jumelage ».',
      'Chaque nouvelle vente ou nouveau produit est fusionné sans jamais écraser les autres appareils.',
    ],
    bulletsAr: [
      'اضبط إعدادات المزامنة السحابية مرة واحدة على الحاسوب الرئيسي.',
      'من أي هاتف جديد، افتح المزامنة واضغط «مسح رمز QR للربط» لنسخ الإعدادات تلقائياً.',
      'تُدمج جميع المبيعات والمنتجات الجديدة بين الأجهزة بذكاء دون ضياع أي سجل.',
    ],
    linkedChapterId: 'chap-2',
    linkedPlateId: '07-sync-center',
  },
  {
    id: 'faq-pos-sale',
    category: 'caisse',
    questionFr: 'Comment enregistrer une vente à la Caisse (POS) et imprimer le BL ?',
    questionAr: 'كيف أسجل عملية بيع في الصندوق (POS) وأصدر بيان التسليم (BL)؟',
    answerFr:
      'Ouvrez la tuile « Caisse (POS) », cherchez ou scannez les articles, réglez les éventuelles remises puis choisissez le mode de règlement.',
    answerAr:
      'افتح «الصندوق (POS)»، ابحث عن القطع أو امسح رمز QR، عدّل السعر عند الحاجة ثم اختر وسيلة الدفع (نقدي، بطاقة أو مختلط).',
    bulletsFr: [
      'Ajoutez un ou plusieurs articles au panier BL.',
      'Cliquez sur « Valider + Imprimer Ticket + Ouvrir Tiroir ».',
      'Choisissez Espèces, Carte, Virement ou Paiement combiné puis confirmez : le stock se met à jour automatiquement.',
    ],
    bulletsAr: [
      'أضف قطعة واحدة أو عدة قطع إلى سلة البيع.',
      'اضغط على الزر الأخضر «تأكيد + طباعة الوصل + فتح الدرج».',
      'حدد وسيلة الأداء ثم أكد لإصدار بيان التسليم وخصم الكمية من المخزون تلقائياً.',
    ],
    linkedChapterId: 'chap-5',
    linkedPlateId: '21-caisse-payment',
    quickAction: 'open-caisse',
  },
  {
    id: 'faq-bs-ship',
    category: 'inventory',
    questionFr: 'Comment transférer un produit entre deux dépôts ou l’expédier par CTM/Amana ?',
    questionAr: 'كيف أنقل قطعة بين مستودعين أو أرسلها مع شركة نقل (CTM / أمانة)؟',
    answerFr:
      'Pour déplacer du stock entre vos magasins, créez un Bon de Sortie (BS) depuis l’Inventaire ; pour livrer un client à distance, utilisez la tuile Expéditions.',
    answerAr:
      'لنقل البضاعة بين مستودعاتك استعمل «وصل الإخراج (BS)» من شاشة المخزون، ولإرسال طرد لزبون عبر النقل استعمل قسم «الإرساليات».',
    bulletsFr: [
      'Inventaire → Bon de Sortie (BS) pour déplacer des quantités d’un entrepôt à un autre.',
      'Expéditions (ou bouton Expédier sur un BL) pour enregistrer transporteur, ville et code tracking.',
    ],
    bulletsAr: [
      'المخزون ← وصل الإخراج (BS) لتحويل القطع من المستودع الأصلي إلى الوجهة.',
      'قسم الإرساليات (أو زر إرسال داخل BL) لتسجيل شركة النقل والمدينة ورقم التتبع.',
    ],
    linkedChapterId: 'chap-7',
    linkedPlateId: '25-shipments',
  },
  {
    id: 'faq-reports',
    category: 'general',
    questionFr: 'Où imprimer l’état d’inventaire, le bilan caisse ou un catalogue PDF ?',
    questionAr: 'أين يمكنني طباعة جرد المخزون أو تقارير المبيعات والعملاء؟',
    answerFr:
      'La tuile « Rapports & Impression » rassemble les 11 modèles officiels avec filtres par date, entrepôt et catégorie.',
    answerAr:
      'قسم «التقارير والطباعة» يجمع 11 تقريراً جاهزاً (بيانات التسليم، الجرد، العملاء، الموردين، المبيعات، الكتالوج، الصندوق والإرساليات) مع فلاتر البحث.',
    bulletsFr: [
      'Touchez « Rapports & Impression » depuis l’accueil.',
      'Sélectionnez l’un des 11 rapports, appliquez vos filtres et cliquez sur Imprimer tout en bas.',
    ],
    bulletsAr: [
      'اضغط على «التقارير والطباعة» من الشاشة الرئيسية.',
      'اختر التقرير من اللائحة وحدد الفلاتر ثم مرّر للأسفل واضغط «طباعة».',
    ],
    linkedChapterId: 'chap-11',
    linkedPlateId: '34-reports',
    quickAction: 'open-reports',
  },
];
