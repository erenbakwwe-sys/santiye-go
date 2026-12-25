import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateListingStep, firstInvalidStep, type ListingStepFields } from '../src/lib/utils/listing-steps';

const ok: ListingStepFields = {
  categoryId: 'c1', title: 'Manlift', description: 'Bakımlı, operatörlü.',
  listingType: 'rental', priceDaily: '8500', priceSale: '',
};

test('dolu form: hiçbir adımda hata yok', () => {
  for (let i = 0; i < 5; i++) assert.equal(validateListingStep(i, ok), '');
  assert.equal(firstInvalidStep(ok), null);
});

test('kiralık ilanda günlük fiyat boş veya sıfırsa Fiyat adımı durdurur', () => {
  assert.match(validateListingStep(2, { ...ok, priceDaily: '' }), /günlük fiyat/i);
  assert.match(validateListingStep(2, { ...ok, priceDaily: '0' }), /günlük fiyat/i);
});

test('satılık ilanda satış fiyatı istenir, günlük fiyat istenmez', () => {
  const sale = { ...ok, listingType: 'sale' as const, priceDaily: '' };
  assert.match(validateListingStep(2, sale), /satış fiyatı/i);
  assert.equal(validateListingStep(2, { ...sale, priceSale: '1250000' }), '');
});

test('hizmet ilanında fiyat zorunlu değil', () => {
  assert.equal(validateListingStep(2, { ...ok, listingType: 'service', priceDaily: '' }), '');
});

test('açıklama boşsa Bilgiler adımı durdurur', () => {
  assert.match(validateListingStep(1, { ...ok, description: '   ' }), /açıklama/i);
});

test('gönderirken ilk eksik adım bulunur', () => {
  assert.deepEqual(firstInvalidStep({ ...ok, priceDaily: '' }), { step: 2, message: validateListingStep(2, { ...ok, priceDaily: '' }) });
  assert.equal(firstInvalidStep({ ...ok, categoryId: '', priceDaily: '' })?.step, 0);
});

test('"Fiyat yazma, teklif al" seçilirse kiralık ve satılıkta fiyat istenmez', () => {
  const q = { ...ok, priceDaily: '', pricingType: 'custom_quote' };
  assert.equal(firstInvalidStep(q), null);
  assert.equal(firstInvalidStep({ ...q, listingType: 'sale' }), null);
  assert.match(validateListingStep(2, { ...q, pricingType: 'fixed' }), /teklif al/i);
});
