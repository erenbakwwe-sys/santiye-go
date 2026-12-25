import { isQuoteOnly, listingTypeLabel } from '@/lib/utils/listing-price';
import { cache } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';
import { listingCompanyName, isCompanyVerified, formatLocation } from '@/lib/utils/listing-display';
import Image from 'next/image';
import Link from 'next/link';
import {
  MapPin,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Calendar,
  Layers,
  Wrench,
  Truck,
  Fuel,
} from 'lucide-react';
import { getListingBySlugOrId, searchListings } from '@/lib/services/listing-service';
import { getCompanyReviews } from '@/lib/services/review-service';
import ListingMap from '@/components/map/ListingMap';
import ListingActionBox from '@/components/listings/ListingActionBox';
import ShareListingButton from '@/components/share/ShareListingButton';
import ReviewList from '@/components/reviews/ReviewList';
import { visibleSpecs } from '@/lib/utils/listing-specs';
import { isPlatformCompanyName } from '@/lib/platform';
import { LogoMark } from '@/components/brand/Logo';
import { getListingProductSchema, getListingServiceSchema } from '@/lib/seo/jsonld';
import { listingSeoDescription, listingSeoTitle } from '@/lib/seo/listing-seo';
import { pageMetadata } from '@/lib/seo/metadata';
import { mainCategoryOf, shortCategoryName } from '@/lib/seo/landing';
import { getLocationPlan } from '@/lib/seo/active-listings';
import { companyPath, getPublicCompanies } from '@/lib/seo/companies';
import { relatedLinks } from '@/lib/seo/related';
import { withPricingType, type PricedListing } from '@/lib/seo/prices';
import { slugifyTR } from '@/lib/seo/slug';
import ListingCard from '@/components/listings/ListingCard';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import LandingLinks from '@/components/seo/LandingLinks';
import TrackView from '@/components/analytics/TrackView';
import type { Listing } from '@/types/database';

interface ListingPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const loadListing = cache(async (id: string): Promise<Listing | null> => {
  const listing = await getListingBySlugOrId(id);
  return listing ? (withPricingType(listing as unknown as PricedListing) as unknown as Listing) : null;
});

