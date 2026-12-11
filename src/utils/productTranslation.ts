import type { Language, Product, ProductHistoryEvent, Warehouse } from '../types';

export interface BilingualTextPayload {
  name?: string;
  nameFr?: string;
  nameEn?: string;
  nameAr?: string;
  description?: string;
  descriptionFr?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  category?: string;
  categoryFr?: string;
  categoryEn?: string;
  categoryAr?: string;
  color?: string;
  colorFr?: string;
  colorEn?: string;
  colorAr?: string;
}

export function containsArabicScript(text: string): boolean {
  return /[\u0600-\u06FF]/.test(String(text || ''));
}

function capitalizeLatin(text: string): string {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Curated [frLower, enDisplay, arDisplay] exact entries for seeded items, categories, colors & locations
const EXACT_TRIPLES: Array<[string, string, string]> = [
  // Seeded product names
  [
    'lanterne fassi en cuivre ciselé',
    'Chiselled Copper Fassi Lantern',
    'فانوس فاسي من النحاس المنقوش',
  ],
  [
    'coffre berbère en bois de cèdre sculpté',
    'Carved Cedarwood Berber Chest',
    'صندوق أمازيغي من خشب الأرز المنحوت',
  ],
  [
    'plat ancien en céramique de fès',
    'Antique Fez Ceramic Platter',
    'طبق أثري من خزف فاس التقليدي',
  ],
  [
    'service à thé royal en argent ciselé',
    'Chiselled Silver Royal Tea Service',
    'طقم شاي ملكي من الفضة المنقوشة',
  ],
  // Seeded product descriptions
  [
    "lanterne octogonale ancienne en laiton et cuivre ajouré à motifs géométriques traditionnels de fès, patine authentique d'époque.",
    'Antique octagonal brass and pierced copper lantern with traditional Fez geometric motifs and authentic period patina.',
    'فانوس مثمن أثري من النحاس الأصفر والأحمر المخرم بزخارف هندسية فاسية تقليدية مع بريق عتيق أصيل.',
  ],
  [
    'coffre de mariage ancien du moyen-atlas en bois de cèdre massif sculpté à la main, ferrures et moraillon en laiton oxydé.',
    'Antique Middle Atlas bridal chest in hand-carved solid cedarwood with aged brass hardware and clasp.',
    'صندوق عروس أثري من الأطلس المتوسط مصنوع من خشب الأرز الصلب المنحوت يدوياً مع زخارف وأقفال نحاسية عتيقة.',
  ],
  [
    'grand plat décoratif ancien de fès émaillé vert émeraude et bleu de cobalt, motif floral étoilé peint à la main.',
    'Large antique Fez decorative ceramic platter glazed in emerald green and cobalt blue with hand-painted floral star motif.',
    'طبق خزفي فاسي كبير للزينة مطلي باللون الأخضر الزمردي والأزرق الكوبالت، بزخارف نجمية وزهرية مرسومة يدوياً.',
  ],
  [
    "théière ancienne gravée à la main sur plateau circulaire ciselé en maillechort argenté, accompagnée de son sucrier d'époque.",
    'Hand-engraved antique teapot on a chiselled circular silvered nickel-silver tray, complete with its matching period sugar bowl.',
    'براد شاي أثري منقوش يدوياً على صينية دائرية فضية مزخرفة، مرفق بسكرية أثرية متناسقة.',
  ],
  // Seeded suppliers & warehouses
  ['atelier dinanderie fès', 'Fez Coppersmith Workshop', 'ورشة النحاس التقليدي فاس'],
  ['artisanat moyen-atlas', 'Middle Atlas Craftsmanship', 'صناعة تقليدية الأطلس المتوسط'],
  ['poterie traditionnelle fès', 'Traditional Fez Pottery', 'فخار فاس التقليدي'],
  ['orfèvrerie bab guissa', 'Bab Guissa Silversmiths', 'صياغة باب الكيسة'],
  ['magasin principal', 'Main Store', 'المتجر الرئيسي'],
  ['dépôt principal', 'Main Warehouse', 'المستودع الرئيسي'],
  ['fès', 'Fez', 'فاس'],
  ['fes', 'Fez', 'فاس'],
  ['marrakech', 'Marrakech', 'مراكش'],
  ['rabat', 'Rabat', 'الرباط'],
  ['casablanca', 'Casablanca', 'الدار البيضاء'],
  ['tanger', 'Tangier', 'طنجة'],
  ['meknès', 'Meknes', 'مكناس'],
  ['essaouira', 'Essaouira', 'الصويرة'],
  ['agadir', 'Agadir', 'أكادير'],
  // Categories
  ['luminaire', 'Lighting', 'إنارة'],
  ['luminaires', 'Lighting', 'إنارة'],
  ['mobilier', 'Furniture', 'أثاث'],
  ['meuble', 'Furniture', 'أثاث'],
  ['meubles', 'Furniture', 'أثاث'],
  ['céramique', 'Ceramics', 'خزف'],
  ['poterie', 'Pottery', 'فخار'],
  ['argenterie', 'Silverware', 'فضيات'],
  ['service à thé', 'Tea Service', 'أطقم الشاي'],
  ['tapis', 'Rugs', 'زرابي'],
  ['bijoux', 'Jewelry', 'مجوهرات'],
  ['cuivre', 'Copperware', 'نحاسيات'],
  ['dinanderie', 'Brass & Copperware', 'نحاسيات تقليدية'],
  ['bois', 'Woodwork', 'خشبيات'],
  ['décoration', 'Decor', 'ديكور'],
  ['textile', 'Textiles', 'منسوجات'],
  ['verrerie', 'Glassware', 'زجاجيات'],
  ['artisanat', 'Handicraft', 'صناعة تقليدية'],
  ['antiquité', 'Antiques', 'تحف أثرية'],
  ['antiquités', 'Antiques', 'تحف أثرية'],
  ['divers', 'Miscellaneous', 'متنوعات'],
  // Colors
  ['blanc', 'White', 'أبيض'],
  ['blanche', 'White', 'بيضاء'],
  ['noir', 'Black', 'أسود'],
  ['noire', 'Black', 'سوداء'],
  ['bleu', 'Blue', 'أزرق'],
  ['bleue', 'Blue', 'زرقاء'],
  ['bleu de fès', 'Fez Blue', 'أزرق فاسي'],
  ['bleu cobalt', 'Cobalt Blue', 'أزرق كوبالت'],
  ['vert', 'Green', 'أخضر'],
  ['verte', 'Green', 'خضراء'],
  ['vert émeraude', 'Emerald Green', 'أخضر زمردي'],
  ['vert émeraude & bleu', 'Emerald Green & Blue', 'أخضر زمردي وأزرق'],
  ['rouge', 'Red', 'أحمر'],
  ['doré', 'Gold', 'ذهبي'],
  ['dorée', 'Gold', 'ذهبية'],
  ['or', 'Gold', 'ذهبي'],
  ['argenté', 'Silver', 'فضي'],
  ['argentée', 'Silver', 'فضية'],
  ['argent', 'Silver', 'فضي'],
  ['cuivré', 'Copper', 'نحاسي'],
  ['bronze', 'Bronze', 'برونزي'],
  ['laiton', 'Brass', 'نحاس أصفر'],
  ['marron', 'Brown', 'بني'],
  ['bois naturel', 'Natural Wood', 'بني خشبي طبيعي'],
  ['beige', 'Beige', 'بيج'],
  ['jaune', 'Yellow', 'أصفر'],
  ['orange', 'Orange', 'برتقالي'],
  ['gris', 'Gray', 'رمادي'],
  ['turquoise', 'Turquoise', 'فيروزي'],
  ['bordeaux', 'Burgundy', 'عنابي'],
  ['ivoire', 'Ivory', 'عاجي'],
  ['multicolore', 'Multicolor', 'متعدد الألوان'],
];

const EXACT_FR_TO_AR: Record<string, string> = {};
const EXACT_FR_TO_EN: Record<string, string> = {};
const EXACT_EN_TO_AR: Record<string, string> = {};
const EXACT_EN_TO_FR: Record<string, string> = {};
const EXACT_AR_TO_FR: Record<string, string> = {};
const EXACT_AR_TO_EN: Record<string, string> = {};

for (const [fr, en, ar] of EXACT_TRIPLES) {
  const frKey = fr.trim().toLowerCase();
  const enKey = en.trim().toLowerCase();
  const arKey = ar.trim();
  if (!EXACT_FR_TO_AR[frKey]) EXACT_FR_TO_AR[frKey] = arKey;
  if (!EXACT_FR_TO_EN[frKey]) EXACT_FR_TO_EN[frKey] = en;
  if (!EXACT_EN_TO_AR[enKey]) EXACT_EN_TO_AR[enKey] = arKey;
  if (!EXACT_EN_TO_FR[enKey]) EXACT_EN_TO_FR[enKey] = capitalizeLatin(fr);
  if (!EXACT_AR_TO_FR[arKey]) EXACT_AR_TO_FR[arKey] = capitalizeLatin(fr);
  if (!EXACT_AR_TO_EN[arKey]) EXACT_AR_TO_EN[arKey] = en;
}

const RAW_PHRASES_FR_EN_AR: Array<[string, string, string]> = [
  ['service à thé royal', 'royal tea service', 'طقم شاي ملكي'],
  ['service à thé', 'tea service', 'طقم شاي'],
  ['en bois de cèdre sculpté', 'in carved cedarwood', 'من خشب الأرز المنحوت'],
  ['bois de cèdre massif', 'solid cedarwood', 'خشب الأرز الصلب'],
  ['bois de cèdre', 'cedarwood', 'خشب الأرز'],
  ['en cuivre cisélé', 'in chiselled copper', 'من النحاس المنقوش'],
  ['en argent ciselé', 'in chiselled silver', 'من الفضة المنقوشة'],
  ['en céramique de fès', 'in Fez ceramic', 'من خزف فاس'],
  ['peint à la main', 'hand-painted', 'مرسوم يدوياً'],
  ['peinte à la main', 'hand-painted', 'مرسومة يدوياً'],
  ['sculpté à la main', 'hand-carved', 'منحوت يدوياً'],
  ['sculptée à la main', 'hand-carved', 'منحوتة يدوياً'],
  ['gravé à la main', 'hand-engraved', 'منقوش يدوياً'],
  ['gravée à la main', 'hand-engraved', 'منقوشة يدوياً'],
  ['fait main', 'handmade', 'صناعة يدوية'],
  ['faite main', 'handmade', 'صناعة يدوية'],
  ['du moyen-atlas', 'from Middle Atlas', 'من الأطلس المتوسط'],
  ['moyen-atlas', 'Middle Atlas', 'الأطلس المتوسط'],
  ['motifs géométriques', 'geometric motifs', 'زخارف هندسية'],
  ['motif floral', 'floral motif', 'زخارف نباتية'],
  ['vert émeraude', 'emerald green', 'أخضر زمردي'],
  ['bleu de cobalt', 'cobalt blue', 'أزرق كوبالت'],
  ['bleu cobalt', 'cobalt blue', 'أزرق كوبالت'],
  ['patine authentique', 'authentic patina', 'بريق عتيق أصيل'],
  ['coffre de mariage', 'bridal chest', 'صندوق زواج تقليدي'],
  ['plateau circulaire', 'circular tray', 'صينية دائرية'],
  ['magasin principal', 'Main Store', 'المتجر الرئيسي'],
  ['dépôt principal', 'Main Warehouse', 'المستودع الرئيسي'],
  ['lanterne fassi', 'Fassi lantern', 'فانوس فاسي'],
  ['lanterne', 'lantern', 'فانوس'],
  ['lustre', 'chandelier', 'ثريا'],
  ['suspension', 'pendant lamp', 'مصباح معلق'],
  ['applique', 'wall sconce', 'مصباح جداري'],
  ['bougeoir', 'candlestick', 'شمعدان'],
  ['chandelier', 'candelabra', 'شمعدان'],
  ['coffre berbère', 'Berber chest', 'صندوق أمازيغي'],
  ['coffre', 'chest', 'صندوق'],
  ['commode', 'chest of drawers', 'خزانة أدراج'],
  ['armoire', 'cabinet', 'خزانة'],
  ['table basse', 'coffee table', 'طاولة منخفضة'],
  ['table', 'table', 'طاولة'],
  ['chaise', 'chair', 'كرسي'],
  ['miroir', 'mirror', 'مرآة'],
  ['cadre', 'frame', 'إطار'],
  ['plat décoratif', 'decorative platter', 'طبق للزينة'],
  ['plat ancien', 'antique platter', 'طبق أثري'],
  ['plat', 'platter', 'طبق'],
  ['assiette', 'plate', 'صحن'],
  ['bol', 'bowl', 'زبدية'],
  ['vase', 'vase', 'مزهرية'],
  ['jarre', 'jar', 'جرة'],
  ['pot', 'pot', 'إناء'],
  ['théière', 'teapot', 'براد شاي'],
  ['sucrier', 'sugar bowl', 'سكرية'],
  ['plateau', 'tray', 'صينية'],
  ['aiguière', 'ewer', 'إبريق'],
  ['encensoir', 'incense burner', 'مبخرة'],
  ['tapis berbère', 'Berber rug', 'زربية أمازيغية'],
  ['tapis', 'rug', 'زربية'],
  ['kilim', 'kilim', 'كليم'],
  ['coussin', 'cushion', 'وسادة'],
  ['tenture', 'wall hanging', 'ستارة تقليدية'],
  ['collier', 'necklace', 'عقد'],
  ['bracelet', 'bracelet', 'سوار'],
  ['bague', 'ring', 'خاتم'],
  ['fibule', 'Berber fibula', 'بروش أمازيغي'],
  ['poignard', 'dagger', 'خنجر'],
  ['sabre', 'sabre', 'سيف'],
  ['horloge', 'wall clock', 'ساعة حائطية'],
  ['lampe', 'lamp', 'مصباح'],
  ['statuette', 'statuette', 'تمثال صغير'],
  ['sculpture', 'sculpture', 'منحوتة'],
  ['tableau', 'painting', 'لوحة'],
  ['en cuivre', 'in copper', 'من النحاس'],
  ['en laiton', 'in brass', 'من النحاس الأصفر'],
  ['en argent', 'in silver', 'من الفضة'],
  ['en bronze', 'in bronze', 'من البرونز'],
  ['en bois', 'in wood', 'من الخشب'],
  ['en céramique', 'in ceramic', 'من الخزف'],
  ['en verre', 'in glass', 'من الزجاج'],
  ['en laine', 'in wool', 'من الصوف'],
  ['en cuir', 'in leather', 'من الجلد'],
  ['en fer forgé', 'in wrought iron', 'من الحديد المطاوع'],
  ['cuivre', 'copper', 'نحاس'],
  ['laiton', 'brass', 'نحاس أصفر'],
  ['argent', 'silver', 'فضة'],
  ['bronze', 'bronze', 'برونز'],
  ['bois', 'wood', 'خشب'],
  ['cèdre', 'cedar', 'أرز'],
  ['céramique', 'ceramic', 'خزف'],
  ['poterie', 'pottery', 'فخار'],
  ['marbre', 'marble', 'رخام'],
  ['pierre', 'stone', 'حجر'],
  ['laine', 'wool', 'صوف'],
  ['soie', 'silk', 'حرير'],
  ['cuir', 'leather', 'جلد'],
  ['ciselé', 'chiselled', 'منقوش'],
  ['ciselée', 'chiselled', 'منقوشة'],
  ['sculpté', 'carved', 'منحوت'],
  ['sculptée', 'carved', 'منحوتة'],
  ['gravé', 'engraved', 'محفور'],
  ['gravée', 'engraved', 'محفورة'],
  ['ajouré', 'pierced', 'مخرم'],
  ['ajourée', 'pierced', 'مخرمة'],
  ['émaillé', 'enamelled', 'مطلي بالمينا'],
  ['émaillée', 'enamelled', 'مطلية بالمينا'],
  ['ancien', 'antique', 'أثري'],
  ['ancienne', 'antique', 'أثرية'],
  ['antique', 'antique', 'عتيق'],
  ['traditionnel', 'traditional', 'تقليدي'],
  ['traditionnelle', 'traditional', 'تقليدية'],
  ['authentique', 'authentic', 'أصيل'],
  ['berbère', 'Berber', 'أمازيغي'],
  ['marocain', 'Moroccan', 'مغربي'],
  ['marocaine', 'Moroccan', 'مغربية'],
  ['fassi', 'Fassi', 'فاسي'],
  ['royal', 'royal', 'ملكي'],
  ['royale', 'royal', 'ملكية'],
  ['grand', 'large', 'كبير'],
  ['grande', 'large', 'كبيرة'],
  ['petit', 'small', 'صغير'],
  ['petite', 'small', 'صغيرة'],
  ['octogonal', 'octagonal', 'مثمن'],
  ['octogonale', 'octagonal', 'مثمنة'],
  ['circulaire', 'circular', 'دائري'],
  ['rectangulaire', 'rectangular', 'مستطيل'],
  ['décoratif', 'decorative', 'تزييني'],
  ['décorative', 'decorative', 'تزيينية'],
  ['de fès', 'from Fez', 'من فاس'],
  ['de marrakech', 'from Marrakech', 'من مراكش'],
  ['de rabat', 'from Rabat', 'من الرباط'],
  ['fès', 'Fez', 'فاس'],
  ['marrakech', 'Marrakech', 'مراكش'],
  ['rabat', 'Rabat', 'الرباط'],
  ['blanc', 'white', 'أبيض'],
  ['blanche', 'white', 'بيضاء'],
  ['noir', 'black', 'أسود'],
  ['noire', 'black', 'سوداء'],
  ['bleu', 'blue', 'أزرق'],
  ['bleue', 'blue', 'زرقاء'],
  ['vert', 'green', 'أخضر'],
  ['verte', 'green', 'خضراء'],
  ['rouge', 'red', 'أحمر'],
  ['doré', 'gold', 'ذهبي'],
  ['dorée', 'gold', 'ذهبية'],
  ['argenté', 'silver', 'فضي'],
  ['argentée', 'silver', 'فضية'],
  ['marron', 'brown', 'بني'],
  ['beige', 'beige', 'بيج'],
  ['jaune', 'yellow', 'أصفر'],
  ['gris', 'gray', 'رمادي'],
  ['turquoise', 'turquoise', 'فيروزي'],
  ['avec', 'with', 'مع'],
  ['et', 'and', 'و'],
  ['pour', 'for', 'لـ'],
];

const PHRASE_GLOSSARY_FR_AR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_AR]
  .map(([fr, , ar]): [string, string] => [fr, ar])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_FR_EN: Array<[string, string]> = [...RAW_PHRASES_FR_EN_AR]
  .map(([fr, en]): [string, string] => [fr, en])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_EN_AR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_AR]
  .map(([, en, ar]): [string, string] => [en, ar])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_AR_FR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_AR]
  .map(([fr, , ar]): [string, string] => [ar, fr])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_AR_EN: Array<[string, string]> = [...RAW_PHRASES_FR_EN_AR]
  .map(([, en, ar]): [string, string] => [ar, en])
  .sort((a, b) => b[0].length - a[0].length);

