import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OTP_NETWORK_MESSAGE, otpErrorMessage } from '../src/lib/utils/otp-error';

const FALLBACK = 'Kod doğrulanamadı. Lütfen tekrar deneyin.';

test('bağlantı hatası interneti söyler', () => {
  assert.equal(otpErrorMessage(new TypeError('Failed to fetch'), FALLBACK), OTP_NETWORK_MESSAGE);
  assert.equal(otpErrorMessage(new TypeError('Load failed'), FALLBACK), OTP_NETWORK_MESSAGE);
});

test('sunucunun Türkçe mesajı aynen gösterilir', () => {
  const msg = 'Girdiğiniz onay kodu hatalı veya süresi dolmuş.';
  assert.equal(otpErrorMessage(new Error(msg), FALLBACK), msg);
});

test('ham teknik hata gösterilmez', () => {
  const shown = otpErrorMessage(new SyntaxError(`Unexpected token '<', "<!DOCTYPE "... is not valid JSON`), FALLBACK);
  assert.equal(shown, FALLBACK);
  assert.equal(otpErrorMessage(undefined, FALLBACK), FALLBACK);
});