export async function generateMetadata({ params }: Pick<ListingPageProps, 'params'>) {
  const { id } = await params;
  const listing = await loadListing(id);
  if (!listing) return { title: 'İlan bulunamadı' };
  return pageMetadata({
    title: listingSeoTitle(listing),
    description: listingSeoDescription(listing),
    path: `/ilan/${listing.slug || listing.id}`,
    // Örnek (demo) ilanlar arama motorlarında listelenmez
    index: !listing.is_demo,
    image: listing.images?.find((u) => /^https?:\/\//.test(u)),
  });
}

export default async function ListingDetailPage({ params, searchParams }: ListingPageProps) {
  const { id } = await params;
  const listing = await loadListing(id);

  if (!listing) {
    notFound();
  }

  // Eski/bozuk adres (i-stanbul-...) ya da ilan kimliği → güncel adrese tek adımda kalıcı yönlendirme.
  // ?teklif=1 ve paylaşım (utm) bilgileri korunur.
  const currentSlug = listing.slug || listing.id;
  if (decodeURIComponent(id) !== currentSlug) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(await searchParams)) if (typeof v === 'string') q.set(k, v);
    permanentRedirect(`/ilan/${encodeURIComponent(currentSlug)}${q.size ? `?${q}` : ''}`);
  }

  const rawTitle = listing.title.replace(/^\[DEMO\]\s*/i, '');
  const displayTitle = listing.is_demo
    ? (rawTitle.toLowerCase().startsWith('örnek') ? rawTitle : `Örnek: ${rawTitle}`)
    : rawTitle;
  const displayCompanyName = listingCompanyName(listing);

  const categoryName = listing.category?.name || listing.category_name;
  const categorySlug = listing.category?.slug || listing.category_slug;

  const mainCategory = categorySlug ? mainCategoryOf(categorySlug) : undefined;
  const [reviews, similarRes, areaRes, plan, companies] = await Promise.all([
    getCompanyReviews(listing.company_id || 'f0000000-0000-0000-0000-000000000001'),
    categorySlug ? searchListings({ category: categorySlug, sort: 'newest', limit: 5 }) : null,
    listing.city_id ? searchListings({ city: listing.city_id, sort: 'newest', limit: 12 }) : null,
    getLocationPlan(),
    getPublicCompanies([listing.company_id]),
  ]);
  const similar = (similarRes?.listings || []).filter((l) => l.id !== listing.id).slice(0, 4);
  const shown = new Set([listing.id, ...similar.map((l) => l.id)]);
  const sameArea = (areaRes?.listings || []).filter((l) => !shown.has(l.id)).slice(0, 4);
  const supplierHref = companies[0] ? companyPath(companies[0]) : null;

  // Bu ilanın göründüğü şehir / ilçe / konu sayfaları (yalnız kopyası olmayanlar)
  const citySlug = listing.city_name ? slugifyTR(listing.city_name) : '';
  const placeLinks = (plan?.pages || [])
    .filter(
      (p) =>
        p.canonicalHref === p.href &&
        p.cityId === listing.city_id &&
        (!p.districtId || p.districtId === listing.district_id) &&
        (p.categorySlug === categorySlug || p.categorySlug === mainCategory?.slug || p.parentSlug === mainCategory?.slug),
    )
    .slice(0, 6)
    .map((p) => ({ href: p.href, label: p.label }));

  const specRows = visibleSpecs(listing.technical_specs);

  const schema = listing.is_demo ? null : getListingProductSchema(listing) || getListingServiceSchema(listing);
  const crumbs = [
    { name: 'Ana sayfa', url: '/' },
    { name: 'İlanlar', url: '/ilanlar' },
    ...(mainCategory && mainCategory.slug !== categorySlug
      ? [{ name: mainCategory.name, url: `/ilanlar?category=${mainCategory.slug}` }]
      : []),
    ...(categoryName && categorySlug ? [{ name: categoryName, url: `/ilanlar?category=${categorySlug}` }] : []),
    { name: displayTitle, url: `/ilan/${currentSlug}` },
  ];

  return (
    <div className="bg-slate-50 min-h-screen py-6 sm:py-10">
      {schema && <JsonLd data={schema} />}
      <TrackView
        event="listing_view"
        params={{ listing_id: listing.id, category: categorySlug, city: citySlug, listing_type: listing.listing_type }}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-start justify-between gap-3">
          <Breadcrumbs items={crumbs} />
          <div className="flex items-center gap-2 shrink-0">
            {listing.is_demo && (
              <span className="px-2.5 py-1 rounded bg-amber-600 text-white text-xs font-bold tracking-wide">
                Örnek İlan
              </span>
            )}
            <span
              className={`px-3 py-1 rounded-full text-xs font-black text-white ${
                listing.listing_type === 'rental' ? 'bg-navy-900' : 'bg-emerald-700'
              }`}
            >
              {listingTypeLabel(listing.listing_type)}
            </span>
          </div>
        </div>

        {/* Title & Location Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-semibold">
            <span className="px-2.5 py-1 rounded-md bg-orange-50 text-orange-700 font-bold">
              {categoryName || 'Genel'}
            </span>
            <span>•</span>
            <span className="flex items-center gap-1 text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-orange-500" />
              {listing.city_name || 'Türkiye'}
              {listing.district_name ? `, ${listing.district_name}` : ''}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-navy-900 leading-tight">
            {displayTitle}
          </h1>
          <ShareListingButton listingId={listing.id} className="btn-secondary w-full sm:w-auto" />
        </div>

        {/* Main Content Grid: Left (Images & Details) vs Right (Pricing & Action Card) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            {/* Main Photo Gallery */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="relative aspect-[16/10] sm:aspect-[16/9] bg-slate-100">
                <Image
                  src={
                    listing.images?.[0] ||
                    'https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1200&q=80'
                  }
                  alt={displayTitle}
                  fill
                  priority
                  fetchPriority="high"
                  sizes="(max-width: 1024px) 100vw, 840px"
                  className="object-cover"
                />
              </div>

              {listing.images && listing.images.length > 1 && (
                <div className="p-3 bg-slate-50 border-t border-slate-200 flex gap-2 overflow-x-auto">
                  {listing.images.map((img, idx) => (
                    <div
                      key={idx}
                      className="relative w-20 h-14 rounded-lg overflow-hidden border-2 border-slate-300 shrink-0"
                    >
                      <Image
                        src={img}
                        alt={`${displayTitle} – fotoğraf ${idx + 1}`}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Inclusions Strip */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-xs font-black text-slate-500 mb-3">
                Hizmet & Fiyat Kapsamı
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  className={`p-3 rounded-xl border flex items-center gap-3 ${
                    listing.is_operator_included
                      ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <Wrench
                    className={`w-5 h-5 ${
                      listing.is_operator_included ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold">Operatör</div>
                    <div className="text-xs font-semibold">
                      {listing.is_operator_included ? (isQuoteOnly(listing) ? 'Dahil' : 'Fiyata Dahil') : 'Hariç'}
                    </div>
                  </div>
                </div>

                <div
                  className={`p-3 rounded-xl border flex items-center gap-3 ${
                    listing.is_fuel_included
                      ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <Fuel
                    className={`w-5 h-5 ${
                      listing.is_fuel_included ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold">Yakıt</div>
                    <div className="text-xs font-semibold">
                      {listing.is_fuel_included ? (isQuoteOnly(listing) ? 'Dahil' : 'Fiyata Dahil') : 'Hariç'}
                    </div>
                  </div>
                </div>

                <div
                  className={`p-3 rounded-xl border flex items-center gap-3 ${
                    listing.is_transport_included
                      ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <Truck
                    className={`w-5 h-5 ${
                      listing.is_transport_included ? 'text-emerald-600' : 'text-slate-400'
                    }`}
                  />
                  <div>
                    <div className="text-xs font-bold">Şantiye Nakliyesi</div>
                    <div className="text-xs font-semibold">
                      {listing.is_transport_included ? (isQuoteOnly(listing) ? 'Dahil' : 'Fiyata Dahil') : 'Hariç'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
              <h2 className="text-base font-extrabold text-navy-900 border-b border-slate-100 pb-2">
                İlan Açıklaması
              </h2>
              <div className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {listing.description}
              </div>
            </div>

            {/* Technical Specs Table */}
            {specRows.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                <h2 className="text-base font-extrabold text-navy-900 border-b border-slate-100 pb-2 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-orange-500" />
                  Teknik Özellikler
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                  {specRows.map(({ label, value }) => (
                    <div
                      key={label}
                      className="flex items-center justify-between py-2 border-b border-slate-100 text-xs sm:text-sm"
                    >
                      <dt className="text-slate-500">{label}</dt>
                      <dd className="font-medium text-navy-900 text-right">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {/* Map Location */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h2 className="text-base font-extrabold text-navy-900 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-orange-500" />
                  Şantiye / Makine Konumu
                </h2>
                <span className="text-xs text-slate-500 font-semibold">
                  {listing.city_name || ''} {listing.district_name ? `- ${listing.district_name}` : ''}
                </span>
              </div>
              <ListingMap
                listings={[listing]}
                center={[listing.lat, listing.lng]}
                zoom={13}
                height="320px"
              />
            </div>

            {/* Verified Reviews Section */}
            <ReviewList
              reviews={reviews}
              companyName={displayCompanyName}
            />
          </div>

          {/* Right Column (4 cols): Sticky Pricing, Booking & Direct Contact */}
          <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
            <ListingActionBox listing={listing} />

            {/* Company Profile Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                {isPlatformCompanyName(displayCompanyName) ? (
                  <LogoMark height={40} />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-navy-900 text-orange-500 flex items-center justify-center font-black text-xl">
                    {displayCompanyName[0] || 'Ş'}
                  </div>
                )}
                <div>
                  <h2 className="font-extrabold text-navy-900 text-sm sm:text-base leading-snug">
                    {supplierHref ? (
                      <Link href={supplierHref} className="hover:text-orange-700 underline underline-offset-2">
                        {displayCompanyName}
                      </Link>
                    ) : (
                      displayCompanyName
                    )}
                  </h2>
                  {isCompanyVerified(listing) && (
                    <div className="flex items-center gap-1 text-xs text-emerald-600 font-bold mt-0.5">
                      <ShieldCheck className="w-4 h-4" />
                      Doğrulanmış firma
                    </div>
                  )}
                </div>
              </div>

              {isPlatformCompanyName(displayCompanyName) && (
                <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-3 py-2.5 leading-relaxed">
                  Bu ilan, anlaşmalı firmalarımız aracılığıyla <strong>ŞantiyeGO</strong> tarafından sağlanır.
                  Talebinizi biz alır, uygun firmayla iş takibini biz yaparız.
                </p>
              )}

              <div className="text-xs text-slate-500 space-y-1 pt-2 border-t border-slate-100">
                <div>
                  <strong>İlan No:</strong> #{listing.id.slice(0, 8)}
                </div>
                <div>
                  <strong>Yayın Tarihi:</strong>{' '}
                  {new Date(listing.created_at).toLocaleDateString('tr-TR')}
                </div>
                {formatLocation(listing.city_name, listing.district_name) && (
                  <div>
                    <strong>Konum:</strong>{' '}
                    {formatLocation(listing.city_name, listing.district_name)}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {[
          { title: `Benzer ${shortCategoryName(categoryName || 'ilan').toLocaleLowerCase('tr')} ilanları`, items: similar },
          { title: `${listing.city_name || 'Aynı bölge'} içindeki diğer ilanlar`, items: sameArea },
        ]
          .filter((g) => g.items.length > 0)
          .map((g) => (
            <section key={g.title} className="space-y-4">
              <h2 className="section-title">{g.title}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {g.items.map((l) => (
                  <ListingCard key={l.id} listing={l} />
                ))}
              </div>
            </section>
          ))}
        <LandingLinks title="Bu bölgedeki ilan sayfaları" links={placeLinks} />
        {categorySlug && (
          <LandingLinks title="Hesaplayıcılar, fiyatlar ve rehberler" links={relatedLinks(categorySlug, mainCategory?.slug)} />
        )}
      </div>
    </div>
  );
}
