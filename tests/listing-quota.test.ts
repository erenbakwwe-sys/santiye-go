import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeListingQuota } from '../src/lib/listing-quota';
import { statusChangeResult } from '../src/lib/utils/listing-status';
import { friendlyListingSaveError } from '../src/lib/utils/listing-save-error';

const free = { plan_name: 'Başlangıç', limit: 3, unlimited: false };

test('hak varken kalan sayıyı söyler', () => {
  const r = describeListingQuota({ ...free, used: 2 });
  assert.equal(r?.allowed, true);
  assert.match(r!.text, /1 hakkınız kaldı/);
});

test('hak dolunca ve eski fazla ilan varken engeller', () => {
  assert.equal(describeListingQuota({ ...free, used: 3 })?.allowed, false);
  assert.equal(describeListingQuota({ ...free, used: 5 })?.allowed, false);
});

test('sınırsız pakette ve bilgi yokken bir şey göstermez', () => {
  assert.equal(describeListingQuota({ ...free, used: 50, unlimited: true }), null);
  assert.equal(describeListingQuota(null), null);
});

test('veritabanının sınır mesajı kullanıcıya aynen ulaşır', () => {
  const message = 'Paketinizin ilan hakkı doldu (3/3). Bir ilanınızı yayından kaldırın ya da Üyelik sayfasından paketinizi yükseltin.';
  assert.equal(statusChangeResult('active', { data: null, error: { message } }).message, message);
  assert.equal(friendlyListingSaveError({ code: 'P0001', message }), message);
});
