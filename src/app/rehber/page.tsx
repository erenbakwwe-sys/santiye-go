import { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo/metadata';
import { getCollectionSchema } from '@/lib/seo/jsonld';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import Link from 'next/link';
import { GUIDES } from './articles';
import { formatRehberDate } from '@/lib/utils/rehber-format';
import { BookOpen, Calendar, ArrowRight, Tag } from 'lucide-react';

const DESCRIPTION =
  'Vinç, ekskavatör ve forklift kiralama, hazır beton siparişi, demir ve hafriyat hesabı, nakliye maliyeti: şantiye için kısa ve anlaşılır rehberler.';

export const metadata: Metadata = pageMetadata({ title: 'Şantiye ve İnşaat Rehberi', description: DESCRIPTION, path: '/rehber' });

export default function GuideIndexPage() {
  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <JsonLd
        data={getCollectionSchema({
          name: 'Şantiye ve İnşaat Rehberi',
          description: DESCRIPTION,
          url: '/rehber',
          items: GUIDES.map((g) => ({ name: g.title, url: `/rehber/${g.slug}` })),
        })}
      />
      <div className="max-w-5xl mx-auto space-y-8">
        <Breadcrumbs items={[{ name: 'Ana sayfa', url: '/' }, { name: 'Rehber', url: '/rehber' }]} />
        {/* Header */}
        <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 text-orange-700 text-xs font-black">
            <BookOpen className="w-3.5 h-3.5 text-orange-500" />
            <span>ŞantiyeGO Akademi & Rehber</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-navy-900 tracking-tight">
            Şantiye Yönetimi ve Ekipman Rehberi
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            Makine kiralama, malzeme alma ve maliyet hesabı için kısa, uygulanabilir bilgiler.
          </p>
        </div>

        {/* Guides List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {GUIDES.map((guide) => (
            <article
              key={guide.slug}
              className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {guide.category}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {formatRehberDate(guide.date)}
                  </span>
                </div>
                <h2 className="text-lg font-black text-navy-900 hover:text-orange-600 transition leading-snug">
                  <Link href={`/rehber/${guide.slug}`}>{guide.title}</Link>
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {guide.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                <span className="text-slate-400">{guide.readTimeMin} dk okuma</span>
                <Link
                  href={`/rehber/${guide.slug}`}
                  className="text-orange-600 hover:text-orange-700 flex items-center gap-1"
                >
                  <span>Rehberi Oku</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
