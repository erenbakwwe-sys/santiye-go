import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listingSaveErrorMessage } from '../src/lib/utils/listing-save-error';

test('veritabanının Türkçe kural mesajı aynen gösterilir', () => {
  const db = 'En fazla 10 aktif ilanınız olabilir. Satılanları kapatın veya süresinin dolmasını bekleyin.';
  assert.equal(listingSaveErrorMessage('İlan veritabanına kaydedilemedi: ' + db), db);
  assert.equal(listingSaveErrorMessage(db), db);
});

test('yetki hatası ham İngilizce yerine sade Türkçe', () => {
  const m = listingSaveErrorMessage(
    'İlan veritabanına kaydedilemedi: new row violates row-level security policy for table "listings"'
  );
  assert.match(m, /yetkiniz yok/);
  assert.doesNotMatch(m, /row-level/);
});

test('bağlantı hatası', () => {
  assert.match(listingSaveErrorMessage('TypeError: Failed to fetch'), /Bağlantı/);
});

test('bilinmeyen teknik hata ve boş değer genel mesaja düşer', () => {
  const generic = 'İlan kaydedilemedi. Bilgileri kontrol edip tekrar deneyin.';
  assert.equal(listingSaveErrorMessage('İlan güncellenemedi: null value in column "price" violates not-null constraint'), generic);
  assert.equal(listingSaveErrorMessage(undefined), generic);
});

test('düzenleme dalının kendi Türkçe mesajı korunur', () => {
  const m = 'İlan güncellenemedi. Bu ilanı düzenleme yetkiniz olmayabilir.';
  assert.equal(listingSaveErrorMessage(m), m);
});
