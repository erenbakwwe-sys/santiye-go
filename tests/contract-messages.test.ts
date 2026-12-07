import { test } from 'node:test';
import assert from 'node:assert/strict';
import { revisionSavedMessage } from '../src/lib/utils/contract-messages';

test('firma için: karşı taraf alıcıdır, bildirim gönderildi denmez', () => {
  const m = revisionSavedMessage('company');
  assert.match(m, /kaydedildi/);
  assert.match(m, /Alıcı/);
  assert.doesNotMatch(m, /bildirim gönderildi|iletildi/);
});

test('alıcı için: karşı taraf firmadır, iletildi denmez', () => {
  const m = revisionSavedMessage('buyer');
  assert.match(m, /kaydedildi/);
  assert.match(m, /Firma/);
  assert.doesNotMatch(m, /bildirim gönderildi|iletildi/);
});
