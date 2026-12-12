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
  captionEn: string;
  captionEs: string;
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
  titleEn: string;
  titleEs: string;
  titleAr: string;
  textFr: string;
  textEn: string;
  textEs: string;
  textAr: string;
  rect: GuideRect;
  rectAr?: GuideRect;
  zoom?: GuideZoom;
  zoomAr?: GuideZoom;
}

export interface GuideAnnotatedPlate {
  screenId: string;
  titleFr: string;
  titleEn: string;
  titleEs: string;
  titleAr: string;
  subtitleFr: string;
  subtitleEn: string;
  subtitleEs: string;
  subtitleAr: string;
  quickAction?: GuideQuickAction;
  steps: GuideAnnotatedStep[];
}

export interface GuideWarningBox {
  titleFr: string;
  titleEn: string;
  titleEs: string;
  titleAr: string;
  itemsFr: string[];
  itemsEn: string[];
  itemsEs: string[];
  itemsAr: string[];
}

export interface GuideChapter {
  id: string;
  num: number;
  navLabelFr: string;
  navLabelEn: string;
  navLabelEs: string;
  navLabelAr: string;
  titleFr: string;
  titleEn: string;
  titleEs: string;
  titleAr: string;
  introFr: string;
  introEn: string;
  introEs: string;
  introAr: string;
  highlightsFr: string[];
  highlightsEn: string[];
  highlightsEs: string[];
  highlightsAr: string[];
  qrWarningBox?: GuideWarningBox;
  plates: GuideAnnotatedPlate[];
}

