import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitWithin, needsResize, uploadPhotoBatch } from '../src/lib/utils/photo-upload';

test('fitWithin: uzun kenar sınıra indirilir, oran korunur', () => {
  assert.deepEqual(fitWithin(4000, 3000, 2048), { width: 2048, height: 1536 });
  assert.deepEqual(fitWithin(3000, 4000, 2048), { width: 1536, height: 2048 });
  assert.deepEqual(fitWithin(1200, 800, 2048), { width: 1200, height: 800 });
  assert.deepEqual(fitWithin(0, 0, 2048), { width: 0, height: 0 });
});

test('needsResize: büyük dosya veya büyük boyutlu görsel küçültülür', () => {
  assert.equal(needsResize(6_000_000, 4000, 3000), true);
  assert.equal(needsResize(800_000, 4000, 3000), true);
  assert.equal(needsResize(3_000_000, 1600, 1200), true);
  assert.equal(needsResize(800_000, 1600, 1200), false);
});

test('toplu yükleme: biri başarısız olsa da diğerleri kaybolmaz', async () => {
  const files = ['a.jpg', 'b.jpg', 'c.jpg'];
  const res = await uploadPhotoBatch(files, async (f) =>
    f === 'b.jpg' ? { success: false, error: 'Fotoğraf yüklenemedi.' } : { success: true, url: `https://x/${f}` },
  (f) => f);
  assert.deepEqual(res.urls, ['https://x/a.jpg', 'https://x/c.jpg']);
  assert.equal(res.failed.length, 1);
  assert.match(res.message, /b\.jpg/);
  assert.match(res.message, /2 fotoğraf eklendi/);
});

test('toplu yükleme: yükleyici hata fırlatsa da devam eder', async () => {
  const res = await uploadPhotoBatch(['a.jpg', 'b.jpg'], async (f) => {
    if (f === 'a.jpg') throw new Error('ağ');
    return { success: true, url: 'https://x/b.jpg' };
  }, (f) => f);
  assert.deepEqual(res.urls, ['https://x/b.jpg']);
  assert.match(res.message, /a\.jpg/);
});

test('toplu yükleme: hepsi başarılıysa mesaj boş', async () => {
  const res = await uploadPhotoBatch(['a.jpg'], async () => ({ success: true, url: 'https://x/a.jpg' }), (f) => f);
  assert.equal(res.message, '');
  assert.deepEqual(res.failed, []);
});

test('toplu yükleme: tek hata varsa yükleyicinin kendi mesajı gösterilir', async () => {
  const res = await uploadPhotoBatch(['a.heic'], async () => ({ success: false, error: 'Geçersiz dosya formatı.' }), (f) => f);
  assert.deepEqual(res.urls, []);
  assert.match(res.message, /Geçersiz dosya formatı/);
  assert.match(res.message, /a\.heic/);
});
