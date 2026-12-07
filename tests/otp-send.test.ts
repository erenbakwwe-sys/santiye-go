import { test } from 'node:test';
import assert from 'node:assert/strict';
import { otpSendOutcome } from '../src/lib/utils/otp-send';

test('sunucu başarılı dediyse gönderildi sayılır', () => {
  assert.equal(otpSendOutcome('a@b.com', '05321234567', { success: true }).sent, true);
});

test('sunucu başarısız dediyse gönderildi sayılmaz, sunucunun mesajı gösterilir', () => {
  const r = otpSendOutcome('a@b.com', '05321234567', { success: false, message: 'Çok fazla kod isteği gönderdiniz.' });
  assert.equal(r.sent, false);
  assert.equal(r.message, 'Çok fazla kod isteği gönderdiniz.');
});

test('okunamayan cevap: gönderildi sayılmaz, genel mesaj', () => {
  for (const body of [null, undefined, 'x', {}]) {
    const r = otpSendOutcome('a@b.com', '05321234567', body);
    assert.equal(r.sent, false);
    assert.match(r.message, /gönderilemedi/);
  }
});

test('e-posta ya da telefon yoksa gönderildi denmez', () => {
  for (const [e, p] of [['', '05321234567'], ['a@b.com', ''], [null, null]] as const) {
    const r = otpSendOutcome(e, p, { success: true });
    assert.equal(r.sent, false);
    assert.match(r.message, /kayıt/i);
  }
});
