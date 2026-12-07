import { test } from 'node:test';
import assert from 'node:assert/strict';
import { otpVerifyOutcome, OTP_VERIFY_NETWORK_MESSAGE } from '../src/lib/utils/otp-verify';

test('sunucu onayladıysa doğrulandı', () => {
  assert.deepEqual(otpVerifyOutcome({ success: true }), { ok: true, message: '' });
});

test('sunucunun Türkçe mesajı aynen gösterilir', () => {
  const o = otpVerifyOutcome({ success: false, message: 'Girdiğiniz kod hatalı.' });
  assert.equal(o.ok, false);
  assert.equal(o.message, 'Girdiğiniz kod hatalı.');
});

test('mesaj yoksa ya da boşsa genel Türkçe yazı', () => {
  assert.match(otpVerifyOutcome({ success: false }).message, /Kod doğrulanamadı/);
  assert.match(otpVerifyOutcome({ success: false, message: '  ' }).message, /Kod doğrulanamadı/);
});

test('cevap okunamadıysa (null) doğrulanmış sayılmaz, Türkçe yazı çıkar', () => {
  const o = otpVerifyOutcome(null);
  assert.equal(o.ok, false);
  assert.match(o.message, /Kod doğrulanamadı/);
  assert.equal(otpVerifyOutcome('<html>').ok, false);
});

test('ağ yazısı interneti söyler', () => {
  assert.match(OTP_VERIFY_NETWORK_MESSAGE, /internet/i);
});
