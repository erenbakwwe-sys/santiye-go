/**
 * Ödemesiz mod ayarı. Çalıştır: npx tsx tests/paymentless-mode.test.ts
 */
import { readPaymentlessMode } from '../src/lib/paymentless-mode.ts';

let failed = 0;
function check(desc: string, cond: boolean) {
  console.log(`${cond ? '✅ [PASS]' : '❌ [FAIL]'} ${desc}`);
  if (!cond) failed++;
}

// Varsayılan kapalı: yalnız açıkça "1" / "true" / "on" açar
check('ayar yoksa kapalı', readPaymentlessMode(undefined) === false);
check('boş kapalı', readPaymentlessMode('') === false);
check('"0" kapalı', readPaymentlessMode('0') === false);
check('"false" kapalı', readPaymentlessMode('false') === false);
check('"off" kapalı', readPaymentlessMode('off') === false);
check('anlamsız değer kapalı', readPaymentlessMode('evet belki') === false);
check('"1" açar', readPaymentlessMode('1') === true);
check('"true" açar', readPaymentlessMode('true') === true);
check('" TRUE " açar', readPaymentlessMode(' TRUE ') === true);
check('"on" açar', readPaymentlessMode('on') === true);

if (failed) {
  console.error(`\n${failed} test kırıldı.`);
  process.exit(1);
}
console.log('\nTüm ödemesiz mod testleri geçti.');
