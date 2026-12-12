import type { Language, Product, ProductHistoryEvent, Warehouse } from '../types';

export interface BilingualTextPayload {
  name?: string;
  nameFr?: string;
  nameEn?: string;
  nameEs?: string;
  nameAr?: string;
  description?: string;
  descriptionFr?: string;
  descriptionEn?: string;
  descriptionEs?: string;
  descriptionAr?: string;
  category?: string;
  categoryFr?: string;
  categoryEn?: string;
  categoryEs?: string;
  categoryAr?: string;
  color?: string;
  colorFr?: string;
  colorEn?: string;
  colorEs?: string;
  colorAr?: string;
}

export function containsArabicScript(text: string): boolean {
  return /[\u0600-\u06FF]/.test(String(text || ''));
}

function capitalizeLatin(text: string): string {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Curated [frLower, enDisplay, esDisplay, arDisplay] exact entries for seeded items, categories, colors & locations
const EXACT_QUADRUPLES: Array<[string, string, string, string]> = [
  // Seeded product names
  [
    'lanterne fassi en cuivre ciselé',
    'Chiselled Copper Fassi Lantern',
    'Farol Fassi de cobre cincelado',
    'فانوس فاسي من النحاس المنقوش',
  ],
  [
    'coffre berbère en bois de cèdre sculpté',
    'Carved Cedarwood Berber Chest',
    'Arcón bereber de madera de cedro tallada',
    'صندوق أمازيغي من خشب الأرز المنحوت',
  ],
  [
    'plat ancien en céramique de fès',
    'Antique Fez Ceramic Platter',
    'Fuente antigua de cerámica de Fez',
    'طبق أثري من خزف فاس التقليدي',
  ],
  [
    'service à thé royal en argent ciselé',
    'Chiselled Silver Royal Tea Service',
    'Juego de té real en plata cincelada',
    'طقم شاي ملكي من الفضة المنقوشة',
  ],
  // Seeded product descriptions
  [
    "lanterne octogonale ancienne en laiton et cuivre ajouré à motifs géométriques traditionnels de fès, patine authentique d'époque.",
    'Antique octagonal brass and pierced copper lantern with traditional Fez geometric motifs and authentic period patina.',
    'Farol octogonal antiguo de latón y cobre calado con motivos geométricos tradicionales de Fez y pátina auténtica de época.',
    'فانوس مثمن أثري من النحاس الأصفر والأحمر المخرم بزخارف هندسية فاسية تقليدية مع بريق عتيق أصيل.',
  ],
  [
    'coffre de mariage ancien du moyen-atlas en bois de cèdre massif sculpté à la main, ferrures et moraillon en laiton oxydé.',
    'Antique Middle Atlas bridal chest in hand-carved solid cedarwood with aged brass hardware and clasp.',
    'Arcón nupcial antiguo del Atlas Medio en madera maciza de cedro tallada a mano con herrajes y cierre de latón envejecido.',
    'صندوق عروس أثري من الأطلس المتوسط مصنوع من خشب الأرز الصلب المنحوت يدوياً مع زخارف وأقفال نحاسية عتيقة.',
  ],
  [
    'grand plat décoratif ancien de fès émaillé vert émeraude et bleu de cobalt, motif floral étoilé peint à la main.',
    'Large antique Fez decorative ceramic platter glazed in emerald green and cobalt blue with hand-painted floral star motif.',
    'Gran fuente decorativa antigua de Fez esmaltada en verde esmeralda y azul cobalto con motivo floral estrellado pintado a mano.',
    'طبق خزفي فاسي كبير للزينة مطلي باللون الأخضر الزمردي والأزرق الكوبالت، بزخارف نجمية وزهرية مرسومة يدوياً.',
  ],
  [
    "théière ancienne gravée à la main sur plateau circulaire ciselé en maillechort argenté, accompagnée de son sucrier d'époque.",
    'Hand-engraved antique teapot on a chiselled circular silvered nickel-silver tray, complete with its matching period sugar bowl.',
    'Tetera antigua grabada a mano sobre bandeja circular cincelada de alpaca plateada, acompañada de su azucarero de época.',
    'براد شاي أثري منقوش يدوياً على صينية دائرية فضية مزخرفة، مرفق بسكرية أثرية متناسقة.',
  ],
  // Seeded suppliers & warehouses
  ['atelier dinanderie fès', 'Fez Coppersmith Workshop', 'Taller de calderería de Fez', 'ورشة النحاس التقليدي فاس'],
  ['artisanat moyen-atlas', 'Middle Atlas Craftsmanship', 'Artesanía del Atlas Medio', 'صناعة تقليدية الأطلس المتوسط'],
  ['poterie traditionnelle fès', 'Traditional Fez Pottery', 'Alfarería tradicional de Fez', 'فخار فاس التقليدي'],
  ['orfèvrerie bab guissa', 'Bab Guissa Silversmiths', 'Orfebrería Bab Guissa', 'صياغة باب الكيسة'],
  ['magasin principal', 'Main Store', 'Tienda Principal', 'المتجر الرئيسي'],
  ['dépôt principal', 'Main Warehouse', 'Almacén Principal', 'المستودع الرئيسي'],
  ['fès', 'Fez', 'Fez', 'فاس'],
  ['fes', 'Fez', 'Fez', 'فاس'],
  ['marrakech', 'Marrakech', 'Marrakech', 'مراكش'],
  ['rabat', 'Rabat', 'Rabat', 'الرباط'],
  ['casablanca', 'Casablanca', 'Casablanca', 'الدار البيضاء'],
  ['tanger', 'Tangier', 'Tánger', 'طنجة'],
  ['meknès', 'Meknes', 'Mequinez', 'مكناس'],
  ['essaouira', 'Essaouira', 'Esauira', 'الصويرة'],
  ['agadir', 'Agadir', 'Agadir', 'أكادير'],
  // Categories
  ['luminaire', 'Lighting', 'Iluminación', 'إنارة'],
  ['luminaires', 'Lighting', 'Iluminación', 'إنارة'],
  ['mobilier', 'Furniture', 'Mobiliario', 'أثاث'],
  ['meuble', 'Furniture', 'Muebles', 'أثاث'],
  ['meubles', 'Furniture', 'Muebles', 'أثاث'],
  ['céramique', 'Ceramics', 'Cerámica', 'خزف'],
  ['poterie', 'Pottery', 'Alfarería', 'فخار'],
  ['argenterie', 'Silverware', 'Platería', 'فضيات'],
  ['service à thé', 'Tea Service', 'Juegos de té', 'أطقم الشاي'],
  ['tapis', 'Rugs', 'Alfombras', 'زرابي'],
  ['bijoux', 'Jewelry', 'Joyería', 'مجوهرات'],
  ['cuivre', 'Copperware', 'Cobre', 'نحاسيات'],
  ['dinanderie', 'Brass & Copperware', 'Latón y cobre', 'نحاسيات تقليدية'],
  ['bois', 'Woodwork', 'Madera', 'خشبيات'],
  ['décoration', 'Decor', 'Decoración', 'ديكور'],
  ['textile', 'Textiles', 'Textiles', 'منسوجات'],
  ['verrerie', 'Glassware', 'Cristalería', 'زجاجيات'],
  ['artisanat', 'Handicraft', 'Artesanía', 'صناعة تقليدية'],
  ['antiquité', 'Antiques', 'Antigüedades', 'تحف أثرية'],
  ['antiquités', 'Antiques', 'Antigüedades', 'تحف أثرية'],
  ['divers', 'Miscellaneous', 'Varios', 'متنوعات'],
  // Colors
  ['blanc', 'White', 'Blanco', 'أبيض'],
  ['blanche', 'White', 'Blanca', 'بيضاء'],
  ['noir', 'Black', 'Negro', 'أسود'],
  ['noire', 'Black', 'Negra', 'سوداء'],
  ['bleu', 'Blue', 'Azul', 'أزرق'],
  ['bleue', 'Blue', 'Azul', 'زرقاء'],
  ['bleu de fès', 'Fez Blue', 'Azul de Fez', 'أزرق فاسي'],
  ['bleu cobalt', 'Cobalt Blue', 'Azul cobalto', 'أزرق كوبالت'],
  ['vert', 'Green', 'Verde', 'أخضر'],
  ['verte', 'Green', 'Verde', 'خضراء'],
  ['vert émeraude', 'Emerald Green', 'Verde esmeralda', 'أخضر زمردي'],
  ['vert émeraude & bleu', 'Emerald Green & Blue', 'Verde esmeralda y azul', 'أخضر زمردي وأزرق'],
  ['rouge', 'Red', 'Rojo', 'أحمر'],
  ['doré', 'Gold', 'Dorado', 'ذهبي'],
  ['dorée', 'Gold', 'Dorada', 'ذهبية'],
  ['or', 'Gold', 'Oro', 'ذهبي'],
  ['argenté', 'Silver', 'Plateado', 'فضي'],
  ['argentée', 'Silver', 'Plateada', 'فضية'],
  ['argent', 'Silver', 'Plata', 'فضي'],
  ['cuivré', 'Copper', 'Cobrizo', 'نحاسي'],
  ['bronze', 'Bronze', 'Bronce', 'برونزي'],
  ['laiton', 'Brass', 'Latón', 'نحاس أصفر'],
  ['marron', 'Brown', 'Marrón', 'بني'],
  ['bois naturel', 'Natural Wood', 'Madera natural', 'بني خشبي طبيعي'],
  ['beige', 'Beige', 'Beige', 'بيج'],
  ['jaune', 'Yellow', 'Amarillo', 'أصفر'],
  ['orange', 'Orange', 'Naranja', 'برتقالي'],
  ['gris', 'Gray', 'Gris', 'رمادي'],
  ['turquoise', 'Turquoise', 'Turquesa', 'فيروزي'],
  ['bordeaux', 'Burgundy', 'Burdeos', 'عنابي'],
  ['ivoire', 'Ivory', 'Marfil', 'عاجي'],
  ['multicolore', 'Multicolor', 'Multicolor', 'متعدد الألوان'],
];

const EXACT_FR_TO_AR: Record<string, string> = {};
const EXACT_FR_TO_EN: Record<string, string> = {};
const EXACT_FR_TO_ES: Record<string, string> = {};
const EXACT_EN_TO_AR: Record<string, string> = {};
const EXACT_EN_TO_FR: Record<string, string> = {};
const EXACT_EN_TO_ES: Record<string, string> = {};
const EXACT_ES_TO_AR: Record<string, string> = {};
const EXACT_ES_TO_FR: Record<string, string> = {};
const EXACT_ES_TO_EN: Record<string, string> = {};
const EXACT_AR_TO_FR: Record<string, string> = {};
const EXACT_AR_TO_EN: Record<string, string> = {};
const EXACT_AR_TO_ES: Record<string, string> = {};

for (const [fr, en, es, ar] of EXACT_QUADRUPLES) {
  const frKey = fr.trim().toLowerCase();
  const enKey = en.trim().toLowerCase();
  const esKey = es.trim().toLowerCase();
  const arKey = ar.trim();
  if (!EXACT_FR_TO_AR[frKey]) EXACT_FR_TO_AR[frKey] = arKey;
  if (!EXACT_FR_TO_EN[frKey]) EXACT_FR_TO_EN[frKey] = en;
  if (!EXACT_FR_TO_ES[frKey]) EXACT_FR_TO_ES[frKey] = es;
  if (!EXACT_EN_TO_AR[enKey]) EXACT_EN_TO_AR[enKey] = arKey;
  if (!EXACT_EN_TO_FR[enKey]) EXACT_EN_TO_FR[enKey] = capitalizeLatin(fr);
  if (!EXACT_EN_TO_ES[enKey]) EXACT_EN_TO_ES[enKey] = es;
  if (!EXACT_ES_TO_AR[esKey]) EXACT_ES_TO_AR[esKey] = arKey;
  if (!EXACT_ES_TO_FR[esKey]) EXACT_ES_TO_FR[esKey] = capitalizeLatin(fr);
  if (!EXACT_ES_TO_EN[esKey]) EXACT_ES_TO_EN[esKey] = en;
  if (!EXACT_AR_TO_FR[arKey]) EXACT_AR_TO_FR[arKey] = capitalizeLatin(fr);
  if (!EXACT_AR_TO_EN[arKey]) EXACT_AR_TO_EN[arKey] = en;
  if (!EXACT_AR_TO_ES[arKey]) EXACT_AR_TO_ES[arKey] = es;
}

const RAW_PHRASES_FR_EN_ES_AR: Array<[string, string, string, string]> = [
  ['service à thé royal', 'royal tea service', 'juego de té real', 'طقم شاي ملكي'],
  ['service à thé', 'tea service', 'juego de té', 'طقم شاي'],
  ['en bois de cèdre sculpté', 'in carved cedarwood', 'en madera de cedro tallada', 'من خشب الأرز المنحوت'],
  ['bois de cèdre massif', 'solid cedarwood', 'madera maciza de cedro', 'خشب الأرز الصلب'],
  ['bois de cèdre', 'cedarwood', 'madera de cedro', 'خشب الأرز'],
  ['en cuivre ciselé', 'in chiselled copper', 'en cobre cincelado', 'من النحاس المنقوش'],
  ['en argent ciselé', 'in chiselled silver', 'en plata cincelada', 'من الفضة المنقوشة'],
  ['en céramique de fès', 'in Fez ceramic', 'en cerámica de Fez', 'من خزف فاس'],
  ['peint à la main', 'hand-painted', 'pintado a mano', 'مرسوم يدوياً'],
  ['peinte à la main', 'hand-painted', 'pintada a mano', 'مرسومة يدوياً'],
  ['sculpté à la main', 'hand-carved', 'tallado a mano', 'منحوت يدوياً'],
  ['sculptée à la main', 'hand-carved', 'tallada a mano', 'منحوتة يدوياً'],
  ['gravé à la main', 'hand-engraved', 'grabado a mano', 'منقوش يدوياً'],
  ['gravée à la main', 'hand-engraved', 'grabada a mano', 'منقوشة يدوياً'],
  ['fait main', 'handmade', 'hecho a mano', 'صناعة يدوية'],
  ['faite main', 'handmade', 'hecha a mano', 'صناعة يدوية'],
  ['du moyen-atlas', 'from Middle Atlas', 'del Atlas Medio', 'من الأطلس المتوسط'],
  ['moyen-atlas', 'Middle Atlas', 'Atlas Medio', 'الأطلس المتوسط'],
  ['motifs géométriques', 'geometric motifs', 'motivos geométricos', 'زخارف هندسية'],
  ['motif floral', 'floral motif', 'motivo floral', 'زخارف نباتية'],
  ['vert émeraude', 'emerald green', 'verde esmeralda', 'أخضر زمردي'],
  ['bleu de cobalt', 'cobalt blue', 'azul cobalto', 'أزرق كوبالت'],
  ['bleu cobalt', 'cobalt blue', 'azul cobalto', 'أزرق كوبالت'],
  ['patine authentique', 'authentic patina', 'pátina auténtica', 'بريق عتيق أصيل'],
  ['coffre de mariage', 'bridal chest', 'arcón nupcial', 'صندوق زواج تقليدي'],
  ['plateau circulaire', 'circular tray', 'bandeja circular', 'صينية دائرية'],
  ['magasin principal', 'Main Store', 'Tienda Principal', 'المتجر الرئيسي'],
  ['dépôt principal', 'Main Warehouse', 'Almacén Principal', 'المستودع الرئيسي'],
  ['lanterne fassi', 'Fassi lantern', 'farol fassi', 'فانوس فاسي'],
  ['lanterne', 'lantern', 'farol', 'فانوس'],
  ['lustre', 'chandelier', 'lámpara de araña', 'ثريا'],
  ['suspension', 'pendant lamp', 'lámpara colgante', 'مصباح معلق'],
  ['applique', 'wall sconce', 'aplique de pared', 'مصباح جداري'],
  ['bougeoir', 'candlestick', 'candelabro', 'شمعدان'],
  ['chandelier', 'candelabra', 'candelabro', 'شمعدان'],
  ['coffre berbère', 'Berber chest', 'arcón bereber', 'صندوق أمازيغي'],
  ['coffre', 'chest', 'arcón', 'صندوق'],
  ['commode', 'chest of drawers', 'cómoda', 'خزانة أدراج'],
  ['armoire', 'cabinet', 'armario', 'خزانة'],
  ['table basse', 'coffee table', 'mesa baja', 'طاولة منخفضة'],
  ['table', 'table', 'mesa', 'طاولة'],
  ['chaise', 'chair', 'silla', 'كرسي'],
  ['miroir', 'mirror', 'espejo', 'مرآة'],
  ['cadre', 'frame', 'marco', 'إطار'],
  ['plat décoratif', 'decorative platter', 'fuente decorativa', 'طبق للزينة'],
  ['plat ancien', 'antique platter', 'fuente antigua', 'طبق أثري'],
  ['plat', 'platter', 'fuente', 'طبق'],
  ['assiette', 'plate', 'plato', 'صحن'],
  ['bol', 'bowl', 'cuenco', 'زبدية'],
  ['vase', 'vase', 'jarrón', 'مزهرية'],
  ['jarre', 'jar', 'tinaja', 'جرة'],
  ['pot', 'pot', 'vasija', 'إناء'],
  ['théière', 'teapot', 'tetera', 'براد شاي'],
  ['sucrier', 'sugar bowl', 'azucarero', 'سكرية'],
  ['plateau', 'tray', 'bandeja', 'صينية'],
  ['aiguière', 'ewer', 'aguamanil', 'إبريق'],
  ['encensoir', 'incense burner', 'incensario', 'مبخرة'],
  ['tapis berbère', 'Berber rug', 'alfombra bereber', 'زربية أمازيغية'],
  ['tapis', 'rug', 'alfombra', 'زربية'],
  ['kilim', 'kilim', 'kilim', 'كليم'],
  ['coussin', 'cushion', 'cojín', 'وسادة'],
  ['tenture', 'wall hanging', 'tapiz', 'ستارة تقليدية'],
  ['collier', 'necklace', 'collar', 'عقد'],
  ['bracelet', 'bracelet', 'pulsera', 'سوار'],
  ['bague', 'ring', 'anillo', 'خاتم'],
  ['fibule', 'Berber fibula', 'fíbula bereber', 'بروش أمازيغي'],
  ['poignard', 'dagger', 'daga', 'خنجر'],
  ['sabre', 'sabre', 'sable', 'سيف'],
  ['horloge', 'wall clock', 'reloj de pared', 'ساعة حائطية'],
  ['lampe', 'lamp', 'lámpara', 'مصباح'],
  ['statuette', 'statuette', 'estatuilla', 'تمثال صغير'],
  ['sculpture', 'sculpture', 'escultura', 'منحوتة'],
  ['tableau', 'painting', 'cuadro', 'لوحة'],
  ['en cuivre', 'in copper', 'de cobre', 'من النحاس'],
  ['en laiton', 'in brass', 'de latón', 'من النحاس الأصفر'],
  ['en argent', 'in silver', 'de plata', 'من الفضة'],
  ['en bronze', 'in bronze', 'de bronce', 'من البرونز'],
  ['en bois', 'in wood', 'de madera', 'من الخشب'],
  ['en céramique', 'in ceramic', 'de cerámica', 'من الخزف'],
  ['en verre', 'in glass', 'de vidrio', 'من الزجاج'],
  ['en laine', 'in wool', 'de lana', 'من الصوف'],
  ['en cuir', 'in leather', 'de cuero', 'من الجلد'],
  ['en fer forgé', 'in wrought iron', 'de hierro forjado', 'من الحديد المطاوع'],
  ['cuivre', 'copper', 'cobre', 'نحاس'],
  ['laiton', 'brass', 'latón', 'نحاس أصفر'],
  ['argent', 'silver', 'plata', 'فضة'],
  ['bronze', 'bronze', 'bronce', 'برونز'],
  ['bois', 'wood', 'madera', 'خشب'],
  ['cèdre', 'cedar', 'cedro', 'أرز'],
  ['céramique', 'ceramic', 'cerámica', 'خزف'],
  ['poterie', 'pottery', 'alfarería', 'فخار'],
  ['marbre', 'marble', 'mármol', 'رخام'],
  ['pierre', 'stone', 'piedra', 'حجر'],
  ['laine', 'wool', 'lana', 'صوف'],
  ['soie', 'silk', 'seda', 'حرير'],
  ['cuir', 'leather', 'cuero', 'جلد'],
  ['ciselé', 'chiselled', 'cincelado', 'منقوش'],
  ['ciselée', 'chiselled', 'cincelada', 'منقوشة'],
  ['sculpté', 'carved', 'tallado', 'منحوت'],
  ['sculptée', 'carved', 'tallada', 'منحوتة'],
  ['gravé', 'engraved', 'grabado', 'محفور'],
  ['gravée', 'engraved', 'grabada', 'محفورة'],
  ['ajouré', 'pierced', 'calado', 'مخرم'],
  ['ajourée', 'pierced', 'calada', 'مخرمة'],
  ['émaillé', 'enamelled', 'esmaltado', 'مطلي بالمينا'],
  ['émaillée', 'enamelled', 'esmaltada', 'مطلية بالمينا'],
  ['ancien', 'antique', 'antiguo', 'أثري'],
  ['ancienne', 'antique', 'antigua', 'أثرية'],
  ['antique', 'antique', 'antiguo', 'عتيق'],
  ['traditionnel', 'traditional', 'tradicional', 'تقليدي'],
  ['traditionnelle', 'traditional', 'tradicional', 'تقليدية'],
  ['authentique', 'authentic', 'auténtico', 'أصيل'],
  ['berbère', 'Berber', 'bereber', 'أمازيغي'],
  ['marocain', 'Moroccan', 'marroquí', 'مغربي'],
  ['marocaine', 'Moroccan', 'marroquí', 'مغربية'],
  ['fassi', 'Fassi', 'fassi', 'فاسي'],
  ['royal', 'royal', 'real', 'ملكي'],
  ['royale', 'royal', 'real', 'ملكية'],
  ['grand', 'large', 'grande', 'كبير'],
  ['grande', 'large', 'grande', 'كبيرة'],
  ['petit', 'small', 'pequeño', 'صغير'],
  ['petite', 'small', 'pequeña', 'صغيرة'],
  ['octogonal', 'octagonal', 'octogonal', 'مثمن'],
  ['octogonale', 'octagonal', 'octogonal', 'مثمنة'],
  ['circulaire', 'circular', 'circular', 'دائري'],
  ['rectangulaire', 'rectangular', 'rectangular', 'مستطيل'],
  ['décoratif', 'decorative', 'decorativo', 'تزييني'],
  ['décorative', 'decorative', 'decorativa', 'تزيينية'],
  ['de fès', 'from Fez', 'de Fez', 'من فاس'],
  ['de marrakech', 'from Marrakech', 'de Marrakech', 'من مراكش'],
  ['de rabat', 'from Rabat', 'de Rabat', 'من الرباط'],
  ['fès', 'Fez', 'Fez', 'فاس'],
  ['marrakech', 'Marrakech', 'Marrakech', 'مراكش'],
  ['rabat', 'Rabat', 'Rabat', 'الرباط'],
  ['blanc', 'white', 'blanco', 'أبيض'],
  ['blanche', 'white', 'blanca', 'بيضاء'],
  ['noir', 'black', 'negro', 'أسود'],
  ['noire', 'black', 'negra', 'سوداء'],
  ['bleu', 'blue', 'azul', 'أزرق'],
  ['bleue', 'blue', 'azul', 'زرقاء'],
  ['vert', 'green', 'verde', 'أخضر'],
  ['verte', 'green', 'verde', 'خضراء'],
  ['rouge', 'red', 'rojo', 'أحمر'],
  ['doré', 'gold', 'dorado', 'ذهبي'],
  ['dorée', 'gold', 'dorada', 'ذهبية'],
  ['argenté', 'silver', 'plateado', 'فضي'],
  ['argentée', 'silver', 'plateada', 'فضية'],
  ['marron', 'brown', 'marrón', 'بني'],
  ['beige', 'beige', 'beige', 'بيج'],
  ['jaune', 'yellow', 'amarillo', 'أصفر'],
  ['gris', 'gray', 'gris', 'رمادي'],
  ['turquoise', 'turquoise', 'turquesa', 'فيروزي'],
  ['avec', 'with', 'con', 'مع'],
  ['et', 'and', 'y', 'و'],
  ['pour', 'for', 'para', 'لـ'],
];

const PHRASE_GLOSSARY_FR_AR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([fr, , , ar]): [string, string] => [fr, ar])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_FR_EN: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([fr, en]): [string, string] => [fr, en])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_FR_ES: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([fr, , es]): [string, string] => [fr, es])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_EN_AR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([, en, , ar]): [string, string] => [en, ar])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_ES_AR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([, , es, ar]): [string, string] => [es, ar])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_AR_FR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([fr, , , ar]): [string, string] => [ar, fr])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_AR_EN: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([, en, , ar]): [string, string] => [ar, en])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_AR_ES: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([, , es, ar]): [string, string] => [ar, es])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_EN_FR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([fr, en]): [string, string] => [en, fr])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_ES_FR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([fr, , es]): [string, string] => [es, fr])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_ES_EN: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([, en, es]): [string, string] => [es, en])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_EN_ES: Array<[string, string]> = [...RAW_PHRASES_FR_EN_ES_AR]
  .map(([, en, es]): [string, string] => [en, es])
  .sort((a, b) => b[0].length - a[0].length);

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function replaceLatinTokens(text: string, pairs: Array<[string, string]>): string {
  let result = text;
  for (const [src, dst] of pairs) {
    const re = new RegExp(`(?<![A-Za-zÀ-ÿ0-9])${escapeRegExp(src)}(?![A-Za-zÀ-ÿ0-9])`, 'gi');
    result = result.replace(re, dst);
  }
  return result.replace(/\s{2,}/g, ' ').trim();
}

