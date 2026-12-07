import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  QUOTE_REQUEST_FALLBACK,
  QUOTE_REQUEST_NETWORK_MESSAGE,
  quoteRequestErrorMessage,
} from '../src/lib/utils/quote-request-error';

test('bağlantı hatası alıcıya interneti söyler', () => {
  assert.equal(quoteRequestErrorMessage('TypeError: Failed to fetch'), QUOTE_REQUEST_NETWORK_MESSAGE);
  assert.equal(quoteRequestErrorMessage(new TypeError('Load failed')), QUOTE_REQUEST_NETWORK_MESSAGE);
  assert.equal(quoteRequestErrorMessage(new Error('NetworkError when attempting to fetch resource.')), QUOTE_REQUEST_NETWORK_MESSAGE);
});

test('bağlantı mesajı yazılanların durduğunu söyler', () => {
  assert.match(QUOTE_REQUEST_NETWORK_MESSAGE, /İnternet/i);
  assert.match(QUOTE_REQUEST_NETWORK_MESSAGE, /Yazdıklarınız/);
});

test('Türkçe sunucu mesajı aynen geçer', () => {
  assert.equal(quoteRequestErrorMessage('Aynı talebi kısa süre önce gönderdiniz.'), 'Aynı talebi kısa süre önce gönderdiniz.');
});

test('ham İngilizce veritabanı hatası alıcıya gösterilmez', () => {
  assert.equal(quoteRequestErrorMessage('new row violates row-level security policy'), QUOTE_REQUEST_FALLBACK);
});

test('boş ya da bilinmeyen hata genel mesaja düşer', () => {
  assert.equal(quoteRequestErrorMessage(undefined), QUOTE_REQUEST_FALLBACK);
  assert.equal(quoteRequestErrorMessage(null), QUOTE_REQUEST_FALLBACK);
  assert.equal(quoteRequestErrorMessage({}), QUOTE_REQUEST_FALLBACK);
});
