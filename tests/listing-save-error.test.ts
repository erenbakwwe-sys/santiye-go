import { test } from 'node:test';
import assert from 'node:assert/strict';
import { friendlyListingSaveError } from '../src/lib/utils/listing-save-error';

test('ücretsiz ilan kotası mesajı (Türkçe, P0001) olduğu gibi geçer', () => {
  const msg = 'Ücretsiz ilan hakkınız doldu (3/3). Yeni ilan için yayındaki bir ilanınızı pasife alın.';
  assert.equal(friendlyListingSaveError({ code: 'P0001', message: msg }), msg);
});

test('oturum süresi dolmuş: tekrar giriş iste', () => {
  const out = friendlyListingSaveError({ code: 'PGRST301', message: 'JWT expired' });
  assert.match(out, /Oturumunuz sona ermiş/);
  assert.match(out, /saklandı/);
});

test('satır güvenliği reddi: firma hesabıyla girişi iste', () => {
  const out = friendlyListingSaveError({ code: '42501', message: 'new row violates row-level security policy for table "listings"' });
  assert.match(out, /firma hesabınızla/i);
  assert.doesNotMatch(out, /row-level/);
});

test('bağlantı hatası: interneti kontrol et', () => {
  assert.match(friendlyListingSaveError(new TypeError('Failed to fetch')), /İnternet bağlantısı/);
  assert.match(friendlyListingSaveError({ message: 'NetworkError when attempting to fetch resource.' }), /İnternet bağlantısı/);
});

test('çok uzun alan: kısaltmasını iste', () => {
  assert.match(friendlyListingSaveError({ code: '22001', message: 'value too long for type character varying(120)' }), /çok uzun/);
});

test('bilinmeyen, boş veya garip hata: genel Türkçe mesaj, teknik metin sızmaz', () => {
  for (const e of [null, undefined, 'x', {}, { message: 'duplicate key value violates unique constraint' }, new Error('boom')]) {
    const out = friendlyListingSaveError(e);
    assert.match(out, /İlan kaydedilemedi/);
    assert.match(out, /saklandı/);
    assert.doesNotMatch(out, /duplicate|boom/);
  }
});

test('düzenlemede (taslak yok) "saklandı" denmez', () => {
  const m = friendlyListingSaveError({ code: '42501', message: 'permission denied' }, false);
  assert.ok(!m.includes('saklandı'));
  assert.ok(m.includes('Firma hesabınızla'));
});
