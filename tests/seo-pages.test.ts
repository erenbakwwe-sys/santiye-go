import test from 'node:test';
import assert from 'node:assert/strict';
import { landingTexts, offerKind } from '../src/lib/seo/landing';
import { getListingProductSchema } from '../src/lib/seo/jsonld';
import { parseListingQuery } from '../src/app/ilanlar/listing-query';
import type { Listing } from '../src/types/database';

const title = (place: string, name: string, slug: string, types: string[] = []) =>
  landingTexts(place, name, offerKind(slug, types.map((listing_type) => ({ listing_type })))).title;

test('başlıkta satılık ürün kiralık, hizmet iki kez kiralama görünmez', () => {
  assert.equal(title('İstanbul', 'Çimento', 'cimento', ['sale']), 'İstanbul Satılık Çimento İlanları ve Fiyatları');
  assert.equal(title('İstanbul', 'Kamyon Kiralama', 'kamyon-kiralama', ['rental']), 'İstanbul Kamyon Kiralama İlanları ve Fiyatları');
  assert.equal(title('İzmir', 'Forklift', 'forklift', ['rental']), 'İzmir Kiralık Forklift İlanları ve Fiyatları');
  assert.equal(title('', 'İş Makineleri', 'is-makineleri'), 'Kiralık ve Satılık İş Makineleri İlanları ve Fiyatları');
  assert.equal(title('', 'Motor Parçaları', 'motor-parcalari'), 'Satılık Motor Parçaları İlanları ve Fiyatları');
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
