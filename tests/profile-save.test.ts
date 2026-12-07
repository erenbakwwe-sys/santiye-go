import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileSaveOutcome } from '../src/lib/utils/profile-save';

test('kayıt gerçekten yazıldıysa başarılı', () => {
  assert.deepEqual(profileSaveOutcome({ hasUser: true, failed: false, updatedRows: 1 }), { ok: true });
});

test('oturum yoksa kaydedildi denmez', () => {
  const r = profileSaveOutcome({ hasUser: false, failed: false, updatedRows: 0 });
  assert.equal(r.ok, false);
  assert.match(r.ok ? '' : r.message, /giriş/);
});

test('sunucu hatasında ham hata yerine sade Türkçe mesaj', () => {
  const r = profileSaveOutcome({ hasUser: true, failed: true, updatedRows: 0 });
  assert.equal(r.ok, false);
  assert.match(r.ok ? '' : r.message, /kaydedilemedi/);
});

test('hiçbir satır değişmediyse kaydedildi denmez', () => {
  const r = profileSaveOutcome({ hasUser: true, failed: false, updatedRows: 0 });
  assert.equal(r.ok, false);
  assert.match(r.ok ? '' : r.message, /bulunamadı/);
});
