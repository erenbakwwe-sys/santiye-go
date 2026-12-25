import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Listing } from '@/types/database';
import { CITIES, DISTRICTS } from '@/lib/mock-data';
import { getActiveListings } from '@/lib/seo/active-listings';
import { categoryAdvice } from '@/lib/seo/category-advice';
import { mainCategoryOf, shortCategoryName } from '@/lib/seo/landing';
import { findCategoryBySlug } from '@/lib/seo/slug';
import { priceRows } from '@/lib/seo/location-facts';
import { getPriceData } from '@/lib/seo/price-data';
import { getPricePage, MIN_PRICED_LISTINGS, PRICE_PAGES } from '@/lib/seo/price-pages';
import { MIN_COMPANIES, MIN_SAMPLE } from '@/lib/seo/prices';
import { getCollectionSchema } from '@/lib/seo/jsonld';
import { pageMetadata } from '@/lib/seo/metadata';
import { relatedLinks } from '@/lib/seo/related';
import { formatTL } from '@/lib/seo/turkish';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import LandingLinks from '@/components/seo/LandingLinks';
import { AdvicePanels, PricesPanel } from '@/components/seo/LandingSections';
import Panel from '@/components/seo/Panel';
import QuoteCta, { quoteHref } from '@/components/seo/QuoteCta';

interface Props {
  params: Promise<{ slug: string }>;
}

export const revalidate = 600;
export const dynamicParams = false;
export const generateStaticParams = () => PRICE_PAGES.map((p) => ({ slug: p.slug }));

const loadPage = cache(async (slug: string) => {
  const page = getPricePage(slug);
  if (!page) return null;
  return { page, ...getPriceData(page, await getActiveListings()) };
});

