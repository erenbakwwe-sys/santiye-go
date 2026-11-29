import { MetadataRoute } from 'next';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { CATEGORIES, CITIES, DEMO_LISTINGS } from '@/lib/mock-data';
import { toCleanSlug } from '@/lib/seo/slug';
import { GUIDES } from '@/app/rehber/articles';
import { isDemoFallbackAllowed, isSupabaseConfigured } from '@/lib/config/runtime';
import { SITE_URL } from '@/lib/seo/site';

// Site haritası her istekte değil, saatte bir yeniden üretilir.
export const revalidate = 3600;

type SitemapListing = {
  id: string;
  slug?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  is_demo?: boolean | null;
  city_id?: number | null;
  category?: { slug: string | null; parent?: { slug: string | null } | null } | null;
};

async function getActiveListings(): Promise<SitemapListing[]> {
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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_URL;
  const lastModified = new Date();

  const staticPaths: Array<[string, MetadataRoute.Sitemap[number]['changeFrequency'], number]> = [
    ['', 'daily', 1.0],
    ['/ilanlar', 'hourly', 0.9],
    ['/teklif-iste', 'weekly', 0.8],
    ['/santiyeden-santiyeye', 'daily', 0.7],
    ['/operatorler', 'daily', 0.6],
    ['/hesaplayici', 'monthly', 0.5],
    ['/rehber', 'weekly', 0.5],
    ['/nasil-kullanilir', 'monthly', 0.6],
    ['/kvkk', 'monthly', 0.3],
    ['/gizlilik', 'monthly', 0.3],
    ['/kullanim-kosullari', 'monthly', 0.3],
  ];
  const staticPages: MetadataRoute.Sitemap = staticPaths.map(([path, changeFrequency, priority]) => ({
    url: `${baseUrl}${path}`,
    lastModified,
    changeFrequency,
    priority,
  }));

  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.map((cat) => ({
    url: `${baseUrl}/ilanlar?category=${encodeURIComponent(cat.slug)}`,
    lastModified,
    changeFrequency: 'daily',
    priority: 0.8,
  }));

  const listings = await getActiveListings();
  const listingPages: MetadataRoute.Sitemap = listings.map((l) => ({
    url: `${baseUrl}/ilan/${encodeURIComponent(l.slug || l.id)}`,
    lastModified: new Date(l.updated_at || l.created_at || Date.now()),
    changeFrequency: 'daily',
    priority: 0.7,
  }));

  // Şehir + kategori açılış sayfaları (ör. /istanbul/ekskavator): yalnızca gerçekten aktif ilanı olan
  // birleşimler eklenir; boş sayfalar "ince içerik" sayılıp sıralamayı düşürür.
  const combos = new Set<string>();
  for (const l of listings) {
    const city = CITIES.find((c) => c.id === l.city_id);
    if (!city) continue;
    const citySlug = toCleanSlug(city.name);
    for (const cat of [l.category?.slug, l.category?.parent?.slug]) {
      if (cat) combos.add(`/${citySlug}/${cat}`);
    }
  }
  const cityCategoryPages: MetadataRoute.Sitemap = Array.from(combos).map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified,
    changeFrequency: 'daily',
    priority: 0.7,
  }));

  const guidePages: MetadataRoute.Sitemap = GUIDES.map((g) => ({
    url: `${baseUrl}/rehber/${g.slug}`,
    lastModified,
    changeFrequency: 'monthly',
    priority: 0.5,
  }));

  return [...staticPages, ...categoryPages, ...cityCategoryPages, ...listingPages, ...guidePages];
}
