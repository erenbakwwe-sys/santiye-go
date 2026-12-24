import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatPriceText, priceTextToValue, valueToPriceText } from '../src/lib/utils/price-input';

const read = (typed: string) => Number(priceTextToValue(formatPriceText(typed)));

test('noktalı, noktasız ve kuruşlu yazım doğru okunur', () => {
  assert.equal(read('22.000'), 22000);
  assert.equal(read('22000'), 22000);
  assert.equal(read('22 000 TL'), 22000);
  assert.equal(read('1.250.000,50'), 1250000.5);
  assert.equal(read('22000.50'), 22000.5);
  assert.equal(read('22,000.50'), 22000.5);
});

test('harf harf yazarken doğru biçimlenir', () => {
  let text = '';
  for (const ch of '22.000,5') text = formatPriceText(text + ch);
  assert.equal(text, '22.000,5');
  assert.equal(formatPriceText('22.00'), '2.200'); // sondan bir rakam silindi
  assert.equal(formatPriceText('5300,'), '5.300,');
  assert.equal(formatPriceText(''), '');
});

test('kayıtlı fiyat kutuda doğru görünür', () => {
  assert.equal(valueToPriceText('22000.00'), '22.000');
  assert.equal(valueToPriceText(5300.5), '5.300,5');
  assert.equal(valueToPriceText(null), '');
});
