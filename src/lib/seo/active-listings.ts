/** Site haritası ve site içi bağlantılar için yayındaki ilanlar ile dolu şehir+kategori sayfaları. */
import { unstable_cache } from 'next/cache';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { CITIES, DEMO_LISTINGS } from '@/lib/mock-data';
import { findCategoryBySlug, toCleanSlug } from '@/lib/seo/slug';
import { isDemoFallbackAllowed, isSupabaseConfigured } from '@/lib/config/runtime';

export type SitemapListing = {
  id: string;
  slug?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  is_demo?: boolean | null;
  city_id?: number | null;
  category?: { slug: string | null; parent?: { slug: string | null } | null } | null;
};

export interface CityCategoryLink {
  href: string;
  categorySlug: string;
  /** Ana kategori sayfası mı, alt kategori mi */
  parentSlug: string | null;
  label: string;
}

export async function getActiveListings(): Promise<SitemapListing[]> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
        { auth: { persistSession: false } }
      );
      const { data, error } = await supabase
        .from('listings')
        .select('id, slug, updated_at, created_at, is_demo, city_id, category_id')
        .eq('status', 'active')
        .eq('is_demo', false)
        .order('updated_at', { ascending: false })
        .limit(45000);
      if (!error && data) {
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

/** Yalnızca gerçekten ilanı olan şehir+kategori birleşimleri; boş sayfalar "ince içerik" sayılır. */
export function cityCategoryLinks(listings: SitemapListing[]): CityCategoryLink[] {
  const links = new Map<string, CityCategoryLink>();
  for (const l of listings) {
    const city = CITIES.find((c) => c.id === l.city_id);
    if (!city) continue;
    const parent = l.category?.parent?.slug || null;
    for (const [slug, parentSlug] of [[l.category?.slug, parent], [parent, null]] as const) {
      const cat = slug ? findCategoryBySlug(slug) : undefined;
      if (!slug || !cat) continue; // bilinmeyen kategoride açılış sayfası 404 verir
      const href = `/${toCleanSlug(city.name)}/${slug}`;
      links.set(href, { href, categorySlug: slug, parentSlug, label: `${city.name} ${cat.name}` });
    }
  }
  return [...links.values()];
}

const cachedLinks = unstable_cache(
  async () => {
    const listings = await getActiveListings();
    // Boş sonuç geçici bir hata olabilir; önbelleğe yazılmasın diye hata fırlatılır.
    if (listings.length === 0) throw new Error('no-listings');
    return cityCategoryLinks(listings);
  },
  ['city-category-links'],
  { revalidate: 600 },
);

export async function getCityCategoryLinks(): Promise<CityCategoryLink[]> {
  try {
    return await cachedLinks();
  } catch {
    return [];
  }
}