export interface GuideFaqItem {
  id: string;
  category: 'qr' | 'inventory' | 'caisse' | 'sync' | 'security' | 'general';
  questionFr: string;
  questionEn: string;
  questionEs: string;
  questionAr: string;
  answerFr: string;
  answerEn: string;
  answerEs: string;
  answerAr: string;
  bulletsFr: string[];
  bulletsEn: string[];
  bulletsEs: string[];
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
    navLabelEn: 'Overview & Sign In',
    navLabelEs: 'Inicio y acceso',
    navLabelAr: 'اكتشاف التطبيق والدخول',
    titleFr: 'Découverte de l’application & Connexion',
    titleEn: 'App Overview & Sign In',
    titleEs: 'Descubrimiento de la app e inicio de sesión',
    titleAr: 'اكتشاف التطبيق وتسجيل الدخول',
    introFr:
      'Gestion-Antiquités remplace les cahiers papier sur votre téléphone : inventaire photo, caisse POS, bons de livraison, expéditions, QR codes et rapports d’impression en un seul endroit.',
    introEn:
      'Gestion-Antiquités replaces paper ledgers on your phone: photo inventory, POS checkout, delivery notes, shipments, QR codes, and printable reports all in one place.',
    introEs:
      'Gestion-Antiquités sustituye los cuadernos de papel en tu teléfono: inventario con fotos, caja POS, albaranes, envíos, códigos QR e informes imprimibles en un solo lugar.',
    introAr:
      'يعوّض تطبيق Gestion-Antiquités الدفاتر الورقية على هاتفك: المخزون بالصور، الصندوق (POS)، بيانات التسليم، الإرساليات، رموز QR وتقارير الطباعة في مكان واحد.',
    highlightsFr: [
      'Connexion simple par vendeur ou Administrateur',
      'Récupération sécurisée du mot de passe Admin',
      'Installation directe sur l’écran d’accueil du téléphone',
    ],
    highlightsEn: [
      'Simple sign-in by seller or Administrator',
      'Secure Admin password recovery',
      'Direct installation on your phone home screen',
    ],
    highlightsEs: [
      'Acceso sencillo por vendedor o Administrador',
      'Recuperación segura de contraseña de Admin',
      'Instalación directa en la pantalla de inicio del móvil',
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
        titleEn: '1.1 — Sign in to the app on your phone',
        titleEs: '1.1 — Iniciar sesión en la app desde el móvil',
        titleAr: '1.1 — تسجيل الدخول إلى التطبيق من الهاتف',
        subtitleFr: 'Choisissez votre profil et votre succursale au lancement.',
        subtitleEn: 'Choose your profile and branch when launching the app.',
        subtitleEs: 'Elige tu perfil y tu sucursal al abrir la aplicación.',
        subtitleAr: 'اختر حسابك ونقطة البيع عند فتح التطبيق.',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir votre mode de connexion',
            titleEn: 'Choose your sign-in mode',
            titleEs: 'Elegir el modo de acceso',
            titleAr: 'اختيار نوع الدخول',
            textFr:
              'Appuyez sur « Compte Utilisateur » pour un vendeur, ou sur « Administrateur » pour accéder aux paramètres complets.',
            textEn:
              'Tap "User Account" for a seller, or "Administrator" to access full store settings.',
            textEs:
              'Pulsa «Cuenta de usuario» para un vendedor, o «Administrador» para acceder a todos los ajustes.',
            textAr:
              'اضغط على «حساب مستخدم» للبائع، أو «المسؤول» للوصول إلى جميع الإعدادات والإدارة الكاملة.',
            rect: { x: 25, y: 441, w: 340, h: 42 },
          },
          {
            num: 2,
            titleFr: 'Sélectionner votre nom',
            titleEn: 'Select your name',
            titleEs: 'Seleccionar tu nombre',
            titleAr: 'اختيار اسم المستخدم',
            textFr:
              'Touchez la liste déroulante pour choisir votre nom (ou tapez votre identifiant juste en dessous).',
            textEn:
              'Tap the dropdown list to pick your name (or type your username right below).',
            textEs:
              'Toca la lista desplegable para elegir tu nombre (o escribe tu usuario justo debajo).',
            textAr:
              'اضغط على القائمة لاختيار اسمك، أو اكتب الرمز التعريفي في الخانة الموجودة أسفلها.',
            rect: { x: 25, y: 517, w: 340, h: 44 },
          },
          {
            num: 3,
            titleFr: 'Choisir la succursale',
            titleEn: 'Choose the branch',
            titleEs: 'Elegir la sucursal',
            titleAr: 'تحديد الفرع / نقطة البيع',
            textFr: 'Sélectionnez le point de vente où vous travaillez (ex. Succursale Principale).',
            textEn: 'Select the store location where you are working today (e.g. Main Branch).',
            textEs: 'Selecciona el punto de venta donde trabajas hoy (ej. Sucursal Principal).',
            textAr: 'اختر المتجر أو الفرع الذي تعمل فيه اليوم.',
            rect: { x: 25, y: 649, w: 340, h: 44 },
          },
          {
            num: 4,
            titleFr: 'Mot de passe et validation',
            titleEn: 'Password and sign in',
            titleEs: 'Contraseña y acceso',
            titleAr: 'إدخال كلمة المرور والدخول',
            textFr:
              'Entrez votre mot de passe (l’icône œil permet de vérifier la saisie) puis touchez « Accéder à l’application ».',
            textEn:
              'Enter your password (tap the eye icon to reveal it), then tap "Access application".',
            textEs:
              'Introduce tu contraseña (el icono del ojo permite verificarla) y pulsa «Acceder a la aplicación».',
            textAr:
              'أدخل كلمة المرور (أيقونة العين لإظهارها) ثم اضغط على الزر الأخضر «الدخول إلى التطبيق».',
            rect: { x: 25, y: 727, w: 340, h: 104 },
            zoom: {
              x: 315,
              y: 727,
              w: 50,
              h: 44,
              captionFr: 'Icône œil pour afficher le mot de passe',
              captionEn: 'Eye icon to show password',
              captionEs: 'Icono del ojo para mostrar contraseña',
              captionAr: 'أيقونة العين لإظهار كلمة المرور',
            },
            zoomAr: {
              x: 25,
              y: 727,
              w: 50,
              h: 44,
              captionFr: 'Icône œil',
              captionEn: 'Eye icon',
              captionEs: 'Icono del ojo',
              captionAr: 'أيقونة العين لإظهار كلمة المرور',
            },
          },
        ],
      },
      {
        screenId: '02-login-recovery',
        titleFr: '1.2 — Récupérer un mot de passe Administrateur oublié',
        titleEn: '1.2 — Recover a forgotten Administrator password',
        titleEs: '1.2 — Recuperar una contraseña de Administrador olvidada',
        titleAr: '1.2 — استرجاع كلمة مرور المسؤول عند نسيانها',
        subtitleFr: 'Trois méthodes sécurisées existent sans perdre vos données.',
        subtitleEn: 'Three secure recovery methods are available without losing your data.',
        subtitleEs: 'Existen tres métodos seguros para recuperar el acceso sin perder datos.',
        subtitleAr: 'ثلاث طرق آمنة لاستعادة الدخول دون فقدان أي بيانات.',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir la méthode de récupération',
            titleEn: 'Choose recovery method',
            titleEs: 'Elegir el método de recuperación',
            titleAr: 'اختيار طريقة الاسترجاع',
            textFr:
              'Utilisez votre « Question secrète », votre « Clé secours » hors-ligne, ou « Clé Éditeur » avec code support.',
            textEn:
              'Use your "Security question", offline "Recovery key", or "Publisher key" with a support token.',
            textEs:
              'Usa tu «Pregunta secreta», «Clave de respaldo» sin conexión o «Clave del editor» con código de soporte.',
            textAr:
              'اختر «سؤال الأمان»، أو «مفتاح الطوارئ»، أو «مفتاح الناشر» بمساعدة مزوّد التطبيق.',
            rect: { x: 24, y: 316, w: 342, h: 44 },
          },
          {
            num: 2,
            titleFr: 'Répondre ou coller le jeton',
            titleEn: 'Answer or paste the token',
            titleEs: 'Responder o pegar el código',
            titleAr: 'الإجابة أو لصق رمز الاسترجاع',
            textFr:
              'Saisissez la réponse à la question de sécurité ou le jeton généré par votre console éditeur.',
            textEn:
              'Enter your security answer or paste the recovery token signed by your publisher console.',
            textEs:
              'Introduce la respuesta de seguridad o pega el código firmado desde tu consola del editor.',
            textAr:
              'أجب عن سؤال الأمان أو الصق رمز الاسترجاع الموقّع من وحدة تحكم الناشر.',
            rect: { x: 24, y: 400, w: 342, h: 92 },
          },
          {
            num: 3,
            titleFr: 'Définir le nouveau mot de passe',
            titleEn: 'Set the new password',
            titleEs: 'Definir la nueva contraseña',
            titleAr: 'تعيين كلمة مرور جديدة',
            textFr: 'Tapez puis confirmez le nouveau mot de passe et appuyez sur « Réinitialiser ».',
            textEn: 'Type and confirm the new password, then tap "Reset".',
            textEs: 'Escribe y confirma la nueva contraseña y pulsa «Restablecer».',
            textAr: 'اكتب كلمة المرور الجديدة وأكّدها ثم اضغط «تحديث كلمة المرور».',
            rect: { x: 24, y: 505, w: 342, h: 215 },
          },
        ],
      },
      {
        screenId: '03-home',
        titleFr: '1.3 — L’écran d’accueil principal (Menu tactile)',
        titleEn: '1.3 — Main Home Screen (Touch Menu)',
        titleEs: '1.3 — Pantalla de inicio principal (Menú táctil)',
        titleAr: '1.3 — الشاشة الرئيسية ولوحة الأيقونات',
        subtitleFr: 'Chaque tuile colorée ouvre directement une fonction sur téléphone.',
        subtitleEn: 'Each colored tile directly opens a core feature on your phone.',
        subtitleEs: 'Cada mosaico de color abre directamente una función en el teléfono.',
        subtitleAr: 'كل أيقونة تفتح قسماً مباشراً من أقسام التطبيق على هاتفك.',
        steps: [
          {
            num: 1,
            titleFr: 'Logo Boutique (Retour Accueil)',
            titleEn: 'Store Logo (Back Home)',
            titleEs: 'Logo de tienda (Volver al inicio)',
            titleAr: 'شعار التطبيق (العودة للرئيسية)',
            textFr: 'En haut à gauche, touchez le logo à tout moment pour revenir sur cet écran.',
            textEn: 'At the top left, tap the logo anytime to return to this home screen.',
            textEs: 'Arriba a la izquierda, toca el logotipo en cualquier momento para volver aquí.',
            textAr: 'في أعلى اليسار، اضغط على الشعار في أي وقت للرجوع إلى هذه الشاشة.',
            rect: { x: 16, y: 10, w: 126, h: 52 },
            rectAr: { x: 16, y: 10, w: 107, h: 52 },
            zoom: {
              x: 16,
              y: 12,
              w: 46,
              h: 46,
              captionFr: 'Bouton Accueil',
              captionEn: 'Home button',
              captionEs: 'Botón Inicio',
              captionAr: 'زر الشعار للعودة',
            },
          },
          {
            num: 2,
            titleFr: 'Icône Essai / Licence (Horloge)',
            titleEn: 'Trial / License Icon (Clock)',
            titleEs: 'Icono Prueba / Licencia (Reloj)',
            titleAr: 'أيقونة الترخيص وفترة التجربة (الساعة)',
            textFr:
              'Affiche l’état de votre essai gratuit ou licence active. Touchez-la pour saisir une clé d’activation.',
            textEn:
              'Shows your free trial or active license status. Tap it to enter an activation key.',
            textEs:
              'Muestra el estado de tu prueba gratuita o licencia activa. Tócala para introducir una clave.',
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
              captionEn: 'Trial / License badge',
              captionEs: 'Insignia Prueba / Licencia',
              captionAr: 'أيقونة الساعة للتجربة والترخيص',
            },
            zoomAr: {
              x: 129,
              y: 14,
              w: 40,
              h: 44,
              captionFr: 'Badge Essai / Licence',
              captionEn: 'Trial / License badge',
              captionEs: 'Insignia Prueba / Licencia',
              captionAr: 'أيقونة الساعة للتجربة والترخيص',
            },
          },
          {
            num: 3,
            titleFr: 'Synchronisation & Installer sur téléphone',
            titleEn: 'Sync & Install on Phone',
            titleEs: 'Sincronización e Instalar en móvil',
            titleAr: 'المزامنة وتثبيت التطبيق على الهاتف',
            textFr:
              'Les flèches ouvrent la synchronisation entre appareils ; la flèche vers le bas installe l’icône sur votre téléphone.',
            textEn:
              'The circular arrows open multi-device sync; the downward arrow installs the app icon on your phone.',
            textEs:
              'Las flechas circulares abren la sincronización multidispositivo; la flecha inferior instala la app en tu móvil.',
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
              captionEn: 'Sync + Install PWA',
              captionEs: 'Sync + Instalar PWA',
              captionAr: 'المزامنة والتثبيت على الهاتف',
            },
            zoomAr: {
              x: 173,
              y: 14,
              w: 98,
              h: 44,
              captionFr: 'Sync + Installer PWA',
              captionEn: 'Sync + Install PWA',
              captionEs: 'Sync + Instalar PWA',
              captionAr: 'المزامنة والتثبيت على الهاتف',
            },
          },
          {
            num: 4,
            titleFr: 'Profil actif & Succursale',
            titleEn: 'Active Profile & Branch',
            titleEs: 'Perfil activo y Sucursal',
            titleAr: 'اسم المستخدم والفرع النشط',
            textFr: 'En haut à droite, touchez votre nom pour changer de vendeur ou verrouiller l’app.',
            textEn: 'At the top right, tap your name to switch seller, branch, or lock the app.',
            textEs: 'Arriba a la derecha, toca tu nombre para cambiar de vendedor, sucursal o bloquear la app.',
            textAr: 'في أعلى اليمين، اضغط على اسمك لتبديل الحساب أو الفرع أو قفل التطبيق.',
            rect: { x: 296, y: 16, w: 90, h: 40 },
            rectAr: { x: 277, y: 16, w: 108, h: 40 },
          },
          {
            num: 5,
            titleFr: 'Les 12 tuiles de navigation',
            titleEn: 'The 12 Navigation Tiles',
            titleEs: 'Los 12 mosaicos de navegación',
            titleAr: 'أيقونات الأقسام الرئيسية الـ 12',
            textFr:
              'Inventaire, Nouvel article, Caisse (POS), BL, Expéditions, Scanner QR, Clients, Fournisseurs, Rapports, Calculatrice, Paramètres et Guide.',
            textEn:
              'Inventory, New Item, Cash Register (POS), Delivery Notes, Shipments, QR Scanner, Customers, Suppliers, Reports, Calculator, Settings, and Guide.',
            textEs:
              'Inventario, Nuevo artículo, Caja (POS), Albaranes, Envíos, Escáner QR, Clientes, Proveedores, Informes, Calculadora, Ajustes y Guía.',
            textAr:
              'المخزون، إضافة منتج، الصندوق POS، بيانات التسليم، الإرساليات، مسح QR، العملاء، الموردون، التقارير، الآلة الحاسبة، الإعدادات والدليل.',
            rect: { x: 16, y: 175, w: 358, h: 571 },
          },
        ],
      },
      {
        screenId: '04-install-pwa',
        titleFr: '1.4 — Installer l’application sur l’écran d’accueil',
        titleEn: '1.4 — Install the app on your home screen',
        titleEs: '1.4 — Instalar la app en la pantalla de inicio',
        titleAr: '1.4 — تثبيت التطبيق على شاشة الهاتف الرئيسية',
        subtitleFr: 'Utilisez l’app en plein écran comme une application native Android ou iPhone.',
        subtitleEn: 'Run the app full-screen just like a native Android or iPhone app.',
        subtitleEs: 'Usa la aplicación a pantalla completa como una app nativa en Android o iPhone.',
        subtitleAr: 'استعمل التطبيق بملء الشاشة مثل أي تطبيق أصلي على أندرويد أو آيفون.',
        steps: [
          {
            num: 1,
            titleFr: 'Suivre les étapes Android / Chrome',
            titleEn: 'Follow Android / iPhone steps',
            titleEs: 'Seguir los pasos Android / iPhone',
            titleAr: 'خطوات التثبيت على أندرويد / iPhone',
            textFr:
              'Touchez le bouton « Installer sur cet appareil » (ou « Partager → Sur l’écran d’accueil » sur iPhone).',
            textEn:
              'Tap "Install on this device" on Android, or "Share → Add to Home Screen" on iPhone.',
            textEs:
              'Pulsa «Instalar en este dispositivo» en Android, o «Compartir → Añadir a pantalla de inicio» en iPhone.',
            textAr:
              'اضغط «تثبيت على هذا الجهاز» في أندرويد، أو «مشاركة ← إضافة إلى الشاشة الرئيسية» في آيفون.',
            rect: { x: 24, y: 240, w: 342, h: 265 },
          },
          {
            num: 2,
            titleFr: 'Copier ou partager le QR d’installation',
            titleEn: 'Copy or share the install QR code',
            titleEs: 'Copiar o compartir el QR de instalación',
            titleAr: 'مشاركة رابط أو رمز QR للتثبيت',
            textFr:
              'Faites scanner ce QR par le téléphone d’un employé pour qu’il installe immédiatement l’application.',
            textEn:
              'Have an employee scan this QR code with their phone to open and install the app right away.',
            textEs:
              'Pide a un empleado que escanee este código QR con su móvil para abrir e instalar la app al instante.',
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
    navLabelEn: 'Settings & Sync',
    navLabelEs: 'Ajustes y Sync',
    navLabelAr: 'الإعدادات والمزامنة والترخيص',
    titleFr: 'Paramètres, Synchronisation, Essai gratuit & Mises à jour',
    titleEn: 'Settings, Synchronization, Free Trial & Updates',
    titleEs: 'Ajustes, Sincronización, Prueba gratuita y Actualizaciones',
    titleAr: 'الإعدادات، المزامنة، الترخيص والتحديثات',
    introFr:
      'Personnalisez votre boutique (nom, logo, devise, réseaux sociaux, URL publique pour QR), gérez utilisateurs/succursales, configurez la synchronisation multi-appareils et activez votre licence.',
    introEn:
      'Customize your store (name, logo, currency, social handles, public QR URL), manage users and branches, set up multi-device sync, and activate your license.',
    introEs:
      'Personaliza tu tienda (nombre, logotipo, divisa, redes sociales, URL pública QR), gestiona usuarios y sucursales, configura la sincronización multidispositivo y activa tu licencia.',
    introAr:
      'خصص متجرك (الاسم، الشعار، العملة، الشبكات الاجتماعية والرابط العام لرموز QR)، وأدر الفروع والمستخدمين، والمزامنة بين الأجهزة، والتفعيل بعد التجربة المجانية والتحديثات.',
    highlightsFr: [
      'Boutique, Logo, Devise & URL publique QR',
      'Synchronisation Cloud / Wi-Fi / ZIP multi-appareils',
      'Récupération Admin, Licence & Mises à jour',
    ],
    highlightsEn: [
      'Store identity, Logo, Currency & Public QR URL',
      'Multi-device Cloud / Wi-Fi / ZIP synchronization',
      'Admin recovery, License & App updates',
    ],
    highlightsEs: [
      'Tienda, Logotipo, Divisa y URL pública QR',
      'Sincronización Cloud / Wi-Fi / ZIP multidispositivo',
      'Recuperación Admin, Licencia y Actualizaciones',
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
        titleEn: '2.1 — Settings: Quick Access & Store Identity',
        titleEs: '2.1 — Ajustes: Acceso rápido e Identidad de tienda',
        titleAr: '2.1 — الإعدادات: الوصول السريع وهوية المتجر',
        subtitleFr: 'Changez de langue, de thème, nom de boutique, logo et devise.',
        subtitleEn: 'Switch language, theme, store name, logo, and display currency.',
        subtitleEs: 'Cambia de idioma, tema, nombre de la tienda, logotipo y divisa.',
        subtitleAr: 'بدّل اللغة والمظهر الداكن وأدخل اسم متجرك وشعاره وعملته.',
        quickAction: 'open-settings',
        steps: [
          {
            num: 1,
            titleFr: 'Boutons Guide, Langue & Thème',
            titleEn: 'Guide, Language & Theme buttons',
            titleEs: 'Botones Guía, Idioma y Tema',
            titleAr: 'أزرار الدليل، اللغة والمظهر',
            textFr:
              'Les 3 boutons en haut ouvrent ce Guide, basculent entre Français / العربية et activent le mode sombre.',
            textEn:
              'The top controls open this Guide, switch between Français / English / Español / العربية, and toggle dark mode.',
            textEs:
              'Los botones superiores abren esta Guía, cambian entre Français / English / Español / العربية y activan el modo oscuro.',
            textAr:
              'الأزرار الثلاثة في الأعلى تفتح الدليل، وتبدّل بين العربية والفرنسية، وتفعّل الوضع الداكن.',
            rect: { x: 24, y: 245, w: 342, h: 105 },
          },
          {
            num: 2,
            titleFr: 'Nom, Téléphone WhatsApp & Devise',
            titleEn: 'Store name, WhatsApp phone & Currency',
            titleEs: 'Nombre, Teléfono WhatsApp y Divisa',
            titleAr: 'اسم المتجر، هاتف واتساب والعملة',
            textFr:
              'Saisissez le nom du magasin, le numéro WhatsApp pour les fiches clients QR et choisissez la devise (MAD, DH, EUR, USD...).',
            textEn:
              'Enter your store name, WhatsApp number for QR client sheets, and choose the currency (MAD, DH, EUR, USD...).',
            textEs:
              'Introduce el nombre de la tienda, el número WhatsApp para fichas QR y elige la divisa (MAD, DH, EUR, USD...).',
            textAr:
              'أدخل اسم المتجر ورقم واتساب للتواصل مع الزبائن واختر عملة العرض (MAD، DH، EUR، USD...).',
            rect: { x: 24, y: 365, w: 342, h: 255 },
          },
          {
            num: 3,
            titleFr: 'Importer ou photographier le logo',
            titleEn: 'Import or capture your logo',
            titleEs: 'Importar o fotografiar el logotipo',
            titleAr: 'استيراد أو تصوير شعار المتجر',
            textFr: 'Ajoutez le logo de votre enseigne : il apparaît sur vos reçus et fiches QR.',
            textEn: 'Add your shop logo: it appears on receipts, share cards, and QR sheets.',
            textEs: 'Añade el logotipo de tu tienda: aparece en tus recibos, tarjetas y fichas QR.',
            textAr: 'أضف شعار متجرك ليظهر على الوصولات وبطاقات المشاركة وملفات QR.',
            rect: { x: 24, y: 630, w: 342, h: 185 },
          },
        ],
      },
      {
        screenId: '06-settings-general-bottom',
        titleFr: '2.2 — Paramètres : Réseaux sociaux, URL QR, Sync & Mises à jour',
        titleEn: '2.2 — Settings: Social, Public QR URL, Sync & Updates',
        titleEs: '2.2 — Ajustes: Redes, URL QR pública, Sync y Actualizaciones',
        titleAr: '2.2 — الإعدادات: رابط QR العام، النسخ الاحتياطي والتحديثات',
        subtitleFr: 'Faites défiler Paramètres vers le bas pour ces réglages essentiels.',
        subtitleEn: 'Scroll down in Settings to reach these essential tools.',
        subtitleEs: 'Desplázate hacia abajo en Ajustes para acceder a estas funciones clave.',
        subtitleAr: 'مرّر للأسفل داخل الإعدادات للوصول إلى هذه الأدوات المهمة.',
        steps: [
          {
            num: 1,
            titleFr: 'URL publique pour les liens QR',
            titleEn: 'Public URL for QR links',
            titleEs: 'URL pública para los enlaces QR',
            titleAr: 'الرابط العام لفتح بطاقات QR',
            textFr:
              'Indispensable pour vos clients : vérifiez l’adresse Web publique qui sera encodée dans chaque étiquette QR.',
            textEn:
              'Essential for customers: verify the public web URL encoded inside each printed QR sticker.',
            textEs:
              'Imprescindible para clientes: verifica la dirección web pública incluida en cada etiqueta QR.',
            textAr:
              'ضروري لزبائنك: تأكد من كتابة الرابط العام الحقيقي هنا ليعمل رمز QR عند المسح.',
            rect: { x: 24, y: 120, w: 342, h: 135 },
          },
          {
            num: 2,
            titleFr: 'Centre de Synchronisation & Sauvegarde ZIP',
            titleEn: 'Sync Center & ZIP Backup',
            titleEs: 'Centro de Sincronización y Copia ZIP',
            titleAr: 'مركز المزامنة والنسخ الاحتياطي ZIP',
            textFr:
              'Ouvrez la synchronisation entre téléphones/PC ou exportez/restaurez une sauvegarde complète .zip.',
            textEn:
              'Open multi-device sync across phones/PCs or export/restore a complete .zip backup.',
            textEs:
              'Abre la sincronización entre móviles y PC o exporta/restaura una copia completa en .zip.',
            textAr:
              'افتح المزامنة بين الهواتف والحاسوب أو صدّر/استعد نسخة احتياطية كاملة بصيغة ZIP.',
            rect: { x: 24, y: 265, w: 342, h: 230 },
          },
          {
            num: 3,
            titleFr: 'Vérifier et installer les mises à jour',
            titleEn: 'Check and install updates',
            titleEs: 'Buscar e instalar actualizaciones',
            titleAr: 'التحقق من التحديثات وتثبيتها',
            textFr:
              'Appuyez sur « Vérifier mise à jour » pour obtenir la dernière version sans perdre aucune donnée.',
            textEn:
              'Tap "Check for updates" to get the latest version without losing any store data.',
            textEs:
              'Pulsa «Buscar actualizaciones» para obtener la última versión sin perder ningún dato.',
            textAr:
              'اضغط «التحقق من التحديثات» للحصول على آخر نسخة متاحة دون فقدان بياناتك.',
            rect: { x: 24, y: 510, w: 342, h: 195 },
          },
        ],
      },
      {
        screenId: '07-sync-center',
        titleFr: '2.3 — Synchronisation multi-appareils (Cloud, Wi-Fi & ZIP)',
        titleEn: '2.3 — Multi-Device Synchronization (Cloud, Wi-Fi & ZIP)',
        titleEs: '2.3 — Sincronización multidispositivo (Cloud, Wi-Fi y ZIP)',
        titleAr: '2.3 — مزامنة الأجهزة المتعددة (سحابي، Wi-Fi و ZIP)',
        subtitleFr: 'Travaillez sur plusieurs téléphones et PC sans perdre aucune vente.',
        subtitleEn: 'Work across multiple phones and PCs with smart merge and zero lost sales.',
        subtitleEs: 'Trabaja desde varios teléfonos y ordenadores sin perder ninguna venta.',
        subtitleAr: 'اعمل من عدة هواتف وحواسيب في نفس الوقت مع دمج ذكي للبيانات.',
        steps: [
          {
            num: 1,
            titleFr: 'Scanner un QR de jumelage',
            titleEn: 'Scan a pairing QR code',
            titleEs: 'Escanear un QR de vinculación',
            titleAr: 'مسح رمز QR لربط الهاتف',
            textFr:
              'Si le PC principal est déjà configuré, scannez son QR avec votre téléphone pour copier toute la config Cloud.',
            textEn:
              'If your main PC is already configured, scan its pairing QR with your phone to copy the Cloud setup instantly.',
            textEs:
              'Si el PC principal ya está configurado, escanea su QR con tu móvil para copiar toda la configuración Cloud.',
            textAr:
              'إذا كان الحاسوب مضبوطاً مسبقاً، امسح رمز QR بهاتفك لنسخ إعدادات المزامنة فوراً دون كتابة.',
            rect: { x: 50, y: 255, w: 222, h: 38 },
            rectAr: { x: 204, y: 217, w: 140, h: 43 },
          },
          {
            num: 2,
            titleFr: 'Mode 1 : Cloud En ligne (4G/5G / Wi-Fi)',
            titleEn: 'Mode 1: Online Cloud (4G/5G / Wi-Fi)',
            titleEs: 'Modo 1: Cloud en línea (4G/5G / Wi-Fi)',
            titleAr: 'الوضع 1: المزامنة السحابية عن بُعد',
            textFr:
              'Synchronise même hors boutique via un dépôt privé chiffré GitHub gratuit ou un serveur HTTPS.',
            textEn:
              'Syncs even outside the shop via a free encrypted private GitHub repo or an HTTPS server.',
            textEs:
              'Sincroniza incluso fuera de la tienda mediante un repositorio GitHub privado cifrado o un servidor HTTPS.',
            textAr: 'تزامن حتى خارج المتجر عبر مستودع GitHub خاص مشفّر ومجاني أو خادم HTTPS.',
            rect: { x: 33, y: 318, w: 103, h: 44 },
            rectAr: { x: 254, y: 281, w: 103, h: 44 },
          },
          {
            num: 3,
            titleFr: 'Mode 2 : Wi-Fi Boutique (Sans Internet)',
            titleEn: 'Mode 2: Shop Wi-Fi (No Internet)',
            titleEs: 'Modo 2: Wi-Fi tienda (Sin Internet)',
            titleAr: 'الوضع 2: شبكة الواي فاي داخل المتجر',
            textFr: 'Connecte vos téléphones directement au PC du magasin sur le même Wi-Fi.',
            textEn: 'Connects your phones directly to the store PC over the same local Wi-Fi.',
            textEs: 'Conecta tus teléfonos directamente al PC de la tienda bajo el mismo Wi-Fi local.',
            textAr: 'يربط الهواتف مباشرة بحاسوب المتجر على نفس شبكة الواي فاي دون إنترنت.',
            rect: { x: 144, y: 318, w: 103, h: 44 },
            rectAr: { x: 144, y: 281, w: 103, h: 44 },
          },
          {
            num: 4,
            titleFr: 'Mode 3 : Fusion ZIP manuelle',
            titleEn: 'Mode 3: Manual ZIP Merge',
            titleEs: 'Modo 3: Fusión ZIP manual',
            titleAr: 'الوضع 3: دمج ملف ZIP يدوياً',
            textFr: 'Fusionne intelligemment une sauvegarde ZIP provenant d’un autre appareil.',
            textEn: 'Smartly merges a ZIP backup transferred from another device without overwriting newer sales.',
            textEs: 'Fusiona de forma inteligente una copia ZIP de otro dispositivo sin sobrescribir ventas recientes.',
            textAr: 'يدمج بذكاء ملف ZIP منقول من جهاز آخر دون مسح المبيعات الحديثة.',
            rect: { x: 254, y: 318, w: 103, h: 44 },
            rectAr: { x: 33, y: 281, w: 103, h: 44 },
          },
        ],
      },
      {
        screenId: '08-settings-branches',
        titleFr: '2.4 — Gérer vos Succursales / Points de vente',
        titleEn: '2.4 — Manage Your Branches / Points of Sale',
        titleEs: '2.4 — Gestionar Sucursales / Puntos de venta',
        titleAr: '2.4 — إدارة الفروع ونقاط البيع',
        subtitleFr: 'Onglet Succursales dans Paramètres.',
        subtitleEn: 'Available under the Branches tab in Settings.',
        subtitleEs: 'Disponible en la pestaña Sucursales dentro de Ajustes.',
        subtitleAr: 'من تبويب «الفروع» داخل نافذة الإعدادات.',
        steps: [
          {
            num: 1,
            titleFr: 'Ajouter une nouvelle succursale',
            titleEn: 'Add a new branch',
            titleEs: 'Añadir una nueva sucursal',
            titleAr: 'إضافة فرع جديد',
            textFr:
              'Touchez « + Nouvelle succursale », donnez un nom, code (ex. SUC0002) et liez un entrepôt.',
            textEn: 'Tap "+ New branch", set a name and code (e.g. SUC0002), and link a warehouse.',
            textEs: 'Pulsa «+ Nueva sucursal», asigna un nombre y código (ej. SUC0002) y vincula un almacén.',
            textAr: 'اضغط «+ فرع جديد» وأدخل الاسم والرمز واربطه بالمستودع المناسب.',
            rect: { x: 42, y: 441, w: 164, h: 44 },
            rectAr: { x: 250, y: 441, w: 112, h: 44 },
          },
          {
            num: 2,
            titleFr: 'Modifier ou supprimer un point de vente',
            titleEn: 'Edit or delete a point of sale',
            titleEs: 'Editar o eliminar un punto de venta',
            titleAr: 'تعديل أو حذف فرع',
            textFr: 'Chaque fiche affiche le responsable, l’adresse et les boutons crayon / corbeille.',
            textEn: 'Each card displays the manager, address, and edit/delete buttons.',
            textEs: 'Cada tarjeta muestra el responsable, la dirección y los botones de editar o eliminar.',
            textAr: 'كل بطاقة تعرض تفاصيل الفرع مع أزرار التعديل (القلم) أو الحذف.',
            rect: { x: 30, y: 515, w: 330, h: 250 },
          },
        ],
      },
      {
        screenId: '09-settings-users',
        titleFr: '2.5 — Comptes Utilisateurs & Permissions',
        titleEn: '2.5 — User Accounts & Permissions',
        titleEs: '2.5 — Cuentas de usuario y permisos',
        titleAr: '2.5 — حسابات المستخدمين والصلاحيات',
        subtitleFr: 'Contrôlez exactement ce que chaque vendeur peut voir ou modifier.',
        subtitleEn: 'Control exactly what each seller can view or edit.',
        subtitleEs: 'Controla exactamente lo que cada vendedor puede ver o editar.',
        subtitleAr: 'تحكم بدقة في الأقسام والأزرار المسموح لكل بائع استخدامها.',
        steps: [
          {
            num: 1,
            titleFr: 'Créer un compte vendeur',
            titleEn: 'Create a seller account',
            titleEs: 'Crear una cuenta de vendedor',
            titleAr: 'إنشاء حساب بائع جديد',
            textFr:
              'Touchez « + Nouvel utilisateur » pour définir identifiant, mot de passe, rôle et succursale.',
            textEn: 'Tap "+ New user" to define username, password, role, and assigned branch.',
            textEs: 'Pulsa «+ Nuevo usuario» para definir usuario, contraseña, rol y sucursal asignada.',
            textAr: 'اضغط «+ مستخدم جديد» لتحديد الاسم، كلمة المرور، الدور والفرع.',
            rect: { x: 35, y: 400, w: 185, h: 44 },
            rectAr: { x: 220, y: 400, w: 140, h: 44 },
          },
          {
            num: 2,
            titleFr: 'Ajuster les permissions par utilisateur',
            titleEn: 'Adjust permissions per user',
            titleEs: 'Ajustar permisos por usuario',
            titleAr: 'ضبط الصلاحيات الخاصة',
            textFr:
              'Activez ou masquez les modules, l’accès aux prix d’achat et la suppression des ventes.',
            textEn:
              'Enable or hide specific modules, purchase cost visibility, and deletion rights.',
            textEs:
              'Activa u oculta módulos, la visibilidad del precio de compra y los permisos de borrado.',
            textAr: 'فعّل أو أخفِ الأقسام، إظهار سعر الشراء أو صلاحية الحذف والتعديل.',
            rect: { x: 30, y: 470, w: 330, h: 295 },
          },
        ],
      },
      {
        screenId: '10-settings-security',
        titleFr: '2.6 — Sécurité, Question Secrète & Protection Admin',
        titleEn: '2.6 — Security, Secret Question & Admin Protection',
        titleEs: '2.6 — Seguridad, Pregunta secreta y Protección Admin',
        titleAr: '2.6 — الأمان، سؤال الاسترجاع وحماية المسؤول',
        subtitleFr: 'Protégez les réglages critiques contre tout accès non autorisé.',
        subtitleEn: 'Protect sensitive settings against unauthorized access.',
        subtitleEs: 'Protege los ajustes sensibles contra cualquier acceso no autorizado.',
        subtitleAr: 'احمِ بيانات المتجر والإعدادات الحساسة بكلمة مرور المسؤول.',
        steps: [
          {
            num: 1,
            titleFr: 'Changer le mot de passe Administrateur',
            titleEn: 'Change Administrator password',
            titleEs: 'Cambiar contraseña de Administrador',
            titleAr: 'تغيير كلمة مرور المسؤول',
            textFr: 'Mettez à jour votre mot de passe Admin et configurez votre question secrète.',
            textEn: 'Update your Admin password and set up your recovery secret question.',
            textEs: 'Actualiza tu contraseña de Administrador y configura tu pregunta secreta de recuperación.',
            textAr: 'حدّث كلمة مرور المسؤول واكتب سؤال الأمان السري الخاص بك.',
            rect: { x: 30, y: 310, w: 330, h: 225 },
          },
          {
            num: 2,
            titleFr: 'Sessions actives & Journal d’activité',
            titleEn: 'Active sessions & Activity log',
            titleEs: 'Sesiones activas y Registro de actividad',
            titleAr: 'الجلسات النشطة وسجل العمليات',
            textFr: 'Surveillez les connexions actives et bloquez immédiatement une session suspecte.',
            textEn: 'Monitor active sign-ins and revoke any suspicious session right away.',
            textEs: 'Supervisa las sesiones activas y revoca al instante cualquier acceso sospechoso.',
            textAr: 'راقب الأجهزة المتصلة ويمكنك إنهاء أي جلسة أو مراقبة محاولات الدخول.',
            rect: { x: 30, y: 550, w: 330, h: 220 },
          },
        ],
      },
      {
        screenId: '10b-settings-security-vendor',
        titleFr: '2.7 — Récupération Admin via Clé Éditeur',
        titleEn: '2.7 — Admin Recovery via Publisher Key',
        titleEs: '2.7 — Recuperación Admin con Clave del editor',
        titleAr: '2.7 — استرجاع كلمة مرور المسؤول عبر مفتاح الناشر',
        subtitleFr: 'En bas de l’onglet Sécurité, gérez la clé de secours hors-ligne et clé éditeur.',
        subtitleEn: 'At the bottom of Security, manage your offline rescue key and publisher key.',
        subtitleEs: 'Al final de Seguridad, gestiona tu clave de respaldo sin conexión y la clave del editor.',
        subtitleAr: 'أسفل تبويب الأمان تجد مفتاح الطوارئ ورابط الاسترجاع من الناشر.',
        steps: [
          {
            num: 1,
            titleFr: 'Générer une clé de secours personnelle',
            titleEn: 'Generate a personal rescue key',
            titleEs: 'Generar una clave de rescate personal',
            titleAr: 'توليد مفتاح طوارئ شخصي',
            textFr: 'Notez ce code sur papier ou en lieu sûr pour débloquer l’Admin hors connexion.',
            textEn: 'Write this code down in a safe place to unlock Admin even while offline.',
            textEs: 'Anota este código en un lugar seguro para desbloquear el modo Admin sin conexión.',
            textAr: 'احتفظ بهذا المفتاح في مكان آمن لفتح حساب المسؤول حتى بدون إنترنت.',
            rect: { x: 30, y: 245, w: 330, h: 210 },
          },
          {
            num: 2,
            titleFr: 'Récupération signée par l’éditeur',
            titleEn: 'Publisher-signed recovery',
            titleEs: 'Recuperación firmada por el editor',
            titleAr: 'التحقق عبر مفتاح الناشر الموقّع',
            textFr:
              'En cas de blocage complet, transmettez le défi affiché à l’éditeur pour recevoir un jeton de déblocage.',
            textEn:
              'If completely locked out, send the displayed challenge code to the publisher to get a signed unlock token.',
            textEs:
              'En caso de bloqueo total, envía el código mostrado al editor para recibir un código de desbloqueo firmado.',
            textAr:
              'عند نسيان كل البيانات، أرسل رمز الطلب للناشر لتحصل على رمز إعادة التعيين الآمن.',
            rect: { x: 30, y: 470, w: 330, h: 240 },
          },
        ],
      },
      {
        screenId: '11-license-modal',
        titleFr: '2.8 — Essai gratuit & Activation de licence après essai',
        titleEn: '2.8 — Free Trial & Full License Activation',
        titleEs: '2.8 — Prueba gratuita y Activación de licencia',
        titleAr: '2.8 — الفترة التجريبية وتفعيل الترخيص الكامل',
        subtitleFr:
          'À la fin de l’essai gratuit, activez l’accès complet avec votre clé fournie par l’éditeur.',
        subtitleEn:
          'When the free trial ends, activate full access using the key provided by your publisher.',
        subtitleEs:
          'Al finalizar la prueba gratuita, activa el acceso completo con la clave proporcionada por tu editor.',
        subtitleAr:
          'بعد انتهاء أيام التجربة المجانية، فعّل النسخة الكاملة عبر مفتاح التفعيل أو الإنترنت.',
        steps: [
          {
            num: 1,
            titleFr: 'Statut & Jours restants',
            titleEn: 'Status & Remaining days',
            titleEs: 'Estado y días restantes',
            titleAr: 'حالة الترخيص والمدة المتبقية',
            textFr: 'Indique « Essai gratuit en cours » (avec date de fin) ou « Licence active ».',
            textEn: 'Shows "Free trial active" (with end date) or "Active license".',
            textEs: 'Indica «Prueba gratuita activa» (con fecha límite) o «Licencia activa».',
            textAr: 'يوضح ما إذا كان التطبيق في فترة التجربة المجانية أو مفعّلاً بالكامل.',
            rect: { x: 52, y: 274, w: 286, h: 70 },
            rectAr: { x: 52, y: 295, w: 286, h: 85 },
          },
          {
            num: 2,
            titleFr: 'Copier votre ID Installation unique',
            titleEn: 'Copy your unique Install ID',
            titleEs: 'Copiar tu ID de instalación único',
            titleAr: 'نسخ معرف التثبيت الفريد الخاص بك',
            textFr: 'Touchez l’icône copier à droite pour envoyer votre ID à l’éditeur.',
            textEn: 'Tap the copy icon to send your Installation ID to your publisher.',
            textEs: 'Pulsa el icono de copiar para enviar tu ID de instalación al distribuidor.',
            textAr: 'اضغط على أيقونة النسخ بجانب المعرف لإرساله إلى موزع التطبيق.',
            rect: { x: 52, y: 348, w: 286, h: 42 },
            rectAr: { x: 52, y: 386, w: 286, h: 52 },
            zoom: {
              x: 292,
              y: 346,
              w: 44,
              h: 40,
              captionFr: 'Copier votre ID Installation',
              captionEn: 'Copy your Installation ID',
              captionEs: 'Copiar tu ID de instalación',
              captionAr: 'زر نسخ معرف التثبيت',
            },
            zoomAr: {
              x: 42,
              y: 392,
              w: 48,
              h: 44,
              captionFr: 'Copier votre ID Installation',
              captionEn: 'Copy your Installation ID',
              captionEs: 'Copiar tu ID de instalación',
              captionAr: 'زر نسخ معرف التثبيت',
            },
          },
          {
            num: 3,
            titleFr: 'Coller la clé reçue et Activer',
            titleEn: 'Paste received key & Activate',
            titleEs: 'Pegar la clave recibida y Activar',
            titleAr: 'لصق مفتاح الترخيص والتفعيل',
            textFr:
              'Collez la clé (LIC1...) dans le champ puis touchez « Activer l’accès complet ». Le bouton WhatsApp prépare la demande automatiquement.',
            textEn:
              'Paste the key (LIC1...) into the field and tap "Activate full access". The WhatsApp button prepares the request automatically.',
            textEs:
              'Pega la clave (LIC1...) en el campo y pulsa «Activar acceso completo». El botón de WhatsApp prepara el mensaje automáticamente.',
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
    navLabelEn: 'Inventory & Warehouses',
    navLabelEs: 'Inventario y Almacenes',
    navLabelAr: 'المخزون والمستودعات',
    titleFr: 'Inventaire (Gestion des produits), Entrepôts & Bons de sortie',
    titleEn: 'Inventory (Product Management), Warehouses & Exit Slips',
    titleEs: 'Inventario (Gestión de productos), Almacenes y Vales de Salida',
    titleAr: 'إدارة المخزون، المستودعات ووصل الإخراج (BS)',
    introFr:
      'Visualisez tout votre stock en temps réel, filtrez par entrepôt/catégorie/couleur, modifiez ou supprimez un article, transférez vers un autre dépôt avec un Bon de Sortie (BS) et exportez vers Excel.',
    introEn:
      'View your entire stock in real time, filter by warehouse, category, or color, edit or delete items, transfer stock between locations with an Exit Slip (BS), and export to Excel.',
    introEs:
      'Consulte todo su stock en tiempo real, filtre por almacén, categoría o color, edite o elimine un artículo, transfiera mercancía entre depósitos con un Vale de Salida (BS) y exporte a Excel.',
    introAr:
      'تابع مخزونك لحظياً، وابحث بالاسم أو الرمز، وصفّ حسب المستودع أو الفئة أو اللون، وافتح بطاقة كل تحفة لتعديلها أو نقلها بوصل إخراج (BS) أو تصدير اللائحة إلى Excel.',
    highlightsFr: [
      'Recherche instantanée par nom ou code (ex. L0002)',
      'Gestion multi-entrepôts & Bons de sortie (BS)',
      'Modification, partage, QR et suppression sécurisée',
    ],
    highlightsEn: [
      'Instant search by name or code (e.g. L0002)',
      'Multi-warehouse tracking & Exit Slips (BS)',
      'Edit, social share, QR stickers & safe deletion',
    ],
    highlightsEs: [
      'Búsqueda instantánea por nombre o código (ej. L0002)',
      'Gestión multialmacén y Vales de Salida (BS)',
      'Edición, publicación en redes, QR y eliminación segura',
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
        titleEn: '3.1 — Inventory Dashboard & Filters',
        titleEs: '3.1 — Panel de Inventario y Filtros',
        titleAr: '3.1 — واجهة المخزون والفلاتر والإحصائيات',
        subtitleFr: 'Retrouvez vos totaux, recherche et raccourcis du bas sur mobile.',
        subtitleEn: 'View stock totals, search, filters, and quick bottom actions on mobile.',
        subtitleEs: 'Consulte totales de stock, búsqueda, filtros y accesos rápidos inferiores en móvil.',
        subtitleAr: 'الإحصائيات الإجمالية، شريط البحث، الفلاتر والأزرار السفلية.',
        steps: [
          {
            num: 1,
            titleFr: 'Accès rapide Entrepôts & Bon de Sortie (BS)',
            titleEn: 'Quick access to Warehouses & Exit Slips (BS)',
            titleEs: 'Acceso rápido a Almacenes y Vale de Salida (BS)',
            titleAr: 'المستودعات ووصل الإخراج (BS) والإرساليات',
            textFr: 'Ouvrez directement vos magasins/dépôts ou créez un Bon de Sortie (BS).',
            textEn: 'Open your shops/warehouses or create an Exit Slip (BS) directly.',
            textEs: 'Abra directamente sus tiendas/depósitos o cree un Vale de Salida (BS).',
            textAr: 'تنقل مباشرة لإدارة المستودعات أو إنشاء وصل إخراج (BS) أو فتح الإرساليات.',
            rect: { x: 16, y: 102, w: 358, h: 175 },
          },
          {
            num: 2,
            titleFr: 'Statistiques, Recherche & Onglets En stock / Vendus',
            titleEn: 'KPIs, Search & In Stock / Sold Tabs',
            titleEs: 'Estadísticas, Búsqueda y Pestañas En stock / Vendidos',
            titleAr: 'الإحصائيات، البحث وتبويب المتوفر / المباع',
            textFr:
              'Consultez la valeur totale du stock, tapez un code/nom et basculez entre « En stock » et « Vendus ».',
            textEn:
              'Check total inventory value, type a product code/name, and switch between "In stock" and "Sold".',
            textEs:
              'Consulte el valor total del stock, escriba un código o nombre y cambie entre «En stock» y «Vendidos».',
            textAr:
              'شاهد عدد القطع والقيمة الإجمالية، ابحث بالرمز أو الاسم، وبدّل بين المتوفر والمباع.',
            rect: { x: 16, y: 295, w: 358, h: 310 },
          },
          {
            num: 3,
            titleFr: 'Barre du bas : Ajouter, QR & Export Excel',
            titleEn: 'Bottom Bar: Add Item, QR & Excel Export',
            titleEs: 'Barra inferior: Añadir, QR y Exportación Excel',
            titleAr: 'الشريط السفلي: إضافة منتج، QR و Excel',
            textFr:
              'Importez un fichier Excel, exportez le catalogue, scannez un QR ou ajoutez un nouvel article.',
            textEn:
              'Import an Excel file, export your catalog, scan a QR code, or add a new item.',
            textEs:
              'Importe un archivo Excel, exporte el catálogo, escanee un QR o añada un nuevo artículo.',
            textAr:
              'استورد أو صدّر ملف Excel، افتح ماسح QR أو أضف قطعة جديدة بالزر الأخضر.',
            rect: { x: 14, y: 785, w: 362, h: 52 },
          },
        ],
      },
      {
        screenId: '13-inventory-cards',
        titleFr: '3.2 — Liste des produits (Fiches illustrées)',
        titleEn: '3.2 — Product List (Illustrated Cards)',
        titleEs: '3.2 — Lista de productos (Fichas ilustradas)',
        titleAr: '3.2 — قائمة البطاقات المصوّرة للمنتجات',
        subtitleFr: 'Chaque article affiche sa photo, son code, son prix et sa quantité.',
        subtitleEn: 'Each item card displays its photo, code, price, and available quantity.',
        subtitleEs: 'Cada tarjeta muestra la foto, código, precio y cantidad disponible.',
        subtitleAr: 'كل بطاقة تعرض الصورة، الرمز، السعر والكمية المتوفرة.',
        steps: [
          {
            num: 1,
            titleFr: 'Ouvrir les détails complets',
            titleEn: 'Open full product details',
            titleEs: 'Abrir los detalles completos',
            titleAr: 'فتح التفاصيل الكاملة للمنتج',
            textFr: 'Touchez n’importe quelle carte produit pour afficher sa fiche complète et l’éditer.',
            textEn: 'Tap any product card to open its full sheet and edit or share it.',
            textEs: 'Toque cualquier tarjeta de producto para abrir su ficha completa y editarla o compartirla.',
            textAr: 'اضغط على أي بطاقة منتج لفتح نافذة التفاصيل وتعديله أو مشاركته.',
            rect: { x: 16, y: 120, w: 358, h: 420 },
          },
          {
            num: 2,
            titleFr: 'Actions rapides sur chaque carte',
            titleEn: 'Quick actions on each card',
            titleEs: 'Acciones rápidas en cada tarjeta',
            titleAr: 'الأزرار السريعة أسفل البطاقة',
            textFr: 'Partagez sur WhatsApp, ouvrez le QR ou cliquez sur la carte pour voir les options.',
            textEn: 'Share on WhatsApp, display the QR sticker, or tap the card for more options.',
            textEs: 'Comparta por WhatsApp, abra la etiqueta QR o pulse la tarjeta para ver más opciones.',
            textAr: 'يمكنك مشاركة البطاقة أو فتح ملصق QR أو عرض كامل التفاصيل مباشرة.',
            rect: { x: 16, y: 550, w: 358, h: 220 },
          },
        ],
      },
      {
        screenId: '14-product-detail',
        titleFr: '3.3 — Fiche détaillée d’un produit & Actions',
        titleEn: '3.3 — Product Detail Sheet & Actions',
        titleEs: '3.3 — Ficha detallada del producto y Acciones',
        titleAr: '3.3 — بطاقة تفاصيل المنتج وأزرار الإجراءات',
        subtitleFr: 'Consultez toutes les données puis partagez, imprimez, modifiez ou supprimez.',
        subtitleEn: 'Review all specs then share, print, edit, or delete the piece.',
        subtitleEs: 'Revise todos los datos y luego comparta, imprima, edite o elimine la pieza.',
        subtitleAr: 'استعرض كل المواصفات ثم شارك أو اطبع أو عدّل أو احذف.',
        steps: [
          {
            num: 1,
            titleFr: 'Photo, Prix de vente & Stock',
            titleEn: 'Photo, Selling Price & Stock',
            titleEs: 'Foto, Precio de venta y Stock',
            titleAr: 'الصورة، سعر البيع والكمية',
            textFr: 'Vérifiez d’un coup d’œil la photo, le prix de vente et la quantité disponible.',
            textEn: 'Verify the photo, selling price, and remaining stock at a glance.',
            textEs: 'Compruebe de un vistazo la foto, el precio de venta y la cantidad disponible.',
            textAr: 'تحقق من الصورة، سعر البيع والكمية المتوفرة في المخزون.',
            rect: { x: 20, y: 164, w: 350, h: 362 },
          },
          {
            num: 2,
            titleFr: 'Description, Catégorie, Entrepôt & Fournisseur',
            titleEn: 'Description, Category, Warehouse & Supplier',
            titleEs: 'Descripción, Categoría, Almacén y Proveedor',
            titleAr: 'الوصف، الفئة، المستودع والمورد',
            textFr: 'Faites défiler pour voir dimensions (cm), fournisseur, coût d’achat et expéditions.',
            textEn: 'Scroll down to view dimensions (cm), supplier, purchase cost, and shipments.',
            textEs: 'Deslícese hacia abajo para ver dimensiones (cm), proveedor, coste de compra y envíos.',
            textAr: 'مرّر للأسفل لمشاهدة الأبعاد (سم)، الفئة، المورد، سعر الشراء والإرساليات.',
            rect: { x: 20, y: 534, w: 350, h: 180 },
          },
          {
            num: 3,
            titleFr: 'Fiche QR, Code QR, Imprimer & Expédier',
            titleEn: 'QR File, QR Sticker, Print & Ship',
            titleEs: 'Ficha QR, Etiqueta QR, Imprimir y Enviar',
            titleAr: 'ملف QR، ملصق QR، طباعة وإرسال',
            textFr:
              'Ouvrez la fiche client QR, affichez l’étiquette QR à coller, imprimez le rapport ou créez une expédition.',
            textEn:
              'Open the digital QR file, display the printable QR label, print the item report, or create a shipment.',
            textEs:
              'Abra la ficha digital QR, muestre la etiqueta QR para imprimir, imprima el informe o cree un envío.',
            textAr:
              'افتح ملف الزبون الرقمي، اعرض ملصق QR للطباعة، اطبع التقرير أو أنشئ شحنة.',
            rect: { x: 21, y: 727, w: 345, h: 48 },
            zoom: {
              x: 132,
              y: 725,
              w: 108,
              h: 52,
              captionFr: 'Boutons QR & Imprimer',
              captionEn: 'QR & Print buttons',
              captionEs: 'Botones QR e Imprimir',
              captionAr: 'زرا ملصق QR والطباعة',
            },
            zoomAr: {
              x: 158,
              y: 725,
              w: 108,
              h: 52,
              captionFr: 'Boutons QR & Imprimer',
              captionEn: 'QR & Print buttons',
              captionEs: 'Botones QR e Imprimir',
              captionAr: 'زرا ملصق QR والطباعة',
            },
          },
          {
            num: 4,
            titleFr: 'Partager, Modifier ou Supprimer',
            titleEn: 'Share, Edit, or Delete',
            titleEs: 'Compartir, Editar o Eliminar',
            titleAr: 'مشاركة، تعديل أو حذف القطعة',
            textFr:
              '« Partager » prépare WhatsApp/Facebook/Instagram ; « Modifier » ouvre le formulaire ; la corbeille rouge supprime.',
            textEn:
              '"Share" prepares WhatsApp/Facebook/Instagram cards; "Edit" opens the form; the red trash icon deletes.',
            textEs:
              '«Compartir» prepara tarjetas para WhatsApp/Facebook/Instagram; «Editar» abre el formulario; la papelera roja elimina.',
            textAr:
              '«مشاركة» ترسل البطاقة لواتساب/فيسبوك/إنستغرام، «تعديل» يفتح نموذج التحديث، والسلة الحمراء للحذف.',
            rect: { x: 21, y: 784, w: 345, h: 48 },
          },
        ],
      },
      {
        screenId: '15-warehouses',
        titleFr: '3.4 — Entrepôts & Magasins de stockage',
        titleEn: '3.4 — Warehouses & Storage Locations',
        titleEs: '3.4 — Almacenes y Depósitos de stock',
        titleAr: '3.4 — إدارة المستودعات والمتاجر',
        subtitleFr: 'Répartissez vos pièces entre plusieurs locaux ou réserves.',
        subtitleEn: 'Organize your antiques across multiple shops and storage rooms.',
        subtitleEs: 'Distribuya sus piezas entre varias tiendas o depósitos.',
        subtitleAr: 'نظّم قطعك بين المحل الرئيسي والمستودعات الإضافية.',
        steps: [
          {
            num: 1,
            titleFr: 'Créer un nouvel entrepôt',
            titleEn: 'Create a new warehouse',
            titleEs: 'Crear un nuevo almacén',
            titleAr: 'إضافة مستودع جديد',
            textFr: 'Remplissez nom, ville, adresse, téléphone puis enregistrez votre dépôt.',
            textEn: 'Fill in name, city, address, and phone, then save the warehouse.',
            textEs: 'Rellene nombre, ciudad, dirección y teléfono y luego guarde el almacén.',
            textAr: 'أدخل اسم المستودع والمدينة والعنوان ثم احفظ.',
            rect: { x: 24, y: 175, w: 342, h: 310 },
          },
          {
            num: 2,
            titleFr: 'Suivre les articles et valeurs par dépôt',
            titleEn: 'Track items and values per warehouse',
            titleEs: 'Seguir artículos y valores por depósito',
            titleAr: 'مراقبة الكميات والقيمة في كل مستودع',
            textFr: 'Chaque dépôt affiche le nombre de références, la quantité et la valeur totale.',
            textEn: 'Each location displays reference count, total quantity, and total inventory value.',
            textEs: 'Cada depósito muestra la cantidad de referencias, unidades y el valor total del stock.',
            textAr: 'تعرض كل بطاقة عدد الأصناف والكميات والقيمة الإجمالية داخل المستودع.',
            rect: { x: 24, y: 500, w: 342, h: 270 },
          },
        ],
      },
      {
        screenId: '16-exit-slips',
        titleFr: '3.5 — Bons de Sortie (BS) & Transferts entre dépôts',
        titleEn: '3.5 — Exit Slips (BS) & Inter-Warehouse Transfers',
        titleEs: '3.5 — Vales de Salida (BS) y Transferencias entre depósitos',
        titleAr: '3.5 — وصل الإخراج (BS) ونقل المخزون بين المستودعات',
        subtitleFr: 'Document officiel de sortie ou de transfert de marchandises.',
        subtitleEn: 'Official document for stock removal or transfer between warehouses.',
        subtitleEs: 'Documento oficial de salida o transferencia de mercancías entre almacenes.',
        subtitleAr: 'وثيقة رسمية لتسجيل خروج البضاعة أو نقلها إلى مستودع آخر.',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir le dépôt source & destination',
            titleEn: 'Select source & destination warehouse',
            titleEs: 'Elegir depósito de origen y destino',
            titleAr: 'تحديد مستودع المصدر والمستودع المستلم',
            textFr: 'Sélectionnez le magasin d’origine, la destination et la date du BS.',
            textEn: 'Pick the origin warehouse, destination, and Exit Slip date.',
            textEs: 'Seleccione el almacén de origen, el destino y la fecha del BS.',
            textAr: 'اختر المستودع المرسِل والوجهة وتاريخ وصل الإخراج.',
            rect: { x: 24, y: 185, w: 342, h: 280 },
          },
          {
            num: 2,
            titleFr: 'Ajouter les pièces et imprimer le BS',
            titleEn: 'Add items and print the Exit Slip',
            titleEs: 'Añadir las piezas e imprimir el BS',
            titleAr: 'إضافة القطع وطباعة الوصل',
            textFr: 'Choisissez les articles et quantités, validez puis imprimez le BS officiel.',
            textEn: 'Select items and quantities, confirm, and print the official BS slip.',
            textEs: 'Elija los artículos y cantidades, confirme e imprima el vale BS oficial.',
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
    navLabelEn: 'New Item',
    navLabelEs: 'Nuevo artículo',
    navLabelAr: 'إضافة منتج جديد',
    titleFr: 'Nouvel article (Ajouter ou modifier un produit)',
    titleEn: 'New Item (Add or Edit a Product)',
    titleEs: 'Nuevo artículo (Añadir o editar un producto)',
    titleAr: 'إضافة منتج جديد (أو تعديل منتج)',
    introFr:
      'Ajoutez une nouvelle pièce en moins d’une minute : prenez une photo directement avec la caméra du téléphone ou choisissez depuis votre galerie, puis saisissez nom, dimensions et prix.',
    introEn:
      'Add a new antique or item in under a minute: snap photos or videos directly with your phone camera or import from your gallery, then enter name, dimensions, and prices.',
    introEs:
      'Añada una pieza nueva en menos de un minuto: tome fotos o vídeos directamente con la cámara del teléfono o importe desde la galería, y complete nombre, medidas y precios.',
    introAr:
      'أضف أي تحفة أو منتج في أقل من دقيقة: التقط صوراً أو فيديو مباشرة بكاميرا الهاتف أو استوردها من المعرض، ثم أدخل الاسم والمقاسات والأسعار واحفظ.',
    highlightsFr: [
      'Prise de photo/vidéo directe via caméra téléphone',
      'Importation rapide depuis la galerie / fichiers',
      'Calcul automatique de la marge & code produit unique',
    ],
    highlightsEn: [
      'Direct photo/video capture via phone camera',
      'Quick import from phone gallery / files',
      'Automatic profit calculation & unique product code',
    ],
    highlightsEs: [
      'Captura directa de foto/vídeo con la cámara del teléfono',
      'Importación rápida desde la galería o archivos',
      'Cálculo automático del margen y código único de producto',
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
        titleEn: '4.1 — Media (Camera / Gallery) & Identification',
        titleEs: '4.1 — Multimedia (Cámara / Galería) e Identificación',
        titleAr: '4.1 — الصور والفيديو والبيانات الأساسية',
        subtitleFr: 'Commencez par photographier la pièce puis saisissez ses informations.',
        subtitleEn: 'Start by photographing the item, then enter its details.',
        subtitleEs: 'Comience fotografiando la pieza y después introduzca sus datos.',
        subtitleAr: 'ابدأ بتصوير القطعة ثم اكتب اسمها وصنفها ومستودعها.',
        quickAction: 'add-product',
        steps: [
          {
            num: 1,
            titleFr: 'Prendre une photo ou vidéo avec la caméra',
            titleEn: 'Take a photo or video with camera',
            titleEs: 'Tomar una foto o vídeo con la cámara',
            titleAr: 'التصوير المباشر بكاميرا الهاتف',
            textFr: 'Appuyez sur le bouton vert « Caméra (Photo / Vidéo) » pour capturer plusieurs vues.',
            textEn: 'Tap the green "Camera (Photo / Video)" button to capture multiple angles.',
            textEs: 'Pulse el botón verde «Cámara (Foto / Vídeo)» para capturar varios ángulos.',
            textAr: 'اضغط على الزر الأخضر «الكاميرا (صورة / فيديو)» لفتح الكاميرا والتقاط عدة صور.',
            rect: { x: 21, y: 183, w: 348, h: 48 },
          },
          {
            num: 2,
            titleFr: 'Importer depuis la galerie du téléphone',
            titleEn: 'Import from phone gallery',
            titleEs: 'Importar desde la galería del teléfono',
            titleAr: 'الاستيراد من معرض أو ملفات الهاتف',
            textFr: 'Touchez « Importer (Photo / Vidéo) » pour sélectionner des fichiers existants.',
            textEn: 'Tap "Import (Photo / Video)" to pick existing photos or clips from your phone.',
            textEs: 'Toque «Importar (Foto / Vídeo)» para seleccionar fotos o vídeos guardados en su teléfono.',
            textAr: 'اضغط «استيراد (صورة / فيديو)» لاختيار صور أو فيديوهات محفوظة في هاتفك.',
            rect: { x: 21, y: 241, w: 348, h: 48 },
          },
          {
            num: 3,
            titleFr: 'Aperçu & Code automatique',
            titleEn: 'Preview & Automatic code',
            titleEs: 'Vista previa y Código automático',
            titleAr: 'معاينة الصور والرمز التلقائي',
            textFr: 'Vos photos apparaissent ici ; l’étoile permet de définir l’image principale.',
            textEn: 'Added photos appear here; tap the star icon to mark the primary cover image.',
            textEs: 'Las fotos añadidas aparecen aquí; toque la estrella para fijar la imagen principal.',
            textAr: 'تظهر الصور المضافة هنا ويمكنك الضغط على النجمة لتحديد الصورة الرئيسية.',
            rect: { x: 21, y: 300, w: 348, h: 130 },
          },
          {
            num: 4,
            titleFr: 'Nom, Catégorie, Couleur & Entrepôt',
            titleEn: 'Name, Category, Color & Warehouse',
            titleEs: 'Nombre, Categoría, Color y Almacén',
            titleAr: 'الاسم، الفئة، اللون والمستودع',
            textFr: 'Saisissez le nom (obligatoire *), catégorie, couleur et entrepôt de stockage.',
            textEn: 'Enter the item name (required *), category, color, and storage warehouse.',
            textEs: 'Escriba el nombre del artículo (obligatorio *), categoría, color y almacén.',
            textAr: 'أدخل اسم المنتج (إلزامي *) واختر الفئة واللون والمستودع المخزّن فيه.',
            rect: { x: 21, y: 445, w: 348, h: 335 },
          },
        ],
      },
      {
        screenId: '18-product-form-bottom',
        titleFr: '4.2 — Dimensions, Prix d’achat/vente & Sauvegarde',
        titleEn: '4.2 — Dimensions, Purchase/Selling Price & Save',
        titleEs: '4.2 — Dimensiones, Precios y Guardar',
        titleAr: '4.2 — الأبعاد، الأسعار وحفظ المنتج',
        subtitleFr: 'Complétez le bas du formulaire puis appuyez sur Enregistrer.',
        subtitleEn: 'Complete the bottom section of the form, then tap Save.',
        subtitleEs: 'Complete la parte inferior del formulario y luego toque Guardar.',
        subtitleAr: 'أكمل المقاسات وأسعار الشراء والبيع ثم اضغط حفظ.',
        steps: [
          {
            num: 1,
            titleFr: 'Dimensions, Pièces & Stock initial',
            titleEn: 'Dimensions, Pieces & Initial stock',
            titleEs: 'Dimensiones, Piezas y Stock inicial',
            titleAr: 'المقاسات (سم) والكمية في المخزون',
            textFr: 'Indiquez longueur, largeur, hauteur, épaisseur (cm), pièces et quantité.',
            textEn: 'Specify length, width, height, thickness (cm), number of parts, and stock quantity.',
            textEs: 'Indique largo, ancho, alto, grosor (cm), número de piezas y cantidad en stock.',
            textAr: 'أدخل الطول، العرض، الارتفاع، السمك والكمية المتوفرة.',
            rect: { x: 21, y: 120, w: 348, h: 250 },
          },
          {
            num: 2,
            titleFr: 'Prix d’achat, Frais & Prix de vente',
            titleEn: 'Purchase price, Costs & Selling price',
            titleEs: 'Precio de compra, Gastos y Precio de venta',
            titleAr: 'سعر الشراء، المصاريف وسعر البيع',
            textFr: 'Saisissez vos coûts et le prix de vente client : la marge nette est calculée automatiquement.',
            textEn: 'Enter your purchase cost, fees, and selling price: net profit is computed automatically.',
            textEs: 'Introduzca sus costes y el precio de venta: el beneficio neto se calcula automáticamente.',
            textAr: 'أدخل ثمن الشراء والمصاريف وثمن البيع؛ يحسب التطبيق صافي الربح تلقائياً.',
            rect: { x: 21, y: 380, w: 348, h: 260 },
          },
          {
            num: 3,
            titleFr: 'Bon d’entrée (BE) & Bouton Enregistrer',
            titleEn: 'Entry Slip (BE) & Save button',
            titleEs: 'Vale de Entrada (BE) y Botón Guardar',
            titleAr: 'وصل الدخول (BE) وزر الحفظ النهائي',
            textFr: 'Option BE si souhaité, puis touchez le bouton vert « Enregistrer le produit ».',
            textEn: 'Optional Entry Slip (BE) toggle, then tap the green "Save product" button.',
            textEs: 'Active opcionalmente el Vale de Entrada (BE) y luego toque el botón verde «Guardar producto».',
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
    navLabelEn: 'Cash Register (POS)',
    navLabelEs: 'Caja (POS) y Ventas',
    navLabelAr: 'الصندوق (POS) والمبيعات',
    titleFr: 'Caisse (POS) & Gestion des ventes',
    titleEn: 'Cash Register (POS) & Sales Management',
    titleEs: 'Caja (POS) y Gestión de ventas',
    titleAr: 'الصندوق (POS) وإدارة المبيعات',
    introFr:
      'Enregistrez vos ventes au comptoir en quelques secondes : scannez ou cherchez un article, ajustez les prix ou remises, choisissez un paiement simple ou mixte et imprimez le ticket / BL.',
    introEn:
      'Ring up counter sales in seconds: scan or search items, adjust prices or discounts, choose single or split payment, and print the receipt or Delivery Note (BL).',
    introEs:
      'Registre ventas en mostrador en segundos: escanee o busque artículos, ajuste precios o descuentos, elija pago único o combinado e imprima el ticket o Albarán (BL).',
    introAr:
      'سجّل مبيعات المتجر في ثوانٍ: ابحث عن القطعة أو امسح رمز QR، عدّل الثمن أو الخصم، اختر طريقة الدفع البسيطة أو المختلطة وأصدر بيان التسليم (BL).',
    highlightsFr: [
      'Ajout produits par recherche, clavier ou QR Code',
      'Paiement simple ou combiné (Espèces, Carte, Virement, Crédit...)',
      'Bilan journalier, Bon de caisse (BCSS), BCRT & Retours',
    ],
    highlightsEn: [
      'Add items via search, keyboard, or QR Code',
      'Single or split payment (Cash, Card, Transfer, Credit...)',
      'Daily balance, Cash Vouchers (BCSS), BCRT & Returns',
    ],
    highlightsEs: [
      'Añadir artículos por búsqueda, teclado o código QR',
      'Pago único o combinado (Efectivo, Tarjeta, Transferencia, Crédito...)',
      'Balance diario, Vales de caja (BCSS), BCRT y Devoluciones',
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
        titleEn: '5.1 — POS Dashboard & Cash Operations',
        titleEs: '5.1 — Panel de Caja (POS) y Operaciones',
        titleAr: '5.1 — واجهة الصندوق والإحصائيات والعمليات',
        subtitleFr: 'Suivez la recette du jour et accédez aux bons de caisse, crédit ou retours.',
        subtitleEn: 'Track today’s takings and access cash vouchers, credit slips, or returns.',
        subtitleEs: 'Controle la recaudación del día y acceda a vales de caja, crédito o devoluciones.',
        subtitleAr: 'راقب مبيعات اليوم والربح وافتح سندات الصندوق والمرتجعات.',
        quickAction: 'open-caisse',
        steps: [
          {
            num: 1,
            titleFr: 'Chiffres du jour (BL, Recette, Marge)',
            titleEn: 'Daily KPIs (BL count, Revenue, Profit)',
            titleEs: 'Cifras del día (BL, Ingresos, Margen)',
            titleAr: 'مؤشرات اليوم (عدد BL، المبيعات والربح)',
            textFr: 'Affiche le nombre de ventes du jour, le chiffre d’affaires et la marge estimée.',
            textEn: 'Shows today’s number of sales, revenue, and estimated profit.',
            textEs: 'Muestra el número de ventas de hoy, la facturación y el margen estimado.',
            textAr: 'تعرض عدد الفواتير اليومية، مجموع المبيعات والربح التقديري.',
            rect: { x: 24, y: 120, w: 342, h: 175 },
          },
          {
            num: 2,
            titleFr: 'Client, Historique BL & Bilan journalier',
            titleEn: 'Customer, BL History & Daily Balance',
            titleEs: 'Cliente, Historial BL y Balance diario',
            titleAr: 'رقم BL، العميل، السجل والتقرير اليومي',
            textFr: 'Consultez le n° de BL, ouvrez les anciens reçus ou le bilan détaillé de la caisse.',
            textEn: 'Check the BL number, select a customer, view past receipts, or open the daily balance.',
            textEs: 'Consulte el n.º de BL, seleccione un cliente, abra recibos anteriores o el balance diario.',
            textAr: 'عرض رقم BL أو اختيار العميل أو مراجعة سجل المبيعات والتقرير اليومي.',
            rect: { x: 28, y: 325, w: 230, h: 202 },
            rectAr: { x: 162, y: 325, w: 202, h: 202 },
          },
          {
            num: 3,
            titleFr: 'BCSS, BCRT, Retours & Expédition',
            titleEn: 'BCSS, BCRT, Returns & Shipments',
            titleEs: 'BCSS, BCRT, Devoluciones y Envíos',
            titleAr: 'سند الصندوق BCSS، الائتمان، المرتجعات والشحن',
            textFr: 'Enregistrez une dépense/recette de caisse (BCSS), un bon de crédit (BCRT) ou un retour.',
            textEn: 'Record a cash expense/deposit (BCSS), a credit slip (BCRT), or a return/refund.',
            textEs: 'Registre un gasto o ingreso de caja (BCSS), un vale de crédito (BCRT) o una devolución.',
            textAr: 'سجّل مصاريف الصندوق (BCSS)، أو وصل ائتمان (BCRT)، أو إرجاع قطعة.',
            rect: { x: 28, y: 534, w: 334, h: 190 },
          },
        ],
      },
      {
        screenId: '20-caisse-cart',
        titleFr: '5.2 — Panier de vente multi-articles & Validation',
        titleEn: '5.2 — Multi-Item Sales Cart & Checkout',
        titleEs: '5.2 — Carrito de venta multiartículo y Cobro',
        titleAr: '5.2 — سلة البيع متعددة القطع وتعديل الأسعار',
        subtitleFr: 'Ajoutez un ou plusieurs produits avant d’encaisser.',
        subtitleEn: 'Add one or more products before collecting payment.',
        subtitleEs: 'Añada uno o varios productos antes de registrar el pago.',
        subtitleAr: 'أضف منتجاً أو عدة منتجات، عدّل السعر أو الخصم ثم أكّد البيع.',
        steps: [
          {
            num: 1,
            titleFr: 'Chercher et ajouter des articles',
            titleEn: 'Search and add items',
            titleEs: 'Buscar y añadir artículos',
            titleAr: 'البحث عن المنتجات وإضافتها',
            textFr: 'Tapez le nom ou code produit (ex. C0001) ou utilisez « QR Code » pour ajouter.',
            textEn: 'Type a product name or code (e.g. C0001) or tap "QR Code" to add it.',
            textEs: 'Escriba el nombre o código del producto (ej. C0001) o use «Código QR» para añadirlo.',
            textAr: 'اكتب رمز أو اسم القطعة في خانة البحث أو امسح رمز QR لإضافتها.',
            rect: { x: 24, y: 145, w: 342, h: 255 },
          },
          {
            num: 2,
            titleFr: 'Quantités, Remises & Total BL',
            titleEn: 'Quantities, Discounts & BL Total',
            titleEs: 'Cantidades, Descuentos y Total BL',
            titleAr: 'الكميات، التخفيض والمجموع الإجمالي',
            textFr: 'Ajustez quantité, prix unitaire ou remise (%) puis vérifiez le total net.',
            textEn: 'Adjust quantity, unit price, or discount (%), then verify the net total.',
            textEs: 'Ajuste cantidad, precio unitario o descuento (%) y compruebe el total neto.',
            textAr: 'تحكم في الكمية، سعر الوحدة أو نسبة الخصم ثم راجع المجموع النهائي.',
            rect: { x: 24, y: 410, w: 342, h: 195 },
          },
          {
            num: 3,
            titleFr: 'Valider & Passer au paiement',
            titleEn: 'Confirm & Proceed to payment',
            titleEs: 'Validar y Pasar al pago',
            titleAr: 'تأكيد البيع وطباعة الوصل',
            textFr:
              'Touchez le bouton vert « Valider + Imprimer Ticket + Ouvrir Tiroir » pour choisir le paiement.',
            textEn: 'Tap the green "Confirm + Print Receipt + Open Drawer" button to choose payment.',
            textEs: 'Pulse el botón verde «Validar + Imprimir Ticket + Abrir Cajón» para elegir el pago.',
            textAr: 'اضغط «تأكيد + طباعة الوصل + فتح الدرج» للانتقال لاختيار طريقة الدفع.',
            rect: { x: 24, y: 620, w: 342, h: 175 },
          },
        ],
      },
      {
        screenId: '21-caisse-payment',
        titleFr: '5.3 — Validation & Modes de paiement (Simple ou Combiné)',
        titleEn: '5.3 — Confirmation & Payment Methods (Single or Split)',
        titleEs: '5.3 — Validación y Métodos de pago (Simple o Combinado)',
        titleAr: '5.3 — تأكيد البيع وطرق الدفع (بسيط أو مختلط)',
        subtitleFr: 'Choisissez comment le client règle son achat avant de clôturer le BL.',
        subtitleEn: 'Choose how the customer pays before finalizing the Delivery Note.',
        subtitleEs: 'Elija cómo paga el cliente antes de cerrar el Albarán de entrega (BL).',
        subtitleAr: 'اختر وسيلة الأداء ثم أكد لإصدار بيان التسليم وخصم المخزون.',
        steps: [
          {
            num: 1,
            titleFr: 'Paiement simple ou Paiement combiné (mixte)',
            titleEn: 'Single payment or Split payment',
            titleEs: 'Pago simple o Pago combinado (mixto)',
            titleAr: 'دفع بسيط أو دفع مختلط',
            textFr:
              'Utilisez « Paiement simple » pour un seul moyen, ou « Paiement combiné » pour diviser (ex. Espèces + Carte).',
            textEn:
              'Use "Single payment" for one method, or "Split payment" to combine methods (e.g. Cash + Card).',
            textEs:
              'Use «Pago simple» para un solo método o «Pago combinado» para dividir el cobro (ej. Efectivo + Tarjeta).',
            textAr:
              'اختر «دفع بسيط» لوسيلة واحدة، أو «دفع مختلط» لتقسيم المبلغ (نقدي + بطاقة).',
            rect: { x: 26, y: 237, w: 338, h: 40 },
          },
          {
            num: 2,
            titleFr: 'Choisir le moyen de règlement',
            titleEn: 'Select payment method',
            titleEs: 'Elegir el método de pago',
            titleAr: 'تحديد وسيلة الدفع',
            textFr:
              'Espèces, Wafacash, Cashplus, Chaabicash, Baridcash, Damancash, Carte bancaire, Virement ou Crédit/Différé.',
            textEn:
              'Cash, Wafacash, Cashplus, Chaabicash, Baridcash, Damancash, Bank Card, Bank Transfer, or Customer Credit.',
            textEs:
              'Efectivo, Wafacash, Cashplus, Chaabicash, Baridcash, Damancash, Tarjeta bancaria, Transferencia o Crédito/Diferido.',
            textAr:
              'نقداً، وفاكاش، كاش بلوس، شعبي كاش، بريد كاش، ضمان كاش، بطاقة بنكية، تحويل أو دين/آجل.',
            rect: { x: 21, y: 290, w: 348, h: 296 },
          },
          {
            num: 3,
            titleFr: 'Option Expédition & Confirmation finale',
            titleEn: 'Shipment option & Final confirmation',
            titleEs: 'Opción de Envío y Confirmación final',
            titleAr: 'خيار الشحن والتأكيد النهائي',
            textFr:
              'Cochez la case bleue pour créer directement une expédition, puis touchez « Valider + Imprimer ».',
            textEn:
              'Check the blue box to create a shipment right after sale, then tap "Confirm + Print".',
            textEs:
              'Marque la casilla azul para crear un envío justo tras la venta y luego toque «Validar + Imprimir».',
            textAr:
              'علّم المربع الأزرق إذا أردت إنشاء إرسالية بعد البيع مباشرة، ثم اضغط زر التأكيد الأخضر.',
            rect: { x: 21, y: 710, w: 348, h: 128 },
          },
        ],
      },
      {
        screenId: '22-caisse-daily-balance',
        titleFr: '5.4 — Bilan journalier de la caisse',
        titleEn: '5.4 — Daily Cash Register Balance',
        titleEs: '5.4 — Balance diario de la caja',
        titleAr: '5.4 — التقرير اليومي للصندوق',
        subtitleFr: 'Contrôlez vos encaissements et sorties par moyen de paiement en fin de journée.',
        subtitleEn: 'Review your daily takings and cash expenses by payment method at closing.',
        subtitleEs: 'Revise sus cobros y salidas por método de pago al cierre de la jornada.',
        subtitleAr: 'راجع إجمالي المداخيل والمصاريف والرصيد الصافي حسب كل وسيلة دفع.',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir la date & consulter le solde',
            titleEn: 'Select date & check net balance',
            titleEs: 'Elegir la fecha y consultar el saldo',
            titleAr: 'اختيار اليوم ومعاينة ملخص الصندوق',
            textFr: 'Sélectionnez le jour et vérifiez recettes, dépenses BCSS et solde net.',
            textEn: 'Pick a date and inspect receipts, BCSS cash movements, and net cash balance.',
            textEs: 'Seleccione el día y revise ingresos, gastos BCSS y saldo neto en caja.',
            textAr: 'حدد التاريخ وشاهد المداخيل والمصاريف والرصيد الصافي في الصندوق.',
            rect: { x: 24, y: 185, w: 342, h: 290 },
          },
          {
            num: 2,
            titleFr: 'Détail par méthode & Impression',
            titleEn: 'Breakdown by payment method & Print',
            titleEs: 'Desglose por método e Impresión',
            titleAr: 'تفصيل وسائل الدفع والطباعة',
            textFr: 'Consultez la répartition Espèces / Carte / Virement puis imprimez la clôture.',
            textEn: 'Check the Cash / Card / Transfer breakdown and print the daily closing slip.',
            textEs: 'Consulte el reparto Efectivo / Tarjeta / Transferencia y luego imprima el cierre.',
            textAr: 'اطلع على المبالغ مقسمة حسب نوع الدفع ثم اطبع ملخص الصندوق اليومي.',
            rect: { x: 24, y: 490, w: 342, h: 280 },
          },
        ],
      },
      {
        screenId: '23-caisse-bcss',
        titleFr: '5.5 — Bons de caisse (BCSS) — Dépenses & Mouvements',
        titleEn: '5.5 — Cash Vouchers (BCSS) — Expenses & Movements',
        titleEs: '5.5 — Vales de caja (BCSS) — Gastos y Movimientos',
        titleAr: '5.5 — سندات الصندوق (BCSS) للمصاريف والمداخيل',
        subtitleFr: 'Notez chaque sortie ou entrée d’espèces hors ventes (emballage, transport...).',
        subtitleEn: 'Log any non-sale cash outflow or inflow (packaging, transport, supplies...).',
        subtitleEs: 'Registre cualquier salida o entrada de efectivo fuera de ventas (embalaje, transporte...).',
        subtitleAr: 'سجّل أي مصروف أو دخل نقدي خارج الفواتير (التغليف، النقل، اللوازم...).',
        steps: [
          {
            num: 1,
            titleFr: 'Type d’opération & Catégorie',
            titleEn: 'Operation type & Category',
            titleEs: 'Tipo de operación y Categoría',
            titleAr: 'نوع العملية والتصنيف',
            textFr: 'Choisissez Sortie (Dépense) ou Entrée (Recette) et indiquez la catégorie.',
            textEn: 'Choose Outflow (Expense) or Inflow (Receipt) and select the category.',
            textEs: 'Elija Salida (Gasto) o Entrada (Ingreso) e indique la categoría.',
            textAr: 'اختر مصروف (إخراج) أو مدخول (إيداع) ثم حدد الفئة والبيان.',
            rect: { x: 24, y: 175, w: 342, h: 265 },
          },
          {
            num: 2,
            titleFr: 'Lignes de frais, Enregistrer & Historique',
            titleEn: 'Line items, Save & History',
            titleEs: 'Líneas de gasto, Guardar e Historial',
            titleAr: 'تفاصيل المبالغ والحفظ والسجل',
            textFr: 'Saisissez désignation et montant, enregistrez et imprimez le reçu BCSS.',
            textEn: 'Enter description and amount, save, and print the official BCSS voucher.',
            textEs: 'Escriba el concepto e importe, guarde e imprima el recibo BCSS oficial.',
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
    navLabelEn: 'Delivery Notes (BL)',
    navLabelEs: 'Albaranes (BL)',
    navLabelAr: 'بيانات التسليم (BL)',
    titleFr: 'Bons de livraison (BL) — Historique & Suivi des ventes',
    titleEn: 'Delivery Notes (BL) — Sales History & Tracking',
    titleEs: 'Albaranes de entrega (BL) — Historial y Seguimiento de ventas',
    titleAr: 'بيانات التسليم (BL) — السجل والتتبع والطباعة',
    introFr:
      'Retrouvez toutes les ventes passées par la caisse ou le scanner QR : recherchez par numéro BL ou client, imprimez l’original/copie, téléchargez l’image PNG ou annulez une vente.',
    introEn:
      'Browse every sale recorded from POS or QR scanner: search by BL number or customer, print originals/copies, download PNG receipts, or cancel a sale.',
    introEs:
      'Consulte todas las ventas registradas en Caja o escáner QR: busque por número BL o cliente, imprima original o copia, descargue el recibo PNG o anule una venta.',
    introAr:
      'ستجد هنا كل المبيعات المسجلة من الصندوق أو مسح QR: ابحث برقم BL أو اسم العميل، اطبع النسخة الأصلية، حمّل الإيصال بصيغة PNG، أنشئ إرسالية أو ألغِ البيع.',
    highlightsFr: [
      'Filtrage avancé par date, client ou entrepôt',
      'Réimpression BL (Original / Copie) et export PNG',
      'Lien direct vers l’expédition & annulation avec retour en stock',
    ],
    highlightsEn: [
      'Advanced filtering by date, customer, or warehouse',
      'BL reprinting (Original / Copy) & PNG export',
      'Direct shipment link & sale cancellation with stock return',
    ],
    highlightsEs: [
      'Filtrado avanzado por fecha, cliente o almacén',
      'Reimpresión BL (Original / Copia) y exportación PNG',
      'Enlace directo al envío y anulación con devolución al stock',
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
        titleEn: '6.1 — Browse, Filter, Print & Manage Your Delivery Notes',
        titleEs: '6.1 — Consultar, filtrar, imprimir y gestionar sus Albaranes (BL)',
        titleAr: '6.1 — تصفح وفلترة وطباعة بيانات التسليم (BL)',
        subtitleFr: 'Tous les bons de livraison validés sont archivés ici.',
        subtitleEn: 'All validated Delivery Notes are archived here with full payment and shipping details.',
        subtitleEs: 'Todos los albaranes validados se archivan aquí con todos los detalles de pago y envío.',
        subtitleAr: 'جميع بيانات التسليم المؤكدة تُحفظ هنا مع كامل تفاصيل الدفع والشحن.',
        steps: [
          {
            num: 1,
            titleFr: 'Filtres, Bilan & Export Excel',
            titleEn: 'Filters, Summary & Excel Export',
            titleEs: 'Filtros, Balance y Exportación Excel',
            titleAr: 'الفلاتر والتقرير التفصيلي وتصدير Excel',
            textFr:
              'Filtrez par dates/client/entrepôt, ouvrez le « Bilan détaillé », imprimez des BL agrégés ou exportez vers Excel.',
            textEn:
              'Filter by date/customer/warehouse, open "Detailed summary", print combined BLs, or export to Excel.',
            textEs:
              'Filtre por fecha, cliente o almacén, abra el «Balance detallado», imprima BL agrupados o exporte a Excel.',
            textAr:
              'صفّ حسب التاريخ أو العميل، افتح التقرير التفصيلي للمبيعات أو صدّر الكل إلى Excel.',
            rect: { x: 17, y: 371, w: 356, h: 172 },
            rectAr: { x: 17, y: 138, w: 356, h: 162 },
          },
          {
            num: 2,
            titleFr: 'Détail du BL & Lien d’expédition',
            titleEn: 'BL Details & Shipment Badge',
            titleEs: 'Detalle del BL y Etiqueta de envío',
            titleAr: 'تفاصيل بيان التسليم ورمز الشحنة',
            textFr:
              'Chaque carte affiche le N° BL, le badge d’expédition, les articles, le paiement et le client.',
            textEn:
              'Each card displays the BL number, shipment badge, sold items, payment info, and customer.',
            textEs:
              'Cada tarjeta muestra el n.º BL, la etiqueta de envío, los artículos, el pago y el cliente.',
            textAr: 'تعرض كل بطاقة رقم BL، وشارة الشحنة (EXP)، والقطع، والدفع واسم العميل.',
            rect: { x: 17, y: 554, w: 356, h: 214 },
            rectAr: { x: 17, y: 318, w: 356, h: 205 },
          },
          {
            num: 3,
            titleFr: 'Expédier, Fiche QR, Imprimer, PNG & Annuler',
            titleEn: 'Ship, QR File, Print, PNG & Cancel',
            titleEs: 'Enviar, Ficha QR, Imprimir, PNG y Anular',
            titleAr: 'شحن، ملف QR، طباعة، PNG وإلغاء',
            textFr:
              'Créez une expédition, imprimez le BL, téléchargez le reçu en PNG ou annulez la vente.',
            textEn:
              'Create a shipment, print the BL, download the receipt as PNG, or cancel the sale.',
            textEs:
              'Cree un envío, imprima el BL, descargue el recibo en PNG o anule la venta.',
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
              captionEn: 'Download PNG & Cancel BL',
              captionEs: 'Descargar PNG y Anular BL',
              captionAr: 'تنزيل PNG وإلغاء الفاتورة',
            },
            zoomAr: {
              x: 46,
              y: 528,
              w: 145,
              h: 48,
              captionFr: 'Télécharger PNG & Imprimer',
              captionEn: 'Download PNG & Print',
              captionEs: 'Descargar PNG e Imprimir',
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
    navLabelEn: 'Shipments',
    navLabelEs: 'Envíos',
    navLabelAr: 'الإرساليات والشحن',
    titleFr: 'Expéditions & Suivi des colis',
    titleEn: 'Shipments & Parcel Tracking',
    titleEs: 'Envíos y Seguimiento de paquetes',
    titleAr: 'الإرساليات وتتبع الطرود',
    introFr:
      'Suivez vos colis confiés aux transporteurs (CTM, Amana, Ghazal, DHL, Arams...) : associez l’expédition à un BL ou produit, suivez le numéro de tracking et imprimez le bordereau.',
    introEn:
      'Track parcels handed to carriers (CTM, Amana, Ghazal, DHL, Aramex...): link each shipment to a BL or product, save the tracking number, and print the shipping slip.',
    introEs:
      'Haga seguimiento de los paquetes entregados a transportistas (CTM, Amana, Ghazal, DHL, Aramex...): vincule el envío a un BL o producto, guarde el número de seguimiento e imprima el resguardo.',
    introAr:
      'تتبع طرودك مع شركات النقل (CTM، أمانة، الغزال، DHL، أرامكس...) مع حفظ رقم التتبع، مدينة الوجهة، تكلفة الشحن وطباعة ورقة الإرسالية.',
    highlightsFr: [
      'Suivi par transporteur (CTM, Amana, DHL, FedEx...)',
      'Statuts en temps réel : Préparation, En transit, Livrée',
      'Lien direct avec le BL et le téléphone du destinataire',
    ],
    highlightsEn: [
      'Carrier tracking (CTM, Amana, DHL, FedEx...)',
      'Live statuses: Preparing, In transit, Delivered',
      'Direct link to BL and recipient WhatsApp/phone',
    ],
    highlightsEs: [
      'Seguimiento por transportista (CTM, Amana, DHL, FedEx...)',
      'Estados en tiempo real: En preparación, En tránsito, Entregado',
      'Enlace directo con el BL y WhatsApp/teléfono del destinatario',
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
        titleEn: '7.1 — Create & Track Shipments (EXP)',
        titleEs: '7.1 — Crear y seguir sus envíos (EXP)',
        titleAr: '7.1 — إنشاء وتتبع الإرساليات (EXP)',
        subtitleFr: 'Centralisez tous vos envois clients en boutique ou à distance.',
        subtitleEn: 'Centralize all customer dispatches from your store or remotely.',
        subtitleEs: 'Centralice todos los envíos de clientes en tienda o a distancia.',
        subtitleAr: 'جميع شحنات الزبائن منظمة برقم تتبع وحالة قابلة للتحديث.',
        steps: [
          {
            num: 1,
            titleFr: 'Créer une nouvelle expédition',
            titleEn: 'Create a new shipment',
            titleEs: 'Crear un nuevo envío',
            titleAr: 'إنشاء إرسالية جديدة',
            textFr:
              'Touchez « + Nouvelle expédition », choisissez le transporteur, la ville, le n° de suivi et liez un BL ou article.',
            textEn: 'Tap "+ New shipment", pick carrier, city, tracking number, and link a BL or item.',
            textEs: 'Toque «+ Nuevo envío», elija el transportista, ciudad, n.º de seguimiento y vincule un BL o artículo.',
            textAr: 'اضغط «+ إرسالية جديدة» وحدد الناقل والمدينة ورقم التتبع واربطها بـ BL أو منتج.',
            rect: { x: 21, y: 135, w: 155, h: 46 },
            rectAr: { x: 205, y: 135, w: 165, h: 46 },
          },
          {
            num: 2,
            titleFr: 'Filtrer et mettre à jour le statut du colis',
            titleEn: 'Filter & update parcel status',
            titleEs: 'Filtrar y actualizar el estado del paquete',
            titleAr: 'فلترة وتحديث حالة الطرد',
            textFr:
              'Suivez « En transit » ou « Livrée », imprimez le bon d’expédition ou ouvrez WhatsApp du destinataire.',
            textEn:
              'Track "In transit" or "Delivered", print the shipping slip, or message the recipient on WhatsApp.',
            textEs:
              'Siga los estados «En tránsito» o «Entregado», imprima el resguardo de envío o escriba por WhatsApp al destinatario.',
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
    navLabelEn: 'QR Codes & Scanner',
    navLabelEs: 'Códigos QR y Escáner',
    navLabelAr: 'رموز QR والماسح الضوئي',
    titleFr: 'Codes QR, Scanner QR & Vue Client en boutique',
    titleEn: 'QR Codes, QR Scanner & In-Store Customer View',
    titleEs: 'Códigos QR, Escáner QR y Vista Cliente en tienda',
    titleAr: 'رموز QR، الماسح الضوئي وواجهة العميل الرقمية',
    introFr:
      'Chaque produit reçoit un QR Code unique. Imprimez-le en étiquette à coller sur la pièce : lorsque vous ou un client le scannez avec un téléphone, la fiche complète avec photos et prix s’ouvre instantanément.',
    introEn:
      'Each product receives a unique QR Code. Print it as a sticker for the piece: whenever you or a customer scan it with a phone, the full sheet with photos and selling price opens immediately.',
    introEs:
      'Cada producto recibe un código QR único. Imprímalo en una etiqueta para pegarla en la pieza: cuando usted o un cliente lo escaneen con el teléfono, la ficha completa con fotos y precio se abrirá al instante.',
    introAr:
      'يحصل كل منتج على رمز QR فريد. يمكنك طباعته ولصقه على التحفة: عند مسحه بكاميرا أي هاتف، تظهر البطاقة الرقمية بالصور والسعر وزر التواصل عبر واتساب فوراً.',
    highlightsFr: [
      'Impression d’étiquettes QR selon le stock exact',
      'Scanner intégré à 2 modes : Consulter ou Vendre (POS)',
      'Double vue : Interface Client publique vs Interface Gestion privée',
    ],
    highlightsEn: [
      'Print QR stickers matching your exact stock quantity',
      'Built-in scanner with 2 modes: View or Sell (POS)',
      'Dual view: Public Customer View vs Private Management View',
    ],
    highlightsEs: [
      'Impresión de etiquetas QR según el stock exacto',
      'Escáner integrado con 2 modos: Consultar o Vender (POS)',
      'Doble vista: Interfaz Cliente pública frente a Gestión privada',
    ],
    highlightsAr: [
      'طباعة ملصقات QR حسب الكمية المتوفرة',
      'ماسح مدمج بخيارين: عرض المعلومات أو البيع المباشر POS',
      'واجهتان: واجهة الزبون العامة وواجهة الإدارة الخاصة بالمتجر',
    ],
    qrWarningBox: {
      titleFr: 'Conditions indispensables pour que le lien QR fonctionne sur le téléphone du client',
      titleEn: 'Required conditions for QR links to open on a customer’s phone',
      titleEs: 'Condiciones indispensables para que el enlace QR funcione en el teléfono del cliente',
      titleAr: 'شروط ضرورية لكي يفتح رابط QR بنجاح على هاتف الزبون',
      itemsFr: [
        '1. Renseignez une URL publique accessible dans Paramètres → Boutique → « URL publique de l’application » (par exemple votre adresse GitHub Pages ou HTTPS publique — évitez « localhost » qui ne fonctionne que sur votre PC).',
        '2. Si l’app tourne uniquement sur Wi-Fi local, le client doit être sur le même Wi-Fi ; pour qu’un client en 4G/5G ouvre la fiche n’importe où, publiez l’app sur une adresse HTTPS publique et synchronisez les données.',
        '3. Vérifiez l’adresse affichée en clair juste sous le QR Code avant d’imprimer vos étiquettes.',
      ],
      itemsEn: [
        '1. Enter an accessible public URL in Settings → Store → "Public application URL" (for example your GitHub Pages or public HTTPS domain — avoid "localhost", which only works on your PC).',
        '2. If the app runs strictly on local shop Wi-Fi, customers must join the same Wi-Fi; so customers on 4G/5G can open the sheet anywhere, host the app on a public HTTPS URL and sync your data.',
        '3. Verify the plain URL displayed directly beneath the QR Code before printing your stickers.',
      ],
      itemsEs: [
        '1. Introduzca una URL pública accesible en Ajustes → Tienda → «URL pública de la aplicación» (por ejemplo su dirección HTTPS pública — evite «localhost», que solo funciona en su PC).',
        '2. Si la app funciona únicamente en Wi-Fi local, el cliente debe estar en la misma red Wi-Fi; para que un cliente en 4G/5G abra la ficha en cualquier lugar, publique la app en una URL HTTPS pública y sincronice los datos.',
        '3. Compruebe la dirección visible en texto justo debajo del código QR antes de imprimir sus etiquetas.',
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
        titleEn: '8.1 — Generate, Preview & Print QR Sticker',
        titleEs: '8.1 — Generar, visualizar e imprimir la etiqueta QR',
        titleAr: '8.1 — توليد وعرض وطباعة ملصق QR للمنتج',
        subtitleFr: 'Depuis la fiche produit, touchez l’icône QR pour générer l’étiquette.',
        subtitleEn: 'From any product sheet, tap the QR icon to generate its printable sticker.',
        subtitleEs: 'Desde la ficha del producto, toque el icono QR para generar la etiqueta.',
        subtitleAr: 'من تفاصيل المنتج اضغط على أيقونة QR لعرض الملصق الجاهز للطباعة.',
        steps: [
          {
            num: 1,
            titleFr: 'Le QR Code & le lien encodé vérifiable',
            titleEn: 'QR Code & verifiable encoded link',
            titleEs: 'Código QR y enlace codificado verificable',
            titleAr: 'رمز QR والرابط المدمج داخله',
            textFr:
              'Affiche le code unique (ex. GA-QR-L0002), le prix et en dessous l’URL exacte qui s’ouvrira au scan.',
            textEn:
              'Displays the unique code (e.g. GA-QR-L0002), selling price, and the exact URL encoded inside.',
            textEs:
              'Muestra el código único (ej. GA-QR-L0002), el precio y debajo la URL exacta que se abrirá al escanear.',
            textAr: 'يعرض الرمز الفريد والسعر، وأسفله الرابط الفعلي الذي سيفتح عند مسح الكاميرا.',
            rect: { x: 25, y: 210, w: 340, h: 336 },
          },
          {
            num: 2,
            titleFr: 'Quantité d’étiquettes & Configuration imprimante',
            titleEn: 'Sticker quantity & Printer setup',
            titleEs: 'Cantidad de etiquetas y Configuración de impresora',
            titleAr: 'عدد الملصقات وإعدادات الطابعة',
            textFr: 'Réglez le nombre d’étiquettes (+ / -) et le format papier via « Modifier ».',
            textEn: 'Set the sticker copy count (+ / -) and paper format via "Edit".',
            textEs: 'Ajuste el número de etiquetas (+ / -) y el formato de papel mediante «Editar».',
            textAr: 'حدد عدد الملصقات المطلوب (+ / -) واضبط مقاس الورق عبر «تعديل».',
            rect: { x: 25, y: 555, w: 340, h: 155 },
          },
          {
            num: 3,
            titleFr: 'Imprimer, Télécharger PNG, Copier lien & Fiche QR',
            titleEn: 'Print, Download PNG, Copy Link & Digital File',
            titleEs: 'Imprimir, Descargar PNG, Copiar enlace y Ficha QR',
            titleAr: 'طباعة، تنزيل PNG، نسخ الرابط أو معاينة الملف',
            textFr:
              'Imprimez vos étiquettes, enregistrez le PNG, copiez le lien pour WhatsApp ou ouvrez la Fiche QR.',
            textEn:
              'Print stickers, save as PNG, copy the link for WhatsApp, or open the QR Digital File.',
            textEs:
              'Imprima sus etiquetas, guarde el PNG, copie el enlace para WhatsApp o abra la Ficha QR.',
            textAr:
              'اطبع الملصقات أو احفظ الصورة بصيغة PNG أو انسخ الرابط لإرساله عبر واتساب.',
            rect: { x: 25, y: 722, w: 340, h: 112 },
          },
        ],
      },
      {
        screenId: '27-qr-scanner',
        titleFr: '8.2 — Utiliser le Scanner QR du téléphone (Consulter ou Vendre)',
        titleEn: '8.2 — Using the Phone QR Scanner (View or Sell)',
        titleEs: '8.2 — Usar el Escáner QR del teléfono (Consultar o Vender)',
        titleAr: '8.2 — استخدام ماسح QR بالكاميرا (للعرض أو البيع المباشر)',
        subtitleFr: 'Ouvrez « Scanner QR » depuis l’accueil et pointez la caméra.',
        subtitleEn: 'Open "QR Scanner" from Home and point your phone camera at the sticker.',
        subtitleEs: 'Abra «Escáner QR» desde el inicio y apunte con la cámara.',
        subtitleAr: 'افتح «مسح QR» من الشاشة الرئيسية ووجّه كاميرا الهاتف نحو الملصق.',
        quickAction: 'open-qr-scanner',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir le mode avant ou après scan',
            titleEn: 'Choose mode before or after scanning',
            titleEs: 'Elegir el modo antes o después de escanear',
            titleAr: 'اختيار وضع المسح (عرض أو بيع)',
            textFr:
              'Mode 1 : consulter uniquement la fiche ; Mode 2 : produit vendu (retire du stock et prépare le BL).',
            textEn:
              'Mode 1: view product details only; Mode 2: mark sold (deducts stock and issues a BL).',
            textEs:
              'Modo 1: solo consultar la ficha; Modo 2: producto vendido (descuenta stock y prepara el BL).',
            textAr:
              'الخيار 1: عرض معلومات القطعة فقط؛ الخيار 2: بيع المنتج وخصمه من المخزون تلقائياً.',
            rect: { x: 24, y: 185, w: 342, h: 120 },
          },
          {
            num: 2,
            titleFr: 'Cadre de visée caméra & Saisie manuelle',
            titleEn: 'Camera viewfinder & Manual input',
            titleEs: 'Visor de cámara e Introducción manual',
            titleAr: 'إطار الكاميرا أو الإدخال اليدوي',
            textFr:
              'Visez le QR Code dans le cadre ou saisissez le code manuellement en bas si la lumière est faible.',
            textEn:
              'Aim at the QR Code inside the frame or type the code manually below in low light.',
            textEs:
              'Apunte al código QR dentro del recuadro o escriba el código manualmente abajo si hay poca luz.',
            textAr: 'ضع رمز QR داخل الإطار أو اكتب رمز المنتج يدوياً أسفل الشاشة.',
            rect: { x: 24, y: 315, w: 342, h: 445 },
          },
        ],
      },
      {
        screenId: '28-digital-client',
        titleFr: '8.3 — Ce que voit le client (Interface Client via QR)',
        titleEn: '8.3 — What Customers See (Public QR Showcase)',
        titleEs: '8.3 — Qué ve el cliente (Interfaz Cliente vía QR)',
        titleAr: '8.3 — ما يراه الزبون عند مسح الرمز (واجهة العميل)',
        subtitleFr:
          'Lorsque le client scanne le code avec son téléphone, cette vitrine sécurisée s’ouvre.',
        subtitleEn: 'When a customer scans the sticker with their phone, this secure showcase opens.',
        subtitleEs: 'Cuando el cliente escanea el código con su teléfono, se abre este escaparate seguro.',
        subtitleAr: 'عندما يمسح الزبون الرمز بهاتفه تفتح هذه الصفحة الواضحة والآمنة.',
        steps: [
          {
            num: 1,
            titleFr: 'Photos/Vidéos haute qualité & Prix public',
            titleEn: 'High-res Photos/Videos & Public price',
            titleEs: 'Fotos/Vídeos en alta calidad y Precio público',
            titleAr: 'معرض الصور والفيديو والسعر',
            textFr:
              'Le client parcourt les photos, voit les dimensions, la description et le prix (jamais votre prix d’achat).',
            textEn:
              'Customers browse photos, dimensions, description, and public price (your cost is never shown).',
            textEs:
              'El cliente ve las fotos, dimensiones, descripción y el precio público (nunca su precio de compra).',
            textAr:
              'يشاهد الزبون الصور والمقاسات والوصف وسعر البيع فقط (دون إظهار سعر الشراء السري).',
            rect: { x: 24, y: 175, w: 342, h: 420 },
          },
          {
            num: 2,
            titleFr: 'Bouton WhatsApp direct boutique',
            titleEn: 'Direct store WhatsApp button',
            titleEs: 'Botón directo de WhatsApp de la tienda',
            titleAr: 'زر التواصل المباشر عبر واتساب',
            textFr:
              'En un clic, le client vous écrit sur WhatsApp avec la référence exacte de l’article.',
            textEn: 'With one tap, the customer messages you on WhatsApp with the exact item reference.',
            textEs: 'Con un clic, el cliente le escribe por WhatsApp con la referencia exacta del artículo.',
            textAr: 'بضغطة واحدة يتواصل معك الزبون عبر واتساب ومعه رمز القطعة جاهزاً.',
            rect: { x: 24, y: 615, w: 342, h: 190 },
          },
        ],
      },
      {
        screenId: '29-digital-management',
        titleFr: '8.4 — Interface Gestion privée (sur votre téléphone)',
        titleEn: '8.4 — Private Management View (On Your Phone)',
        titleEs: '8.4 — Interfaz Gestión privada (en su teléfono)',
        titleAr: '8.4 — واجهة الإدارة الخاصة (لصاحب المتجر فقط)',
        subtitleFr: 'Visible uniquement lorsque vous êtes connecté à votre boutique.',
        subtitleEn: 'Visible only when signed in to your store account.',
        subtitleEs: 'Visible únicamente cuando ha iniciado sesión en su tienda.',
        subtitleAr: 'تظهر لك فقط عند تسجيل الدخول وتكشف البيانات المالية والمخزون.',
        steps: [
          {
            num: 1,
            titleFr: 'Basculer entre Vue Client et Vue Gestion',
            titleEn: 'Switch between Customer View & Management View',
            titleEs: 'Cambiar entre Vista Cliente y Vista Gestión',
            titleAr: 'التبديل بين واجهة العميل وواجهة الإدارة',
            textFr: 'Touchez l’onglet « Interface Gestion » pour voir vos données confidentielles.',
            textEn: 'Tap the "Management View" tab to inspect confidential business data.',
            textEs: 'Toque la pestaña «Interfaz Gestión» para ver sus datos confidenciales.',
            textAr: 'اضغط على تبويب «واجهة الإدارة» للاطلاع على التكلفة والمورد والمخزون.',
            rect: { x: 24, y: 145, w: 342, h: 56 },
          },
          {
            num: 2,
            titleFr: 'Prix d’achat, Marge, Stock & Ventes liées',
            titleEn: 'Cost price, Profit, Stock & Linked sales',
            titleEs: 'Precio de compra, Margen, Stock y Ventas vinculadas',
            titleAr: 'سعر الشراء، المورد، المخزون وسجل المبيعات',
            textFr: 'Consultez prix de revient, fournisseur, mouvements et historique BL.',
            textEn: 'Check cost basis, supplier, stock movements, and linked BL sales history.',
            textEs: 'Consulte precio de coste, proveedor, movimientos e historial de albaranes BL.',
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
    navLabelEn: 'Customers & Sales',
    navLabelEs: 'Clientes y Ventas',
    navLabelAr: 'العملاء والمبيعات',
    titleFr: 'Clients & Ventes',
    titleEn: 'Customers & Sales',
    titleEs: 'Clientes y Ventas',
    titleAr: 'العملاء والمبيعات',
    introFr:
      'Enregistrez vos clients particuliers, collectionneurs ou revendeurs : suivez leur historique d’achats, contactez-les sur WhatsApp, conservez une galerie photo dédiée et exportez en Excel.',
    introEn:
      'Register private customers, collectors, or dealers: track purchase history and balances, reach them on WhatsApp, keep a dedicated photo gallery, and export to Excel.',
    introEs:
      'Registre a sus clientes particulares, coleccionistas o revendedores: siga su historial de compras, contáctelos por WhatsApp, guarde una galería de fotos y exporte a Excel.',
    introAr:
      'سجّل ملفات عملائك (تاجر، هاوٍ، عميل دائم) وتابع مشترياتهم وديونهم، وتواصل معهم عبر واتساب، واحفظ صوراً وفيديوهات خاصة في معرض كل عميل وصدّر اللائحة إلى Excel.',
    highlightsFr: [
      'Ajout rapide & recherche instantanée par nom/tél',
      'Bouton WhatsApp direct & réseaux sociaux du client',
      'Historique des achats, crédit & galerie photos/vidéos',
    ],
    highlightsEn: [
      'Quick creation & instant search by name or phone',
      'Direct WhatsApp button & customer social links',
      'Purchase history, credit balance & photo/video gallery',
    ],
    highlightsEs: [
      'Alta rápida y búsqueda instantánea por nombre o teléfono',
      'Botón directo de WhatsApp y redes sociales del cliente',
      'Historial de compras, crédito y galería de fotos/vídeos',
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
        titleEn: '9.1 — Customer Directory, Filters & Mobile Actions',
        titleEs: '9.1 — Directorio de Clientes, Filtros y Acciones móviles',
        titleAr: '9.1 — دليل العملاء، الفلاتر والإجراءات',
        subtitleFr: 'Retrouvez rapidement un client par son nom, code ou téléphone.',
        subtitleEn: 'Quickly find any customer by name, code, or phone number.',
        subtitleEs: 'Encuentre rápidamente a un cliente por nombre, código o teléfono.',
        subtitleAr: 'ابحث عن أي عميل بالاسم أو الرمز أو الهاتف وصنّفه حسب الفئة.',
        steps: [
          {
            num: 1,
            titleFr: 'Statistiques & Recherche Client',
            titleEn: 'Stats & Customer Search',
            titleEs: 'Estadísticas y Búsqueda de Cliente',
            titleAr: 'الإحصائيات وشريط البحث عن العملاء',
            textFr: 'Consultez le total clients/chiffre d’affaires et recherchez par nom, code ou tél.',
            textEn: 'View total customers/revenue and search by name, code (CL0003), or phone.',
            textEs: 'Consulte el total de clientes/facturación y busque por nombre, código (CL0003) o teléfono.',
            textAr: 'راجع عدد العملاء وإجمالي المبيعات وابحث بالاسم أو الرمز (CL0003) أو الهاتف.',
            rect: { x: 16, y: 155, w: 358, h: 355 },
          },
          {
            num: 2,
            titleFr: 'Filtrer par catégorie & Bilan des achats',
            titleEn: 'Filter by category & Purchase Summary',
            titleEs: 'Filtrar por categoría y Balance de compras',
            titleAr: 'الفلترة حسب الفئة وتقرير المشتريات',
            textFr: 'Filtrez Vendeur, Amateur ou Régulier et ouvrez le Bilan ou Export Excel.',
            textEn: 'Filter Dealer, Collector, or Regular and open the Summary or Excel Export.',
            textEs: 'Filtre por Vendedor, Coleccionista o Habitual y abra el Balance o la Exportación Excel.',
            textAr: 'صفّ حسب بائع/هاوٍ/دائم وافتح التقرير التفصيلي أو التصدير إلى Excel.',
            rect: { x: 16, y: 525, w: 358, h: 175 },
          },
          {
            num: 3,
            titleFr: 'Exporter Excel & + Nouveau client',
            titleEn: 'Export Excel & + New customer',
            titleEs: 'Exportar Excel y + Nuevo cliente',
            titleAr: 'تصدير Excel وإضافة + عميل جديد',
            textFr: 'Touchez « + Nouveau client » en bas pour créer une fiche complète.',
            textEn: 'Tap "+ New customer" at the bottom to create a complete customer profile.',
            textEs: 'Toque «+ Nuevo cliente» abajo para crear una ficha completa.',
            textAr: 'اضغط «+ عميل جديد» في الشريط السفلي لإنشاء بطاقة عميل جديدة.',
            rect: { x: 16, y: 780, w: 358, h: 55 },
          },
        ],
      },
      {
        screenId: '31-customer-detail',
        titleFr: '9.2 — Fiche Client : Coordonnées, Ventes, Galerie & Modification',
        titleEn: '9.2 — Customer Profile: Contact, Sales, Gallery & Edit',
        titleEs: '9.2 — Ficha Cliente: Datos, Ventas, Galería y Edición',
        titleAr: '9.2 — ملف العميل: البيانات، المبيعات، المعرض والتعديل',
        subtitleFr: 'Touchez une fiche client pour voir son dossier complet.',
        subtitleEn: 'Tap any customer card to inspect their full profile, sales, and gallery.',
        subtitleEs: 'Toque cualquier ficha de cliente para ver su historial completo.',
        subtitleAr: 'اضغط على أي عميل لعرض ملفه وتعديل بياناته أو تسجيل مبيعات له.',
        steps: [
          {
            num: 1,
            titleFr: 'Coordonnées, WhatsApp & Réseaux',
            titleEn: 'Contact details, WhatsApp & Social links',
            titleEs: 'Datos de contacto, WhatsApp y Redes',
            titleAr: 'معلومات التواصل وواتساب والشبكات',
            textFr: 'Touchez le numéro pour lancer WhatsApp, modifiez la fiche ou supprimez.',
            textEn: 'Tap the phone number to message on WhatsApp, edit profile details, or delete.',
            textEs: 'Toque el número para abrir WhatsApp, edite la ficha o elimínela.',
            textAr: 'اضغط على الهاتف لفتح واتساب أو عدّل البيانات أو احذف الملف.',
            rect: { x: 24, y: 145, w: 342, h: 255 },
          },
          {
            num: 2,
            titleFr: 'Historique achats, Crédit & Galerie client',
            titleEn: 'Purchase history, Credit & Customer gallery',
            titleEs: 'Historial de compras, Crédito y Galería del cliente',
            titleAr: 'سجل المشتريات، الرصيد الآجل ومعرض العميل',
            textFr: 'Ajoutez une vente, gérez les acomptes ou importez photos/vidéos dans sa galerie.',
            textEn: 'Record a sale, manage installment payments, or upload photos/videos to their gallery.',
            textEs: 'Registre una venta, gestione los pagos a plazos o suba fotos/vídeos a su galería.',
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
    navLabelEn: 'Suppliers',
    navLabelEs: 'Proveedores',
    navLabelAr: 'الموردون والحرفيون',
    titleFr: 'Fournisseurs & Artisans',
    titleEn: 'Suppliers & Artisans',
    titleEs: 'Proveedores y Artesanos',
    titleAr: 'الموردون والحرفيون',
    introFr:
      'Centralisez vos maâlems, artisans et grossistes : conservez leurs coordonnées, suivez vos achats et pièces fournies, gérez les acomptes et stockez leurs photos d’atelier.',
    introEn:
      'Centralize your craftsmen, artisans, and wholesalers: save their contact info, track supply purchases and items, manage installments, and store workshop photos.',
    introEs:
      'Centralice a sus maestros artesanos y mayoristas: guarde sus datos, haga seguimiento de compras y piezas suministradas, gestione pagos y archive fotos de taller.',
    introAr:
      'أدر حسابات الحرفيين والموردين: احفظ أرقامهم وعناوينهم، تابع فواتير الشراء والقطع المستلمة، وسجّل الأقساط أو التوريدات مع معرض صور لكل مورد.',
    highlightsFr: [
      'Catégories : Artisan, Grossiste, Collectionneur',
      'Suivi des achats, règlements et solde fournisseur',
      'Galerie photos/vidéos & export Excel dédié',
    ],
    highlightsEn: [
      'Categories: Artisan, Wholesaler, Collector',
      'Track supply orders, payments, and supplier balance',
      'Photo/video workshop gallery & Excel export',
    ],
    highlightsEs: [
      'Categorías: Artesano, Mayorista, Coleccionista',
      'Seguimiento de compras, pagos y saldo del proveedor',
      'Galería de fotos/vídeos y exportación Excel dedicada',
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
        titleEn: '10.1 — Supplier List & Add Supplier',
        titleEs: '10.1 — Lista de Proveedores y Nuevo proveedor',
        titleAr: '10.1 — قائمة الموردين وإضافة مورد جديد',
        subtitleFr: 'Retrouvez et classez tous vos partenaires d’approvisionnement.',
        subtitleEn: 'Search and organize all your sourcing partners and artisans.',
        subtitleEs: 'Encuentre y clasifique a todos sus proveedores y artesanos.',
        subtitleAr: 'ابحث عن الموردين بالاسم أو الهاتف وأضف موردين جدد من الشريط السفلي.',
        steps: [
          {
            num: 1,
            titleFr: 'Statistiques, Recherche & Catégories',
            titleEn: 'Stats, Search & Categories',
            titleEs: 'Estadísticas, Búsqueda y Categorías',
            titleAr: 'الإحصائيات والبحث والفلاتر',
            textFr: 'Filtrez par Artisan / Grossiste / Collectionneur ou recherchez par téléphone.',
            textEn: 'Filter by Artisan / Wholesaler / Collector or search by name or phone.',
            textEs: 'Filtre por Artesano / Mayorista / Coleccionista o busque por teléfono.',
            textAr: 'صفّ حسب الفئة (حرفي، جملة...) أو ابحث بالاسم أو الهاتف.',
            rect: { x: 16, y: 155, w: 358, h: 430 },
          },
          {
            num: 2,
            titleFr: 'Ajouter un fournisseur & Export Excel',
            titleEn: 'Add supplier & Excel Export',
            titleEs: 'Añadir proveedor y Exportar Excel',
            titleAr: 'إضافة مورد جديد وتصدير Excel',
            textFr: 'Touchez « + Nouveau fournisseur » en bas à droite pour enregistrer un contact.',
            textEn: 'Tap "+ New supplier" at the bottom right to register a new artisan or supplier.',
            textEs: 'Toque «+ Nuevo proveedor» abajo a la derecha para registrar un contacto.',
            textAr: 'اضغط «+ مورد جديد» بالأسفل لإضافة حرفي أو مورد جديد.',
            rect: { x: 16, y: 780, w: 358, h: 55 },
          },
        ],
      },
      {
        screenId: '33-supplier-detail',
        titleFr: '10.2 — Fiche Fournisseur, Achats & Galerie',
        titleEn: '10.2 — Supplier Profile, Purchases & Gallery',
        titleEs: '10.2 — Ficha Proveedor, Compras y Galería',
        titleAr: '10.2 — ملف المورد، المشتريات ومعرض الأعمال',
        subtitleFr: 'Suivez chaque commande et pièce achetée auprès du fournisseur.',
        subtitleEn: 'Track every supply order and piece sourced from each supplier.',
        subtitleEs: 'Siga cada pedido y pieza adquirida al proveedor.',
        subtitleAr: 'تابع المشتريات والأقساط والصور المرتبطة بكل مورد.',
        steps: [
          {
            num: 1,
            titleFr: 'Fiche d’identité & WhatsApp direct',
            titleEn: 'Supplier profile & Direct WhatsApp',
            titleEs: 'Ficha de datos y WhatsApp directo',
            titleAr: 'بيانات المورد والاتصال عبر واتساب',
            textFr: 'Contactez le fournisseur sur WhatsApp, modifiez ou exportez sa fiche.',
            textEn: 'Contact the supplier on WhatsApp, edit details, or export their profile.',
            textEs: 'Contacte al proveedor por WhatsApp, edite o exporte su ficha.',
            textAr: 'تواصل مباشرة مع المورد عبر واتساب أو عدّل بياناته.',
            rect: { x: 24, y: 145, w: 342, h: 255 },
          },
          {
            num: 2,
            titleFr: 'Historique achats & Galerie d’atelier',
            titleEn: 'Supply history & Workshop gallery',
            titleEs: 'Historial de compras y Galería de taller',
            titleAr: 'سجل التوريدات ومعرض صور المورد',
            textFr: 'Ajoutez un achat, suivez les paiements ou archivez des photos de ses créations.',
            textEn: 'Log a purchase order, track payments, or archive photos of their work.',
            textEs: 'Registre una compra, siga los pagos o archive fotos de sus creaciones.',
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
    navLabelEn: 'Reports & Calculator',
    navLabelEs: 'Informes y Calculadora',
    navLabelAr: 'التقارير والآلة الحاسبة',
    titleFr: 'Centre d’Impression (11 Rapports) & Calculatrice',
    titleEn: 'Print Center (11 Reports) & Calculator',
    titleEs: 'Centro de Impresión (11 Informes) y Calculadora',
    titleAr: 'مركز التقارير والطباعة (11 تقريراً) والآلة الحاسبة',
    introFr:
      'Générez et imprimez 11 documents professionnels prêts pour le papier ou le PDF, et utilisez la calculatrice de caisse avec conversion directe des devises.',
    introEn:
      'Generate and print 11 professional documents ready for paper or PDF, and use the shop calculator with live currency conversion.',
    introEs:
      'Genere e imprima 11 documentos profesionales listos para papel o PDF y utilice la calculadora de caja con conversión directa de divisas.',
    introAr:
      'أنشئ واطبع 11 تقريراً رسمياً للورق أو PDF، واستعمل الآلة الحاسبة السريعة لحساب الخصومات وتحويل العملات مباشرة داخل المحل.',
    highlightsFr: [
      '11 modèles : BL, Inventaire, Clients, Fournisseurs, Catalogue, Caisse, EXP',
      'Filtres avancés par période, entrepôt et catégorie',
      'Calculatrice boutique avec remises % et conversion MAD/EUR/USD',
    ],
    highlightsEn: [
      '11 templates: BL, Inventory, Customers, Suppliers, Catalog, Cash, Shipments',
      'Advanced filters by date range, warehouse, and category',
      'Shop calculator with % discounts and live MAD/EUR/USD conversion',
    ],
    highlightsEs: [
      '11 plantillas: BL, Inventario, Clientes, Proveedores, Catálogo, Caja, Envíos',
      'Filtros avanzados por periodo, almacén y categoría',
      'Calculadora de tienda con descuentos % y conversión MAD/EUR/USD',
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
        titleEn: '11.1 — Print Center & 11 Official Reports',
        titleEs: '11.1 — Centro de Impresión y 11 Informes oficiales',
        titleAr: '11.1 — مركز التقارير والطباعة (11 نموذجاً)',
        subtitleFr: 'Sélectionnez le document voulu puis filtrez et imprimez.',
        subtitleEn: 'Pick the document template you need, apply filters, and print.',
        subtitleEs: 'Seleccione el documento deseado, filtre e imprima.',
        subtitleAr: 'اختر التقرير المطلوب من القائمة ثم حدد الفلاتر واضغط طباعة.',
        quickAction: 'open-reports',
        steps: [
          {
            num: 1,
            titleFr: 'Choisir parmi les 11 types de rapports',
            titleEn: 'Choose from 11 report types',
            titleEs: 'Elegir entre los 11 tipos de informes',
            titleAr: 'اختيار واحد من 11 تقريراً احترافياً',
            textFr:
              '1. BL individuel, 2. BL agrégés, 3. État d’inventaire, 4. Clients, 5. Fournisseurs, 6. Ventes, 7. Catalogue, 8. Fiche produit, 9. Entrepôts, 10. Recette caisse, 11. Expéditions.',
            textEn:
              '1. Single BL, 2. Combined BLs, 3. Inventory status, 4. Customers, 5. Suppliers, 6. Sales, 7. Catalog, 8. Product sheet, 9. Warehouses, 10. Cash receipts, 11. Shipments.',
            textEs:
              '1. BL individual, 2. BL agrupados, 3. Estado de inventario, 4. Clientes, 5. Proveedores, 6. Ventas, 7. Catálogo, 8. Ficha producto, 9. Almacenes, 10. Ingresos caja, 11. Envíos.',
            textAr:
              '1. BL فردي، 2. BL مجمّعة، 3. جرد المخزون، 4. العملاء، 5. الموردين، 6. المبيعات، 7. الكتالوج، 8. منتج فردي، 9. المستودعات، 10. الصندوق، 11. الإرساليات.',
            rect: { x: 20, y: 175, w: 350, h: 610 },
          },
          {
            num: 2,
            titleFr: 'Affiner avec les Filtres avancés & Imprimer',
            titleEn: 'Refine with Advanced Filters & Print',
            titleEs: 'Ajustar con Filtros avanzados e Imprimir',
            titleAr: 'التصفية المتقدمة والطباعة أو التنزيل',
            textFr:
              'Filtrez par entrepôt, catégorie ou période (du... au...), puis faites défiler tout en bas pour « Imprimer ».',
            textEn:
              'Filter by warehouse, category, or date range (from... to...), then scroll to the bottom for "Print".',
            textEs:
              'Filtre por almacén, categoría o periodo (del... al...) y baje hasta el final para pulsar «Imprimir».',
            textAr:
              'صفّ حسب المستودع أو الفئة أو التاريخ ثم مرّر للأسفل للطباعة أو الحفظ PDF.',
            rect: { x: 20, y: 795, w: 350, h: 42 },
          },
        ],
      },
      {
        screenId: '35-calculator',
        titleFr: '11.2 — Calculatrice rapide & Conversion devises',
        titleEn: '11.2 — Quick Calculator & Currency Converter',
        titleEs: '11.2 — Calculadora rápida y Conversión de divisas',
        titleAr: '11.2 — الآلة الحاسبة وتحويل العملات الفوري',
        subtitleFr: 'Calculez vos remises et voyez immédiatement l’équivalent en EUR / USD.',
        subtitleEn: 'Calculate discounts and immediately see equivalents in EUR / USD.',
        subtitleEs: 'Calcule descuentos y vea al instante el equivalente en EUR / USD.',
        subtitleAr: 'احسب الأسعار والخصومات وشاهد التحويل الفوري بين MAD و EUR و USD.',
        quickAction: 'open-calculator',
        steps: [
          {
            num: 1,
            titleFr: 'Écran de calcul & Conversion directe',
            titleEn: 'Calculation screen & Live conversion',
            titleEs: 'Pantalla de cálculo y Conversión en directo',
            titleAr: 'شاشة الحساب والتحويل المباشر للعملات',
            textFr: 'Affiche le montant calculé et son équivalence instantanée en MAD / EUR / USD.',
            textEn: 'Shows the calculated amount alongside instant MAD / EUR / USD equivalents.',
            textEs: 'Muestra el importe calculado y su equivalencia instantánea en MAD / EUR / USD.',
            textAr: 'تعرض النتيجة الحالية مع التحويل التلقائي للعملات الأخرى ومفتاح نسخ النتيجة.',
            rect: { x: 24, y: 195, w: 342, h: 175 },
          },
          {
            num: 2,
            titleFr: 'Pavé tactile & Bouton remise (%)',
            titleEn: 'Touch keypad & Discount (%) button',
            titleEs: 'Teclado táctil y Botón de descuento (%)',
            titleAr: 'لوحة المفاتيح وحساب نسبة الخصم (%)',
            textFr: 'Effectuez des calculs ou remises (ex. 1000 − 15%) et consultez l’historique.',
            textEn: 'Perform arithmetic or % discounts (e.g. 1000 − 15%) and view calculation history.',
            textEs: 'Realice cálculos o descuentos (ej. 1000 − 15%) y consulte el historial.',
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
    questionEn: 'Why won’t the QR link open on my customer’s phone?',
    questionEs: '¿Por qué no se abre el enlace QR en el teléfono del cliente?',
    questionAr: 'لماذا لا يفتح رابط QR عند الزبون في هاتفه وما هي شروط نجاحه؟',
    answerFr:
      'Pour qu’un client en boutique ou en 4G/5G voie la fiche photo du produit en scannant le QR, l’adresse enregistrée dans les paramètres ne doit jamais être « localhost ».',
    answerEn:
      'For customers in-store or on 4G/5G to open the product showcase when scanning the QR sticker, the URL saved in Settings must be a real public address—never "localhost".',
    answerEs:
      'Para que un cliente en tienda o con 4G/5G vea la ficha fotográfica del producto al escanear el QR, la dirección guardada en Ajustes nunca debe ser «localhost».',
    answerAr:
      'لكي تفتح صفحة المنتج والصور عند الزبون بمجرد مسح رمز QR بهاتفه، يجب أن يكون الرابط المدمج في الرمز رابطاً عاماً حقيقياً وليس عنواناً محلياً (localhost).',
    bulletsFr: [
      'Ouvrez Paramètres → Boutique et remplissez « URL publique de l’application » avec votre adresse Web publique (HTTPS).',
      'Si vous travaillez sans Internet en Wi-Fi local, le client doit être connecté au même Wi-Fi que votre ordinateur.',
      'Pour un accès public en 4G/5G, publiez l’application en ligne et activez la synchronisation Cloud avant d’imprimer vos étiquettes.',
    ],
    bulletsEn: [
      'Open Settings → Store and fill in "Public application URL" with your public HTTPS web address.',
      'If working offline on local shop Wi-Fi only, the customer must connect to the same Wi-Fi as your PC.',
      'For 4G/5G public access anywhere, publish the app online and enable Cloud sync before printing stickers.',
    ],
    bulletsEs: [
      'Abra Ajustes → Tienda y rellene «URL pública de la aplicación» con su dirección web pública (HTTPS).',
      'Si trabaja sin Internet solo en Wi-Fi local, el cliente debe estar conectado a la misma red Wi-Fi que su ordenador.',
      'Para acceso público en 4G/5G, publique la aplicación en línea y active la sincronización en la nube antes de imprimir etiquetas.',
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
    questionEn: 'How do I photograph an item or pick a photo from my phone?',
    questionEs: '¿Cómo fotografiar un artículo o elegir una imagen desde mi teléfono?',
    questionAr: 'كيف أضيف منتجاً جديداً وألتقط له صوراً بالكاميرا أو أختارها من الهاتف؟',
    answerFr:
      'Dans « Nouvel article », vous pouvez prendre plusieurs photos/vidéos avec la caméra du téléphone ou importer depuis votre galerie.',
    answerEn:
      'In "New Item", you can capture multiple photos/videos directly with your phone camera or import existing files from your gallery.',
    answerEs:
      'En «Nuevo artículo», puede tomar varias fotos o vídeos directamente con la cámara del teléfono o importarlos desde la galería.',
    answerAr:
      'من قسم «إضافة منتج»، يمكنك التقاط صور أو فيديو مباشرة بكاميرا الهاتف أو اختيار ملفات جاهزة من المعرض مع تعيين صورة رئيسية.',
    bulletsFr: [
      'Appuyez sur la tuile « Nouvel article » depuis l’accueil.',
      'Touchez le bouton vert « Caméra (Photo / Vidéo) » ou « Importer (Photo / Vidéo) ».',
      'Tapez le nom (*), la catégorie, l’entrepôt et le prix de vente puis touchez « Enregistrer ».',
    ],
    bulletsEn: [
      'Tap the "New Item" tile from the Home screen.',
      'Tap the green "Camera (Photo / Video)" button or "Import (Photo / Video)".',
      'Enter the item name (*), category, warehouse, and selling price, then tap "Save".',
    ],
    bulletsEs: [
      'Pulse el mosaico «Nuevo artículo» desde el inicio.',
      'Toque el botón verde «Cámara (Foto / Vídeo)» o «Importar (Foto / Vídeo)».',
      'Escriba el nombre (*), categoría, almacén y precio de venta y toque «Guardar».',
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
    questionEn: 'How do I activate the application after the free trial ends?',
    questionEs: '¿Cómo activar la aplicación cuando finalice la prueba gratuita?',
    questionAr: 'ماذا أفعل عند انتهاء الفترة التجريبية المجانية وكيف أُفعّل التطبيق؟',
    answerFr:
      'À la fin des jours d’essai gratuit, aucun article ni aucune vente n’est perdu : il suffit de copier votre ID Installation et d’entrer votre clé d’activation.',
    answerEn:
      'When your free trial expires, no items or sales are lost: simply copy your Installation ID and paste your activation key.',
    answerEs:
      'Al terminar los días de prueba gratuita, no se pierde ningún artículo ni venta: basta con copiar su ID de Instalación e introducir su clave de activación.',
    answerAr:
      'عند انتهاء أيام التجربة المجانية تبقى جميع بياناتك محفوظة بالكامل؛ ما عليك سوى إرسال معرف التثبيت للموزع ولصق مفتاح التفعيل.',
    bulletsFr: [
      'Touchez l’icône Horloge en haut de l’écran (ou ouvrez Paramètres → Licence).',
      'Copiez votre « ID Installation » et envoyez-le à votre éditeur (bouton WhatsApp inclus).',
      'Collez le code reçu (LIC1...) et appuyez sur « Activer l’accès complet ».',
    ],
    bulletsEn: [
      'Tap the Clock icon in the top bar (or open Settings → License).',
      'Copy your "Installation ID" and send it to your publisher (WhatsApp button included).',
      'Paste the received key (LIC1...) and tap "Activate full access".',
    ],
    bulletsEs: [
      'Toque el icono del Reloj en la parte superior (o abra Ajustes → Licencia).',
      'Copie su «ID de Instalación» y envíelo al editor (botón de WhatsApp incluido).',
      'Pegue el código recibido (LIC1...) y pulse «Activar acceso completo».',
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
    questionEn: 'Forgot Administrator password: how do I recover access?',
    questionEs: 'Contraseña de Administrador olvidada: ¿cómo recuperar el acceso?',
    questionAr: 'نسيت كلمة مرور المسؤول، كيف أسترجع الدخول بأمان؟',
    answerFr:
      'Sur l’écran de connexion Admin, cliquez sur « Mot de passe oublié ? » pour réinitialiser via votre question secrète, clé de secours ou clé éditeur.',
    answerEn:
      'On the Admin sign-in screen, tap "Forgot password?" to reset access using your security question, rescue key, or publisher unlock token.',
    answerEs:
      'En la pantalla de acceso Administrador, pulse «¿Contraseña olvidada?» para restablecerla mediante su pregunta secreta, clave de rescate o clave del editor.',
    answerAr:
      'من شاشة تسجيل الدخول، اضغط «نسيت كلمة المرور؟» واختر سؤال الأمان أو مفتاح الطوارئ أو رمز الاسترجاع الموقّع من الناشر.',
    bulletsFr: [
      'Choisissez l’onglet « Administrateur » puis touchez « Mot de passe oublié ? ».',
      'Sélectionnez Question secrète, Clé secours ou Clé Éditeur selon ce que vous avez configuré.',
      'Saisissez votre nouveau mot de passe deux fois puis validez.',
    ],
    bulletsEn: [
      'Select the "Administrator" tab and tap "Forgot password?".',
      'Choose Security Question, Rescue Key, or Publisher Key depending on your setup.',
      'Enter your new password twice and confirm.',
    ],
    bulletsEs: [
      'Elija la pestaña «Administrador» y toque «¿Contraseña olvidada?».',
      'Seleccione Pregunta secreta, Clave de rescate o Clave del editor según su configuración.',
      'Introduzca su nueva contraseña dos veces y confirme.',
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
    questionEn: 'How do I sync data between my PC and multiple phones?',
    questionEs: '¿Cómo sincronizar mis datos entre mi PC y varios teléfonos?',
    questionAr: 'كيف أزامن نفس المخزون والمبيعات بين الحاسوب وهواتف البائعين؟',
    answerFr:
      'Utilisez le Centre de Synchronisation (icône flèches en haut) avec le mode Cloud GitHub chiffré, Wi-Fi Boutique ou transfert ZIP sans perte.',
    answerEn:
      'Use the Sync Center (circular arrows icon at top) with encrypted GitHub Cloud sync, Shop Wi-Fi, or lossless ZIP merge.',
    answerEs:
      'Utilice el Centro de Sincronización (icono de flechas arriba) con el modo Nube GitHub cifrada, Wi-Fi de Tienda o transferencia ZIP sin pérdida.',
    answerAr:
      'استعمل «مركز المزامنة» في أعلى الشاشة لربط الحاسوب بالهواتف عبر السحابة المشفرة مجاناً (تعمل حتى بالإنترنت عن بُعد) أو شبكة Wi-Fi المحلية.',
    bulletsFr: [
      'Configurez une seule fois le Cloud GitHub chiffré sur votre PC principal.',
      'Sur chaque téléphone, ouvrez Sync et appuyez sur « Scanner un QR de jumelage ».',
      'Chaque nouvelle vente ou nouveau produit est fusionné sans jamais écraser les autres appareils.',
    ],
    bulletsEn: [
      'Configure encrypted GitHub Cloud sync once on your main PC.',
      'On each phone, open Sync and tap "Scan Pairing QR".',
      'Every new sale or item merges cleanly without overwriting changes from other devices.',
    ],
    bulletsEs: [
      'Configure una sola vez la Nube GitHub cifrada en su PC principal.',
      'En cada teléfono, abra Sync y pulse «Escanear QR de emparejamiento».',
      'Cada nueva venta o producto se fusiona limpiamente sin sobrescribir cambios de otros dispositivos.',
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
    questionEn: 'How do I ring up a POS sale and print the Delivery Note (BL)?',
    questionEs: '¿Cómo registrar una venta en Caja (POS) e imprimir el Albarán (BL)?',
    questionAr: 'كيف أسجل عملية بيع في الصندوق (POS) وأصدر بيان التسليم (BL)؟',
    answerFr:
      'Ouvrez la tuile « Caisse (POS) », cherchez ou scannez les articles, réglez les éventuelles remises puis choisissez le mode de règlement.',
    answerEn:
      'Open "Cash Register (POS)", search or scan items, adjust prices or discounts if needed, and choose the payment method.',
    answerEs:
      'Abra el mosaico «Caja (POS)», busque o escanee artículos, ajuste precios o descuentos y elija el método de pago.',
    answerAr:
      'افتح «الصندوق (POS)»، ابحث عن القطع أو امسح رمز QR، عدّل السعر عند الحاجة ثم اختر وسيلة الدفع (نقدي، بطاقة أو مختلط).',
    bulletsFr: [
      'Ajoutez un ou plusieurs articles au panier BL.',
      'Cliquez sur « Valider + Imprimer Ticket + Ouvrir Tiroir ».',
      'Choisissez Espèces, Carte, Virement ou Paiement combiné puis confirmez : le stock se met à jour automatiquement.',
    ],
    bulletsEn: [
      'Add one or more items to the BL cart.',
      'Tap "Confirm + Print Receipt + Open Drawer".',
      'Pick Cash, Card, Transfer, or Split payment and confirm: inventory updates automatically.',
    ],
    bulletsEs: [
      'Añada uno o varios artículos al carrito BL.',
      'Pulse «Validar + Imprimir Ticket + Abrir Cajón».',
      'Elija Efectivo, Tarjeta, Transferencia o Pago combinado y confirme: el stock se actualiza automáticamente.',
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
    questionEn: 'How do I transfer stock between warehouses or ship via carrier (CTM/Amana)?',
    questionEs: '¿Cómo transferir un producto entre dos almacenes o enviarlo por CTM/Amana?',
    questionAr: 'كيف أنقل قطعة بين مستودعين أو أرسلها مع شركة نقل (CTM / أمانة)؟',
    answerFr:
      'Pour déplacer du stock entre vos magasins, créez un Bon de Sortie (BS) depuis l’Inventaire ; pour livrer un client à distance, utilisez la tuile Expéditions.',
    answerEn:
      'To move stock between your own locations, create an Exit Slip (BS) from Inventory; to dispatch an order to a customer, use the Shipments tile.',
    answerEs:
      'Para mover stock entre sus tiendas o depósitos, cree un Vale de Salida (BS) desde el Inventario; para enviar un pedido a un cliente a distancia, use el mosaico Envíos.',
    answerAr:
      'لنقل البضاعة بين مستودعاتك استعمل «وصل الإخراج (BS)» من شاشة المخزون، ولإرسال طرد لزبون عبر النقل استعمل قسم «الإرساليات».',
    bulletsFr: [
      'Inventaire → Bon de Sortie (BS) pour déplacer des quantités d’un entrepôt à un autre.',
      'Expéditions (ou bouton Expédier sur un BL) pour enregistrer transporteur, ville et code tracking.',
    ],
    bulletsEn: [
      'Inventory → Exit Slip (BS) to transfer quantities from one warehouse to another.',
      'Shipments (or the Ship button on any BL) to record carrier, destination city, and tracking number.',
    ],
    bulletsEs: [
      'Inventario → Vale de Salida (BS) para transferir cantidades de un almacén a otro.',
      'Envíos (o el botón Enviar en cualquier BL) para registrar transportista, ciudad y número de seguimiento.',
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
    questionEn: 'Where can I print an inventory sheet, cash report, or PDF catalog?',
    questionEs: '¿Dónde imprimir el estado de inventario, balance de caja o catálogo PDF?',
    questionAr: 'أين يمكنني طباعة جرد المخزون أو تقارير المبيعات والعملاء؟',
    answerFr:
      'La tuile « Rapports & Impression » rassemble les 11 modèles officiels avec filtres par date, entrepôt et catégorie.',
    answerEn:
      'The "Reports & Print" tile brings together all 11 official templates with filters by date, warehouse, and category.',
    answerEs:
      'El mosaico «Informes e Impresión» reúne las 11 plantillas oficiales con filtros por fecha, almacén y categoría.',
    answerAr:
      'قسم «التقارير والطباعة» يجمع 11 تقريراً جاهزاً (بيانات التسليم، الجرد، العملاء، الموردين، المبيعات، الكتالوج، الصندوق والإرساليات) مع فلاتر البحث.',
    bulletsFr: [
      'Touchez « Rapports & Impression » depuis l’accueil.',
      'Sélectionnez l’un des 11 rapports, appliquez vos filtres et cliquez sur Imprimer tout en bas.',
    ],
    bulletsEn: [
      'Tap "Reports & Print" from the Home screen.',
      'Choose one of the 11 report types, apply filters, and tap Print at the bottom.',
    ],
    bulletsEs: [
      'Toque «Informes e Impresión» desde el inicio.',
      'Seleccione uno de los 11 informes, aplique sus filtros y pulse Imprimir al final.',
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