export function translateTextAuto(rawText: string, targetLang: Language): string {
  const text = String(rawText || '').trim();
  if (!text) return '';

  const isInputAr = containsArabicScript(text);
  const lower = text.toLowerCase();

  if (targetLang === 'ar') {
    if (isInputAr) return text;
    if (EXACT_FR_TO_AR[lower]) return EXACT_FR_TO_AR[lower];
    if (EXACT_EN_TO_AR[lower]) return EXACT_EN_TO_AR[lower];
    if (EXACT_ES_TO_AR[lower]) return EXACT_ES_TO_AR[lower];
    let result = replaceLatinTokens(text, PHRASE_GLOSSARY_FR_AR);
    if (!containsArabicScript(result)) {
      result = replaceLatinTokens(text, PHRASE_GLOSSARY_EN_AR);
    } else {
      result = replaceLatinTokens(result, PHRASE_GLOSSARY_EN_AR);
    }
    if (!containsArabicScript(result)) {
      result = replaceLatinTokens(text, PHRASE_GLOSSARY_ES_AR);
    } else {
      result = replaceLatinTokens(result, PHRASE_GLOSSARY_ES_AR);
    }
    result = result
      .replace(
        /(?:^|\s)(?:en|de|du|des|la|le|les|à|au|aux|d'|l'|in|of|from|and|with|for|el|los|las|del|y|con|para)\s+(?=[\u0600-\u06FF])/gi,
        ' '
      )
      .replace(/\s{2,}/g, ' ')
      .trim();
    return result;
  }

  if (targetLang === 'en') {
    if (isInputAr) {
      if (EXACT_AR_TO_EN[text]) return EXACT_AR_TO_EN[text];
      let result = text;
      for (const [ar, en] of PHRASE_GLOSSARY_AR_EN) {
        if (result.includes(ar)) {
          result = result.split(ar).join(` ${en} `);
        }
      }
      return capitalizeLatin(result.replace(/\s{2,}/g, ' ').trim());
    }
    if (EXACT_EN_TO_FR[lower] || EXACT_EN_TO_AR[lower]) {
      return EXACT_AR_TO_EN[EXACT_EN_TO_AR[lower]] || text;
    }
    if (EXACT_FR_TO_EN[lower]) return EXACT_FR_TO_EN[lower];
    if (EXACT_ES_TO_EN[lower]) return EXACT_ES_TO_EN[lower];
    const replacedFr = replaceLatinTokens(text, PHRASE_GLOSSARY_FR_EN);
    const replaced = replacedFr === text ? replaceLatinTokens(text, PHRASE_GLOSSARY_ES_EN) : replacedFr;
    return capitalizeLatin(replaced);
  }

  if (targetLang === 'es') {
    if (isInputAr) {
      if (EXACT_AR_TO_ES[text]) return EXACT_AR_TO_ES[text];
      let result = text;
      for (const [ar, es] of PHRASE_GLOSSARY_AR_ES) {
        if (result.includes(ar)) {
          result = result.split(ar).join(` ${es} `);
        }
      }
      return capitalizeLatin(result.replace(/\s{2,}/g, ' ').trim());
    }
    if (EXACT_ES_TO_FR[lower] || EXACT_ES_TO_AR[lower]) {
      return EXACT_AR_TO_ES[EXACT_ES_TO_AR[lower]] || text;
    }
    if (EXACT_FR_TO_ES[lower]) return EXACT_FR_TO_ES[lower];
    if (EXACT_EN_TO_ES[lower]) return EXACT_EN_TO_ES[lower];
    const replacedFr = replaceLatinTokens(text, PHRASE_GLOSSARY_FR_ES);
    const replaced = replacedFr === text ? replaceLatinTokens(text, PHRASE_GLOSSARY_EN_ES) : replacedFr;
    return capitalizeLatin(replaced);
  }

  // targetLang === 'fr'
  if (isInputAr) {
    if (EXACT_AR_TO_FR[text]) return EXACT_AR_TO_FR[text];
    let result = text;
    for (const [ar, fr] of PHRASE_GLOSSARY_AR_FR) {
      if (result.includes(ar)) {
        result = result.split(ar).join(` ${fr} `);
      }
    }
    return capitalizeLatin(result.replace(/\s{2,}/g, ' ').trim());
  }

  if (EXACT_FR_TO_AR[lower] || EXACT_FR_TO_EN[lower] || EXACT_FR_TO_ES[lower]) return text;
  if (EXACT_EN_TO_FR[lower]) return EXACT_EN_TO_FR[lower];
  if (EXACT_ES_TO_FR[lower]) return EXACT_ES_TO_FR[lower];
  const replacedEn = replaceLatinTokens(text, PHRASE_GLOSSARY_EN_FR);
  if (replacedEn !== text) return capitalizeLatin(replacedEn);
  const replacedEs = replaceLatinTokens(text, PHRASE_GLOSSARY_ES_FR);
  if (replacedEs !== text) return capitalizeLatin(replacedEs);
  return text;
}

