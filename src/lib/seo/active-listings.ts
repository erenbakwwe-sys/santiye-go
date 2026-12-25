/** Site haritası ve site içi bağlantılar için yayındaki ilanlar ile dolu şehir+kategori sayfaları. */
import { unstable_cache } from 'next/cache';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { CITIES, DEMO_LISTINGS, DISTRICTS } from '@/lib/mock-data';
import { slugifyTR } from '@/lib/seo/slug';
import { findLandingSubject, SEO_TOPICS, topicMatches } from '@/lib/seo/topics';
import { shortCategoryName } from '@/lib/seo/landing';
import type { PricedListing } from '@/lib/seo/prices';
import { isDemoFallbackAllowed, isSupabaseConfigured } from '@/lib/config/runtime';

/** İlan yayınlanınca/kalkınca bu etiketle önbellek temizlenir. */
export const LISTINGS_TAG = 'public-listings';

export type SitemapListing = {
  id: string;
  title?: string | null;
  slug?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  is_demo?: boolean | null;
  city_id?: number | null;
  district_id?: number | null;
  category?: { slug: string | null; parent?: { slug: string | null } | null } | null;
} & Omit<PricedListing, 'id'>;

/** Bir şehir (ya da ilçe) + kategori sayfası. */
export interface LocationPage {
  href: string;
  /** Aynı ilanları gösteren sayfalardan Google'a bildirilen tek adres. */
  canonicalHref: string;
  cityId: number;
  districtId: number | null;
  categorySlug: string;
  parentSlug: string | null;
  label: string;
  count: number;
  lastModified: string | null;
}

export interface CityCategoryLink {
  href: string;
  categorySlug: string;
  /** Ana kategori sayfası mı, alt kategori mi */
  parentSlug: string | null;
  label: string;
}

const FIELDS =
  'id, title, slug, updated_at, created_at, is_demo, city_id, district_id, category_id, company_id, listing_type, price_daily, price_weekly, price_monthly, price_sale, pricing_type, price_unit, is_operator_included, is_fuel_included, is_transport_included, technical_specs';

const PAGE_ROWS = 1000;
/** Bir site haritası dosyası en çok 50.000 adres alır. */
const MAX_LISTINGS = 45000;

export async function getActiveListings(): Promise<SitemapListing[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
        { auth: { persistSession: false } }
      );
      // Supabase bir istekte en çok 1000 satır döndürür; ilan sayısı büyüdüğünde sayfa sayfa okunur.
      const data = [];
      let failed = false;
      for (let from = 0; from < MAX_LISTINGS; from += PAGE_ROWS) {
        const { data: rows, error } = await supabase
          .from('listings')
          .select(FIELDS)
          .eq('status', 'active')
          .eq('is_demo', false)
          .order('updated_at', { ascending: false })
          .order('id')
          .range(from, from + PAGE_ROWS - 1);
        if (error || !rows) {
          failed = true;
          break;
        }
        data.push(...rows);
        if (rows.length < PAGE_ROWS) break;
      }
      if (!failed) {
        // Kategori slug'ları ayrı ve basit bir sorguyla (iç içe ilişki sorgusu yerine)
        const { data: cats } = await supabase.from('categories').select('id, slug, parent_id');
        const byId = new Map((cats || []).map((c) => [c.id, c]));
        return data.map((l) => {
          const cat = l.category_id ? byId.get(l.category_id) : undefined;
          const parent = cat?.parent_id ? byId.get(cat.parent_id) : undefined;
          return {
            ...l,
            category: cat ? { slug: cat.slug, parent: parent ? { slug: parent.slug } : null } : null,
          };
        });
      }
    } catch {
      // aşağıdaki karara düşer
    }
    if (!isDemoFallbackAllowed()) return [];
  }
  return DEMO_LISTINGS.filter((l) => l.status === 'active') as unknown as SitemapListing[];
}

/** Bir ilçe sayfasının tek başına listelenmesi için gereken en az ilan. */
const MIN_DISTRICT_LISTINGS = 2;

/**
 * Yalnızca gerçekten ilanı olan şehir/ilçe + kategori (ya da konu) sayfaları.
 * Aynı ilanları gösteren sayfalar kopya sayılır ve tek kanonik adreste toplanır. Asıl sayfa sırası:
 * şehir > ilçe, sonra alt kategori > ana kategori > konu. İlanı az olan ilçe sayfası da şehir sayfasına bağlanır.
 */
