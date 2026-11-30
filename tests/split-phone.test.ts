import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPhoneDigits, maskSplitPhone } from '../src/lib/security/contact-masker';

test('tam numara rakamları tanınır', () => {
  assert.equal(isPhoneDigits('05321234567'), true);
  assert.equal(isPhoneDigits('5321234567'), true);
  assert.equal(isPhoneDigits('905321234567'), true);
  assert.equal(isPhoneDigits('02125554433'), true);
  assert.equal(isPhoneDigits('15000250000'), false);
});

test('iki mesaja bölünmüş cep numarası: ikinci parça gizlenir', () => {
  const r = maskSplitPhone(['0532'], '123 45 67');
  assert.equal(r.isMasked, true);
  assert.equal(r.text, '[iletişim bilgisi gizlendi]');
});

test('üç mesaja bölünmüş numara ve metinle başlayan ilk parça', () => {
  assert.equal(maskSplitPhone(['numaram 0532', '123'], '45 67 arayın').isMasked, true);
  assert.equal(maskSplitPhone(['numaram 0532', '123'], '45 67 arayın').text, '[iletişim bilgisi gizlendi] arayın');
});

test('bölünmüş sabit hat', () => {
  assert.equal(maskSplitPhone(['0212 555'], '44 33').isMasked, true);
});

test('normal rakamlar gizlenmez', () => {
  assert.equal(maskSplitPhone(['fiyat 15.000'], '250 TL olur').isMasked, false);
  assert.equal(maskSplitPhone(['3 gün sürer'], '5 adet kamyon').isMasked, false);
  assert.equal(maskSplitPhone([], '0532').isMasked, false);
  assert.equal(maskSplitPhone(['merhaba'], '45 67').isMasked, false);
});
