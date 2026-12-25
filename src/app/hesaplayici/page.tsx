import type { Metadata } from 'next';
import Link from 'next/link';
import { Calculator } from 'lucide-react';
import { CALCULATORS } from '@/lib/calculators/registry';
import { getCollectionSchema } from '@/lib/seo/jsonld';
import { pageMetadata } from '@/lib/seo/metadata';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import JsonLd from '@/components/seo/JsonLd';
import QuoteCta from '@/components/seo/QuoteCta';
import QuickCalculator from './QuickCalculator';

const TITLE = 'İnşaat Hesaplama Araçları – Beton, Demir, Tuğla';
const DESCRIPTION =
  'Beton metreküpü, demir ağırlığı, tuğla, boya, fayans, hafriyat ve kiralama maliyeti için ücretsiz hesaplama araçları. Sonucu tek dokunuşla teklif talebine çevirin.';

export const metadata: Metadata = pageMetadata({ title: TITLE, description: DESCRIPTION, path: '/hesaplayici' });

const GROUPS = [
  { key: 'Metraj', title: 'Metraj hesapları' },
  { key: 'Malzeme', title: 'Malzeme hesapları' },
  { key: 'Maliyet', title: 'Maliyet hesapları' },
] as const;

export default function CalculatorsPage() {
  return (
    <div className="bg-slate-50 min-h-screen py-8 px-4 sm:px-6">
      <JsonLd
        data={getCollectionSchema({
          name: TITLE,
          description: DESCRIPTION,
          url: '/hesaplayici',
          items: CALCULATORS.map((c) => ({ name: c.name, url: `/hesaplayici/${c.slug}` })),
        })}
      />
      <div className="max-w-5xl mx-auto space-y-8">
        <Breadcrumbs items={[{ name: 'Ana sayfa', url: '/' }, { name: 'Hesaplayıcılar', url: '/hesaplayici' }]} />
        <header className="bg-navy-900 rounded-2xl p-6 sm:p-8 text-white">
          <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center mb-3">
            <Calculator className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">İnşaat hesaplama araçları</h1>
          <p className="text-sm sm:text-base text-slate-300 mt-2 max-w-2xl">
            Ne kadar malzeme gerektiğini ya da işin kaça geleceğini bulun, sonucu bölgenizdeki firmalara teklif talebi olarak gönderin. Ücretsizdir.
          </p>
        </header>

        {GROUPS.map((g) => (
          <section key={g.key}>
            <h2 className="section-title">{g.title}</h2>
            <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {CALCULATORS.filter((c) => c.group === g.key).map((c) => (
                <li key={c.slug}>
                  <Link href={`/hesaplayici/${c.slug}`} className="block h-full bg-white border border-slate-200 hover:border-orange-500 rounded-md p-4 transition-colors">
                    <h3 className="font-semibold text-navy-900">{c.name}</h3>
                    <p className="mt-1 text-sm text-slate-600">{c.blurb}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section>
          <h2 className="section-title">Hızlı kaba hesap</h2>
          <p className="section-sub mb-4">Yalnız alan biliyorsanız ilk tahmin için kullanın.</p>
          <QuickCalculator />
        </section>
        <QuoteCta
          title="İhtiyacınız hesaplayıcıda yok mu?"
          text="Çok kalemli ya da özel işler için ihtiyacınızı yazın, firmalar size fiyat versin."
          href="/teklif-iste"
        />
      </div>
    </div>
  );
}
