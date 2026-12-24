/**
 * WhatsApp botu – bilgi ayıklama yardımcıları.
 *  - ruleExtractor: yapay zeka anahtarı yokken ya da LLM hata verdiğinde kullanılan kural tabanlı ayıklayıcı.
 *    Sorulan alana kısa cevabı yazar; satılık/kiralık, sıfır/ikinci el, yıl gibi açık ifadeleri yakalar.
 *  - cleanExtraction: LLM ya da kural çıktısını doğrular (yıl aralığı, fiyat > 0, metin uzunluğu,
 *    iletişim bilgisi temizliği). Emin olunmayan değer atılır; bot o alanı tekrar sorar.
 */
import { sanitizeContent } from '../security/contact-masker';
import { matchUnit } from './fields';
import { normalizeTurkish } from '../turkish';
import {
  findYear,
  isAbusive,
  isCancel,
  isDone,
  isGreeting,
  isNo,
  isSkip,
  isStaffQuestion,
  isYes,
  norm,
  parseTurkishNumber,
  truncate,
  wantsHuman,
} from './text';
import type { CategoryInfo, ExtractInput, Extraction, ExtractedFields, Extractor, Intent } from './types';

export function detectListingType(text: string): 'sale' | 'rental' | null {
  const n = norm(text);
  if (/\b(satilik|satiyorum|satis|satmak|satacagim|satilir)\b/.test(n)) return 'sale';
  if (/\b(kiralik|kiraliyorum|kiralama|kira|kiraya|kiralanir)\b/.test(n)) return 'rental';
  return null;
}

export function detectCondition(text: string): 'new' | 'used' | null {
  const n = norm(text);
  if (/\b(ikinci el|2\. el|2 el|kullanilmis)\b/.test(n)) return 'used';
  if (/\b(sifir|yeni|sifir km)\b/.test(n)) return 'new';
  return null;
}

export function detectPricePeriod(text: string): 'daily' | 'weekly' | 'monthly' | null {
  const n = norm(text);
  if (/\b(gunluk|gunu|gune|gun)\b/.test(n)) return 'daily';
  if (/\b(haftalik|haftasi|hafta)\b/.test(n)) return 'weekly';
  if (/\b(aylik|ayi|aya|ay)\b/.test(n)) return 'monthly';
  return null;
}

export function isPriceOnRequest(text: string): boolean {
  const n = norm(text);
  return /\b(teklif|pazarlik|gorusulur|konusalim|sorunuz|arayin)\b/.test(n) && parseTurkishNumber(text) === null;
}

/** Kategori adının parantezinde geçse de tek başına kategori belirtmeyen kelimeler ("JCB 3CX kırıcılı, dizel"). */
const GENERIC_NAMES = new Set(['akulu', 'dizel', 'kirici', 'delici', 'flansli', 'guvenlikli']);

/** Metinde açıkça geçen alt kategori (ad ya da parantez içi ad tam eşleşmesi). */
export function matchCategory(text: string, categories: CategoryInfo[]): CategoryInfo | null {
  const n = ` ${norm(text).replace(/[.,;:!?]/g, ' ')} `;
  const children = categories.filter((c) => c.parentSlug);
  let best: CategoryInfo | null = null;
  let bestLen = 0;
  for (const c of children) {
    const names = [c.name, ...(c.name.match(/\(([^)]*)\)/)?.[1]?.split('/') || []), c.name.replace(/\(.*\)/, '')]
      .map((s) => norm(s).replace(/[&.,;:!?]/g, ' ').trim())
      .filter((s) => s.length >= 3 && !GENERIC_NAMES.has(s));
    for (const nm of names) {
      if (n.includes(` ${nm} `) || n.includes(` ${nm}`) && nm.length >= 5) {
        if (nm.length > bestLen) {
          best = c;
          bestLen = nm.length;
        }
      }
    }
  }
  return best;
}

function baseIntent(text: string): Intent {
  if (wantsHuman(text)) return 'wants_human';
  if (isAbusive(text)) return 'abusive';
  if (isCancel(text)) return 'cancel';
  if (isStaffQuestion(text)) return 'question';
  if (isGreeting(text)) return 'greeting';
  return 'provide_info';
}

