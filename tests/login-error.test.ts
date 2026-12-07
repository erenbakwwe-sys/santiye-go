import { test } from 'node:test';
import assert from 'node:assert/strict';
import { friendlyLoginError } from '../src/lib/utils/login-error';

test('yanlış bilgi: e-posta veya şifre hatalı', () => {
  assert.match(friendlyLoginError(new Error('Invalid login credentials')), /şifre hatalı/);
});

test('doğrulanmamış e-posta: şifre hatalı demez, doğrulamayı söyler', () => {
  const msg = friendlyLoginError(new Error('Email not confirmed'));
  assert.doesNotMatch(msg, /hatalı/);
  assert.match(msg, /doğrula/i);
});

test('bağlantı hatası: şifre hatalı demez, interneti söyler', () => {
  const msg = friendlyLoginError(new TypeError('Failed to fetch'));
  assert.doesNotMatch(msg, /hatalı/);
  assert.match(msg, /internet/i);
});

test('çok fazla deneme: beklemeyi söyler', () => {
  assert.match(friendlyLoginError(new Error('Request rate limit reached')), /dakika/);
});

test('bilinmeyen ya da boş hata: eski genel mesaj', () => {
  assert.match(friendlyLoginError(new Error('Something odd')), /şifre hatalı/);
  assert.match(friendlyLoginError(undefined), /şifre hatalı/);
});
