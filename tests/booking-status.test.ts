import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingStatusLabel } from '../src/lib/utils/booking-status';

test('bilinen rezervasyon durumları Türkçe gösterilir', () => {
  assert.equal(bookingStatusLabel('confirmed'), 'Onaylandı');
  assert.equal(bookingStatusLabel('completed'), 'Tamamlandı');
  assert.equal(bookingStatusLabel('cancelled'), 'İptal edildi');
  assert.equal(bookingStatusLabel('rejected'), 'Reddedildi');
  assert.equal(bookingStatusLabel('expired'), 'Süresi doldu');
});

test('bilinmeyen ya da boş durum İngilizce kod yerine genel yazı verir', () => {
  assert.equal(bookingStatusLabel('weird_code'), 'Durum bilinmiyor');
  assert.equal(bookingStatusLabel(null), 'Durum bilinmiyor');
  assert.equal(bookingStatusLabel(undefined), 'Durum bilinmiyor');
});