const PHRASE_GLOSSARY_EN_FR: Array<[string, string]> = [...RAW_PHRASES_FR_EN_AR]
  .map(([fr, en]): [string, string] => [en, fr])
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
    let result = text;
    // Try French phrases first, then English phrases
    result = replaceLatinTokens(result, PHRASE_GLOSSARY_FR_AR);
    if (!containsArabicScript(result)) {
      result = replaceLatinTokens(text, PHRASE_GLOSSARY_EN_AR);
    } else {
      result = replaceLatinTokens(result, PHRASE_GLOSSARY_EN_AR);
    }
    // Clean up stray French/English connector prepositions left adjacent to Arabic words
    result = result
      .replace(
        /(?:^|\s)(?:en|de|du|des|la|le|les|à|au|aux|d'|l'|in|of|from|and|with|for)\s+(?=[\u0600-\u06FF])/gi,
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
      // Already matches known English entry
      return EXACT_AR_TO_EN[EXACT_EN_TO_AR[lower]] || text;
    }
    if (EXACT_FR_TO_EN[lower]) return EXACT_FR_TO_EN[lower];
    const replaced = replaceLatinTokens(text, PHRASE_GLOSSARY_FR_EN);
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

  if (EXACT_FR_TO_AR[lower] || EXACT_FR_TO_EN[lower]) return text;
  if (EXACT_EN_TO_FR[lower]) return EXACT_EN_TO_FR[lower];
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
    (!nameIsAr && sourceLang !== 'en' ? rawName : translateTextAuto(rawName, 'fr'));
  const nameEn =
    (payload.nameEn || '').trim() ||
    (!nameIsAr && sourceLang === 'en'
      ? rawName
      : translateTextAuto(nameFr || rawName, 'en'));
  const nameAr =
    (payload.nameAr || '').trim() ||
    (nameIsAr ? rawName : translateTextAuto(nameFr || rawName, 'ar'));

  const descriptionFr =
    (payload.descriptionFr || '').trim() ||
    (!descIsAr && sourceLang !== 'en' ? rawDesc : translateTextAuto(rawDesc, 'fr'));
  const descriptionEn =
    (payload.descriptionEn || '').trim() ||
    (!descIsAr && sourceLang === 'en'
      ? rawDesc
      : translateTextAuto(descriptionFr || rawDesc, 'en'));
  const descriptionAr =
    (payload.descriptionAr || '').trim() ||
    (descIsAr ? rawDesc : translateTextAuto(descriptionFr || rawDesc, 'ar'));

  const categoryFr =
    (payload.categoryFr || '').trim() ||
    (!catIsAr && sourceLang !== 'en' ? rawCat : translateTextAuto(rawCat, 'fr'));
  const categoryEn =
    (payload.categoryEn || '').trim() ||
    (!catIsAr && sourceLang === 'en'
      ? rawCat
      : translateTextAuto(categoryFr || rawCat, 'en'));
  const categoryAr =
    (payload.categoryAr || '').trim() ||
    (catIsAr ? rawCat : translateTextAuto(categoryFr || rawCat, 'ar'));

  const colorFr =
    (payload.colorFr || '').trim() ||
    (!colorIsAr && sourceLang !== 'en' ? rawColor : translateTextAuto(rawColor, 'fr'));
  const colorEn =
    (payload.colorEn || '').trim() ||
    (!colorIsAr && sourceLang === 'en'
      ? rawColor
      : translateTextAuto(colorFr || rawColor, 'en'));
  const colorAr =
    (payload.colorAr || '').trim() ||
    (colorIsAr ? rawColor : translateTextAuto(colorFr || rawColor, 'ar'));

  return {
    ...payload,
    name: rawName || nameFr || nameEn || nameAr,
    nameFr,
    nameEn,
    nameAr,
    description: rawDesc || descriptionFr || descriptionEn || descriptionAr,
    descriptionFr,
    descriptionEn,
    descriptionAr,
    category: rawCat || categoryFr || categoryEn || categoryAr,
    categoryFr,
    categoryEn,
    categoryAr,
    color: rawColor || colorFr || colorEn || colorAr,
    colorFr,
    colorEn,
    colorAr,
  };
}

