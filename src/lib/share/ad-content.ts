import { sanitizeContent } from '../security/contact-masker';
import { normalizeTurkish } from '../turkish';
import { comparablePrices, unitLabel, unitRatePrice } from '../utils/listing-price';

/**
 * İlan kaydından reklam görseli içeriği üretir (saf fonksiyon, tarayıcıya bağlı değildir).
 *
 * Kural: yalnız ilanda yazan bilgi kullanılır. Eksik alan atlanır, hiçbir şey tahmin edilmez.
 * Şarta bağlı bilgiler (ör. "Menemen çevresinde nakliye ücretsiz") şartıyla birlikte yazılır.
 */

export type AdGroup =
  | 'makine' | 'kaldirma' | 'nakliye' | 'malzeme' | 'iskele' | 'ekipman' | 'hizmet' | 'parca';

export interface AdListing {
  id: string;
  slug?: string | null;
  title: string;
  description?: string | null;
  listing_type?: string | null;
  price_daily?: number | string | null;
  price_weekly?: number | string | null;
  price_monthly?: number | string | null;
  price_sale?: number | string | null;
  currency?: string | null;
  pricing_type?: string | null;
  price_unit?: string | null;
  is_operator_included?: boolean | null;
  is_fuel_included?: boolean | null;
  is_transport_included?: boolean | null;
  technical_specs?: object | null;
  images?: string[] | null;
  city_name?: string | null;
  district_name?: string | null;
  category_name?: string | null;
  category_slug?: string | null;
  category?: { name?: string | null; slug?: string | null } | null;
  company_logo?: string | null;
  company?: { logo_url?: string | null } | null;
}

export interface AdSpec {
  value: string;
  /** Görselde değerin yanına yazılan açıklama; değer kendini anlatıyorsa boş. */
  label: string;
  /** Paylaşım metnindeki satır. */
  line: string;
}

export interface AdContent {
  group: AdGroup;
  location: string | null;
  /** KİRALIK / SATILIK; hizmet başlıklarında yok. */
  lead: string | null;
  headline: string;
  subtitle: string | null;
  specs: AdSpec[];
  price: { label: string; amount: string } | null;
  priceNote: string | null;
  included: string | null;
  transport: string | null;
  cta: string;
  photos: string[];
  companyLogo: string | null;
}

export const NO_PRICE_TEXT = 'Fiyat Teklifi Al';

// ── Türkçe yardımcılar ───────────────────────────────────────

/** Yabancı marka adlarında "i" harfi "İ" olmaz: MANITOU, HITACHI. */
const FOREIGN_WORDS = new Set([
  'manitou', 'caterpillar', 'hitachi', 'liebherr', 'mitsubishi', 'cummins', 'perkins', 'dieci', 'genie',
  'linde', 'palfinger', 'fiat', 'magni', 'skyjack', 'dingli', 'sinoboom', 'zoomlion', 'potain', 'takeuchi',
  'wirtgen', 'mini cooper', 'airman', 'himoinsa', 'fassi', 'hiab', 'tadano', 'michigan', 'champion',
  'volvo', 'link-belt', 'demag', 'clark', 'still', 'heli', 'wacker', 'neuson', 'hilti', 'bosch', 'knauf',
  'weber', 'sika', 'isuzu', 'iveco', 'scania', 'mercedes', 'benz', 'actros', 'ammann', 'dynapac', 'peri',
  'layher', 'ulma', 'lifton', 'mitas', 'airmaster', 'multitel', 'socage', 'hinowa', 'niftylift', 'multi',
]);

export function adUpper(text: string): string {
  return text.replace(/[\p{L}]+/gu, (w) =>
    FOREIGN_WORDS.has(w.toLowerCase()) ? w.toUpperCase() : w.toLocaleUpperCase('tr-TR')
  );
}

/** İzmir -> İzmir'de, Tuzla -> Tuzla'da, Tokat -> Tokat'ta */
export function locative(name: string): string {
  const lower = name.toLocaleLowerCase('tr-TR');
  const vowels = lower.match(/[aeıioöuü]/g);
  const last = vowels ? vowels[vowels.length - 1] : 'e';
  const back = 'aıou'.includes(last);
  const hard = 'fstkçşhp'.includes(lower[lower.length - 1]);
  return `${name}'${hard ? 't' : 'd'}${back ? 'a' : 'e'}`;
}

