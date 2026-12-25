/** Kategori ve lokasyon sayfalarının metni: yalnız sayfadaki gerçek ilanlardan üretilir. */
import type { Listing } from '@/types/database';
import { visibleSpecs } from '@/lib/utils/listing-specs';
import { pricePoints, scopeLabel, type PricedListing } from '@/lib/seo/prices';
import { cleanListingTitle } from '@/lib/seo/listing-seo';
import { formatTL, locative } from '@/lib/seo/turkish';

export interface SpecTable {
  columns: string[];
  rows: { href: string; name: string; values: string[] }[];
}

const priced = (l: Listing) => l as unknown as PricedListing;
const lower = (s: string) => s.toLocaleLowerCase('tr');
const SKIP_SPECS = new Set(['En az sipariş miktarı', 'Çalışma saati']);

/** En az bir ilanda dolu olan en fazla 4 özellik; hiç yoksa null. */
export function specTable(listings: Listing[]): SpecTable | null {
  const specs = listings.map((l) => new Map(visibleSpecs(l.technical_specs as Record<string, unknown>).map((s) => [s.label, s.value])));
  const counts = new Map<string, number>();
  for (const m of specs) for (const k of m.keys()) if (!SKIP_SPECS.has(k)) counts.set(k, (counts.get(k) || 0) + 1);
  const columns = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k);
  if (columns.length === 0) return null;
  return {
    columns,
    rows: listings.map((l, i) => ({
      href: `/ilan/${l.slug || l.id}`,
      name: cleanListingTitle(l.title),
      values: columns.map((c) => specs[i].get(c) || '–'),
    })),
  };
}

export function priceRows(listings: Listing[]) {
  return listings.flatMap((l) =>
    pricePoints(priced(l)).map((p) => ({
      href: `/ilan/${l.slug || l.id}`,
      name: cleanListingTitle(l.title),
      place: [l.city_name, l.district_name].filter(Boolean).join(', '),
      price: `${formatTL(p.amount)}${p.unit === 'satış' ? '' : ` / ${p.unit}`}`,
      scope: l.listing_type === 'sale' ? 'Satış fiyatı' : scopeLabel(priced(l)),
    })),
  );
}

export const supplierNames = (listings: Listing[]) =>
  [...new Set(listings.map((l) => (l.company?.name || l.company_name || '').trim()).filter(Boolean))];

/** "Şu anda İstanbul'da 2 kiralık vinç ilanı yayında (Esenyurt). ..." */
export function factSentence(listings: Listing[], total: number, place: string, subject: string): string {
  if (total === 0) return '';
  const where = place ? locative(place) : "Türkiye'de";
  const districts = [...new Set(listings.map((l) => l.district_name).filter(Boolean))] as string[];
  const operator = listings.filter((l) => l.is_operator_included).length;
  const prices = priceRows(listings);
  const parts = [
    `Şu anda ${where} yayında ${total} ${lower(subject)} ilanı var${districts.length ? ` (${districts.slice(0, 5).join(', ')})` : ''}.`,
  ];
  if (operator > 0) parts.push(`${operator === total ? 'Tamamında' : `${operator} ilanda`} operatör dahil.`);
  if (prices.length === 0) parts.push('Firmalar bu ilanlarda fiyat yazmamış; işinize göre teklif veriyorlar.');
  else if (prices.length === 1) parts.push(`Fiyatı yazılı ilan: ${prices[0].price} (${lower(prices[0].scope)}).`);
  else parts.push(`${prices.length} fiyat yazılı; aşağıdaki tabloda kapsamlarıyla görebilirsiniz.`);
  return parts.join(' ');
}

export function landingFaq(p: { place: string; subject: string; listings: Listing[]; total: number; service?: boolean }) {
  const { place, listings, total } = p;
  const subject = lower(p.subject);
  const where = place ? locative(place) : "Türkiye'de";
  const prices = priceRows(listings);
  const suppliers = supplierNames(listings);
  const faq: { q: string; a: string }[] = [];
  faq.push({
    q: `${where} ${subject} fiyatı ne kadar?`,
    a: prices.length
      ? `Yayındaki ilanlarda yazan fiyatlar: ${prices.slice(0, 4).map((r) => `${r.price} (${lower(r.scope)})`).join('; ')}. Tek ilan piyasa ortalaması sayılmaz; işinize özel fiyat için teklif isteyin.`
      : 'Yayındaki ilanlarda fiyat yazmıyor, çünkü fiyat işin süresine, yerine ve kapsamına göre değişiyor. İhtiyacınızı yazarsanız firmalar size özel fiyat verir.',
  });
  if (total > 0 && listings.some((l) => l.listing_type === 'rental')) {
    const inc = listings.filter((l) => l.is_operator_included).length;
    faq.push({
      q: 'Operatör, yakıt ve nakliye fiyata dahil mi?',
      a: `İlana göre değişir. Bu sayfadaki ${listings.length} ilandan ${inc} tanesinde operatör, ${listings.filter((l) => l.is_fuel_included).length} tanesinde yakıt, ${listings.filter((l) => l.is_transport_included).length} tanesinde nakliye dahil. Her ilanın sayfasında ayrı ayrı yazar.`,
    });
  }
  if (suppliers.length) {
    faq.push({
      q: `${where} hangi firmalar ilan veriyor?`,
      a: `Şu anda bu sayfada ${suppliers.slice(0, 6).join(', ')} ilanları var. Yeni ilan yayınlandığında liste kendiliğinden güncellenir.`,
    });
  }
  faq.push({
    q: 'Teklif istemek ücretli mi?',
    a: 'Hayır. İhtiyacınızı bir kez yazarsınız; uygun firmalar fiyat verir. Teklif istemek ücretsizdir ve sizi satın almaya zorlamaz.',
  });
  return faq;
}
