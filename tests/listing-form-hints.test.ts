import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  attributePlaceholder,
  canOpenPublicListing,
  listingSubmitLabel,
  listingTitlePlaceholder,
} from '../src/lib/utils/listing-form-hints';

test('başlık örneği seçilen ana kategoriye uyar', () => {
  assert.match(listingTitlePlaceholder('is-makineleri'), /Ekskavatör/);
  assert.doesNotMatch(listingTitlePlaceholder('is-makineleri'), /İskele|Manlift/);
  assert.match(listingTitlePlaceholder('yapi-malzemeleri'), /Çimento/);
  assert.match(listingTitlePlaceholder('nakliye'), /Kamyon/);
});

test('bilinmeyen kategoride genel bir örnek çıkar', () => {
  assert.ok(listingTitlePlaceholder(undefined).startsWith('Örn:'));
  assert.ok(listingTitlePlaceholder('bambaska').startsWith('Örn:'));
});

test('teknik alan örneği alan adını tekrar etmez', () => {
  assert.equal(attributePlaceholder('brand_model'), 'Örn: Caterpillar 320');
  assert.equal(attributePlaceholder('tonnage'), 'Örn: 20');
  assert.equal(attributePlaceholder('bilinmeyen_alan'), '');
});

test('yalnız yayındaki ilanın site sayfası açılır', () => {
  assert.equal(canOpenPublicListing('active'), true);
  assert.equal(canOpenPublicListing('pending_approval'), false);
  assert.equal(canOpenPublicListing('rejected'), false);
  assert.equal(canOpenPublicListing('inactive'), false);
});

test('düğme yazısı ilanın nereye gittiğini söyler', () => {
  assert.equal(listingSubmitLabel({ isEdit: false, wasRejected: false, isPlatformAccount: false }), 'İlanı onaya gönder');
  assert.equal(listingSubmitLabel({ isEdit: false, wasRejected: false, isPlatformAccount: true }), 'İlanı yayınla');
  assert.equal(listingSubmitLabel({ isEdit: true, wasRejected: true, isPlatformAccount: false }), 'Kaydet ve onaya gönder');
  assert.equal(listingSubmitLabel({ isEdit: true, wasRejected: false, isPlatformAccount: false }), 'Değişiklikleri kaydet');
});
