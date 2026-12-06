import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isReservationDay } from '../src/lib/utils/calendar-day';

test('onaylı rezervasyonun işlediği gün rezervasyon günüdür', () => {
  assert.equal(isReservationDay({ status: 'booked', stock_booked: 1, notes: 'Rezervasyon #1a2b3c4d' }), true);
});

test('firmanın elle kapattığı gün rezervasyon günü değildir', () => {
  assert.equal(isReservationDay({ status: 'booked', stock_booked: 1, notes: 'Şantiyede' }), false);
  assert.equal(isReservationDay({ status: 'booked', stock_booked: 1 }), false);
});

test('rezervasyon iptal olunca gün yeniden serbesttir', () => {
  assert.equal(isReservationDay({ status: 'available', stock_booked: 0, notes: 'Rezervasyon #1a2b3c4d' }), false);
  assert.equal(isReservationDay({ status: 'booked', stock_booked: 0, notes: 'Rezervasyon #1a2b3c4d' }), false);
});

test('kayıt yoksa rezervasyon günü değildir', () => {
  assert.equal(isReservationDay(undefined), false);
  assert.equal(isReservationDay(null), false);
});
