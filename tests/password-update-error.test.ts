import { test } from 'node:test';
import assert from 'node:assert/strict';
import { friendlyPasswordUpdateError } from '../src/lib/utils/password-update-error';

test('oturum yoksa: bağlantının süresi dolmuş, yenisini iste', () => {
  const m = friendlyPasswordUpdateError(new Error('Auth session missing!'));
  assert.match(m, /bağlantı/i);
  assert.match(m, /yeni/i);
  assert.doesNotMatch(m, /session/i);
});

test('eski şifreyle aynıysa farklı şifre iste', () => {
  const m = friendlyPasswordUpdateError(new Error('New password should be different from the old password.'));
  assert.match(m, /farklı/);
});

test('zayıf şifre Türkçe anlatılır', () => {
  const m = friendlyPasswordUpdateError(new Error('Password should be at least 8 characters.'));
  assert.match(m, /şifre/i);
  assert.doesNotMatch(m, /Password/);
});

test('ağ hatası internet der', () => {
  assert.match(friendlyPasswordUpdateError(new TypeError('Failed to fetch')), /internet/i);
});

test('çok sık deneme beklemeyi söyler', () => {
  assert.match(friendlyPasswordUpdateError(new Error('email rate limit exceeded')), /bekle|sonra/i);
});

test('bilinmeyen hata İngilizce sızdırmaz', () => {
  const m = friendlyPasswordUpdateError(new Error('Some weird internal thing'));
  assert.doesNotMatch(m, /weird/);
  assert.match(m, /Şifre güncellenemedi/);
  assert.match(friendlyPasswordUpdateError(null), /Şifre güncellenemedi/);
});
