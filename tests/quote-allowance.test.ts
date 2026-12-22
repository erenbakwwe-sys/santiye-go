import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewQuoteCharge, type AllowanceLike } from '../src/lib/quote-allowance.ts';

const base: AllowanceLike = {
  mode: 'ACTIVE',
  is_platform: false,
  monthly_limit: 3,
  unlimited: false,
  used_this_month: 0,
  credit_balance: 0,
  default_credit_cost: 1,
  exempt_single_listing: true,
};
const multi = { request_type: 'multi_vendor', credit_cost: 1 };

test('Aylık hak varken paketten', () => {
  const p = previewQuoteCharge({ ...base, used_this_month: 2 }, multi);
  assert.equal(p?.kind, 'plan');
  assert.match(p!.text, /3\/3/);
});

test('Hak bitince kredi, kredi yoksa engel', () => {
  assert.equal(previewQuoteCharge({ ...base, used_this_month: 3, credit_balance: 2 }, multi)?.kind, 'credit');
  assert.equal(previewQuoteCharge({ ...base, used_this_month: 3, credit_balance: 0 }, multi)?.kind, 'blocked');
});

test('Sınırsız paket, platform, ilana özel talep ve kapalı mod', () => {
  assert.equal(previewQuoteCharge({ ...base, unlimited: true, used_this_month: 500 }, multi)?.kind, 'plan');
  assert.equal(previewQuoteCharge({ ...base, is_platform: true, used_this_month: 9 }, multi), null);
  assert.equal(previewQuoteCharge({ ...base, used_this_month: 9 }, { request_type: 'single_listing' }), null);
  assert.equal(previewQuoteCharge({ ...base, mode: 'SHADOW', used_this_month: 9 }, multi), null);
  assert.equal(previewQuoteCharge(null, multi), null);
});
