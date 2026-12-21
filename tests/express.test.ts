import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isExpressCategory,
  isExpressMainCategory,
  canConvertToExpress,
  expressGrossProfit,
  parseTryAmount,
} from '../src/lib/express.ts';

const EKSKAVATOR = 'b0000000-0000-0000-0000-000000000001';
const IS_MAKINELERI = 'a0000000-0000-0000-0000-000000000001';
const YAPI_MALZEMELERI = 'a0000000-0000-0000-0000-000000000002';
const NAKLIYE = 'a0000000-0000-0000-0000-000000000003';

test('Express yalnızca iş makinesi ve nakliyede', () => {
  assert.equal(isExpressCategory(EKSKAVATOR), true);
  assert.equal(isExpressMainCategory(IS_MAKINELERI), true);
  assert.equal(isExpressMainCategory(NAKLIYE), true);
  assert.equal(isExpressMainCategory(YAPI_MALZEMELERI), false);
  assert.equal(isExpressCategory(null), false);
  assert.equal(isExpressCategory('bilinmeyen'), false);
});

const open = {
  fulfillment: 'standard',
  status: 'sent',
  request_type: 'multi_vendor',
  listing_id: null,
  category_id: EKSKAVATOR,
  expires_at: '2099-01-01T00:00:00Z',
};

test('teklif gelmemiş açık talep Express e devredilebilir', () => {
  assert.equal(canConvertToExpress(open, []), true);
  // Platform hesabının teklifi engel değil
  assert.equal(canConvertToExpress(open, [{ company: { is_platform: true } }]), true);
});

test('tedarikçi teklif verdiyse, Express ise veya kapalıysa devredilemez', () => {
  assert.equal(canConvertToExpress(open, [{ company: { is_platform: false } }]), false);
  assert.equal(canConvertToExpress(open, [{ company: null }]), false);
  assert.equal(canConvertToExpress({ ...open, fulfillment: 'express' }), false);
  assert.equal(canConvertToExpress({ ...open, status: 'accepted' }), false);
  assert.equal(canConvertToExpress({ ...open, request_type: 'single_listing' }), false);
  assert.equal(canConvertToExpress({ ...open, expires_at: '2000-01-01T00:00:00Z' }), false);
  assert.equal(canConvertToExpress({ ...open, category_id: YAPI_MALZEMELERI }), false);
});

test('brüt kâr', () => {
  assert.equal(expressGrossProfit(205000, 180000), 25000);
  assert.equal(expressGrossProfit(null, 180000), null);
});

test('Tutar yazımı: Türkçe binlik ve ondalık', () => {
  assert.equal(parseTryAmount(''), null);
  assert.equal(parseTryAmount('45000'), 45000);
  assert.equal(parseTryAmount('45.000'), 45000);
  assert.equal(parseTryAmount('1.250.000'), 1250000);
  assert.equal(parseTryAmount('45.000,50'), 45000.5);
  assert.equal(parseTryAmount('45000,5'), 45000.5);
  assert.equal(parseTryAmount('45000.5'), 45000.5);
  assert.equal(parseTryAmount('45 000 ₺'), 45000);
  assert.ok(Number.isNaN(parseTryAmount('-5') as number));
  assert.ok(Number.isNaN(parseTryAmount('abc') as number));
});
