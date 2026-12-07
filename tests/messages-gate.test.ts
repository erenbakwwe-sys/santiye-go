import { test } from 'node:test';
import assert from 'node:assert/strict';
import { messagesGateState } from '../src/lib/utils/messages-gate';

test('kimlik kontrolü sürerken giriş uyarısı değil yükleniyor gösterilir', () => {
  assert.equal(messagesGateState(true, null), 'loading');
  assert.equal(messagesGateState(true, 'u1'), 'loading');
});

test('kontrol bitti ve kullanıcı yoksa giriş istenir', () => {
  assert.equal(messagesGateState(false, null), 'login');
});

test('kontrol bitti ve kullanıcı varsa mesajlar açılır', () => {
  assert.equal(messagesGateState(false, 'u1'), 'ready');
});
