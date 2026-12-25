import test from 'node:test';
import assert from 'node:assert/strict';
import { landingTexts, offerKind } from '../src/lib/seo/landing';
import { CATEGORIES } from '../src/lib/mock-data';
import { CATEGORY_KEYWORDS } from '../src/lib/seo/category-keywords';
import { getListingProductSchema, getOrganizationSchema, getWebsiteSchema } from '../src/lib/seo/jsonld';
import { parseListingQuery } from '../src/app/ilanlar/listing-query';
import type { Listing } from '../src/types/database';

const title = (place: string, name: string, slug: string, types: string[] = []) =>
  landingTexts(place, name, offerKind(slug, types.map((listing_type) => ({ listing_type })))).title;

test('başlıkta satılık ürün kiralık, hizmet iki kez kiralama görünmez', () => {
  assert.equal(title('İstanbul', 'Çimento', 'cimento', ['sale']), 'İstanbul Satılık Çimento Fiyatları ve İlanları');
  assert.equal(title('İstanbul', 'Kamyon Kiralama', 'kamyon-kiralama', ['rental']), 'İstanbul Kamyon Kiralama Fiyatları ve İlanları');
  assert.equal(title('İzmir', 'Forklift', 'forklift', ['rental']), 'İzmir Kiralık Forklift Fiyatları ve İlanları');
  assert.equal(title('', 'İş Makineleri', 'is-makineleri'), 'Kiralık ve Satılık İş Makineleri Fiyatları ve İlanları');
  assert.equal(title('', 'Motor Parçaları', 'motor-parcalari'), 'Satılık Motor Parçaları Fiyatları ve İlanları');
});

const listing = (over: Partial<Listing>) =>
  ({ id: '1', slug: 'x', title: 'X', status: 'active', images: [], ...over }) as unknown as Listing;

test('Product fiyatı sayfada görünenle aynıdır', () => {
  const s = getListingProductSchema(
    listing({ listing_type: 'sale', price_daily: 5300, price_sale: 5500, company_name: 'Firma A', category_name: 'Çimento' }),
  )!;
  assert.equal(s.offers.price, 5500);
  assert.equal(s.offers.seller.name, 'Firma A');
  assert.equal(s.category, 'Çimento');
});

test('fiyatsız ve puansız ilanda Product şeması yazılmaz', () => {
  assert.equal(getListingProductSchema(listing({ listing_type: 'rental' })), null);
});

test('adres filtreleri aramaya doğru çevrilir', () => {
  const p = new URLSearchParams('category=vinc&city=34&radius=all&page=-3&sort=bozuk&view=split&operator=true&lat=abc');
  const q = parseListingQuery((k) => p.get(k));
  assert.deepEqual(
    [q.category, q.city, q.radius, q.page, q.sort, q.limit, q.operator_included, q.lat],
    ['vinc', 34, undefined, 1, 'distance', 8, true, undefined],
  );
});

test('her kategorinin arama kelimeleri var, tekrar ve olmayan kategori yok', () => {
  const slugs = CATEGORIES.flatMap((c) => [c, ...(c.subcategories || [])]).map((c) => c.slug);
  assert.deepEqual(Object.keys(CATEGORY_KEYWORDS).sort(), [...slugs].sort());
  for (const [slug, words] of Object.entries(CATEGORY_KEYWORDS)) {
    assert.ok(words.length >= 3 && words.length <= 6, slug);
    assert.equal(new Set(words).size, words.length, slug);
  }
});

test('marka farklı yazımlarıyla tanıtılır', () => {
  for (const s of [getWebsiteSchema(), getOrganizationSchema()] as Record<string, unknown>[]) {
    assert.equal(s.name, 'ŞantiyeGO');
    assert.ok((s.alternateName as string[]).includes('Şantiye GO'));
  }
});
