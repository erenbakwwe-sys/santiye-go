import { test } from 'node:test';
import assert from 'node:assert/strict';
import { messageSafetyCopy } from '../src/lib/utils/message-safety-copy';

function allText(paymentless: boolean): string {
  const c = messageSafetyCopy(paymentless);
  return [c.bannerTitle, c.bannerText, c.modalSubtitle, c.alertTitle, c.alertText, c.acceptLabel, ...c.bullets.flatMap((b) => [b.title, b.text])].join(' ');
}

test('ödeme altyapısı yokken havuz ve platformdan ödeme vaadi yazılmaz', () => {
  const text = allText(true);
  for (const word of ['Havuz', 'Escrow', 'Yasak', 'yasak', 'askıya', 'Komisyon', 'platform üzerinden']) {
    assert.ok(!text.includes(word), `ödemesiz metinde "${word}" geçmemeli`);
  }
});

test('ödeme altyapısı yokken ödemenin firmayla doğrudan yapıldığı söylenir', () => {
  const text = allText(true);
  assert.ok(text.includes('ödeme almıyor'));
  assert.ok(text.includes('doğrudan'));
  assert.ok(messageSafetyCopy(true).bullets.length >= 3);
});

test('ödeme altyapısı açılınca eski havuz uyarısı geri gelir', () => {
  const text = allText(false);
  assert.ok(text.includes('Havuz (Escrow)'));
  assert.ok(text.includes('Dışarıdan Ödeme Kesinlikle Yasaktır!'));
});
