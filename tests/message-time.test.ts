import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMessageTime } from '../src/lib/utils/message-time';

// Yerel saatle kurulan tarihler: gün sınırı yerel saate göre.
const now = new Date(2026, 10, 29, 10, 0, 0); // 29 Kas 2026 10:00 yerel

test('bugün → yalnız saat', () => {
  assert.equal(formatMessageTime(new Date(2026, 10, 29, 9, 5).toISOString(), now), '09:05');
});

test('dün → "Dün SS:DD"', () => {
  assert.equal(formatMessageTime(new Date(2026, 10, 28, 16, 37).toISOString(), now), 'Dün 16:37');
});

test('daha eski → gün.ay.yıl SS:DD', () => {
  assert.equal(formatMessageTime(new Date(2026, 10, 23, 16, 37).toISOString(), now), '23.11.2026 16:37');
});

test('gün sınırı: dün 23:59 dün, bugün 00:00 bugün', () => {
  assert.equal(formatMessageTime(new Date(2026, 10, 28, 23, 59).toISOString(), now), 'Dün 23:59');
  assert.equal(formatMessageTime(new Date(2026, 10, 29, 0, 0).toISOString(), now), '00:00');
});

test('ay/yıl sınırında dün', () => {
  const ny = new Date(2027, 0, 1, 8, 0);
  assert.equal(formatMessageTime(new Date(2026, 11, 31, 22, 15).toISOString(), ny), 'Dün 22:15');
});

test('geçersiz girdi → boş dize', () => {
  assert.equal(formatMessageTime('', now), '');
  assert.equal(formatMessageTime('bozuk', now), '');
});
