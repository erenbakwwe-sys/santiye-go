// Yeni ilan formunun taslağı: yazılanlar ve yüklenen fotoğraflar tarayıcıda saklanır,
// sayfa yenilense, oturum düşüp girişe gidilse ya da sekme kapansa da kaybolmaz.
import { parseDraft, serializeDraft } from './form-draft';

export const LISTING_DRAFT_KEY = 'santiyego_listing_draft_v1';
export const LISTING_DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const MAX_IMAGES = 10;
const MAX_STEP = 4;

export const LISTING_DRAFT_FIELDS = [
  'title', 'description', 'categoryId', 'listingType',
  'pricingType', 'priceDaily', 'priceWeekly', 'priceMonthly', 'priceSale', 'priceUnitRate', 'priceUnit',
  'minOrderQty', 'deliveryAvailable', 'deliveryMaxDistance',
  'serviceAreaType', 'serviceRadiusKm', 'scopeDescription', 'teamSize', 'experienceYears', 'hasLicenseDoc',
  'isOperatorIncluded', 'isFuelIncluded', 'isTransportIncluded',
  'cityId', 'districtId', 'addressDetail', 'lat', 'lng',
] as const;

type Primitive = string | number | boolean;

export interface ListingDraft {
  fields: Record<string, Primitive>;
  images: string[];
  specs: Record<string, Primitive>;
  serviceCityIds: number[];
  step: number;
}

export function encodeListingDraft(draft: ListingDraft, now: number): string {
  return JSON.stringify({
    v: 1,
    savedAt: now,
    fields: JSON.parse(serializeDraft(draft.fields)),
    images: draft.images,
    specs: JSON.parse(serializeDraft(draft.specs)),
    serviceCityIds: draft.serviceCityIds,
    step: draft.step,
  });
}

// Yalnız kullanıcının kendi yazdığı alanlar taslak sayılır; şehir, fiyat türü gibi
// varsayılanlarla dolu boş form "geri yüklendi" uyarısı çıkarmasın.
const USER_TYPED_FIELDS = [
  'title', 'description', 'categoryId', 'priceDaily', 'priceWeekly', 'priceMonthly', 'priceSale',
  'priceUnitRate', 'minOrderQty', 'deliveryMaxDistance', 'scopeDescription', 'addressDetail',
];

function hasContent(fields: Record<string, Primitive>): boolean {
  return USER_TYPED_FIELDS.some((k) => typeof fields[k] === 'string' && (fields[k] as string).trim() !== '');
}

export function decodeListingDraft(raw: string | null | undefined, now: number): ListingDraft | null {
  if (!raw) return null;
  let obj: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    obj = parsed as Record<string, unknown>;
  } catch {
    return null;
  }
  if (obj.v !== 1 || typeof obj.savedAt !== 'number') return null;
  if (now - obj.savedAt > LISTING_DRAFT_MAX_AGE_MS) return null;

  const fields = parseDraft(JSON.stringify(obj.fields ?? {}), LISTING_DRAFT_FIELDS) ?? {};
  const images = Array.isArray(obj.images)
    ? obj.images.filter((u): u is string => typeof u === 'string' && /^https?:\/\//.test(u)).slice(0, MAX_IMAGES)
    : [];
  const specsObj = obj.specs && typeof obj.specs === 'object' && !Array.isArray(obj.specs) ? obj.specs : {};
  const specs = parseDraft(JSON.stringify(specsObj), Object.keys(specsObj)) ?? {};
  const serviceCityIds = Array.isArray(obj.serviceCityIds)
    ? obj.serviceCityIds.filter((n): n is number => Number.isInteger(n) && n > 0 && n < 1000)
    : [];
  const step = typeof obj.step === 'number' && Number.isFinite(obj.step)
    ? Math.min(Math.max(Math.trunc(obj.step), 0), MAX_STEP)
    : 0;

  if (!hasContent(fields) && images.length === 0) return null;
  return { fields, images, specs, serviceCityIds, step };
}
