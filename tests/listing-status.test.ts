import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statusChangeResult } from '../src/lib/utils/listing-status';

test('silme: hata yoksa ve satır döndüyse başarılı', () => {
  assert.deepEqual(statusChangeResult('deleted', { data: [{ id: '1' }], error: null }), { ok: true, message: '' });
});

test('silme: hata varsa başarısız ve kullanıcıya mesaj', () => {
  const r = statusChangeResult('deleted', { data: null, error: { message: 'ağ' } });
  assert.equal(r.ok, false);
  assert.match(r.message, /silinemedi/);
});

test('silme: yetki yüzünden hiç satır değişmediyse başarısız', () => {
  const r = statusChangeResult('deleted', { data: [], error: null });
  assert.equal(r.ok, false);
  assert.match(r.message, /silinemedi/);
});

test('yayına alma: yönetici onayı hatası anlaşılır mesaj verir', () => {
  const r = statusChangeResult('active', { data: null, error: { message: 'İlan yayına yalnızca yönetici onayıyla alınabilir.' } });
  assert.equal(r.ok, false);
  assert.match(r.message, /onaylandığında/);
});

test('durum değiştirme: satır dönmezse başarısız', () => {
  const r = statusChangeResult('inactive', { data: [], error: null });
  assert.equal(r.ok, false);
  assert.match(r.message, /güncellenemedi/);
});
