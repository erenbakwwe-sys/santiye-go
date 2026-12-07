/**
 * Ödemesiz mod ayarı. Çalıştır: npx tsx tests/paymentless-mode.test.ts
 */
import { readPaymentlessMode } from '../src/lib/paymentless-mode.ts';

let failed = 0;
function check(desc: string, cond: boolean) {
  console.log(`${cond ? '✅ [PASS]' : '❌ [FAIL]'} ${desc}`);
  if (!cond) failed++;
}

// Varsayılan AÇIK: paralı üyelik henüz yok. Yalnız açıkça "0" / "false" / "off" kapatır
check('ayar yoksa açık', readPaymentlessMode(undefined) === true);
check('boş açık', readPaymentlessMode('') === true);
check('anlamsız değer açık', readPaymentlessMode('evet belki') === true);
check('"1" açık', readPaymentlessMode('1') === true);
check('"true" açık', readPaymentlessMode('true') === true);
check('"on" açık', readPaymentlessMode('on') === true);
check('"0" kapatır', readPaymentlessMode('0') === false);
check('"false" kapatır', readPaymentlessMode('false') === false);
check('" FALSE " kapatır', readPaymentlessMode(' FALSE ') === false);
check('"off" kapatır', readPaymentlessMode('off') === false);

if (failed) {
  console.error(`\n${failed} test kırıldı.`);
  process.exit(1);
}
console.log('\nTüm ödemesiz mod testleri geçti.');
