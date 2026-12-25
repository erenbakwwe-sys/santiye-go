import { MetadataRoute } from 'next';
import { canonicalLocationPages, getActiveListings, locationPages } from '@/lib/seo/active-listings';
import { companyPath, getPublicCompanies, isIndexableCompany } from '@/lib/seo/companies';
import { getPriceData } from '@/lib/seo/price-data';
import { MIN_PRICED_LISTINGS, PRICE_PAGES } from '@/lib/seo/price-pages';
import { CATEGORIES } from '@/lib/mock-data';
import { CALCULATORS } from '@/lib/calculators/registry';
import { GUIDES } from '@/app/rehber/articles';
import { isDirectoryFilled } from '@/lib/seo/directory-filled';
import { SITE_URL } from '@/lib/seo/site';

/**
 * Yalnız 200 dönen, herkese açık, kanonik ve içi dolu adresler. lastmod sadece gerçek içerik tarihi
 * bilindiğinde yazılır (ilanın güncellenmesi, rehberin tarihi); sabit sayfalarda uydurma tarih verilmez.
 * İlan sayısı 45.000'e yaklaşırsa Next.js generateSitemaps ile parçalara bölünmelidir.
 */
export const revalidate = 600;

type Entry = MetadataRoute.Sitemap[number];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const page = (path: string, lastModified?: string | null): Entry => ({
    url: `${SITE_URL}${path}`,
    ...(lastModified ? { lastModified: new Date(lastModified) } : {}),
  });

  const listings = await getActiveListings();
  const newest = (items: { updated_at?: string | null; created_at?: string | null }[]) =>
    items.map((l) => l.updated_at || l.created_at || '').sort().at(-1) || null;
  const latest = newest(listings);

  const [operators, circular] = await Promise.all([isDirectoryFilled('operator_directory'), isDirectoryFilled('circular_market')]);
  const staticPages = [
    page('', latest),
    page('/ilanlar', latest),
    ...[
      '/teklif-iste',
      ...(circular ? ['/santiyeden-santiyeye'] : []),
      ...(operators ? ['/operatorler'] : []),
      '/kesif-yukle',
      '/hesaplayici',
      '/rehber',
      '/nasil-kullanilir',
      '/kvkk',
      '/gizlilik',
      '/kullanim-kosullari',
    ].map((p) => page(p)),
  ];

  // İçinde ilan olan ana ve alt kategoriler
  const categories = CATEGORIES.flatMap((c) => [c, ...(c.subcategories || [])]).flatMap((c) => {
    const inside = listings.filter((l) => l.category?.slug === c.slug || l.category?.parent?.slug === c.slug);
    return inside.length ? [page(`/ilanlar?category=${encodeURIComponent(c.slug)}`, newest(inside))] : [];
  });

  const locations = canonicalLocationPages(locationPages(listings)).map((p) => page(p.href, p.lastModified));

  const listingPages = listings.map((l) => page(`/ilan/${encodeURIComponent(l.slug || l.id)}`, l.updated_at || l.created_at));

  const companies = (await getPublicCompanies(listings.map((l) => l.company_id || ''))).flatMap((c) => {
    const own = listings.filter((l) => l.company_id === c.id);
    return isIndexableCompany(c, own.length) ? [page(companyPath(c), newest(own))] : [];
  });

  const prices = PRICE_PAGES.flatMap((p) => {
    const data = getPriceData(p, listings);
    return data.priced.length >= MIN_PRICED_LISTINGS ? [page(`/fiyatlar/${p.slug}`, data.updatedAt)] : [];
  });

  if (prices.length) prices.unshift(page('/fiyatlar'));

  return [
    ...staticPages,
    ...categories,
    ...locations,
    ...listingPages,
    ...companies,
    ...CALCULATORS.map((c) => page(`/hesaplayici/${c.slug}`)),
    ...prices,
    ...GUIDES.map((g) => page(`/rehber/${g.slug}`, g.date)),
  ];
}
