import { cache } from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound, permanentRedirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { CITIES, DISTRICTS } from '@/lib/mock-data';
import type { Listing } from '@/types/database';
import { getActiveListings } from '@/lib/seo/active-listings';
import { companyPath, getPublicCompanies, getPublicCompanyBySlug, isIndexableCompany } from '@/lib/seo/companies';
import { findCategoryBySlug } from '@/lib/seo/slug';
import { getCompanySchema } from '@/lib/seo/jsonld';
import { pageMetadata } from '@/lib/seo/metadata';
import { getListingBySlugOrId } from '@/lib/services/listing-service';
import { getCompanyReviews } from '@/lib/services/review-service';
import { sanitizeContent } from '@/lib/security/contact-masker';
import { LogoMark } from '@/components/brand/Logo';
import ListingCard from '@/components/listings/ListingCard';
import ReviewList from '@/components/reviews/ReviewList';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import LandingLinks from '@/components/seo/LandingLinks';
import Panel from '@/components/seo/Panel';
import QuoteCta, { quoteHref } from '@/components/seo/QuoteCta';
import TrackView from '@/components/analytics/TrackView';

interface Props {
  params: Promise<{ slug: string }>;
}

const MAX_CARDS = 24;

const loadCompany = cache(async (slug: string) => {
  const active = await getActiveListings();
  const company = await getPublicCompanyBySlug(slug, async () => active.map((l) => l.company_id || ''));
  if (!company) return null;
  const own = active.filter((l) => l.company_id === company.id);
  const categories = [...new Set(own.map((l) => l.category?.slug))].flatMap((s) => {
    const c = s ? findCategoryBySlug(s) : undefined;
    return c ? [{ slug: c.slug, name: c.name }] : [];
  });
  const areas = [...new Set(own.map((l) => CITIES.find((c) => c.id === l.city_id)?.name).filter(Boolean))] as string[];
  return {
    company,
    own,
    active,
    categories,
    areas,
    // Firma kendi yazar; telefon/e-posta gibi bilgiler maskelenir
    description: company.public_description?.trim() ? sanitizeContent(company.public_description).sanitizedText : '',
  };
});

const summary = (d: NonNullable<Awaited<ReturnType<typeof loadCompany>>>) =>
  [
    d.categories.length ? `${d.categories.map((c) => c.name).slice(0, 4).join(', ')} ilanları` : '',
    d.areas.length ? `${d.areas.slice(0, 4).join(', ')} bölgesinde` : '',
  ]
    .filter(Boolean)
    .join(' – ');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await loadCompany((await params).slug);
  if (!data) return { title: 'Firma bulunamadı' };
  const { company, own, description } = data;
  const info = summary(data);
  return pageMetadata({
    title: `${company.name} – İlanları ve Hizmetleri`,
    description: description || `${company.name}${info ? `: ${info}` : ''}. Yayındaki ${own.length} ilanı inceleyin, ücretsiz teklif alın.`,
    path: companyPath(company),
    index: isIndexableCompany(company, own.length),
    image: company.logo_url || undefined,
  });
}

export default async function CompanyPage({ params }: Props) {
  const { slug } = await params;
  const data = await loadCompany(slug);
  if (!data) notFound();
  const { company, own, active, categories, areas, description } = data;
  const path = companyPath(company);
  if (path !== `/firma/${slug}`) permanentRedirect(path);

  const [cards, reviews] = await Promise.all([
    Promise.all(own.slice(0, MAX_CARDS).map((l) => getListingBySlugOrId(l.id))),
    getCompanyReviews(company.id),
  ]);
  const similarIds = active
    .filter((l) => l.company_id !== company.id && categories.some((c) => c.slug === l.category?.slug))
    .map((l) => l.company_id || '');
  const similar = (await getPublicCompanies(similarIds)).slice(0, 8);
  const rating = reviews.length ? reviews.reduce((sum, r) => sum + (r.rating_overall || 0), 0) / reviews.length : null;
  const home = [CITIES.find((c) => c.id === company.city_id)?.name, DISTRICTS.find((d) => d.id === company.district_id)?.name].filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <TrackView event="supplier_profile_view" params={{ company: company.slug || slug }} />
      <JsonLd
        data={getCompanySchema({
          name: company.name,
          url: path,
          description,
          logo: company.logo_url,
          city: areas[0],
          rating,
          reviewCount: reviews.length,
        })}
      />
      <div className="max-w-7xl mx-auto space-y-6">
        <Breadcrumbs
          items={[
            { name: 'Ana sayfa', url: '/' },
            { name: 'İlanlar', url: '/ilanlar' },
            { name: company.name, url: path },
          ]}
        />
        <header className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 flex items-start gap-4 sm:gap-6">
          {company.is_platform ? (
            <LogoMark height={64} />
          ) : company.logo_url ? (
            <Image src={company.logo_url} alt={`${company.name} logosu`} width={72} height={72} className="rounded-xl object-contain border border-slate-200" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-navy-900 text-orange-500 flex items-center justify-center font-black text-2xl shrink-0" aria-hidden="true">
              {company.name.charAt(0).toLocaleUpperCase('tr')}
            </div>
          )}
          <div className="space-y-2 min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-navy-900">{company.name}</h1>
            {company.is_verified && (
              <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                <ShieldCheck className="w-4 h-4" /> Doğrulanmış firma
              </p>
            )}
            {description ? (
              <p className="text-slate-700 leading-relaxed whitespace-pre-line max-w-3xl">{description}</p>
            ) : (
              <p className="text-slate-700">{own.length > 0 ? `${summary(data)}. Yayında ${own.length} ilanı var.` : 'Bu firmanın şu anda yayında ilanı yok.'}</p>
            )}
            {company.is_platform && (
              <p className="text-sm text-slate-600 max-w-3xl">
                Bu hesap ŞantiyeGO’ya aittir. İlanlar anlaşmalı firmalarımız aracılığıyla sağlanır; talebinizi biz alır, uygun firmayla iş takibini biz yaparız.
              </p>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Panel title="Hizmet bölgeleri">
            <p className="text-sm text-slate-700">
              {areas.length ? `İlanların bulunduğu iller: ${areas.join(', ')}.` : 'Henüz bölge bilgisi yok.'}
              {home.length > 0 && ` Firma merkezi: ${home.join(', ')}.`}
            </p>
          </Panel>
          <Panel title="İletişim">
            <p className="text-sm text-slate-700">
              Telefon ve WhatsApp bilgisi, teklif ya da rezervasyon onaylanınca iki tarafa açılır. Fiyat sormak için ilanı açıp “Teklif al” düğmesine basın.
            </p>
          </Panel>
        </div>

        {own.length > 0 && (
          <section className="space-y-4">
            <h2 className="section-title">Yayındaki ilanları ({own.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {cards.filter((l): l is Listing => !!l).map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          </section>
        )}
        {reviews.length > 0 && <ReviewList reviews={reviews} companyName={company.name} />}
        <LandingLinks title="Hizmet kategorileri" links={categories.map((c) => ({ href: `/ilanlar?category=${c.slug}`, label: c.name }))} />
        <LandingLinks title="Benzer firmalar" links={similar.map((c) => ({ href: companyPath(c), label: c.name }))} />
        <QuoteCta
          title="Fiyatları karşılaştırmak ister misiniz?"
          text="İhtiyacınızı bir kez yazın, bu işi yapan firmalar size fiyat versin."
          href={quoteHref({ category: categories[0]?.slug })}
        />
      </div>
    </div>
  );
}