export function populateBilingualProductFields<T extends BilingualTextPayload>(
  payload: T,
  sourceLang: Language = 'fr'
): T & Required<BilingualTextPayload> {
  const rawName = (payload.name || '').trim();
  const rawDesc = (payload.description || '').trim();
  const rawCat = (payload.category || '').trim();
  const rawColor = (payload.color || '').trim();

  const nameIsAr = rawName ? containsArabicScript(rawName) : sourceLang === 'ar';
  const descIsAr = rawDesc ? containsArabicScript(rawDesc) : sourceLang === 'ar';
  const catIsAr = rawCat ? containsArabicScript(rawCat) : sourceLang === 'ar';
  const colorIsAr = rawColor ? containsArabicScript(rawColor) : sourceLang === 'ar';

  const nameFr =
    (payload.nameFr || '').trim() ||
    (!nameIsAr && sourceLang === 'fr' ? rawName : translateTextAuto(rawName, 'fr'));
  const nameEn =
    (payload.nameEn || '').trim() ||
    (!nameIsAr && sourceLang === 'en'
      ? rawName
      : translateTextAuto(nameFr || rawName, 'en'));
  const nameEs =
    (payload.nameEs || '').trim() ||
    (!nameIsAr && sourceLang === 'es'
      ? rawName
      : translateTextAuto(nameFr || rawName, 'es'));
  const nameAr =
    (payload.nameAr || '').trim() ||
    (nameIsAr ? rawName : translateTextAuto(nameFr || rawName, 'ar'));

  const descriptionFr =
    (payload.descriptionFr || '').trim() ||
    (!descIsAr && sourceLang === 'fr' ? rawDesc : translateTextAuto(rawDesc, 'fr'));
  const descriptionEn =
    (payload.descriptionEn || '').trim() ||
    (!descIsAr && sourceLang === 'en'
      ? rawDesc
      : translateTextAuto(descriptionFr || rawDesc, 'en'));
  const descriptionEs =
    (payload.descriptionEs || '').trim() ||
    (!descIsAr && sourceLang === 'es'
      ? rawDesc
      : translateTextAuto(descriptionFr || rawDesc, 'es'));
  const descriptionAr =
    (payload.descriptionAr || '').trim() ||
    (descIsAr ? rawDesc : translateTextAuto(descriptionFr || rawDesc, 'ar'));

  const categoryFr =
    (payload.categoryFr || '').trim() ||
    (!catIsAr && sourceLang === 'fr' ? rawCat : translateTextAuto(rawCat, 'fr'));
  const categoryEn =
    (payload.categoryEn || '').trim() ||
    (!catIsAr && sourceLang === 'en'
      ? rawCat
      : translateTextAuto(categoryFr || rawCat, 'en'));
  const categoryEs =
    (payload.categoryEs || '').trim() ||
    (!catIsAr && sourceLang === 'es'
      ? rawCat
      : translateTextAuto(categoryFr || rawCat, 'es'));
  const categoryAr =
    (payload.categoryAr || '').trim() ||
    (catIsAr ? rawCat : translateTextAuto(categoryFr || rawCat, 'ar'));

  const colorFr =
    (payload.colorFr || '').trim() ||
    (!colorIsAr && sourceLang === 'fr' ? rawColor : translateTextAuto(rawColor, 'fr'));
  const colorEn =
    (payload.colorEn || '').trim() ||
    (!colorIsAr && sourceLang === 'en'
      ? rawColor
      : translateTextAuto(colorFr || rawColor, 'en'));
  const colorEs =
    (payload.colorEs || '').trim() ||
    (!colorIsAr && sourceLang === 'es'
      ? rawColor
      : translateTextAuto(colorFr || rawColor, 'es'));
  const colorAr =
    (payload.colorAr || '').trim() ||
    (colorIsAr ? rawColor : translateTextAuto(colorFr || rawColor, 'ar'));

  return {
    ...payload,
    name: rawName || nameFr || nameEn || nameEs || nameAr,
    nameFr,
    nameEn,
    nameEs,
    nameAr,
    description: rawDesc || descriptionFr || descriptionEn || descriptionEs || descriptionAr,
    descriptionFr,
    descriptionEn,
    descriptionEs,
    descriptionAr,
    category: rawCat || categoryFr || categoryEn || categoryEs || categoryAr,
    categoryFr,
    categoryEn,
    categoryEs,
    categoryAr,
    color: rawColor || colorFr || colorEn || colorEs || colorAr,
    colorFr,
    colorEn,
    colorEs,
    colorAr,
  };
}