export function getLocalizedProductText(
  product: Pick<
    Product,
    | 'name'
    | 'nameFr'
    | 'nameEn'
    | 'nameAr'
    | 'description'
    | 'descriptionFr'
    | 'descriptionEn'
    | 'descriptionAr'
    | 'category'
    | 'categoryFr'
    | 'categoryEn'
    | 'categoryAr'
    | 'color'
    | 'colorFr'
    | 'colorEn'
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
      translateTextAuto(product.nameFr || product.nameEn || product.name, 'ar');
    const description =
      (product.descriptionAr || '').trim() ||
      translateTextAuto(
        product.descriptionFr || product.descriptionEn || product.description,
        'ar'
      );
    const category =
      (product.categoryAr || '').trim() ||
      translateTextAuto(product.categoryFr || product.categoryEn || product.category || '', 'ar');
    const color =
      (product.colorAr || '').trim() ||
      translateTextAuto(product.colorFr || product.colorEn || product.color || '', 'ar');
    const warehouseName = translateTextAuto(product.warehouseName || '', 'ar');
    const supplier = translateTextAuto(product.supplier || '', 'ar');
    return { name, description, category, color, warehouseName, supplier };
  }

  if (lang === 'en') {
    const name =
      (product.nameEn || '').trim() ||
      translateTextAuto(product.nameFr || product.nameAr || product.name, 'en');
    const description =
      (product.descriptionEn || '').trim() ||
      translateTextAuto(
        product.descriptionFr || product.descriptionAr || product.description,
        'en'
      );
    const category =
      (product.categoryEn || '').trim() ||
      translateTextAuto(product.categoryFr || product.categoryAr || product.category || '', 'en');
    const color =
      (product.colorEn || '').trim() ||
      translateTextAuto(product.colorFr || product.colorAr || product.color || '', 'en');
    const warehouseName = translateTextAuto(product.warehouseName || '', 'en');
    const supplier = translateTextAuto(product.supplier || '', 'en');
    return { name, description, category, color, warehouseName, supplier };
  }

  const name =
    (product.nameFr || '').trim() ||
    translateTextAuto(product.nameAr || product.nameEn || product.name, 'fr');
  const description =
    (product.descriptionFr || '').trim() ||
    translateTextAuto(
      product.descriptionAr || product.descriptionEn || product.description,
      'fr'
    );
  const category =
    (product.categoryFr || '').trim() ||
    translateTextAuto(product.categoryAr || product.categoryEn || product.category || '', 'fr');
  const color =
    (product.colorFr || '').trim() ||
    translateTextAuto(product.colorAr || product.colorEn || product.color || '', 'fr');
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
