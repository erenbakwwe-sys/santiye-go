/**
 * Kategori ve şehir+kategori sayfalarının başlık/açıklama metinleri.
 * Satılık ürüne "Kiralama", nakliye hizmetine "Kiralık" yazılmaması için tür, sayfadaki gerçek
 * ilanlardan; ilan yoksa kategorinin genel yapısından belirlenir.
 */
import { CATEGORIES } from '@/lib/mock-data';
import { categoryKeywords } from '@/lib/seo/category-keywords';

export type OfferKind = 'rental' | 'sale' | 'service' | 'mixed';

const SERVICE_MAINS = new Set(['nakliye', 'insaat-hizmetleri']);
const SALE_MAINS = new Set(['yapi-malzemeleri', 'is-makinesi-yedek-parca']);

export function mainCategoryOf(slug: string) {
  return CATEGORIES.find((c) => c.slug === slug || c.subcategories?.some((s) => s.slug === slug));
}

export function offerKind(categorySlug: string, listings: ReadonlyArray<{ listing_type?: string | null }> = []): OfferKind {
  const main = mainCategoryOf(categorySlug)?.slug || '';
  if (SERVICE_MAINS.has(main)) return 'service';
  const types = new Set(listings.map((l) => l.listing_type).filter(Boolean));
  if (types.size === 1) {
    const only = [...types][0];
    if (only === 'rental' || only === 'sale' || only === 'service') return only;
  }
  if (types.size > 1) return 'mixed';
  return SALE_MAINS.has(main) ? 'sale' : 'mixed';
}

const KIND_PREFIX: Record<OfferKind, string> = {
  rental: 'Kiralık ',
  sale: 'Satılık ',
  mixed: 'Kiralık ve Satılık ',
  service: '',
};

const sentenceCase = (s: string) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);

/** "Vinç (Mobil / Kule)" → "Vinç": parantezli açıklama başlıkta yer kaplamasın. */
export const shortCategoryName = (name: string) => name.replace(/\s*\([^)]*\)/g, '').trim();

/** "Kiralık Vinç", "Satılık Çimento", "Kamyon Kiralama" */
export const kindName = (categoryName: string, kind: OfferKind) => `${KIND_PREFIX[kind]}${shortCategoryName(categoryName)}`;

/** place boşsa Türkiye geneli kategori sayfası. */
export function landingTexts(place: string, categoryName: string, kind: OfferKind, slug = '') {
  const keywords = categoryKeywords(slug);
  const name = kindName(categoryName, kind);
  const prefix = place ? `${place} ` : '';
  return {
    heading: `${prefix}${name} İlanları ve Fiyatları`,
    title: `${prefix}${name} Fiyatları ve İlanları`,
    description: `${place || 'Türkiye'} genelindeki ${name.toLocaleLowerCase('tr')} ilanlarını karşılaştırın, tedarikçilerden ücretsiz fiyat teklifi alın.${
      keywords.length ? ` ${sentenceCase(keywords.slice(0, 3).join(', '))}.` : ''
    }`,
    keywords,
  };
}
