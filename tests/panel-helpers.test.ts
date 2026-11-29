import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPastDate, showRenewal } from '../src/lib/utils/panel-helpers';

const today = new Date(2026, 10, 29, 15, 30); // 29 Kasım 2026 yerel saat

test('dün geçmiş', () => assert.equal(isPastDate('2026-11-28', today), true));
test('bugün geçmiş değil', () => assert.equal(isPastDate('2026-11-29', today), false));
test('yarın geçmiş değil', () => assert.equal(isPastDate('2026-11-30', today), false));
test('gece yarısı bugün de geçmiş değil', () => {
  assert.equal(isPastDate('2026-11-29', new Date(2026, 10, 29, 0, 0, 0)), false);
  assert.equal(isPastDate('2026-11-29', new Date(2026, 10, 29, 23, 59, 59)), false);
});
test('ay geçişi', () => {
  assert.equal(isPastDate('2026-10-31', new Date(2026, 10, 1)), true);
  assert.equal(isPastDate('2026-11-01', new Date(2026, 10, 1)), false);
});
test('yıl geçişi', () => {
  assert.equal(isPastDate('2025-12-31', new Date(2026, 0, 1)), true);
  assert.equal(isPastDate('2026-01-01', new Date(2025, 11, 31)), false);
});
test('geçersiz girdi false', () => {
  assert.equal(isPastDate('', today), false);
  assert.equal(isPastDate('abc', today), false);
  assert.equal(isPastDate('2026-13-45', today), false);
  assert.equal(isPastDate('2026-02-30', today), false);
  assert.equal(isPastDate('2026-11-29', new Date('x')), false);
});

test('showRenewal: ücretsiz false', () => {
  assert.equal(showRenewal({ id: 'free', price_monthly_cents: 0 }), false);
  assert.equal(showRenewal({ id: 'free' }), false);
  assert.equal(showRenewal({ price_monthly_cents: 0 }), false);
});
test('showRenewal: ücretli true', () => {
  assert.equal(showRenewal({ id: 'pro', price_monthly_cents: 149000 }), true);
  assert.equal(showRenewal({ id: 'premium' }), true);
});
test('showRenewal: null/undefined false', () => {
  assert.equal(showRenewal(null), false);
  assert.equal(showRenewal(undefined), false);
});
