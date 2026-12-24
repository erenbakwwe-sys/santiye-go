/**
 * WhatsApp botu – kategoriye göre sorulan ilan alanları, soru metinleri, özet ve ilan kaydına dönüşüm.
 * Alanlar sitedeki ilan formundan (firma-paneli/yeni-ilan + attribute-service) alınmıştır;
 * technical_specs anahtarları ilan detayındaki etiketlerle (utils/listing-specs) aynıdır.
 */
import type { CategoryInfo, DraftData, EditTarget, FieldKey, ListRow, OutboundMessage } from './types';
import { formatNumber, formatTL, norm, toSlug, truncate } from './text';

export const MAX_PHOTOS = 8;

export const GROUP_MACHINES = 'is-makineleri';
export const GROUP_MATERIALS = 'yapi-malzemeleri';
export const GROUP_TRANSPORT = 'nakliye';
export const GROUP_PARTS = 'is-makinesi-yedek-parca';

/** Malzeme satış birimleri (attribute-service: material_unit seçenekleri). key = listings.price_unit */
export const MATERIAL_UNITS: { key: string; label: string; short: string }[] = [
  { key: 'torba', label: 'Torba (50 kg)', short: 'torba' },
  { key: 'ton', label: 'Ton', short: 'ton' },
  { key: 'm3', label: 'm³ (Metreküp)', short: 'm³' },
  { key: 'm2', label: 'm² (Metrekare)', short: 'm²' },
  { key: 'palet', label: 'Palet', short: 'palet' },
  { key: 'adet', label: 'Adet', short: 'adet' },
  { key: 'mt', label: 'Metretül', short: 'metre' },
];

export function unitByKey(key: string | null | undefined) {
  return MATERIAL_UNITS.find((u) => u.key === key) || null;
}

/** "ton", "metreküp", "m3", "torba" gibi yazımları birim anahtarına çevirir. */
export function matchUnit(text: string | null | undefined): string | null {
  const n = norm(text || '');
  if (!n) return null;
  const direct = MATERIAL_UNITS.find((u) => u.key === n);
  if (direct) return direct.key;
  if (/\b(torba|cuval)\b/.test(n)) return 'torba';
  if (/\b(ton)\b/.test(n)) return 'ton';
  if (/(m3|metrekup|metre kup|kup)\b/.test(n)) return 'm3';
  if (/(m2|metrekare|metre kare)\b/.test(n)) return 'm2';
  if (/\bpalet\b/.test(n)) return 'palet';
  if (/\b(adet|tane)\b/.test(n)) return 'adet';
  if (/\b(metretul|metre tul|mt|metre)\b/.test(n)) return 'mt';
  return null;
}

interface FieldDef {
  key: FieldKey;
  required: boolean;
  /** Bu alan bu taslak için sorulur mu? */
  applies?: (d: DraftData) => boolean;
}

const COMMON_TAIL: FieldDef[] = [
  { key: 'location', required: true },
  { key: 'price', required: true },
  { key: 'price_period', required: true, applies: (d) => d.listing_type === 'rental' && d.group !== GROUP_MATERIALS && !d.price_on_request && !!d.price },
  { key: 'description', required: false },
];

const GROUP_FIELDS: Record<string, FieldDef[]> = {
  [GROUP_MACHINES]: [
    { key: 'brand_model', required: true },
    { key: 'year', required: false },
    { key: 'condition', required: false, applies: (d) => d.listing_type === 'sale' },
    { key: 'working_hours', required: false },
    ...COMMON_TAIL,
  ],
  [GROUP_MATERIALS]: [
    { key: 'title', required: true },
    { key: 'unit', required: true },
    { key: 'quantity', required: false },
    ...COMMON_TAIL,
  ],
  [GROUP_TRANSPORT]: [
    { key: 'title', required: true },
    { key: 'capacity', required: false },
    ...COMMON_TAIL,
  ],
  [GROUP_PARTS]: [
    { key: 'title', required: true },
    { key: 'brand_model', required: false },
    { key: 'condition', required: false },
    ...COMMON_TAIL,
  ],
};

/** Bilinmeyen bir ana kategori için (ileride eklenirse) güvenli varsayılan. */
const DEFAULT_FIELDS: FieldDef[] = [{ key: 'title', required: true }, ...COMMON_TAIL];

