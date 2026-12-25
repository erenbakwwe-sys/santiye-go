import { cache } from 'react';
import { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { MapPin, Sparkles, PlusCircle, ArrowRight } from 'lucide-react';
import { searchListings } from '@/lib/services/listing-service';
import { findCityBySlug, findDistrictBySlug, slugifyTR } from '@/lib/seo/slug';
import { findLandingSubject, topicMatches } from '@/lib/seo/topics';
import { canonicalLocationPages, getLocationPlan } from '@/lib/seo/active-listings';
import { kindName, landingTexts, mainCategoryOf, offerKind, shortCategoryName } from '@/lib/seo/landing';
import { factSentence, landingFaq, priceRows, specTable } from '@/lib/seo/location-facts';
import { categoryAdvice } from '@/lib/seo/category-advice';
import { companyPath, getPublicCompanies } from '@/lib/seo/companies';
import { relatedLinks } from '@/lib/seo/related';
import { getCollectionSchema } from '@/lib/seo/jsonld';
import { pageMetadata } from '@/lib/seo/metadata';
import { cleanListingTitle } from '@/lib/seo/listing-seo';
import ListingCard from '@/components/listings/ListingCard';
import Breadcrumbs, { type Crumb } from '@/components/seo/Breadcrumbs';
import Faq from '@/components/seo/Faq';
import JsonLd from '@/components/seo/JsonLd';
import LandingLinks from '@/components/seo/LandingLinks';
import QuoteCta, { quoteHref } from '@/components/seo/QuoteCta';
import { AdvicePanels, PricesPanel, SpecsPanel, SuppliersPanel } from '@/components/seo/LandingSections';
import TrackView from '@/components/analytics/TrackView';
import type { Listing } from '@/types/database';

interface Props {
  params: Promise<{ city: string; slug: string[] }>;
}

const PAGE_LIMIT = 24;

/** Aynı istekte metadata ve sayfa için bir kez çalışır. */
const loadPage = cache(async (rawCity: string, rawPath: string) => {
  const parts = rawPath.split('/');
  const city = findCityBySlug(rawCity);
  if (!city || parts.length > 2) return null;
  const district = parts.length === 2 ? findDistrictBySlug(parts[0], city.id) : undefined;
  if (parts.length === 2 && !district) return null;
  const subject = findLandingSubject(parts[parts.length - 1]);
  if (!subject) return null;

  const base = { city: city.id, district: district?.id };
  let listings: Listing[];
  let total: number;
  if (subject.topic) {
    const topic = subject.topic;
    const results = await Promise.all(topic.categories.map((category) => searchListings({ ...base, category, limit: 60 })));
    const all = results.flatMap((r) => r.listings).filter((l) => topicMatches(topic, l));
    listings = all.slice(0, PAGE_LIMIT);
    total = all.length;
  } else {
    const res = await searchListings({ ...base, category: subject.slug, limit: PAGE_LIMIT });
    listings = res.listings;
    total = res.total;
  }

  const main = mainCategoryOf(subject.topic?.categories[0] || subject.slug);
  const kind = offerKind(subject.topic?.categories[0] || subject.slug, listings);
  const citySlug = slugifyTR(city.name);
  const path = `/${[citySlug, district && slugifyTR(district.name), subject.slug].filter(Boolean).join('/')}`;
  const plan = await getLocationPlan();
  return {
    city,
    district,
    citySlug,
    subject,
    main,
    kind,
    listings,
    total,
    path,
    // Aynı ilanları gösteren kopya sayfalar tek adrese bağlanır
    canonical: plan?.pages.find((p) => p.href === path)?.canonicalHref || path,
    pages: canonicalLocationPages(plan?.pages || []),
    place: district ? `${city.name} ${district.name}` : city.name,
    texts: landingTexts(district ? `${city.name} ${district.name}` : city.name, subject.name, kind, subject.slug),
  };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city, slug } = await params;
  const page = await loadPage(city, slug.join('/'));
  if (!page) return { title: 'Sayfa bulunamadı' };
  const facts = factSentence(page.listings, page.total, page.place, kindName(page.subject.name, page.kind));
  return pageMetadata({
    title: page.texts.title,
    description: facts ? `${facts} Karşılaştırın, ücretsiz fiyat teklifi alın.` : page.texts.description,
    path: page.canonical,
    index: page.total > 0,
  });
}

export default async function LocationPage({ params }: Props) {
  const { city: rawCity, slug } = await params;
  const page = await loadPage(rawCity, slug.join('/'));
  if (!page) notFound();
  // /Istanbul/Vinc ya da %C4%B0stanbul → tek yazım
  if (`/${[rawCity, ...slug].join('/')}` !== page.path) permanentRedirect(page.path);

  const { city, district, citySlug, subject, main, kind, listings, total, place, texts } = page;
  const name = kindName(subject.name, kind);
  const mainSlug = main?.slug;
  const cityPath = `/${citySlug}/${subject.slug}`;
  const crumbs: Crumb[] = [
    { name: 'Ana sayfa', url: '/' },
    ...(main && main.slug !== subject.slug ? [{ name: main.name, url: `/ilanlar?category=${main.slug}` }] : [{ name: 'İlanlar', url: '/ilanlar' }]),
    ...(district ? [{ name: `${city.name} ${shortCategoryName(subject.name)}`, url: cityPath }] : []),
    { name: `${place} ${shortCategoryName(subject.name)}`, url: page.path },
  ];

  const companies = await getPublicCompanies(listings.map((l) => l.company_id));
  const paths = Object.fromEntries(companies.map((c) => [c.id, companyPath(c)]));
  const specs = specTable(listings);
  const advice = categoryAdvice(subject.slug, mainSlug);
  const others = page.pages.filter((p) => p.href !== page.canonical && p.href !== page.path);
  const districts = others.filter((p) => p.cityId === city.id && p.districtId && p.categorySlug === subject.slug);
  const sameCity = others.filter((p) => p.cityId === city.id && !p.districtId);
  const otherCities = others.filter((p) => p.cityId !== city.id && !p.districtId && (p.categorySlug === subject.slug || p.parentSlug === mainSlug));
  const quote = quoteHref({ category: subject.topic?.categories[0] || subject.slug, city: city.id, district: district?.id });

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <TrackView event="location_view" params={{ city: citySlug, category: subject.slug }} />
      {total > 0 && (
        <JsonLd
          data={getCollectionSchema({
            name: texts.heading,
            description: texts.description,
            url: page.canonical,
            items: listings.map((l) => ({ name: cleanListingTitle(l.title), url: `/ilan/${l.slug || l.id}` })),
          })}
        />
      )}
      <div className="max-w-7xl mx-auto space-y-6">
        <Breadcrumbs items={crumbs} />

        <header className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 text-orange-700 text-xs font-black border border-orange-100">
            <MapPin className="w-3.5 h-3.5 text-orange-500" />
            <span>{district ? `${city.name} • ${district.name}` : `${city.name} Bölgesi`}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-navy-900 tracking-tight">{texts.heading}</h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
            {total > 0 ? factSentence(listings, total, place, name) : texts.description}
          </p>
        </header>

        {listings.length === 0 ? (
          <div className="bg-white rounded-3xl border-2 border-dashed border-slate-200 p-10 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center mx-auto shadow-inner">
              <Sparkles className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-black text-navy-900">
                {place} için henüz yayında {shortCategoryName(subject.name)} ilanı yok
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                İhtiyacınızı yazın; {city.name} ve çevresindeki uygun firmalara iletelim, size fiyat versinler.
              </p>
            </div>
            <div className="pt-2">
              <Link href={quote} rel="nofollow" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-sm shadow-lg transition">
                <PlusCircle className="w-4 h-4" />
                <span>Ücretsiz teklif iste</span>
              </Link>
            </div>
          </div>
        ) : (
          <>
            <section className="space-y-4" aria-labelledby="ilanlar">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-2">
                <h2 id="ilanlar" className="text-base font-semibold text-navy-900">Yayındaki {total} ilan</h2>
                <Link
                  href={`/ilanlar?category=${subject.topic?.categories[0] || subject.slug}`}
                  className="text-sm text-orange-700 hover:underline flex items-center gap-1"
                >
                  <span>Türkiye geneli</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {listings.map((listing, i) => (
                  <ListingCard key={listing.id} listing={listing} priority={i === 0} />
                ))}
              </div>
            </section>
            <PricesPanel rows={priceRows(listings)} />
            {specs && <SpecsPanel table={specs} />}
            <SuppliersPanel listings={listings} paths={paths} />
          </>
        )}

        {advice && <AdvicePanels advice={advice} sale={kind === 'sale'} />}
        <QuoteCta
          title={`${place} için ${shortCategoryName(subject.name).toLocaleLowerCase('tr')} fiyatı alın`}
          text="İhtiyacınızı bir kez yazın, uygun firmalar size fiyat versin."
          href={quote}
        />
        <LandingLinks title={`${city.name} ilçeleri`} links={districts} />
        <LandingLinks title={`${city.name} için diğer ilanlar`} links={sameCity.slice(0, 16)} />
        <LandingLinks title="Diğer şehirler" links={otherCities.slice(0, 16)} />
        <LandingLinks title="Hesaplayıcılar, fiyatlar ve rehberler" links={relatedLinks(subject.slug, mainSlug)} />
        {total > 0 && <Faq items={landingFaq({ place, subject: name, listings, total })} />}
      </div>
    </div>
  );
}
