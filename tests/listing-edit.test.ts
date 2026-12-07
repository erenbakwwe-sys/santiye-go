import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listingToFormValues, toCopyValues, toListingUpdate } from '../src/lib/utils/listing-edit';

const row = {
  id: 'L1', company_id: 'C1', slug: 'manlift-abc', status: 'active', is_demo: false,
  title: 'Manlift', description: 'Bakımlı', category_id: 'cat-3', listing_type: 'rental',
  price_daily: 8500, price_weekly: null, price_monthly: 180000, price_sale: null,
  is_operator_included: true, is_fuel_included: false, is_transport_included: true,
  city_id: 34, district_id: 104, address_detail: null,
  images: ['https://x/a.jpg'],
  technical_specs: { pricing_type: 'fixed', unit_price_rate: null, unit_price_unit: null, min_order_quantity: null,
    service_area_type: 'radius', service_radius_km: 100, yukseklik: '24', dizel: true },
};

test('kayıtlı ilan forma doğru dolar', () => {
  const f = listingToFormValues(row);
  assert.equal(f.title, 'Manlift');
  assert.equal(f.categoryId, 'cat-3');
  assert.equal(f.listingType, 'rental');
  assert.equal(f.priceDaily, '8500');
  assert.equal(f.priceWeekly, '');
  assert.equal(f.priceMonthly, '180000');
  assert.equal(f.cityId, '34');
  assert.equal(f.districtId, '104');
  assert.equal(f.addressDetail, '');
  assert.equal(f.isOperatorIncluded, true);
  assert.deepEqual(f.images, ['https://x/a.jpg']);
  assert.equal(f.pricingType, 'fixed');
  assert.equal(f.serviceRadiusKm, '100');
});

test('teknik özelliklerden yalnız kategori alanları forma döner', () => {
  assert.deepEqual(listingToFormValues(row).dynamicSpecs, { yukseklik: '24', dizel: true });
});

test('eksik veya bozuk kayıt formu bozmaz', () => {
  const f = listingToFormValues({ id: 'L2' });
  assert.equal(f.title, '');
  assert.equal(f.listingType, 'rental');
  assert.deepEqual(f.images, []);
  assert.deepEqual(f.dynamicSpecs, {});
  assert.equal(f.cityId, '34');
});

test('düzenlemede sahiplik, adres (slug), durum ve demo alanı değişmez', () => {
  const upd = toListingUpdate({ company_id: 'X', slug: 'yeni', status: 'active', is_demo: true, title: 'T', price_daily: 1 });
  assert.deepEqual(upd, { title: 'T', price_daily: 1 });
});

test('reddedilen ilan düzenlenince yeniden onaya gönderilir', () => {
  const u = toListingUpdate({ title: 'Yeni', status: 'pending_approval', company_id: 'C1' }, 'rejected');
  assert.equal(u.status, 'pending_approval');
  assert.equal(u.company_id, undefined);
});

test('yayındaki ilanın durumu düzenlemede değişmez', () => {
  const u = toListingUpdate({ title: 'Yeni', status: 'pending_approval' }, 'active');
  assert.equal('status' in u, false);
});

test('kopya: başlığa (kopya) eklenir, diğer alanlar aynı kalır', () => {
  const f = toCopyValues(listingToFormValues(row));
  assert.equal(f.title, 'Manlift (kopya)');
  assert.equal(f.priceDaily, '8500');
  assert.deepEqual(f.images, ['https://x/a.jpg']);
  assert.equal(f.dynamicSpecs.yukseklik, '24');
});

test('kopya: zaten kopya olan başlığa ikinci kez eklenmez, boş başlık boş kalır', () => {
  assert.equal(toCopyValues(listingToFormValues({ ...row, title: 'Manlift (kopya)' })).title, 'Manlift (kopya)');
  assert.equal(toCopyValues(listingToFormValues({ ...row, title: '' })).title, '');
});