export function getLocalizedProductText(
  product: Pick<
    Product,
    | 'name'
    | 'nameFr'
    | 'nameEn'
    | 'nameEs'
    | 'nameAr'
    | 'description'
    | 'descriptionFr'
    | 'descriptionEn'
    | 'descriptionEs'
    | 'descriptionAr'
    | 'category'
    | 'categoryFr'
    | 'categoryEn'
    | 'categoryEs'
    | 'categoryAr'
    | 'color'
    | 'colorFr'
    | 'colorEn'
    | 'colorEs'
    | 'colorAr'
    | 'warehouseName'
    | 'supplier'
  >,
  lang: Language
): {
  name: string;
  description: string;
  category: string;
  color: string;
  warehouseName: string;
  supplier: string;
} {
  if (lang === 'ar') {
    const name =
      (product.nameAr || '').trim() ||
      translateTextAuto(product.nameFr || product.nameEn || product.nameEs || product.name, 'ar');
    const description =
      (product.descriptionAr || '').trim() ||
      translateTextAuto(
        product.descriptionFr || product.descriptionEn || product.descriptionEs || product.description,
        'ar'
      );
    const category =
      (product.categoryAr || '').trim() ||
      translateTextAuto(
        product.categoryFr || product.categoryEn || product.categoryEs || product.category || '',
        'ar'
      );
    const color =
      (product.colorAr || '').trim() ||
      translateTextAuto(
        product.colorFr || product.colorEn || product.colorEs || product.color || '',
        'ar'
      );
    const warehouseName = translateTextAuto(product.warehouseName || '', 'ar');
    const supplier = translateTextAuto(product.supplier || '', 'ar');
    return { name, description, category, color, warehouseName, supplier };
  }

  if (lang === 'en') {
    const name =
      (product.nameEn || '').trim() ||
      translateTextAuto(product.nameFr || product.nameEs || product.nameAr || product.name, 'en');
    const description =
      (product.descriptionEn || '').trim() ||
      translateTextAuto(
        product.descriptionFr || product.descriptionEs || product.descriptionAr || product.description,
        'en'
      );
    const category =
      (product.categoryEn || '').trim() ||
      translateTextAuto(
        product.categoryFr || product.categoryEs || product.categoryAr || product.category || '',
        'en'
      );
    const color =
      (product.colorEn || '').trim() ||
      translateTextAuto(
        product.colorFr || product.colorEs || product.colorAr || product.color || '',
        'en'
      );
    const warehouseName = translateTextAuto(product.warehouseName || '', 'en');
    const supplier = translateTextAuto(product.supplier || '', 'en');
    return { name, description, category, color, warehouseName, supplier };
  }

  if (lang === 'es') {
    const name =
      (product.nameEs || '').trim() ||
      translateTextAuto(product.nameFr || product.nameEn || product.nameAr || product.name, 'es');
    const description =
      (product.descriptionEs || '').trim() ||
      translateTextAuto(
        product.descriptionFr || product.descriptionEn || product.descriptionAr || product.description,
        'es'
      );
    const category =
      (product.categoryEs || '').trim() ||
      translateTextAuto(
        product.categoryFr || product.categoryEn || product.categoryAr || product.category || '',
        'es'
      );
    const color =
      (product.colorEs || '').trim() ||
      translateTextAuto(
        product.colorFr || product.colorEn || product.colorAr || product.color || '',
        'es'
      );
    const warehouseName = translateTextAuto(product.warehouseName || '', 'es');
    const supplier = translateTextAuto(product.supplier || '', 'es');
    return { name, description, category, color, warehouseName, supplier };
  }

  const name =
    (product.nameFr || '').trim() ||
    translateTextAuto(product.nameAr || product.nameEn || product.nameEs || product.name, 'fr');
  const description =
    (product.descriptionFr || '').trim() ||
    translateTextAuto(
      product.descriptionAr || product.descriptionEn || product.descriptionEs || product.description,
      'fr'
    );
  const category =
    (product.categoryFr || '').trim() ||
    translateTextAuto(
      product.categoryAr || product.categoryEn || product.categoryEs || product.category || '',
      'fr'
    );
  const color =
    (product.colorFr || '').trim() ||
    translateTextAuto(
      product.colorAr || product.colorEn || product.colorEs || product.color || '',
      'fr'
    );
  const warehouseName = translateTextAuto(product.warehouseName || '', 'fr');
  const supplier = translateTextAuto(product.supplier || '', 'fr');
  return { name, description, category, color, warehouseName, supplier };
}

