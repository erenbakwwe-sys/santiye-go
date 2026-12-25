import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CALCULATORS, getCalculatorInfo } from '@/lib/calculators/registry';
import { CALCULATOR_CONTENT } from '@/lib/calculators/content';
import { CALC_SPECS } from '@/lib/calculators/specs';
import { describeInputs } from '@/lib/calculators/validate';
import { searchListings } from '@/lib/services/listing-service';
import { findCategoryBySlug } from '@/lib/seo/slug';
import { mainCategoryOf, shortCategoryName } from '@/lib/seo/landing';
import { relatedLinks } from '@/lib/seo/related';
import { getCalculatorSchema } from '@/lib/seo/jsonld';
import { pageMetadata } from '@/lib/seo/metadata';
import CalculatorForm from '@/components/calculators/CalculatorForm';
import ListingCard from '@/components/listings/ListingCard';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import Faq from '@/components/seo/Faq';
import JsonLd from '@/components/seo/JsonLd';
import LandingLinks from '@/components/seo/LandingLinks';
import Panel from '@/components/seo/Panel';

interface Props {
  params: Promise<{ slug: string }>;
}

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => CALCULATORS.map((c) => ({ slug: c.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const content = CALCULATOR_CONTENT[slug];
  if (!content) return { title: 'Sayfa bulunamadı' };
  return pageMetadata({ title: content.title, description: content.description, path: `/hesaplayici/${slug}` });
}

export default async function CalculatorPage({ params }: Props) {
  const { slug } = await params;
  const info = getCalculatorInfo(slug);
  const content = CALCULATOR_CONTENT[slug];
  const spec = CALC_SPECS[slug];
  if (!info || !content || !spec) notFound();

  const main = mainCategoryOf(info.category);
  const category = findCategoryBySlug(info.category);
  // Önce tam kategori; ilan yoksa ana kategori. İkisi de boşsa bölüm çizilmez.
  let listings = (await searchListings({ category: info.category, sort: 'newest', limit: 4 })).listings;
  if (listings.length === 0 && main) listings = (await searchListings({ category: main.slug, sort: 'newest', limit: 4 })).listings;

  const example = spec.run(spec.example);
  const related = content.related.flatMap((s) => {
    const c = getCalculatorInfo(s);
    return c ? [c] : [];
  });
  const links = relatedLinks(info.category, main?.slug).filter((l) => !l.href.startsWith('/hesaplayici/'));

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <JsonLd data={getCalculatorSchema({ name: info.name, description: content.description, url: `/hesaplayici/${slug}` })} />
      <div className="max-w-5xl mx-auto space-y-6">
        <Breadcrumbs
          items={[
            { name: 'Ana sayfa', url: '/' },
            { name: 'Hesaplayıcılar', url: '/hesaplayici' },
            { name: info.name, url: `/hesaplayici/${slug}` },
          ]}
        />
        <header>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-900">{info.name}</h1>
          <p className="mt-2 text-slate-700 max-w-3xl">{content.intro}</p>
        </header>

        <CalculatorForm slug={slug} category={info.category} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Panel title="Kullanılan formül">
            <ul className="space-y-2 text-sm text-slate-700">
              {content.formula.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </Panel>
          <Panel title="Örnek hesap">
            <p className="text-sm text-slate-700">{describeInputs(spec, spec.example).join(' · ')}</p>
            <p className="mt-3 font-semibold text-navy-900">{example.headline}</p>
            <ul className="mt-2 text-sm text-slate-700 space-y-1">
              {example.rows.slice(1).map((r) => (
                <li key={r.label}>{r.label}: <strong className="font-medium">{r.value}</strong></li>
              ))}
            </ul>
            {info.group === 'Maliyet' && <p className="mt-3 text-xs text-slate-500">Örnekteki fiyatlar yalnız hesabı göstermek içindir, piyasa fiyatı değildir.</p>}
          </Panel>
        </div>
        <Panel title="Varsayımlar ve sınırlar">
          <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700">
            {content.assumptions.map((x) => <li key={x}>{x}</li>)}
            <li>Sonuç ön metraj ve bütçe içindir. Mühendislik projesi, taşıyıcı sistem ya da iş güvenliği hesabı yerine geçmez.</li>
          </ul>
        </Panel>
        <Faq items={content.faq} />

        <section>
          <h2 className="section-title">Benzer hesaplama araçları</h2>
          <ul className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {related.map((c) => (
              <li key={c.slug}>
                <Link href={`/hesaplayici/${c.slug}`} className="block h-full bg-white border border-slate-200 hover:border-slate-400 rounded-md p-4 transition-colors">
                  <span className="font-medium text-navy-900">{c.name}</span>
                  <span className="block mt-1 text-sm text-slate-600">{c.blurb}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        {listings.length > 0 && (
          <section>
            <h2 className="section-title">{shortCategoryName((listings.some((l) => l.category_slug === info.category) ? category : main)?.name || 'İlgili')} ilanları</h2>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {listings.map((l) => <ListingCard key={l.id} listing={l} />)}
            </div>
          </section>
        )}
        <LandingLinks title="İlgili fiyatlar ve rehberler" links={links} />
      </div>
    </div>
  );
}
