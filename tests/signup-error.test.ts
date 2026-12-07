import { test } from 'node:test';
import assert from 'node:assert/strict';
import { friendlySignupError } from '../src/lib/utils/signup-error';

test('kayıtlı e-posta: giriş yapmaya yönlendirir', () => {
  const msg = friendlySignupError(new Error('User already registered'));
  assert.match(msg, /e-posta/);
  assert.match(msg, /giriş/i);
});

test('e-posta gönderim sınırı: yönetici talimatı göstermez, beklemeyi söyler', () => {
  for (const raw of ['email rate limit exceeded', 'For security purposes, you can only request this after 42 seconds.']) {
    const msg = friendlySignupError(new Error(raw));
    assert.doesNotMatch(msg, /Supabase|Dashboard/);
    assert.match(msg, /dakika/);
  }
});

test('zayıf şifre ve geçersiz e-posta sade Türkçe', () => {
  assert.match(friendlySignupError(new Error('Password should be at least 6 characters.')), /[Şş]ifre/);
  assert.match(friendlySignupError(new Error('Unable to validate email address: invalid format')), /e-posta/);
});

test('bağlantı hatası: interneti söyler', () => {
  assert.match(friendlySignupError(new TypeError('Failed to fetch')), /internet/i);
});

test('bilinmeyen teknik hata ham gösterilmez', () => {
  const msg = friendlySignupError(new Error('Database error saving new user'));
  assert.doesNotMatch(msg, /Database|error/);
  assert.match(msg, /tekrar/);
});

test('hata nesnesi yoksa da genel mesaj döner', () => {
  assert.equal(typeof friendlySignupError(undefined), 'string');
  assert.ok(friendlySignupError(null).length > 10);
});