export function fieldsFor(d: DraftData): FieldDef[] {
  const defs = (d.group && GROUP_FIELDS[d.group]) || DEFAULT_FIELDS;
  return defs.filter((f) => !f.applies || f.applies(d));
}

export function isRequired(d: DraftData, key: FieldKey): boolean {
  return fieldsFor(d).find((f) => f.key === key)?.required ?? false;
}

export function hasValue(d: DraftData, key: FieldKey): boolean {
  switch (key) {
    case 'title':
      return !!d.title;
    case 'brand_model':
      return !!d.brand_model;
    case 'year':
      return typeof d.year === 'number';
    case 'condition':
      return !!d.condition;
    case 'working_hours':
      return typeof d.working_hours === 'number';
    case 'unit':
      return !!d.unit;
    case 'quantity':
      return typeof d.quantity === 'number';
    case 'capacity':
      return !!d.capacity;
    case 'location':
      return typeof d.city_id === 'number' && typeof d.district_id === 'number';
    case 'price':
      return d.price_on_request === true || typeof d.price === 'number';
    case 'price_period':
      return !!d.price_period;
    case 'description':
      return !!d.description;
  }
}

/** Sorulmamış ve doldurulmamış ilk alan; hepsi tamamsa null. */
export function nextMissingField(d: DraftData): FieldKey | null {
  const skipped = new Set(d.skipped || []);
  for (const f of fieldsFor(d)) {
    if (hasValue(d, f.key)) continue;
    if (!f.required && skipped.has(f.key)) continue;
    return f.key;
  }
  return null;
}

function subject(d: DraftData): string {
  if (d.group === GROUP_MACHINES) return 'Makine';
  if (d.group === GROUP_PARTS) return 'Parça';
  if (d.group === GROUP_TRANSPORT) return 'Araç';
  return 'Ürün';
}

/** Bir alan için tek soruluk mesaj. */
export function questionFor(key: FieldKey, d: DraftData): OutboundMessage {
  switch (key) {
    case 'brand_model':
      if (d.group === GROUP_PARTS) {
        return {
          type: 'buttons',
          body: 'Hangi marka ve model makineye uyuyor? Örneğin: CAT 320D',
          buttons: [{ id: 'skip', title: 'Bilmiyorum' }],
        };
      }
      return { type: 'text', body: 'Makinenin marka ve modeli nedir? Örneğin: JCB 3CX' };
    case 'title':
      if (d.group === GROUP_PARTS) return { type: 'text', body: 'Hangi parçayı satıyorsunuz? Örneğin: CAT 320D hidrolik pompa' };
      if (d.group !== GROUP_MATERIALS && d.group !== GROUP_TRANSPORT) {
        return { type: 'text', body: 'Ne ilan etmek istiyorsunuz, kısaca yazar mısınız? Örneğin: 3x7 metre ofis konteyneri' };
      }
      return d.group === GROUP_TRANSPORT
        ? { type: 'text', body: 'Aracınızı ya da hizmetinizi kısaca yazar mısınız? Örneğin: 10 teker damperli kamyon' }
        : { type: 'text', body: "Hangi ürünü satıyorsunuz? Örneğin: C30 hazır beton ya da 12'lik nervürlü demir" };
    case 'year':
      return { type: 'buttons', body: 'Model yılı kaç? Örneğin: 2018', buttons: [{ id: 'skip', title: 'Bilmiyorum' }] };
    case 'condition':
      return {
        type: 'buttons',
        body: `${subject(d)} sıfır mı, ${d.group === GROUP_PARTS ? 'çıkma mı' : 'ikinci el mi'}?`,
        buttons: [
          { id: 'cond_new', title: 'Sıfır' },
          { id: 'cond_used', title: d.group === GROUP_PARTS ? 'Çıkma' : 'İkinci el' },
        ],
      };
    case 'working_hours':
      return { type: 'buttons', body: 'Çalışma saati kaç? Örneğin: 5.200 saat', buttons: [{ id: 'skip', title: 'Bilmiyorum' }] };
    case 'unit':
      return {
        type: 'list',
        body: 'Hangi birimle satıyorsunuz?',
        button: 'Birim seçin',
        rows: MATERIAL_UNITS.map((u) => ({ id: `unit_${u.key}`, title: u.label })),
      };
    case 'quantity': {
      const u = unitByKey(d.unit);
      return {
        type: 'buttons',
        body: `Elinizde ne kadar var? Örneğin: 500${u ? ` ${u.short}` : ''}`,
        buttons: [{ id: 'skip', title: 'Geç' }],
      };
    }
    case 'capacity':
      return { type: 'buttons', body: 'Taşıma kapasitesi ne kadar? Örneğin: 25 ton', buttons: [{ id: 'skip', title: 'Geç' }] };
    case 'location':
      if (typeof d.city_id === 'number' && typeof d.district_id !== 'number') {
        return { type: 'text', body: `${d.city_name} içinde hangi ilçe?` };
      }
      return {
        type: 'text',
        body: `${subject(d)} hangi il ve ilçede? Örneğin: İstanbul Esenyurt. İsterseniz konum da gönderebilirsiniz.`,
      };
    case 'price': {
      let body: string;
      if (d.group === GROUP_MATERIALS) {
        const u = unitByKey(d.unit);
        body = `${u ? `${capitalize(u.short)} başına` : 'Birim'} fiyatınız ne kadar? Örneğin: 2.500 TL`;
      } else if (d.listing_type === 'rental') {
        body = 'Kiralama fiyatı ne kadar? Örneğin: günlük 8.000 TL ya da aylık 150.000 TL';
      } else {
        body = `Satış fiyatı ne kadar? Örneğin: ${d.group === GROUP_MACHINES ? '1.200.000' : '25.000'} TL`;
      }
      return { type: 'buttons', body, buttons: [{ id: 'price_quote', title: 'Teklif alınır' }] };
    }
    case 'price_period':
      return {
        type: 'buttons',
        body: `${formatTL(d.price || 0)} hangi süre için?`,
        buttons: [
          { id: 'period_daily', title: 'Günlük' },
          { id: 'period_weekly', title: 'Haftalık' },
          { id: 'period_monthly', title: 'Aylık' },
        ],
      };
    case 'description':
      return {
        type: 'buttons',
        body: 'Eklemek istediğiniz kısa bir açıklama var mı? Örneğin: bakımlı, operatörlü verilir.',
        buttons: [{ id: 'skip', title: 'Açıklama yok' }],
      };
  }
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1) : s;
}

