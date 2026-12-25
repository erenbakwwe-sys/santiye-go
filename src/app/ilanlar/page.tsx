import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Loader2 } from 'lucide-react';
import SearchClient from './SearchClient';
import { parseListingQuery } from './listing-query';
import LandingLinks from '@/components/seo/LandingLinks';
import { searchListings } from '@/lib/services/listing-service';
import { canonicalLocationPages, getLocationPlan } from '@/lib/seo/active-listings';
import { findCategoryBySlug } from '@/lib/seo/slug';
import { kindName, landingTexts, mainCategoryOf, offerKind } from '@/lib/seo/landing';
import { getCollectionSchema } from '@/lib/seo/jsonld';
import { pageMetadata } from '@/lib/seo/metadata';
import { categoryAdvice } from '@/lib/seo/category-advice';
import { factSentence, landingFaq } from '@/lib/seo/location-facts';
import { relatedLinks } from '@/lib/seo/related';
import { cleanListingTitle } from '@/lib/seo/listing-seo';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import Faq from '@/components/seo/Faq';
import JsonLd from '@/components/seo/JsonLd';
import { AdvicePanels } from '@/components/seo/LandingSections';
import TrackView from '@/components/analytics/TrackView';

type RawParams = Record<string, string | string[] | undefined>;
interface Props {
  searchParams: Promise<RawParams>;
}

const DEFAULT_TEXTS = {
  heading: 'İş makinesi, yapı malzemesi ve nakliye ilanları',
  title: 'Kiralık ve Satılık İş Makinesi, Malzeme İlanları',
  description:
    'Kiralık ve satılık iş makineleri, yapı malzemeleri, yedek parça ve nakliye ilanlarını karşılaştırın, firmalardan ücretsiz teklif alın.',
};

const getter = (sp: RawParams) => (key: string) => {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
};

function resolveCategory(sp: RawParams) {
  const get = getter(sp);
  const slug = get('subcategory') || get('category') || '';
  const found = slug ? findCategoryBySlug(slug) : undefined;
  const category = found?.slug === slug ? found : undefined;
  return { category, unknown: !!slug && !category };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const { category, unknown } = resolveCategory(sp);
  const { title, description } = category
    ? landingTexts('', category.name, offerKind(category.slug), category.slug)
    : DEFAULT_TEXTS;
  // Boş kategori Google'a gönderilmez; ilan gelince kendiliğinden açılır. Plan okunamazsa dizinden çıkarılmaz.
  const plan = category ? await getLocationPlan() : null;
  const empty = !!category && !!plan && !plan.categories.includes(category.slug);
  return pageMetadata({
    title,
    description,
    // Şehir, sıralama gibi filtreli adresler kategori sayfasının kopyasıdır; asıl adres kategori sayfası.
    path: category ? `/ilanlar?category=${category.slug}` : '/ilanlar',
    // Serbest arama ve olmayan kategori sayfaları Google'da listelenmez
    index: !unknown && !getter(sp)('q') && !empty,
  });
}

async function ListingsResults({ sp }: { sp: RawParams }) {
  const query = parseListingQuery(getter(sp));
  const result = await searchListings(query);
  // Sonuç boşsa tarayıcı bir kez daha dener (sunucudaki geçici hata "ilan yok" gibi görünmesin).
  return <SearchClient serverResult={result.total > 0 ? result : null} serverKey={JSON.stringify(query)} />;
}

/** Kategoriye özel bilgi, sorular ve iç bağlantılar; ilan listesinin altında. */
async function CategoryDetails({ category }: { category?: { slug: string; name: string } }) {
  const slug = category?.slug;
  const main = slug ? mainCategoryOf(slug) : undefined;
  const plan = await getLocationPlan();
  const cityLinks = canonicalLocationPages(plan?.pages || [])
    .filter((p) => !p.districtId && (!slug || p.categorySlug === slug || p.parentSlug === slug))
    .map((p) => ({ href: p.href, label: p.label }));
  // Yalnız içinde ilan olan alt kategoriler; boş sayfaya bağlantı verilmez.
  const subLinks = (main?.subcategories || [])
    .filter((s) => s.slug !== slug && (!plan || plan.categories.includes(s.slug)))
    .map((s) => ({ href: `/ilanlar?category=${s.slug}`, label: s.name }));

  let sections = null;
  if (category && slug) {
    const res = await searchListings({ category: slug, sort: 'newest', limit: 24 });
    const kind = offerKind(slug, res.listings);
    const name = kindName(category.name, kind);
    const advice = categoryAdvice(slug, main?.slug);
    const texts = landingTexts('', category.name, offerKind(slug), slug);
    sections = (
      <>
        {res.total > 0 && (
          <>
            <JsonLd
              data={getCollectionSchema({
                name: texts.heading,
                description: texts.description,
                url: `/ilanlar?category=${slug}`,
                items: res.listings.map((l) => ({ name: cleanListingTitle(l.title), url: `/ilan/${l.slug || l.id}` })),
              })}
            />
            <p className="text-base text-slate-700 max-w-3xl">{factSentence(res.listings, res.total, '', name)}</p>
          </>
        )}
        {advice && <AdvicePanels advice={advice} sale={kind === 'sale'} />}
        {res.total > 0 && <Faq items={landingFaq({ place: '', subject: name, listings: res.listings, total: res.total })} />}
      </>
    );
  }
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 space-y-8">
      {sections}
      <LandingLinks title="Şehirlere göre ilanlar" links={cityLinks.slice(0, 30)} />
      {main && <LandingLinks title={`${main.name} alt kategorileri`} links={subLinks} />}
      {slug && <LandingLinks title="Hesaplayıcılar, fiyatlar ve rehberler" links={relatedLinks(slug, main?.slug)} />}
    </div>
  );
}

export default async function ListingsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { category } = resolveCategory(sp);
  const main = category ? mainCategoryOf(category.slug) : undefined;
  const texts = category ? landingTexts('', category.name, offerKind(category.slug), category.slug) : DEFAULT_TEXTS;

  return (
    <>
      {category && <TrackView event="category_view" params={{ category: category.slug }} />}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-2">
        <Breadcrumbs
          items={[
            { name: 'Ana sayfa', url: '/' },
            { name: 'İlanlar', url: '/ilanlar' },
            ...(category && main && main.slug !== category.slug ? [{ name: main.name, url: `/ilanlar?category=${main.slug}` }] : []),
            ...(category ? [{ name: category.name, url: `/ilanlar?category=${category.slug}` }] : []),
          ]}
        />
        <h1 className="text-xl sm:text-2xl font-semibold text-navy-900">{texts.heading}</h1>
        <p className="hidden sm:block text-sm text-slate-600">{texts.description}</p>
      </div>
      <Suspense
        fallback={
          <div className="min-h-[60vh] flex items-center justify-center">
            <Loader2 className="w-8 h-8 text-orange-500 animate-spin" />
          </div>
        }
      >
        <ListingsResults sp={sp} />
      </Suspense>
      <Suspense fallback={null}>
        <CategoryDetails category={category} />
      </Suspense>
    </>
  );
}
