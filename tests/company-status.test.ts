import { test } from 'node:test';
import assert from 'node:assert/strict';
import { companyStatus } from '../src/lib/utils/company-status';

test('is_verified true -> approved', () => {
  assert.deepEqual(companyStatus({ is_verified: true }), { key: 'approved', label: 'Doğrulanmış firma' });
});
test("status 'approved' -> approved", () => {
  assert.equal(companyStatus({ verification_status: 'approved' }).key, 'approved');
});
test("status 'pending' -> pending", () => {
  assert.deepEqual(companyStatus({ verification_status: 'pending' }), { key: 'pending', label: 'Onay bekliyor' });
});
test("status 'rejected' -> rejected", () => {
  assert.deepEqual(companyStatus({ verification_status: 'rejected' }), { key: 'rejected', label: 'Reddedildi' });
});
test('boş, null ve bilinmeyen -> unverified', () => {
  const u = { key: 'unverified', label: 'Doğrulanmadı' };
  assert.deepEqual(companyStatus({}), u);
  assert.deepEqual(companyStatus({ is_verified: null, verification_status: null }), u);
  assert.deepEqual(companyStatus({ verification_status: 'bilinmeyen' }), u);
  assert.deepEqual(companyStatus({ is_verified: false, verification_status: 'unverified' }), u);
});
test('is_verified öncelikli: true + rejected -> approved', () => {
  assert.equal(companyStatus({ is_verified: true, verification_status: 'rejected' }).key, 'approved');
});