export function categoryBySlug(categories: CategoryInfo[], slug: string | null | undefined): CategoryInfo | null {
  if (!slug) return null;
  return categories.find((c) => c.slug === slug) || null;
}

export function groupsOf(categories: CategoryInfo[]): CategoryInfo[] {
  return categories.filter((c) => !c.parentSlug);
}

export function childrenOf(categories: CategoryInfo[], group: string): CategoryInfo[] {
  return categories.filter((c) => c.parentSlug === group);
}

/** "JCB (Beko Loder)" -> ana ad "JCB", parantez "Beko Loder". */
function splitCategoryName(name: string): { base: string; paren: string | null } {
  const m = name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  return m ? { base: m[1].trim(), paren: m[2].trim() } : { base: name.trim(), paren: null };
}

/** İlan başlığı: kullanıcının yazdığı ya da marka/model + kategori. */
export function composeTitle(d: DraftData, categories: CategoryInfo[]): string {
  if (d.title) return d.title;
  const cat = categoryBySlug(categories, d.category_slug);
  if (d.brand_model && cat) {
    const { base, paren } = splitCategoryName(cat.name);
    const bm = norm(d.brand_model);
    const firstWord = norm(base).split(' ')[0];
    if (firstWord && bm.includes(firstWord)) return paren && !bm.includes(norm(paren)) ? `${d.brand_model} ${paren}` : d.brand_model;
    return `${d.brand_model} ${base}`;
  }
  return d.brand_model || cat?.name || 'İlan';
}

function conditionLabel(d: DraftData): string | null {
  return d.condition === 'new' ? 'Sıfır' : d.condition === 'used' ? (d.group === GROUP_PARTS ? 'Çıkma (kullanılmış)' : 'İkinci el') : null;
}

const PERIOD_LABEL: Record<string, string> = { daily: 'günlük', weekly: 'haftalık', monthly: 'aylık' };

export function priceLabel(d: DraftData): string {
  if (d.price_on_request) return 'Teklif alınır';
  if (typeof d.price !== 'number') return '-';
  if (d.group === GROUP_MATERIALS) {
    const u = unitByKey(d.unit);
    return `${formatTL(d.price)}${u ? ` / ${u.short}` : ''}`;
  }
  if (d.listing_type === 'rental' && d.price_period) return `${formatTL(d.price)} (${PERIOD_LABEL[d.price_period]})`;
  return formatTL(d.price);
}

