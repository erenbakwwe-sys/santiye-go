import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loginNotice } from '../src/lib/utils/login-notice';

test('doğrulamadan gelene eski yazı', () => {
  assert.equal(loginNotice('1', null), 'Hesabınız başarıyla doğrulandı! Şimdi giriş yapabilirsiniz.');
});

test('şifre yenilemeden gelene yeni şifreyle giriş yazısı', () => {
  assert.match(loginNotice(null, 'success'), /Şifreniz değiştirildi/);
  assert.match(loginNotice(null, 'success'), /yeni şifre/i);
});

test('işaret yoksa ya da tanınmıyorsa yazı yok', () => {
  assert.equal(loginNotice(null, null), '');
  assert.equal(loginNotice('', 'baska'), '');
});
