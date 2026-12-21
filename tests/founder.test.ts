import { test } from 'node:test';
import assert from 'node:assert/strict';
import { founderPriceCents, isFounderActive, founderErrorMessage, type FounderMember } from '../src/lib/founder.ts';

const NOW = new Date('2026-12-21T12:00:00Z');
const member: FounderMember = {
  company_id: 'c1',
  seat_no: 1,
  discount_percent: 50,
  price_locked_until: '2028-12-21T12:00:00Z',
};

test('kurucu üyeye yıllık Profesyonel 9.950 ₺', () => {
  assert.equal(founderPriceCents(1990000, 'yearly', member, NOW), 995000);
  assert.equal(founderPriceCents(4990000, 'yearly', member, NOW), 2495000);
});

test('aylık ödemede ve ücretsiz pakette indirim yok', () => {
  assert.equal(founderPriceCents(199000, 'monthly', member, NOW), 199000);
  assert.equal(founderPriceCents(0, 'yearly', member, NOW), 0);
});

test('kurucu olmayan veya süresi dolan firmaya normal fiyat', () => {
  assert.equal(founderPriceCents(1990000, 'yearly', null, NOW), 1990000);
  const expired = { ...member, price_locked_until: '2026-12-01T00:00:00Z' };
  assert.equal(isFounderActive(expired, NOW), false);
  assert.equal(founderPriceCents(1990000, 'yearly', expired, NOW), 1990000);
});

test('hata kodları Türkçe', () => {
  assert.match(founderErrorMessage('FOUNDER_FULL'), /doldu/);
  assert.match(founderErrorMessage('xyz'), /tekrar/);
});