/** Açıklama verilmediyse yalnızca kullanıcının verdiği bilgilerden kurulan sade metin (uydurma yok). */
export function composeDescription(d: DraftData, categories: CategoryInfo[]): string {
  if (d.description) return d.description;
  const parts: string[] = [];
  const cat = categoryBySlug(categories, d.category_slug);
  const title = composeTitle(d, categories);
  const kind = d.listing_type === 'rental' ? 'Kiralık' : 'Satılık';
  parts.push(`${kind} ${title}${cat && !title.includes(cat.name) ? ` (${cat.name})` : ''}.`);
  if (typeof d.year === 'number') parts.push(`Model yılı ${d.year}.`);
  const cond = conditionLabel(d);
  if (cond) parts.push(`${cond}.`);
  if (typeof d.working_hours === 'number') parts.push(`${formatNumber(d.working_hours)} çalışma saatinde.`);
  if (typeof d.quantity === 'number') {
    const u = unitByKey(d.unit);
    parts.push(`Mevcut miktar: ${formatNumber(d.quantity)}${u ? ` ${u.short}` : ''}.`);
  }
  if (d.capacity) parts.push(`Kapasite: ${d.capacity}.`);
  if (d.city_name) parts.push(`Konum: ${d.city_name}${d.district_name ? ` / ${d.district_name}` : ''}.`);
  return parts.join(' ');
}

export function summaryText(d: DraftData, categories: CategoryInfo[]): string {
  const cat = categoryBySlug(categories, d.category_slug);
  const group = categoryBySlug(categories, d.group);
  const lines: string[] = ['İlanınızın özeti:', ''];
  const add = (label: string, value: string | null | undefined) => {
    if (value) lines.push(`• ${label}: ${value}`);
  };
  add('Kategori', [group?.name, cat?.name].filter(Boolean).join(' › '));
  add('İlan tipi', d.listing_type === 'rental' ? 'Kiralık' : d.listing_type === 'sale' ? 'Satılık' : null);
  add('Başlık', composeTitle(d, categories));
  if (d.group === GROUP_MACHINES) add('Marka / model', d.brand_model);
  if (d.group === GROUP_PARTS) add('Uyumlu makine', d.brand_model);
  add('Model yılı', typeof d.year === 'number' ? String(d.year) : null);
  add('Durum', conditionLabel(d));
  add('Çalışma saati', typeof d.working_hours === 'number' ? formatNumber(d.working_hours) : null);
  add('Birim', unitByKey(d.unit)?.label);
  add('Miktar', typeof d.quantity === 'number' ? `${formatNumber(d.quantity)}${unitByKey(d.unit) ? ` ${unitByKey(d.unit)!.short}` : ''}` : null);
  add('Kapasite', d.capacity);
  add('Konum', d.city_name ? `${d.city_name}${d.district_name ? ` / ${d.district_name}` : ''}` : null);
  add('Fiyat', priceLabel(d));
  add('Açıklama', d.description ? truncate(d.description, 180) : 'Yok');
  add('Fotoğraf', `${(d.photos || []).length} adet`);
  add('Firma', d.company_name || 'Yok');
  add('Yetkili', d.contact_name);
  lines.push('', 'Bilgiler doğru mu?');
  return truncate(lines.join('\n'), 1000);
}

/** "Düzenle" listesi: bu taslakta anlamlı alanlar (WhatsApp listesi en fazla 10 satır). */
export function editRows(d: DraftData): ListRow[] {
  const label: Partial<Record<EditTarget, string>> = {
    category: 'Kategori',
    listing_type: 'Satılık / kiralık',
    title: d.group === GROUP_TRANSPORT ? 'Araç / hizmet' : 'Ürün adı',
    brand_model: d.group === GROUP_PARTS ? 'Uyumlu makine' : 'Marka / model',
    year: 'Model yılı',
    condition: d.group === GROUP_PARTS ? 'Sıfır / çıkma' : 'Sıfır / ikinci el',
    working_hours: 'Çalışma saati',
    unit: 'Birim',
    quantity: 'Miktar',
    capacity: 'Kapasite',
    location: 'Konum',
    price: 'Fiyat',
    description: 'Açıklama',
    photos: 'Fotoğraflar',
    seller: 'Firma / yetkili adı',
  };
  const fieldKeys = fieldsFor(d)
    .map((f) => f.key)
    .filter((k) => k !== 'price_period');
  const typeKeys: EditTarget[] = d.group === GROUP_PARTS ? ['category'] : ['category', 'listing_type'];
  const preferred: EditTarget[] = [...typeKeys, ...fieldKeys, 'photos', 'seller'];
  // 10 satır sınırı: önce kategori/tip, sonra alanlar; taşarsa en az kullanılanları at
  const dropOrder: EditTarget[] = ['listing_type', 'category', 'quantity', 'capacity', 'working_hours', 'year'];
  let rows = preferred;
  for (const drop of dropOrder) {
    if (rows.length <= 10) break;
    rows = rows.filter((r) => r !== drop);
  }
  return rows.slice(0, 10).map((k) => ({ id: `edit_${k}`, title: label[k] || k }));
}