/** İletişim bilgisi içeren metin görsele hiç girmez. */
function safe(text: string | null | undefined): string | null {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  const res = sanitizeContent(t);
  if (!res.isMasked) return t;
  const cut = res.sanitizedText.replace(/\[[^\]]*gizlendi\]/g, ' ').replace(/\s+/g, ' ').trim();
  return cut || null;
}

function truncateWords(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const at = cut.lastIndexOf(' ');
  return (at > max * 0.5 ? cut.slice(0, at) : text.slice(0, max)).replace(/[\s,;:–-]+$/, '').replace(/\s+(ve|ile|için|veya|&)$/i, '');
}

function sentences(text: string): string[] {
  return text.replace(/([.!?])\s+/g, '$1\n').split(/\n+/).map((s) => s.replace(/[.!?\s]+$/, '').trim()).filter(Boolean);
}

/** "3.500" -> 3500, "18,5" -> 18.5, "4 ton" -> 4 */
export function specNumber(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : null;
  const m = String(raw ?? '').match(/\d[\d.,]*/);
  if (!m) return null;
  let t = m[0].replace(/[.,]+$/, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function num(n: number): string {
  return n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
}

function currencyLabel(c: string | null | undefined): string {
  if (!c || c === 'TRY' || c === 'TL') return 'TL';
  return c;
}

// ── Kategori ─────────────────────────────────────────────────

/** Yedek parça kategorileri; adları başka gruplara benzediği için ("elektrik", "palet") önce bakılır. Tam liste testte denetlenir. */
const PART_SLUGS =
  /^(is-makinesi-yedek-parca|motor-parcalari|hidrolik-parcalar|yuruyus-takimi-palet|kova-tirnak-bicak|kirici-atasman|sanziman-aktarma|elektrik-elektronik-parcalar|filtre-yag-bakim|lastik-jant|kabin-cam-kaporta)$/;
const LIFT_SLUGS = /forklift|vinc|asansor|platform|manlift|telehandler/;
const TRANSPORT_SLUGS = /nakliye|nakliyat|kamyon|moloz|lowbed|tasima|tir-|dorse/;
const MATERIAL_SLUGS =
  /malzeme|cimento|demir|kum-|cakil|hazir-beton|tugla|bims|gazbeton|alci|yalitim|boyasi|seramik|parke|zemin|cati|boru|elektrik/;
const SCAFFOLD_SLUGS = /iskele|kalip|guvenlik-sistem/;
const SERVICE_SLUGS = /hizmet|iscilik|yikim|kazi|mantolama|montaj/;
const EQUIPMENT_SLUGS = /ekipman|konteyner|jenerator|kompresor|aydinlatma|cit|kabin|el-alet/;

export function adGroup(l: AdListing): AdGroup {
  const slug = l.category_slug || l.category?.slug || normalizeTurkish(categoryName(l) || '').replace(/[^a-z0-9]+/g, '-');
  const specs = (l.technical_specs || {}) as Record<string, unknown>;
  if (PART_SLUGS.test(slug)) return 'parca';
  if (specs.construction_service_branch) return 'hizmet';
  // Vinçli nakliye "nakliye"dir, kule/mobil vinç "kaldırma"
  if (TRANSPORT_SLUGS.test(slug)) return 'nakliye';
  if (SCAFFOLD_SLUGS.test(slug) || specs.scaffold_system_type) return 'iskele';
  if (LIFT_SLUGS.test(slug) || specs.lift_system_type) return 'kaldirma';
  if (EQUIPMENT_SLUGS.test(slug) || specs.equipment_type) return 'ekipman';
  if (l.listing_type === 'service') return 'hizmet';
  if (/ekskavator|dozer|greyder|loder|silindir|mikser|makine/.test(slug)) return 'makine';
  if (MATERIAL_SLUGS.test(slug) || specs.material_unit) return 'malzeme';
  if (SERVICE_SLUGS.test(slug)) return 'hizmet';
  return specs.haulage_capacity || specs.vehicle_type ? 'nakliye' : 'makine';
}

function categoryName(l: AdListing): string | null {
  return l.category_name || l.category?.name || null;
}

// ── Teknik özellikler ────────────────────────────────────────

function buildSpecs(l: AdListing, group: AdGroup): AdSpec[] {
  const s = (l.technical_specs || {}) as Record<string, unknown>;
  const text = `${l.title}. ${l.description || ''}`;
  const out: AdSpec[] = [];
  const add = (value: string | null | undefined, label: string, line?: (v: string) => string) => {
    const v = safe(value);
    if (!v || /^[-—]$/.test(v)) return;
    const short = truncateWords(v, 30);
    out.push({ value: short, label, line: line ? line(v) : specLine(short, label) });
  };
  const addNum = (key: string, unit: string, label: string) => {
    const n = specNumber(s[key]);
    if (n !== null) add(`${num(n)} ${unit}`, label);
  };
  const str = (key: string): string | null => {
    const v = s[key];
    return typeof v === 'string' || typeof v === 'number' ? String(v).trim() || null : null;
  };

  switch (group) {
    case 'makine':
    case 'kaldirma': {
      addNum('working_height_m', 'm', 'çalışma yüksekliği');
      // Form alanı "Bom / Kule Yüksekliği": ilan kendisi "kaldırma yüksekliği" diyorsa o ad kullanılır.
      addNum('boom_length', 'm',
        /kaldırma yüksekliğ/i.test(text) ? 'kaldırma yüksekliği' : group === 'kaldirma' ? 'bom / kule yüksekliği' : 'bom uzunluğu');
      const t = specNumber(s.tonnage);
      if (t !== null) {
        // "Maks." yalnız ilan metni bu tonajı azami kapasite olarak veriyorsa yazılır.
        const n = String(s.tonnage).match(/\d[\d.,]*/)![0].replace(/[.,]/g, '[.,]');
        const isMax = new RegExp(`(maks\\p{L}*\\.?|en fazla|azami)\\s*${n}\\s*ton|${n}\\s*tona kadar`, 'iu').test(text);
        const isCap = new RegExp(`${n}\\s*ton\\p{L}*\\s*(kapasite|kaldırma)`, 'iu').test(text);
        if (isMax) add(`Maks. ${num(t)} ton`, 'kapasite');
        else if (isCap) add(`${num(t)} ton`, 'kapasite');
        else add(`${num(t)} ton`, '', (v) => `Tonaj: ${v}`);
      }
      const kg = specNumber(s.lifting_capacity_kg);
      if (kg !== null) add(`${num(kg)} kg`, 'kaldırma kapasitesi');
      if (l.listing_type === 'sale') {
        const h = specNumber(s.working_hours);
        if (h !== null && h >= 10) add(`${num(h)} saat`, 'çalışma saati');
      }
      if (out.length < 2 && s.has_periodic_inspection === true) add('Mevcut', 'periyodik kontrol raporu');
      break;
    }
    case 'nakliye':
      addNum('haulage_capacity', 'ton', 'taşıma kapasitesi');
      add(str('vehicle_type'), '');
      break;
    case 'malzeme': {
      const unit = str('material_unit');
      add(str('strength'), 'dayanım sınıfı');
      add(str('thickness'), 'kalınlık');
      add(str('dimensions'), 'ölçü');
      add(str('quality_standard'), '');
      const moq = specNumber(s.min_order_quantity);
      if (moq !== null) add(`${num(moq)}${unit ? ` ${unit}` : ''}`, 'en az sipariş');
      else if (unit) add(`${unit} bazında`, 'satış');
      break;
    }
    case 'iskele': {
      addNum('max_working_height_m', 'm', 'maks. çalışma yüksekliği');
      addNum('surface_area_m2', 'm²', 'kurulu alan');
      const load = str('load_capacity_kg_m2')?.match(/\d+\s*kg\/m²/);
      if (load) add(load[0], 'yük kapasitesi');
      if (out.length < 2) add(str('scaffold_system_type'), '');
      break;
    }
    case 'ekipman':
      addNum('power_output_kva', 'kVA', 'güç');
      add(str('dimensions_spec')?.replace(/\s*\(.*\)/, ''), 'ölçü');
      if (out.length < 2) addNum('tonnage', 'ton', 'ağırlık');
      break;
    case 'parca': {
      // Uyumlu model başlıkta zaten geçiyorsa görselde tekrarlanmaz.
      const model = str('compatible_model');
      if (model && !normalizeTurkish(l.title).includes(normalizeTurkish(model))) add(model, 'uyumlu', (v) => `Uyumlu makine: ${v}`);
      const cond = str('condition');
      if (cond) add(cond.replace(/\s*\(.*\)/, ''), 'parça');
      add(str('part_origin'), 'ürün');
      add(str('part_number'), 'parça no', (v) => `Parça no: ${v}`);
      break;
    }
    case 'hizmet':
      addNum('team_experience_years', 'yıl', 'tecrübe');
      addNum('crew_size_people', 'kişi', 'ekip');
      if (out.length < 2) add(str('construction_service_branch'), '');
      break;
  }
  return out.slice(0, 3);
}

// ── Başlık ───────────────────────────────────────────────────

const SERVICE_HEADLINE = /nakliye|nakliyat|taşıma|hizmet|işçili|montaj|söküm|yıkım|hafriyat|kazı/i;
const ESC = /[.*+?^${}()|[\]\\]/g;
const wordRe = (w: string) => new RegExp(`(^|[^\\p{L}\\d])${w}(?=$|[^\\p{L}\\d])`, 'giu');

function cleanTitlePart(part: string, l: AdListing, specNums: Set<number>): string {
  let t = ` ${part} `;
  for (const place of [l.city_name, l.district_name, 'Avrupa Yakası', 'Anadolu Yakası']) {
    if (!place) continue;
    const p = place.replace(ESC, '\\$&').replace(/[iİ]/g, '[iİ]').replace(/[ıI]/g, '[ıI]');
    t = t.replace(wordRe(`${p}(?:['’]?(?:de|da|te|ta|den|dan|ten|tan|nda|nde))?`), '$1');
  }
  t = t.replace(wordRe('(?:kiral[ıi]k|sat[ıi]l[ıi]k|kiralama(?:\\s+hizmeti)?|satışı|sahibinden|acil|merkez)'), '$1');
  // Zaten teknik özellik olarak yazılan sayı başlıkta tekrarlanmaz ("15 Ton", "18 Metre").
  t = t.replace(/(\d+(?:[.,]\d+)?)\s*(?:ton(?:luk)?|metre(?:lik)?|mt|m)(?=$|[^\p{L}\d²³])/giu, (m, n) =>
    specNums.has(Number(String(n).replace(',', '.'))) ? '' : m
  );
  return t.replace(/\s+/g, ' ').replace(/^[\s\-–—:,./&]+|[\s\-–—:,./&]+$/g, '').trim();
}

function buildHeadline(l: AdListing, specs: AdSpec[]): { headline: string; subtitle: string | null } {
  const raw = safe(l.title.replace(/^\[DEMO\]\s*/i, '').replace(/^örnek\s*:\s*/i, '')) || '';
  const nums = new Set(specs.map((s) => specNumber(s.value)).filter((n): n is number => n !== null));
  const parts = raw
    .split(/\s+[-–—|]\s+|[–—|,;()]+/)
    .map((p) => cleanTitlePart(p, l, nums))
    .filter((p) => (p.match(/\p{L}/gu) || []).length >= 2);
  const cat = categoryName(l)?.replace(/\s*\(.*\)\s*/g, ' ').trim() || null;
  const headline = truncateWords(parts[0] || cat || raw || 'İlan', 46);
  const has = (hay: string, needle: string) => normalizeTurkish(hay).includes(normalizeTurkish(needle));

  let subtitle = parts.slice(1).find((p) => !has(headline, p) && p.length <= 44) || null;
  if (!subtitle && cat && !cat.split(/\s+/).some((w) => w.length > 3 && has(headline, w)) && !SERVICE_HEADLINE.test(headline)) {
    subtitle = cat;
  }
  return { headline, subtitle };
}

// ── Nakliye, dahil olanlar, fiyat ────────────────────────────

const CONDITION =
  /diğer|dışında|haric|hariç|mesafe|süresine|göre|bağlı|ek ücret|ayrıca|km|kilometre|üzeri|altı|kadar|şart|koşul|en az|minimum|yalnız|sadece|için|belirli/i;
const FREE = /ücretsiz|bedava|dahil/i;

function buildTransport(l: AdListing): string | null {
  const specs = (l.technical_specs || {}) as Record<string, unknown>;
  const flagged = l.is_transport_included === true || specs.scaffold_transport_included === true;
  const about = sentences(l.description || '').filter((s) => /nakliye|sevk(iyat)?/i.test(s));

  const free = about.find((s) => FREE.test(s) && !/değil/i.test(s));
  if (free) {
    const tidy = safe(free.replace(/(ücretsiz|dahil)d[iı]r$/iu, '$1'));
    // Kısa ve kendi kapsamını söyleyen cümle aynen kullanılır: "Menemen çevresinde nakliye ücretsiz".
    const scoped = tidy !== null && !/^(nakliye|sevkiyat)/i.test(tidy);
    if (tidy && scoped && tidy.length <= 58) return tidy;
    if (scoped || about.some((s) => CONDITION.test(s))) return flagged ? 'Nakliye koşulları ilanda' : null;
    return flagged ? 'Nakliye fiyata dahil' : null;
  }
  if (!flagged) return null;
  return about.some((s) => CONDITION.test(s)) ? 'Nakliye koşulları ilanda' : 'Nakliye fiyata dahil';
}

function buildIncluded(l: AdListing): string | null {
  const s = (l.technical_specs || {}) as Record<string, unknown>;
  const items: string[] = [];
  if (l.listing_type !== 'sale') {
    if (l.is_fuel_included) items.push('yakıt');
    if (l.is_operator_included || s.lift_operator_included === true) items.push('operatör');
  }
  if (s.installation_included === true) items.push('kurulum ve söküm');
  if (items.length === 0) return null;
  const joined = items.length > 1 ? `${items.slice(0, -1).join(', ')} ve ${items[items.length - 1]}` : items[0];
  return `${joined.charAt(0).toLocaleUpperCase('tr-TR')}${joined.slice(1)} dahil`;
}

function buildPrice(l: AdListing): AdContent['price'] {
  const s = (l.technical_specs || {}) as Record<string, unknown>;
  const cur = currencyLabel(l.currency);
  const mode = s.pricing_type || l.pricing_type;
  if (mode === 'custom_quote') return null;
  if (mode === 'unit_rate') {
    const column = unitRatePrice({ ...l, pricing_type: 'unit_rate' });
    const amount = specNumber(s.unit_price_rate) ?? column?.amount ?? null;
    const unit = unitLabel(typeof s.unit_price_unit === 'string' ? s.unit_price_unit : null) || column?.unit;
    if (amount === null || !unit) return null;
    const label = /başına$/i.test(unit) ? unit : `${unit} başına`;
    return { label, amount: `${num(amount)} ${cur}` };
  }
  const p = comparablePrices({ ...l, pricing_type: 'fixed' });
  if (p.sale) return { label: 'Satış fiyatı', amount: `${num(p.sale)} ${cur}` };
  if (p.daily) return { label: 'Günlük', amount: `${num(p.daily)} ${cur}` };
  if (p.weekly) return { label: 'Haftalık', amount: `${num(p.weekly)} ${cur}` };
  if (p.monthly) return { label: 'Aylık', amount: `${num(p.monthly)} ${cur}` };
  return null;
}

/** İlan "fiyat mesafeye göre belirlenir" diyorsa fiyat tek başına, şartsızmış gibi yazılmaz. */
function buildPriceNote(l: AdListing): string | null {
  const s = sentences(l.description || '').find((x) => /^(\p{L}+\s+)?fiyat/iu.test(x) && /göre|bağlı|değiş/i.test(x));
  const t = safe(s);
  if (!s) return null;
  return t && t.length <= 58 ? t : 'Fiyat koşulları ilanda';
}

function buildCta(l: AdListing, group: AdGroup, hasPrice: boolean): string {
  if (group === 'nakliye') return 'Nakliye Teklifi Al';
  if (group === 'hizmet') return 'Hemen Teklif Al';
  if (l.listing_type === 'sale') return group === 'malzeme' ? 'Malzeme Teklifi Al' : 'Hemen Teklif Al';
  return hasPrice || l.listing_type === 'rental' ? 'Teklif Al & Rezervasyon Yap' : 'Hemen Teklif Al';
}

// ── Dışa açılanlar ───────────────────────────────────────────

export function buildAdContent(l: AdListing): AdContent {
  const group = adGroup(l);
  const specs = buildSpecs(l, group);
  const { headline, subtitle } = buildHeadline(l, specs);
  const price = buildPrice(l);
  const places = [l.city_name, l.district_name].map((p) => p?.trim()).filter(Boolean) as string[];
  const service = SERVICE_HEADLINE.test(headline) || group === 'hizmet';
  return {
    group,
    location: places.length ? adUpper(places.join(' / ')) : null,
    lead: service ? null : l.listing_type === 'sale' ? 'SATILIK' : l.listing_type === 'rental' ? 'KİRALIK' : null,
    headline: adUpper(headline),
    subtitle: subtitle ? adUpper(subtitle) : null,
    specs,
    price,
    priceNote: price ? buildPriceNote(l) : null,
    included: buildIncluded(l),
    transport: buildTransport(l),
    cta: buildCta(l, group, price !== null),
    photos: (l.images || []).filter((u) => typeof u === 'string' && /^(https?:\/\/|\/)/.test(u)),
    companyLogo: l.company_logo || l.company?.logo_url || null,
  };
}

/**
 * Paylaşım metni. voice='owner' ilan sahibinin ağzından, 'neutral' ilanı paylaşan
 * herhangi biri için yazılır (başkasının ilanına "hizmetimiz" denmez).
 */
export function buildShareText(
  l: AdListing,
  opts: { voice: 'owner' | 'neutral'; link: string; showPrice: boolean }
): string {
  const c = buildAdContent(l);
  const { headline } = buildHeadline(l, c.specs);
  const place = l.district_name || l.city_name;
  const s = (l.technical_specs || {}) as Record<string, unknown>;
  const radius = (specNumber(s.service_radius_km) ?? 0) >= 25 && s.service_area_type === 'radius';
  const where = l.city_name
    ? radius && l.listing_type !== 'sale'
      ? `${l.city_name} ve çevresinde`
      : locative(place && place !== l.city_name ? `${l.city_name} ${place}` : l.city_name)
    : '';
  const cat = categoryName(l);
  // "Çimento", "Forklift" gibi genel adlar cümle içinde küçük harfle yazılır; marka adları olduğu gibi kalır.
  const name = cat && normalizeTurkish(cat).includes(normalizeTurkish(headline)) ? headline.toLocaleLowerCase('tr-TR') : headline;
  const what = `${c.lead === 'KİRALIK' ? 'kiralık ' : c.lead === 'SATILIK' ? 'satılık ' : ''}${name}`;
  const start = [where, what].filter(Boolean).join(' ');
  const cap = start.charAt(0).toLocaleUpperCase('tr-TR') + start.slice(1);
  const ours = /hizmeti$/i.test(cap)
    ? cap.replace(/hizmeti$/i, (m) => `${m.slice(0, -1)}imizle`)
    : c.lead
      ? `${cap} ${c.lead === 'SATILIK' ? 'ilanımızla' : 'hizmetimizle'}`
      : `${cap} hizmetimizle`;
  const intro = opts.voice === 'owner' ? `${ours} artık ŞantiyeGO'dayız!` : `${cap} ŞantiyeGO'da yayında.`;

  const lines = c.specs.map((x) => x.line);
  if (c.included) lines.push(c.included);
  if (c.transport) lines.push(c.transport);
  if (opts.showPrice && c.price) {
    lines.push(`${c.price.label}: ${c.price.amount}`);
    if (c.priceNote) lines.push(c.priceNote);
  }
  const outro =
    c.cta.includes('Rezervasyon') ? 'Detaylı bilgi ve rezervasyon için:' : 'Detaylı bilgi ve teklif için:';
  return [intro, lines.join('\n'), `${outro}\n${opts.link}`].filter(Boolean).join('\n\n');
}

function specLine(value: string, label: string): string {
  if (!label) return value;
  if (value.startsWith('Maks. ')) return `Maksimum ${value.slice(6)} ${label}`;
  // Sayısal değerler "18 metre kaldırma yüksekliği", metinler "Ölçü: 2.40 x 6.00 m" biçiminde okunur.
  if ((/^\d/.test(value) && !/^(ölçü|kalınlık|en az|dayanım)/.test(label)) || / bazında$/.test(value)) {
    return `${value.replace(/ m$/, ' metre')} ${label}`;
  }
  return `${label.charAt(0).toLocaleUpperCase('tr-TR')}${label.slice(1)}: ${value}`;
}