const heading = (name: string) => `${name} Fiyatları ${new Date().getFullYear()}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadPage(slug);
  if (!data) return { title: 'Sayfa bulunamadı' };
  const { page, priced } = data;
  return pageMetadata({
    title: `${heading(page.name)} – Güncel İlanlar`,
    description: priced.length
      ? `${page.name} için ŞantiyeGO’da yayındaki ${priced.length} gerçek fiyat, kapsamı ve fiyatı etkileyen her şey. Ücretsiz teklif alın.`
      : `${page.name} fiyatını neler belirler, teklifte neler sorulmalı? İhtiyacınızı yazın, firmalardan ücretsiz fiyat teklifi alın.`,
    path: `/fiyatlar/${slug}`,
    // Yeterli gerçek fiyat birikene kadar arama motorunda listelenmez.
    index: priced.length >= MIN_PRICED_LISTINGS,
  });
}

export default async function PriceGuidePage({ params }: Props) {
  const { slug } = await params;
  const data = await loadPage(slug);
  if (!data) notFound();
  const { page, listings, priced, stats, updatedAt } = data;

  const main = mainCategoryOf(page.categories[0]);
  const advice = categoryAdvice(page.topic || page.categories[0], main?.slug);
  const withPlace = (rows: typeof priced) =>
    rows.map((l) => ({
      ...l,
      city_name: CITIES.find((c) => c.id === l.city_id)?.name,
      district_name: DISTRICTS.find((d) => d.id === l.district_id)?.name,
    })) as unknown as Listing[];
  const rows = priceRows(withPlace(priced));
  const quoteOnly = withPlace(listings.filter((l) => !priced.includes(l)));
  const cities = [...new Set(rows.map((r) => r.place.split(',')[0]).filter(Boolean))];
  const pageHeading = heading(page.name);

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <JsonLd
        data={getCollectionSchema({
          name: pageHeading,
          description: page.intro,
          url: `/fiyatlar/${slug}`,
          items: rows.map((r) => ({ name: r.name, url: r.href })),
        })}
      />
      <div className="max-w-5xl mx-auto space-y-6">
        <Breadcrumbs
          items={[
            { name: 'Ana sayfa', url: '/' },
            { name: 'Fiyatlar', url: '/fiyatlar' },
            { name: `${page.name} Fiyatları`, url: `/fiyatlar/${slug}` },
          ]}
        />
        <header>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-900">{pageHeading}</h1>
          <p className="mt-2 text-slate-700 max-w-3xl leading-relaxed">{page.intro}</p>
          {updatedAt && (
            <p className="mt-2 text-sm text-slate-500">
              Son fiyat güncellemesi:{' '}
              <time dateTime={updatedAt}>{new Date(updatedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' })}</time>
            </p>
          )}
        </header>

        {stats.length > 0 ? (
          <Panel title="Fiyat özeti">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 text-left text-slate-500">
                  <tr>
                    {['Birim', 'Kapsam', 'En düşük', 'Orta (medyan)', 'En yüksek', 'Örnek sayısı'].map((h) => (
                      <th key={h} scope="col" className="py-2 pr-4 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.map((st) => (
                    <tr key={`${st.unit}-${st.scope}`}>
                      <td className="py-2.5 pr-4">{st.unit}</td>
                      <td className="py-2.5 pr-4">{st.scope}</td>
                      <td className="py-2.5 pr-4 tabular">{formatTL(st.min)}</td>
                      <td className="py-2.5 pr-4 tabular font-semibold text-navy-900">{formatTL(st.median)}</td>
                      <td className="py-2.5 pr-4 tabular">{formatTL(st.max)}</td>
                      <td className="py-2.5 pr-4">{st.count} ilan, {st.companies} firma</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-slate-500">Yalnız aynı birim ve aynı kapsamdaki ilanlar bir arada değerlendirilir.</p>
          </Panel>
        ) : (
          <Panel title="Neden ortalama fiyat göstermiyoruz?">
            <p className="text-sm text-slate-700 leading-relaxed">
              Karşılaştırılabilir en az {MIN_SAMPLE} fiyat ve {MIN_COMPANIES} farklı firma birikmeden ortalama vermiyoruz; az veriden çıkan rakam sizi yanıltır.
              {rows.length > 0 ? ' Aşağıda yayındaki ilanlarda gerçekten yazan fiyatları görebilirsiniz.' : ' Şu anda bu iş için fiyatı yazılı ilan da yok; en doğru rakamı teklif isteyerek alırsınız.'}
            </p>
          </Panel>
        )}

        <PricesPanel rows={rows} title="Yayındaki ilanların fiyatları" />
        {cities.length > 1 && (
          <Panel title="Bölgesel farklar">
            <p className="text-sm text-slate-700">Tablodaki fiyatlar {cities.join(', ')} ilanlarına aittir. Makinenin şantiyeye uzaklığı toplam bedeli değiştirir; kendi bölgeniz için teklif isteyin.</p>
          </Panel>
        )}
        <QuoteCta
          title={`${page.name} için gerçek fiyat alın`}
          text="İşinizi bir kez yazın; uygun firmalar kapsamıyla birlikte fiyat versin."
          href={quoteHref({ category: page.categories[0] })}
        />
        {advice && <AdvicePanels advice={advice} sale={page.listingType === 'sale'} />}
        <Panel title="Teklifleri doğru karşılaştırın">
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700">
            <li>Saatlik, günlük, aylık, ton ve sefer fiyatlarını birbirine çevirmeden kıyaslamayın.</li>
            <li>KDV, yakıt, operatör ve nakliyenin dahil olup olmadığını her tekliften ayrı ayrı isteyin.</li>
            <li>Teklifin kaç gün geçerli olduğunu yazılı alın.</li>
          </ul>
        </Panel>
        <LandingLinks title="Fiyatı teklif usulü olan ilanlar" links={quoteOnly.map((l) => ({ href: `/ilan/${l.slug || l.id}`, label: l.title }))} />
        <LandingLinks
          title="İlgili sayfalar"
          links={[
            ...page.categories.flatMap((s) => {
              const c = findCategoryBySlug(s);
              return c && listings.some((l) => l.category?.slug === s) ? [{ href: `/ilanlar?category=${s}`, label: `${shortCategoryName(c.name)} ilanları` }] : [];
            }),
            ...relatedLinks(page.topic || page.categories[0], main?.slug).filter((l) => l.href !== `/fiyatlar/${slug}`),
          ]}
        />
      </div>
    </div>
  );
}