// ---------------------------------------------------------------------------------------------
// İlan kaydına dönüşüm
// ---------------------------------------------------------------------------------------------

export interface ListingRecordInput {
  categoryId: string;
  listingType: 'sale' | 'rental';
  title: string;
  slug: string;
  description: string;
  cityId: number;
  districtId: number;
  lat: number | null;
  lng: number | null;
  priceDaily: number | null;
  priceWeekly: number | null;
  priceMonthly: number | null;
  priceSale: number | null;
  pricingType: 'fixed' | 'custom_quote' | 'unit_rate';
  priceUnit: string | null;
  stockQuantity: number | null;
  technicalSpecs: Record<string, unknown>;
  images: string[];
}

export function toListingRecord(d: DraftData, categories: CategoryInfo[], now: Date): ListingRecordInput | null {
  const cat = categoryBySlug(categories, d.category_slug);
  if (!cat || !d.listing_type || typeof d.city_id !== 'number' || typeof d.district_id !== 'number') return null;

  const title = truncate(composeTitle(d, categories), 150);
  const isMaterial = d.group === GROUP_MATERIALS;
  const quote = d.price_on_request === true || typeof d.price !== 'number';
  const price = quote ? null : (d.price as number);

  let priceDaily: number | null = null;
  let priceWeekly: number | null = null;
  let priceMonthly: number | null = null;
  let priceSale: number | null = null;
  let pricingType: ListingRecordInput['pricingType'] = quote ? 'custom_quote' : 'fixed';
  let priceUnit: string | null = null;

  if (!quote) {
    if (isMaterial) {
      pricingType = 'unit_rate';
      priceUnit = d.unit || null;
      if (d.listing_type === 'sale') priceSale = price;
      else priceDaily = price;
    } else if (d.listing_type === 'sale') {
      priceSale = price;
    } else if (d.price_period === 'weekly') {
      priceWeekly = price;
    } else if (d.price_period === 'monthly') {
      priceMonthly = price;
    } else {
      priceDaily = price;
    }
  }

  const specs: Record<string, unknown> = { pricing_type: pricingType, service_area_type: 'radius' };
  const isPart = d.group === GROUP_PARTS;
  if (d.brand_model) specs[isPart ? 'compatible_model' : 'brand_model'] = d.brand_model;
  if (typeof d.year === 'number') specs.year = d.year;
  if (d.condition && isPart) specs.condition = d.condition === 'new' ? 'Sıfır' : 'Çıkma (kullanılmış)';
  else if (d.condition) specs.condition = d.condition === 'new' ? 'sıfır' : 'ikinci_el';
  if (typeof d.working_hours === 'number') specs.working_hours = d.working_hours;
  if (isMaterial && d.unit) {
    specs.material_unit = unitByKey(d.unit)?.label || d.unit;
    specs.unit_price_unit = d.unit;
  }
  if (d.capacity) specs.haulage_capacity = d.capacity;

  return {
    categoryId: cat.id,
    listingType: d.listing_type,
    title,
    slug: `${toSlug(title) || 'ilan'}-${now.getTime().toString(36)}`,
    description: composeDescription(d, categories),
    cityId: d.city_id,
    districtId: d.district_id,
    lat: typeof d.lat === 'number' ? d.lat : null,
    lng: typeof d.lng === 'number' ? d.lng : null,
    priceDaily,
    priceWeekly,
    priceMonthly,
    priceSale,
    pricingType,
    priceUnit,
    stockQuantity: typeof d.quantity === 'number' ? Math.max(1, Math.round(d.quantity)) : null,
    technicalSpecs: specs,
    images: (d.photos || []).slice(0, MAX_PHOTOS),
  };
}
