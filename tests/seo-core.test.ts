import './react-global';
import test from 'node:test';
import assert from 'node:assert/strict';
import { slugifyTR } from '../src/lib/seo/slug';
import { canonicalLocationPages, locationPages, type SitemapListing } from '../src/lib/seo/active-listings';
import { median, pricePoints, priceStats, type PricedListing } from '../src/lib/seo/prices';
import { listingSeoDescription, listingSeoTitle } from '../src/lib/seo/listing-seo';
import { getListingProductSchema, getListingServiceSchema } from '../src/lib/seo/jsonld';
import { relatedLinks, RELATED_MAP } from '../src/lib/seo/related';
import { PRICE_PAGES } from '../src/lib/seo/price-pages';
import { findLandingSubject } from '../src/lib/seo/topics';
import { isIndexableCompany, type PublicCompany } from '../src/lib/seo/companies';
import { safePageLocation, safeParams } from '../src/lib/analytics/track';
import { CALCULATORS } from '../src/lib/calculators/registry';
import { CALCULATOR_CONTENT } from '../src/lib/calculators/content';
import { GUIDES } from '../src/app/rehber/articles';
import { MACHINE_GUIDES } from '../src/app/rehber/guides-machines';
import { SITE_GUIDES } from '../src/app/rehber/guides-site';
import { CITIES, DISTRICTS } from '../src/lib/mock-data';
import type { Listing } from '../src/types/database';

test('Türkçe adres: İ, ı ve birleşik işaretler', () => {
  const cases: [string, string][] = [
    ['İzmir Menemen', 'izmir-menemen'], ['İstanbul', 'istanbul'], ['I\u0307zmir', 'izmir'], ['i\u0307stanbul', 'istanbul'],
    ['Iğdır', 'igdir'], ['ÇĞİÖŞÜ çğıöşü', 'cgiosu-cgiosu'], ['18 Metre – 4 Ton!', '18-metre-4-ton'], ['  --a--  ', 'a'],
  ];
  for (const [a, b] of cases) assert.equal(slugifyTR(a), b, a);
  for (const p of [...CITIES, ...DISTRICTS]) assert.match(slugifyTR(p.name), /^[a-z0-9]+(-[a-z0-9]+)*$/, p.name);
});

const ist = CITIES.find((c) => c.name === 'İstanbul')!;
const [d1, d2] = DISTRICTS.filter((d) => d.city_id === ist.id);
const row = (id: string, slug: string, parent: string, district = d1.id): SitemapListing =>
  ({ id, slug: id, title: id, city_id: ist.id, district_id: district, updated_at: '2026-12-01', category: { slug, parent: { slug: parent } } }) as SitemapListing;
const canon = (l: SitemapListing[]) => canonicalLocationPages(locationPages(l)).map((p) => p.href).sort();

test('aynı ilanları gösteren lokasyon sayfaları tek adreste toplanır', () => {
  assert.deepEqual(canon([row('a', 'vinc', 'is-makineleri')]), ['/istanbul/vinc']);
  // İki farklı alt kategori: ana kategori sayfası artık farklı içerik gösterir
  assert.deepEqual(canon([row('a', 'vinc', 'is-makineleri'), row('b', 'forklift', 'is-makineleri', d2.id)]), [
    '/istanbul/forklift', '/istanbul/is-makineleri', '/istanbul/vinc',
  ]);
  // İlçe sayfası ancak yeterli ve şehirden farklı ilan varsa listelenir
  const three = canon([row('a', 'vinc', 'is-makineleri'), row('b', 'vinc', 'is-makineleri'), row('c', 'vinc', 'is-makineleri', d2.id)]);
  assert.deepEqual(three, [`/istanbul/${slugifyTR(d1.name)}/vinc`, '/istanbul/vinc'].sort());
  assert.deepEqual(canon([]), []);
});

test('her kanonik hedef gerçekten var ve kendini gösterir (zincir yok)', () => {
  const pages = locationPages([row('a', 'vinc', 'is-makineleri'), row('b', 'forklift', 'is-makineleri', d2.id), row('c', 'nakliye', 'nakliye')]);
  const byHref = new Map(pages.map((p) => [p.href, p]));
  for (const p of pages) assert.equal(byHref.get(p.canonicalHref)?.canonicalHref, p.canonicalHref, p.href);
});

const priced = (id: string, company: string, over: Partial<PricedListing> = {}): PricedListing =>
  ({ id, company_id: company, listing_type: 'rental', price_daily: 1000, ...over }) as PricedListing;

test('fiyat istatistiği yalnız yeterli ve aynı kapsamda örnekle', () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
  const five = [1, 2, 3, 4, 5].map((n) => priced(`${n}`, `f${n}`, { price_daily: n * 1000 }));
  const [s] = priceStats(five);
  assert.deepEqual([s.unit, s.min, s.median, s.max, s.count, s.companies], ['gün', 1000, 3000, 5000, 5, 5]);
  assert.deepEqual(priceStats(five.slice(0, 4)), []);
  assert.deepEqual(priceStats(five.map((l) => ({ ...l, company_id: 'tek' }))), [], 'tek firmanın fiyatı piyasa değildir');
  assert.deepEqual(priceStats(five.map((l, i) => ({ ...l, is_operator_included: i > 2 }))), [], 'farklı kapsam karışmaz');
});

