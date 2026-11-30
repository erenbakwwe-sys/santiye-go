import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postListingHref } from '../src/lib/utils/nav-links';

test('giriş yok → giriş sayfası, dönüş adresiyle', () => {
  assert.equal(postListingHref(null), '/giris?redirect=/firma-paneli/yeni-ilan');
  assert.equal(postListingHref(undefined), '/giris?redirect=/firma-paneli/yeni-ilan');
});

test('firma → yeni ilan', () => {
  assert.equal(postListingHref({ role: 'company' }), '/firma-paneli/yeni-ilan');
});

test('alıcı → firma hesabı açma', () => {
  assert.equal(postListingHref({ role: 'buyer' }), '/kayit?role=company&neden=ilan-ver');
});

test('rol yok/boş → firma hesabı açma', () => {
  assert.equal(postListingHref({ role: null }), '/kayit?role=company&neden=ilan-ver');
  assert.equal(postListingHref({}), '/kayit?role=company&neden=ilan-ver');
});

test('yönetici rolleri → /admin', () => {
  assert.equal(postListingHref({ role: 'admin' }), '/admin');
  assert.equal(postListingHref({ role: 'super_admin' }), '/admin');
});