export function locationPages(listings: SitemapListing[]): LocationPage[] {
  type Draft = Omit<LocationPage, 'canonicalHref' | 'count'> & { ids: string[]; rank: number };
  const drafts = new Map<string, Draft>();
  for (const l of listings) {
    const city = CITIES.find((c) => c.id === l.city_id);
    if (!city) continue;
    const district = DISTRICTS.find((d) => d.id === l.district_id && d.city_id === city.id);
    const parent = l.category?.parent?.slug || null;
    const modified = l.updated_at || l.created_at || null;
    const subjects: [string | null | undefined, string | null, number][] = [
      [l.category?.slug, parent, parent ? 0 : 1],
      [parent, null, 1],
      ...SEO_TOPICS.filter((t) => topicMatches(t, l)).map((t): [string, string | null, number] => [t.slug, parent, 2]),
    ];
    for (const [slug, parentSlug, rank] of subjects) {
      const subject = slug ? findLandingSubject(slug) : undefined;
      if (!slug || !subject) continue; // bilinmeyen kategoride açılış sayfası 404 verir
      for (const d of district ? [null, district] : [null]) {
        const href = `/${slugifyTR(city.name)}${d ? `/${slugifyTR(d.name)}` : ''}/${slug}`;
        const draft: Draft = drafts.get(href) || {
          href,
          cityId: city.id,
          districtId: d ? d.id : null,
          categorySlug: slug,
          parentSlug,
          label: `${city.name}${d ? ` ${d.name}` : ''} ${shortCategoryName(subject.name)}`,
          lastModified: null,
          ids: [],
          rank: rank + (d ? 10 : 0),
        };
        if (!draft.ids.includes(l.id)) draft.ids.push(l.id);
        if (modified && (!draft.lastModified || modified > draft.lastModified)) draft.lastModified = modified;
        drafts.set(href, draft);
      }
    }
  }

  const best = new Map<string, Draft>();
  const setKey = (d: Draft) => [...d.ids].sort().join(',');
  for (const d of drafts.values()) {
    const current = best.get(setKey(d));
    if (!current || d.rank < current.rank) best.set(setKey(d), d);
  }
  return [...drafts.values()].map((d) => {
    let target = best.get(setKey(d))!;
    if (target.districtId !== null && target.ids.length < MIN_DISTRICT_LISTINGS) {
      const cityPage = drafts.get(`/${target.href.split('/')[1]}/${target.categorySlug}`)!;
      target = best.get(setKey(cityPage))!;
    }
    const { ids, rank: _rank, ...page } = d;
    return { ...page, canonicalHref: target.href, count: ids.length };
  });
}

/** Google'a bildirilen (kopyası olmayan) lokasyon sayfaları. */
export const canonicalLocationPages = (pages: LocationPage[]) => pages.filter((p) => p.canonicalHref === p.href);

export function cityCategoryLinks(listings: SitemapListing[]): CityCategoryLink[] {
  return canonicalLocationPages(locationPages(listings))
    .filter((p) => p.districtId === null)
    .map(({ href, categorySlug, parentSlug, label }) => ({ href, categorySlug, parentSlug, label }));
}

const cachedPages = unstable_cache(
  async () => {
    const listings = await getActiveListings();
    // Boş sonuç geçici bir hata olabilir; önbelleğe yazılmasın diye hata fırlatılır.
    if (listings.length === 0) throw new Error('no-listings');
    return {
      pages: locationPages(listings),
      categories: [...new Set(listings.flatMap((l) => [l.category?.slug, l.category?.parent?.slug]))].filter(
        (s): s is string => !!s,
      ),
    };
  },
  ['location-pages'],
  { revalidate: 600, tags: [LISTINGS_TAG] },
);

/** Yayındaki ilanlardan çıkan sayfa planı; okunamazsa null (sayfalar bu durumda dizinden çıkarılmaz). */
export async function getLocationPlan(): Promise<{ pages: LocationPage[]; categories: string[] } | null> {
  try {
    return await cachedPages();
  } catch {
    return null;
  }
}