test('teklif usulü ve sıfır fiyat gösterilmez', () => {
  assert.deepEqual(pricePoints(priced('1', 'a', { pricing_type: 'custom_quote' })), []);
  assert.deepEqual(pricePoints(priced('1', 'a', { price_daily: 0 })), []);
});

const listing = (over: Partial<Listing>) =>
  ({
    id: '1', slug: 'x', title: 'Manitou 18 Metre', status: 'active', images: [], listing_type: 'rental', city_name: 'İzmir', district_name: 'Menemen',
    category_name: 'Forklift', description: 'Operatörlü.', technical_specs: {}, ...over,
  }) as unknown as Listing;

test('ilan başlığı ve açıklaması yalnız gerçek alanlardan', () => {
  assert.equal(listingSeoTitle(listing({ technical_specs: { tonnage: 4 } })), 'İzmir Menemen Kiralık Manitou 18 Metre – 4 Ton');
  assert.equal(listingSeoTitle(listing({ title: 'İzmir Kiralık Manitou' })), 'İzmir Menemen Kiralık Manitou');
  const d = listingSeoDescription(listing({}));
  assert.ok(!/0 ?(TL|₺)|undefined|null|NaN/.test(d), d);
  assert.ok(d.includes('teklif'));
  assert.ok(listingSeoDescription(listing({ price_daily: 22000 })).includes('22.000'));
});

test('kiralık ilan Product değil Service, fiyatsız ilan teklifsiz', () => {
  assert.equal(getListingProductSchema(listing({ price_daily: 5000 })), null);
  assert.ok(getListingServiceSchema(listing({ price_daily: 5000 })));
  assert.ok(!/"price":(0|"0")/.test(JSON.stringify(getListingServiceSchema(listing({})))));
});

test('boş ya da doğrulanmamış firma profili dizine girmez', () => {
  const c = (is_verified: boolean) => ({ id: '1', is_verified }) as unknown as PublicCompany;
  assert.equal(isIndexableCompany(c(true), 1), true);
  assert.equal(isIndexableCompany(c(true), 0), false);
  assert.equal(isIndexableCompany(c(false), 3), false);
});

const internalPaths = new Set([
  '/hesaplayici', '/ilanlar', '/teklif-iste', '/santiyeden-santiyeye', '/fiyatlar', '/rehber', '/',
  ...CALCULATORS.map((c) => `/hesaplayici/${c.slug}`), ...PRICE_PAGES.map((p) => `/fiyatlar/${p.slug}`), ...GUIDES.map((g) => `/rehber/${g.slug}`),
]);

test('ilişki haritası eksiksiz: her hedef gerçekten var', () => {
  for (const [key, r] of Object.entries(RELATED_MAP)) {
    assert.ok(findLandingSubject(key), key);
    const want = [...r.calculators.map((s) => `/hesaplayici/${s}`), ...r.prices.map((s) => `/fiyatlar/${s}`), ...r.guides.map((s) => `/rehber/${s}`)];
    for (const w of want) assert.ok(internalPaths.has(w), `${key} → ${w}`);
    assert.ok(relatedLinks(key, undefined).length > 0, key);
  }
  for (const c of CALCULATORS) assert.ok(findLandingSubject(c.category), c.slug);
  for (const g of GUIDES) assert.ok(findLandingSubject(g.topic), g.slug);
});

test('rehberler: 15 yeni konu, benzersiz, metindeki bağlantılar geçerli', () => {
  const fresh = [...MACHINE_GUIDES, ...SITE_GUIDES];
  assert.equal(fresh.length, 15);
  for (const key of ['slug', 'title', 'summary'] as const) assert.equal(new Set(GUIDES.map((g) => g[key])).size, GUIDES.length, key);
  for (const g of fresh) {
    const body = JSON.stringify(g.blocks);
    assert.ok(g.title.length <= 65 && g.summary.length <= 160, `${g.slug} ${g.title.length}/${g.summary.length}`);
    assert.ok(body.length > 1200, g.slug);
    assert.ok((body.match(/"## /g) || []).length >= 3, g.slug);
    for (const [, href] of body.matchAll(/\]\((\/[^)]*)\)/g)) {
      const url = new URL(href, 'https://x');
      assert.ok(internalPaths.has(url.pathname), `${g.slug} → ${href}`);
      const cat = url.searchParams.get('category');
      if (cat) assert.ok(findLandingSubject(cat), href);
    }
    assert.equal(slugifyTR(g.slug), g.slug);
  }
  assert.equal(new Set(Object.values(CALCULATOR_CONTENT).map((c) => c.title)).size, 15);
});

test('ölçüm olayları kişisel bilgi taşımaz', () => {
  assert.deepEqual(safeParams({ category: 'vinc', city: 'İstanbul', source: '0532 111 22 33', company: 'a@b.com' }), { category: 'vinc', city: 'İstanbul' });
  assert.deepEqual(safeParams({ phone: '5551112233' } as never), {});
  assert.equal(safePageLocation('https://santiyego.com/teklif-iste?title=Ali&description=0532&category=vinc#x'), 'https://santiyego.com/teklif-iste?category=vinc');
});
