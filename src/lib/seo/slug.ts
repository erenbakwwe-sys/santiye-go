/**
 * ŞantiyeGO – SEO SLUG & PROGRAMMATIC URL HELPER
 * Türkçe karakterleri uluslararası standartta temiz URL slug'ına dönüştürür.
 */

import { CATEGORIES, CITIES, DISTRICTS } from '@/lib/mock-data';
import { Category, City, District } from '@/types/database';

/**
 * Tek ve merkezi adres (slug) üretici. Veritabanındaki public.slugify_tr ile aynı kural.
 * 'İ'.toLowerCase() iki karakter ürettiği ("i" + birleşen nokta) için büyük harfler önce elle çevrilir;
 * aksi hâlde "İzmir" → "i-zmir" olur.
 */
export function slugifyTR(text: string | null | undefined): string {
  return (text || '')
    .normalize('NFC')
    .replace(/[İIı]/g, 'i')
    .replace(/[Şş]/g, 's')
    .replace(/[Çç]/g, 'c')
    .replace(/[Ğğ]/g, 'g')
    .replace(/[Üü]/g, 'u')
    .replace(/[Öö]/g, 'o')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const toCleanSlug = slugifyTR;

export function findCityBySlug(slug: string): City | undefined {
  const clean = toCleanSlug(slug);
  return CITIES.find((c) => toCleanSlug(c.name) === clean);
}

export function findDistrictBySlug(slug: string, cityId?: number): District | undefined {
  const clean = toCleanSlug(slug);
  return DISTRICTS.find((d) => {
    if (cityId && d.city_id !== cityId) return false;
    return toCleanSlug(d.name) === clean;
  });
}

export function findCategoryBySlug(slug: string): Category | undefined {
  const clean = toCleanSlug(slug);
  // Check main categories
  for (const cat of CATEGORIES) {
    if (cat.slug === clean) return cat;
    // Check subcategories
    if (cat.subcategories) {
      const sub = cat.subcategories.find((s) => s.slug === clean);
      if (sub) return sub;
    }
  }
  return undefined;
}