export const ruleExtractor: Extractor = {
  async extract(input: ExtractInput): Promise<Extraction> {
    const { text, awaiting, state } = input;
    const now = new Date();
    const fields: ExtractedFields = {};
    let intent = baseIntent(text);
    if (intent !== 'provide_info' && intent !== 'greeting') return { intent, fields };

    if (state === 'summary' || state === 'contact_name') {
      if (isYes(text)) return { intent: 'confirm', fields };
      if (isNo(text)) return { intent: 'deny', fields };
    }
    if (state === 'photos' && isDone(text)) return { intent: 'done', fields };
    if (awaiting && isSkip(text)) return { intent: 'skip', fields };

    const lt = detectListingType(text);
    if (lt) fields.listing_type = lt;
    const cat = matchCategory(text, input.categories);
    if (cat) fields.category_slug = cat.slug;

    switch (awaiting) {
      case 'brand_model':
        fields.brand_model = text;
        break;
      case 'title':
        fields.title = text;
        break;
      case 'year': {
        const y = findYear(text, now);
        if (y) fields.year = y;
        break;
      }
      case 'condition': {
        const c = detectCondition(text);
        if (c) fields.condition = c;
        break;
      }
      case 'working_hours':
      case 'quantity': {
        const v = parseTurkishNumber(text);
        if (v !== null) fields[awaiting] = v;
        if (awaiting === 'quantity') {
          const u = matchUnit(text);
          if (u) fields.unit = u;
        }
        break;
      }
      case 'unit': {
        const u = matchUnit(text);
        if (u) fields.unit = u;
        break;
      }
      case 'capacity':
        fields.capacity = text;
        break;
      case 'location':
        // İl/ilçe çözümlemesi akışta GeoResolver.parse ile yapılır.
        break;
      case 'price': {
        if (isPriceOnRequest(text)) {
          fields.price_on_request = true;
        } else {
          const v = parseTurkishNumber(text);
          if (v !== null) fields.price = v;
          const p = detectPricePeriod(text);
          if (p) fields.price_period = p;
        }
        break;
      }
      case 'price_period': {
        const p = detectPricePeriod(text);
        if (p) fields.price_period = p;
        break;
      }
      case 'description':
        fields.description = text;
        break;
      default: {
        // Serbest metin: açık ifadeleri yakala (yıl yalnız "model" ile birlikteyse)
        if (/model/.test(norm(text))) {
          const y = findYear(text, now);
          if (y) fields.year = y;
        }
        const c = detectCondition(text);
        if (c) fields.condition = c;
        // "1.2 milyon", "850 bin TL" gibi açık fiyat ifadeleri
        const pm = normalizeTurkish(text).match(/(\d[\d.,]*\s*(?:milyon|milyar|bin)(?:\s*tl)?|\d[\d.,]*\s*(?:tl|₺))/);
        if (pm) {
          const v = parseTurkishNumber(pm[1]);
          if (v !== null) fields.price = v;
          const p = detectPricePeriod(text);
          if (p) fields.price_period = p;
        }
      }
    }
    if (state === 'company_name') fields.company_name = text;
    if (state === 'contact_name') fields.contact_name = text;
    if (intent === 'greeting' && Object.keys(fields).length > 0) intent = 'provide_info';
    return { intent, fields };
  },
};

export interface CleanResult {
  fields: ExtractedFields;
  contactRemoved: boolean;
}

const MASK_LABEL = '[iletişim bilgisi gizlendi]';

/** Metin alanından telefon/IBAN/e-posta/link temizler. */
export function cleanText(value: string | null | undefined, max: number): { text: string | null; removed: boolean } {
  if (typeof value !== 'string') return { text: null, removed: false };
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed) return { text: null, removed: false };
  const res = sanitizeContent(trimmed);
  let text = res.maskedText;
  const removed = res.isMasked && res.detectedTypes.some((t) => t !== 'keyword');
  if (res.isMasked) text = text.split(MASK_LABEL).join(' ').replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
  if (!text) return { text: null, removed };
  return { text: truncate(text, max), removed: removed || res.isMasked };
}

export function cleanExtraction(fields: ExtractedFields, categories: CategoryInfo[], now: Date): CleanResult {
  const out: ExtractedFields = {};
  let contactRemoved = false;

  const txt = (key: keyof ExtractedFields, max: number) => {
    const r = cleanText(fields[key] as string | null | undefined, max);
    if (r.removed) contactRemoved = true;
    if (r.text) (out as Record<string, unknown>)[key] = r.text;
  };

  if (fields.category_slug && categories.some((c) => c.slug === fields.category_slug && c.parentSlug)) {
    out.category_slug = fields.category_slug;
  }
  if (fields.listing_type === 'sale' || fields.listing_type === 'rental') out.listing_type = fields.listing_type;
  txt('title', 120);
  txt('brand_model', 80);
  // Ürün adı / marka-model en az iki harf içermeli ("6.500 saat" gibi cevaplar marka sayılmaz)
  for (const k of ['title', 'brand_model'] as const) {
    const v = out[k];
    if (typeof v === 'string' && ((v.match(/\p{L}/gu) || []).length < 2 || /^\d[\d.,\s]*(saat|ton|tl|km|m)?$/i.test(v))) delete out[k];
  }
  if (typeof fields.year === 'number' && Number.isInteger(fields.year) && fields.year >= 1950 && fields.year <= now.getFullYear() + 1) {
    out.year = fields.year;
  }
  if (fields.condition === 'new' || fields.condition === 'used') out.condition = fields.condition;
  if (typeof fields.working_hours === 'number' && fields.working_hours >= 0 && fields.working_hours <= 300000) {
    out.working_hours = Math.round(fields.working_hours);
  }
  const unit = fields.unit ? matchUnit(fields.unit) : null;
  if (unit) out.unit = unit;
  if (typeof fields.quantity === 'number' && fields.quantity > 0 && fields.quantity < 1e9) out.quantity = fields.quantity;
  txt('capacity', 60);
  txt('city', 60);
  txt('district', 60);
  if (fields.price_on_request === true) out.price_on_request = true;
  else if (typeof fields.price === 'number' && fields.price > 0 && fields.price < 1e11) out.price = Math.round(fields.price * 100) / 100;
  if (fields.price_period === 'daily' || fields.price_period === 'weekly' || fields.price_period === 'monthly') {
    out.price_period = fields.price_period;
  }
  txt('description', 1000);
  txt('company_name', 100);
  txt('contact_name', 80);
  return { fields: out, contactRemoved };
}
