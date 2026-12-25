import { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Clock } from 'lucide-react';
import { getArticleSchema } from '@/lib/seo/jsonld';
import { pageMetadata } from '@/lib/seo/metadata';
import { relatedLinks } from '@/lib/seo/related';
import { findLandingSubject } from '@/lib/seo/topics';
import { mainCategoryOf, shortCategoryName } from '@/lib/seo/landing';
import { searchListings } from '@/lib/services/listing-service';
import ListingCard from '@/components/listings/ListingCard';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import LandingLinks from '@/components/seo/LandingLinks';
import { quoteHref } from '@/components/seo/QuoteCta';
import { getGuide, GUIDES } from '../articles';
import { formatRehberDate } from '@/lib/utils/rehber-format';

interface Props {
  params: Promise<{ slug: string }>;
}

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return { title: 'Rehber bulunamadı' };
  return pageMetadata({
    title: guide.title,
    description: guide.summary,
    path: `/rehber/${slug}`,
    type: 'article',
    publishedTime: guide.date,
  });
}

export default async function GuideDetailPage({ params }: Props) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();

  const subject = findLandingSubject(guide.topic);
  const listingCategory = subject?.topic?.categories[0] || guide.topic;
  const main = mainCategoryOf(listingCategory);
  const listings = (await searchListings({ category: listingCategory, sort: 'newest', limit: 3 })).listings;
  const links = relatedLinks(guide.topic, main?.slug).filter((l) => l.href !== `/rehber/${slug}`);

  return (
    <>
      <JsonLd data={getArticleSchema({ title: guide.title, description: guide.summary, url: `/rehber/${slug}`, date: guide.date })} />

      <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto mb-4">
          <Breadcrumbs
            items={[
              { name: 'Ana sayfa', url: '/' },
              { name: 'Rehber', url: '/rehber' },
              { name: guide.title, url: `/rehber/${slug}` },
            ]}
          />
        </div>
        <article className="max-w-3xl mx-auto space-y-8 bg-white p-6 sm:p-10 rounded-3xl border border-slate-200 shadow-sm">
          {/* Back link */}
          <Link
            href="/rehber"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-navy-900 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Tüm Rehberlere Dön</span>
          </Link>

          <header className="space-y-4 border-b border-slate-100 pb-6">
            <span className="px-2.5 py-1 rounded-md bg-orange-50 text-orange-700 text-xs font-black">
              {guide.category}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-navy-900 tracking-tight leading-snug">
              {guide.title}
            </h1>
            <div className="flex items-center gap-4 text-xs text-slate-500 font-semibold">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {formatRehberDate(guide.date)}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {guide.readTimeMin} dk okuma
              </span>
            </div>
          </header>

          <div className="max-w-none text-base leading-relaxed space-y-4 text-slate-700">
            {guide.body}
          </div>

          <footer className="pt-6 border-t border-slate-100 flex items-center justify-between">
            <Link
              href={quoteHref({ category: listingCategory })}
              rel="nofollow"
              className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-xs shadow-md transition"
            >
              Hemen İhtiyacınız İçin Teklif İsteyin
            </Link>
          </footer>
        </article>
        <div className="max-w-3xl mx-auto mt-8 space-y-8">
          {listings.length > 0 && subject && (
            <section>
              <h2 className="section-title">{shortCategoryName(subject.topic ? main?.name || subject.name : subject.name)} ilanları</h2>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                {listings.map((l) => (
                  <ListingCard key={l.id} listing={l} />
                ))}
              </div>
            </section>
          )}
          <LandingLinks title="Hesaplayıcılar, fiyatlar ve diğer rehberler" links={links} />
        </div>
      </div>
    </>
  );
}
