import { MetadataRoute } from 'next';
import { cityCategoryLinks, getActiveListings } from '@/lib/seo/active-listings';
import { CATEGORIES } from '@/lib/mock-data';
import { GUIDES } from '@/app/rehber/articles';
import { SITE_URL } from '@/lib/seo/site';

// Site haritası her istekte değil, saatte bir yeniden üretilir.
export const revalidate = 3600;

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

  const listings = await getActiveListings();

  // İçinde ilan olan ana ve alt kategoriler (boş kategori sayfası Google'a gönderilmez)
  const filled = new Set(listings.flatMap((l) => [l.category?.slug, l.category?.parent?.slug]));
  const categoryPages: MetadataRoute.Sitemap = CATEGORIES.flatMap((c) => [c, ...(c.subcategories || [])])
    .filter((c) => filled.has(c.slug))
    .map((cat) => ({
    url: `${baseUrl}/ilanlar?category=${encodeURIComponent(cat.slug)}`,
    lastModified,
    changeFrequency: 'daily',
    priority: 0.8,
  }));

  const listingPages: MetadataRoute.Sitemap = listings.map((l) => ({
    url: `${baseUrl}/ilan/${encodeURIComponent(l.slug || l.id)}`,
    lastModified: new Date(l.updated_at || l.created_at || Date.now()),
    changeFrequency: 'daily',
    priority: 0.7,
  }));

  // Şehir + kategori açılış sayfaları (ör. /istanbul/ekskavator): yalnızca gerçekten aktif ilanı olan
  // birleşimler eklenir; boş sayfalar "ince içerik" sayılıp sıralamayı düşürür.
  const cityCategoryPages: MetadataRoute.Sitemap = cityCategoryLinks(listings).map(({ href }) => ({
    url: `${baseUrl}${href}`,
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
