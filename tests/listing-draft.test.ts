import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeListingDraft, decodeListingDraft, LISTING_DRAFT_MAX_AGE_MS } from '../src/lib/utils/listing-draft';

const NOW = 1_800_000_000_000;

const base = {
  fields: { title: 'Kiralık JCB 3CX', description: 'Operatörlü', categoryId: 'kazici', priceDaily: '9000', deliveryAvailable: true },
  images: ['https://x.supabase.co/storage/v1/object/public/listing-photos/a.jpg'],
  specs: { tonaj: '8', kabin: true },
  serviceCityIds: [34, 6],
  step: 2,
};

test('gidiş-dönüş: alanlar, fotoğraflar, özellikler, adım korunur', () => {
  const raw = encodeListingDraft(base, NOW);
  const d = decodeListingDraft(raw, NOW + 1000);
  assert.ok(d);
  assert.deepEqual(d.fields, base.fields);
  assert.deepEqual(d.images, base.images);
  assert.deepEqual(d.specs, base.specs);
  assert.deepEqual(d.serviceCityIds, [34, 6]);
  assert.equal(d.step, 2);
});

test('7 günden eski taslak atılır', () => {
  const raw = encodeListingDraft(base, NOW);
  assert.equal(decodeListingDraft(raw, NOW + LISTING_DRAFT_MAX_AGE_MS + 1), null);
});

test('bozuk, boş veya içi boş taslak null verir', () => {
  assert.equal(decodeListingDraft(null, NOW), null);
  assert.equal(decodeListingDraft('', NOW), null);
  assert.equal(decodeListingDraft('{bozuk', NOW), null);
  assert.equal(decodeListingDraft('[1]', NOW), null);
  const empty = encodeListingDraft({ fields: { title: '', description: '' }, images: [], specs: {}, serviceCityIds: [], step: 0 }, NOW);
  assert.equal(decodeListingDraft(empty, NOW), null);
});

test('izinsiz alan ve http olmayan fotoğraf adresi atılır, en çok 10 fotoğraf', () => {
  const many = Array.from({ length: 14 }, (_, i) => `https://cdn.example.com/${i}.jpg`);
  const raw = JSON.stringify({
    v: 1,
    savedAt: NOW,
    fields: { title: 'Vinç', hacker: 'x', priceDaily: { nested: 1 } },
    images: ['javascript:alert(1)', 'data:image/png;base64,AAA', ...many],
    specs: { ok: '1', bad: { a: 1 } },
    serviceCityIds: [34, 'x', 9999.5],
    step: 99,
  });
  const d = decodeListingDraft(raw, NOW);
  assert.ok(d);
  assert.deepEqual(d.fields, { title: 'Vinç' });
  assert.equal(d.images.length, 10);
  assert.ok(d.images.every((u) => u.startsWith('https://')));
  assert.deepEqual(d.specs, { ok: '1' });
  assert.deepEqual(d.serviceCityIds, [34]);
  assert.equal(d.step, 4);
});

test('yalnız fotoğraf yüklenmiş taslak da geri gelir', () => {
  const raw = encodeListingDraft({ fields: {}, images: base.images, specs: {}, serviceCityIds: [], step: 4 }, NOW);
  const d = decodeListingDraft(raw, NOW);
  assert.ok(d);
  assert.deepEqual(d.images, base.images);
});

test('yalnız varsayılan değerler (şehir, fiyat türü) taslak sayılmaz', () => {
  const raw = encodeListingDraft(
    { fields: { cityId: '34', districtId: '104', listingType: 'rental', pricingType: 'fixed', priceUnit: 'm² başına', serviceRadiusKm: '100', teamSize: '8', experienceYears: '10', lat: 40.8, lng: 29.3, deliveryAvailable: false }, images: [], specs: { kabin: false }, serviceCityIds: [34, 41], step: 0 },
    NOW,
  );
  assert.equal(decodeListingDraft(raw, NOW), null);
});
