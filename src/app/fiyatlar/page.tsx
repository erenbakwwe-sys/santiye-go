import type { Metadata } from 'next';
import Link from 'next/link';
import { getActiveListings } from '@/lib/seo/active-listings';
import { getPriceData } from '@/lib/seo/price-data';
import { MIN_PRICED_LISTINGS, PRICE_PAGES } from '@/lib/seo/price-pages';
import { pageMetadata } from '@/lib/seo/metadata';
import Breadcrumbs from '@/components/seo/Breadcrumbs';
import QuoteCta from '@/components/seo/QuoteCta';

export const revalidate = 600;

async function load() {
  const listings = await getActiveListings();
  return PRICE_PAGES.map((page) => ({ page, count: getPriceData(page, listings).priced.length }));
}

export async function generateMetadata(): Promise<Metadata> {
  const pages = await load();
  return pageMetadata({
    title: 'Kiralama ve Malzeme Fiyatları',
    description: 'Vinç, ekskavatör, forklift, kamyon, hafriyat, hazır beton ve demir için yayındaki ilanlardan gerçek fiyatlar ve fiyatı etkileyen faktörler.',
    path: '/fiyatlar',
    index: pages.some((p) => p.count >= MIN_PRICED_LISTINGS),
  });
}

export default async function PricesIndexPage() {
  const pages = await load();
  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <Breadcrumbs items={[{ name: 'Ana sayfa', url: '/' }, { name: 'Fiyatlar', url: '/fiyatlar' }]} />
        <header>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-900">Kiralama ve malzeme fiyatları</h1>
          <p className="mt-2 text-slate-700 max-w-3xl">Buradaki rakamlar firmaların ilana yazdığı fiyatlardır. Tahmin ya da uydurma ortalama göstermeyiz.</p>
        </header>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {pages.map(({ page, count }) => (
            <li key={page.slug}>
              <Link href={`/fiyatlar/${page.slug}`} className="block h-full bg-white border border-slate-200 hover:border-orange-500 rounded-md p-4 transition-colors">
                <h2 className="font-semibold text-navy-900">{page.name} Fiyatları</h2>
                <p className="mt-1 text-sm text-slate-600">{count ? `Fiyatı yazılı ${count} ilan` : 'Teklif usulü'}</p>
              </Link>
            </li>
          ))}
        </ul>
        <QuoteCta title="Size özel fiyat alın" text="İhtiyacınızı bir kez yazın, firmalar size fiyat versin." href="/teklif-iste" />
      </div>
    </div>
  );
}