export function localizeProduct(product: Product, lang: Language): Product {
  const loc = getLocalizedProductText(product, lang);
  return {
    ...product,
    name: loc.name,
    description: loc.description,
    category: loc.category,
    color: loc.color,
    warehouseName: loc.warehouseName,
    supplier: loc.supplier,
  };
}

export function localizeWarehouse(warehouse: Warehouse, lang: Language): Warehouse {
  return {
    ...warehouse,
    name: translateTextAuto(warehouse.name, lang),
    location: translateTextAuto(warehouse.location || '', lang),
  };
}

export function localizeProductHistoryEvent(
  event: ProductHistoryEvent,
  lang: Language
): ProductHistoryEvent {
  if (lang === 'fr') return event;

  let summary = event.summary || '';
  let details = event.details || '';

  if (lang === 'en') {
    summary = summary
      .replace(/^Article créé\s*/i, 'Item created ')
      .replace(/^Fiche créée\s*/i, 'Item created ')
      .replace(/^Fiche initialisée\s*/i, 'Record initialized ')
      .replace(/^Mise à jour fiche/i, 'Record updated')
      .replace(/^Vente QR\s*/i, 'QR Sale ')
      .replace(/^Vente POS\s*/i, 'POS Sale ')
      .replace(/^Annulation facture\s*/i, 'Cancelled invoice ')
      .replace(/^Transfert vers\s*/i, 'Transfer to ');

    details = details
      .replace(/Fournisseur:\s*/gi, 'Supplier: ')
      .replace(/Client:\s*/gi, 'Customer: ')
      .replace(/Client comptoir/gi, 'Walk-in customer')
      .replace(/Magasin Principal/gi, 'Main Store');

    details = details
      .split(' · ')
      .map((part) => translateTextAuto(part, 'en'))
      .join(' · ');

    return {
      ...event,
      summary,
      details,
    };
  }

  if (lang === 'es') {
    summary = summary
      .replace(/^Article créé\s*/i, 'Artículo creado ')
      .replace(/^Fiche créée\s*/i, 'Artículo creado ')
      .replace(/^Fiche initialisée\s*/i, 'Ficha inicializada ')
      .replace(/^Mise à jour fiche/i, 'Ficha actualizada')
      .replace(/^Vente QR\s*/i, 'Venta QR ')
      .replace(/^Vente POS\s*/i, 'Venta TPV ')
      .replace(/^Annulation facture\s*/i, 'Factura anulada ')
      .replace(/^Transfert vers\s*/i, 'Transferencia a ');

    details = details
      .replace(/Fournisseur:\s*/gi, 'Proveedor: ')
      .replace(/Client:\s*/gi, 'Cliente: ')
      .replace(/Client comptoir/gi, 'Cliente ocasional')
      .replace(/Magasin Principal/gi, 'Tienda Principal');

    details = details
      .split(' · ')
      .map((part) => translateTextAuto(part, 'es'))
      .join(' · ');

    return {
      ...event,
      summary,
      details,
    };
  }

  summary = summary
    .replace(/^Fiche créée\s*/i, 'تم إنشاء البطاقة ')
    .replace(/^Fiche initialisée\s*/i, 'تمت تهيئة البطاقة ')
    .replace(/^Article créé\s*/i, 'تمت إضافة المنتج ')
    .replace(/^Mise à jour fiche/i, 'تم تحديث البطاقة')
    .replace(/^Vente QR\s*/i, 'بيع عبر QR ')
    .replace(/^Vente POS\s*/i, 'بيع مباشر ')
    .replace(/^Annulation facture\s*/i, 'إلغاء الفاتورة ')
    .replace(/^Transfert vers\s*/i, 'تحويل إلى ');

  details = details
    .replace(/Fournisseur:\s*/gi, 'المورد: ')
    .replace(/Client:\s*/gi, 'العميل: ')
    .replace(/Client comptoir/gi, 'عميل عابر')
    .replace(/Magasin Principal/gi, 'المتجر الرئيسي');

  details = details
    .split(' · ')
    .map((part) => (containsArabicScript(part) ? part : translateTextAuto(part, 'ar')))
    .join(' · ');

  return {
    ...event,
    summary,
    details,
  };
}
