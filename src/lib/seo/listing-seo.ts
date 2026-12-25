/** İlanın gerçek alanlarından otomatik SEO başlığı ve açıklaması. Bilinmeyen bilgi yazılmaz. */
import type { Listing } from '@/types/database';
import { visibleSpecs } from '@/lib/utils/listing-specs';
import { pricePoints, scopeLabel, type PricedListing } from '@/lib/seo/prices';
import { clip, formatTL, locative } from '@/lib/seo/turkish';

const TITLE_MAX = 65;
const low = (s: string) => s.toLocaleLowerCase('tr');
const has = (text: string, part?: string | null) => !!part && low(text).includes(low(part));

export function cleanListingTitle(title: string): string {
  return title.replace(/^\[DEMO\]\s*/i, '').trim();
}

const TYPE_WORD: Record<string, string> = { rental: 'Kiralık', sale: 'Satılık' };

/**
 * "İzmir Kiralık Manitou – 18 Metre, 4 Ton Teleskopik Forklift" + Menemen
 *   → "İzmir Menemen Kiralık Manitou – 18 Metre, 4 Ton Teleskopik Forklift"
 */
export function listingSeoTitle(l: Listing): string {
  // "|" sonrası genelde ikinci bir slogandır; başlıkta yer kaplamasın.
  let core = cleanListingTitle(l.title).split('|')[0].trim().replace(/\s+/g, ' ');
  const typeWord = TYPE_WORD[l.listing_type];
  if (typeWord && !/kiral|satılık|satış|hizmet/i.test(low(core))) core = `${typeWord} ${core}`;

  const { city_name: city, district_name: district } = l;
  const showDistrict = district && !has(core, district) ? district : '';
  if (city && has(core, city)) {
    if (showDistrict) {
      const at = low(core).indexOf(low(city)) + city.length;
      const next = `${core.slice(0, at)} ${showDistrict}${core.slice(at)}`;
      if (next.length <= TITLE_MAX) core = next;
    }
  } else if (city) {
    core = `${[city, showDistrict].filter(Boolean).join(' ')} ${core}`;
  }

  const tonnage = String(l.technical_specs?.tonnage ?? '').trim();
  if (/^\d+([.,]\d+)?$/.test(tonnage) && !/\bton/i.test(core) && core.length + tonnage.length + 7 <= TITLE_MAX) {
    core = `${core} – ${tonnage} Ton`;
  }
  return clip(core, TITLE_MAX + 5);
}

/** Yıl, tonaj gibi sayılar birimiyle: "Tonaj 4 ton", "Bom uzunluğu 18 m" */
export function specSentence(l: Pick<Listing, 'technical_specs'>, max = 3): string {
  return visibleSpecs(l.technical_specs as Record<string, unknown>)
    .filter((s) => !['Hizmet yarıçapı', 'Çalışma saati', 'En az sipariş miktarı', 'Durum'].includes(s.label))
    .slice(0, max)
    .map((s) => `${low(s.label)} ${s.value}`)
    .join(', ');
}

export function listingSeoDescription(l: Listing): string {
  const place = [l.city_name, l.district_name].filter(Boolean).join(' ');
  const category = (l.category?.name || l.category_name || '').replace(/\s*\([^)]*\)/g, '');
  const price = pricePoints(l as unknown as PricedListing)[0];
  const parts: string[] = [];
  const type = TYPE_WORD[l.listing_type];
  if (place && category) parts.push(`${locative(place)} ${type ? `${low(type)} ` : ''}${low(category)}.`);
  const specs = specSentence(l, 2);
  if (specs) parts.push(`${specs.charAt(0).toLocaleUpperCase('tr')}${specs.slice(1)}.`);
  if (price) {
    parts.push(
      l.listing_type === 'sale'
        ? `Fiyat ${formatTL(price.amount)}.`
        : `${formatTL(price.amount)} / ${price.unit}, ${scopeLabel(l as unknown as PricedListing)}.`,
    );
  } else {
    parts.push('Fiyat için ücretsiz teklif alın.');
  }
  parts.push((l.description || '').replace(/\s+/g, ' ').trim());
  return clip(parts.filter(Boolean).join(' '), 160);
}
