import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Loader2 } from 'lucide-react';
import SearchClient from './SearchClient';
import { parseListingQuery } from './listing-query';
import LandingLinks from '@/components/seo/LandingLinks';
import { searchListings } from '@/lib/services/listing-service';
import { getCityCategoryLinks } from '@/lib/seo/active-listings';
import { findCategoryBySlug } from '@/lib/seo/slug';
import { landingTexts, mainCategoryOf, offerKind } from '@/lib/seo/landing';
import { getBreadcrumbSchema, safeJsonLd } from '@/lib/seo/jsonld';

type RawParams = Record<string, string | string[] | undefined>;
interface Props {
  searchParams: Promise<RawParams>;
}

const DEFAULT_TEXTS = {
  keywords: [] as string[],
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
  const { title, description, keywords } = category
    ? landingTexts('', category.name, offerKind(category.slug), category.slug)
    : DEFAULT_TEXTS;
  // Şehir, sıralama gibi filtreli adresler kategori sayfasının kopyasıdır; asıl adres kategori sayfası.
  const canonical = category ? `/ilanlar?category=${category.slug}` : '/ilanlar';
  return {
    title,
    description,
    keywords: keywords.length ? keywords : undefined,
    alternates: { canonical },
    // Serbest arama ve olmayan kategori sayfaları Google'da listelenmez
    robots: unknown || getter(sp)('q') ? { index: false, follow: true } : undefined,
    openGraph: { type: 'website', siteName: 'ŞantiyeGO', url: canonical, title, description, images: ['/og-image.png'] },
  };
}

async function ListingsResults({ sp }: { sp: RawParams }) {
  const query = parseListingQuery(getter(sp));
  const result = await searchListings(query);
  // Sonuç boşsa tarayıcı bir kez daha dener (sunucudaki geçici hata "ilan yok" gibi görünmesin).
  return <SearchClient serverResult={result.total > 0 ? result : null} serverKey={JSON.stringify(query)} />;
}

async function RelatedLinks({ slug }: { slug?: string }) {
  const main = slug ? mainCategoryOf(slug) : undefined;
  const cityLinks = (await getCityCategoryLinks()).filter((l) =>
    slug ? l.categorySlug === slug || l.parentSlug === slug : true,
  );
  const subLinks = (main?.subcategories || [])
    .filter((s) => s.slug !== slug)
    .map((s) => ({ href: `/ilanlar?category=${s.slug}`, label: s.name }));
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 space-y-8">
      <LandingLinks title="Şehirlere göre ilanlar" links={cityLinks} />
      {main && <LandingLinks title={`${main.name} alt kategorileri`} links={subLinks} />}
    </div>
  );
}

export default async function ListingsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { category } = resolveCategory(sp);
  const texts = category ? landingTexts('', category.name, offerKind(category.slug), category.slug) : DEFAULT_TEXTS;

  return (
    <>
      {category && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: safeJsonLd(
              getBreadcrumbSchema([
                { name: 'Ana sayfa', url: '/' },
                { name: 'İlanlar', url: '/ilanlar' },
                { name: category.name, url: `/ilanlar?category=${category.slug}` },
              ]),
            ),
          }}
        />
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        <h1 className="text-xl sm:text-2xl font-semibold text-navy-900">{texts.heading}</h1>
        <p className="hidden sm:block mt-1 text-sm text-slate-600">{texts.description}</p>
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
      {texts.keywords.length > 0 && (
        <p className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 text-sm text-slate-600">
          İlgili aramalar: {texts.keywords.join(', ')}
        </p>
      )}
      <Suspense fallback={null}>
        <RelatedLinks slug={category?.slug} />
      </Suspense>
    </>
  );
}
