/**
 * Ücretsiz ilan kotası: ayar okuma ve sınır kararı.
 * Çalıştır: npx tsx tests/free-listing-quota.test.ts
 */
import {
  readFreeListingQuota,
  evaluateListingQuota,
  countsTowardQuota,
} from '../src/lib/listing-quota.ts';

let failed = 0;
function check(desc: string, cond: boolean) {
  console.log(`${cond ? '✅ [PASS]' : '❌ [FAIL]'} ${desc}`);
  if (!cond) failed++;
}

// 1. Varsayılan kapalı: ayar yoksa, boşsa, bozuksa veya 0/eksiyse kota yok
check('ayar yoksa kapalı', readFreeListingQuota(undefined).enabled === false);
check('boş metin kapalı', readFreeListingQuota('').enabled === false);
check('"off" kapalı', readFreeListingQuota('off').enabled === false);
check('0 kapalı', readFreeListingQuota('0').enabled === false);
check('eksi sayı kapalı', readFreeListingQuota('-2').enabled === false);
check('ondalık kapalı', readFreeListingQuota('2.5').enabled === false);
check('harf karışık kapalı', readFreeListingQuota('3abc').enabled === false);

// 2. Pozitif tam sayı açar
const q3 = readFreeListingQuota(' 3 ');
check('"3" açar ve limit 3', q3.enabled === true && q3.enabled && q3.limit === 3);

// 3. Kapalıyken her zaman izin
const off = evaluateListingQuota({ enabled: false }, 500);
check('kapalıyken 500 ilanda da izin', off.allowed === true && off.limit === null);

// 4. Açıkken sınır
const cfg = { enabled: true as const, limit: 3 };
const r0 = evaluateListingQuota(cfg, 0);
check('0/3: izin, kalan 3', r0.allowed && r0.remaining === 3);
const r2 = evaluateListingQuota(cfg, 2);
check('2/3: izin, kalan 1', r2.allowed && r2.remaining === 1);
const r3 = evaluateListingQuota(cfg, 3);
check('3/3: engel, kalan 0, mesaj var', !r3.allowed && r3.remaining === 0 && !!r3.message);
const r5 = evaluateListingQuota(cfg, 5);
check('5/3 (eski fazla ilan): engel, kalan eksiye düşmez', !r5.allowed && r5.remaining === 0);

// 5. Platform hesabı muaf
const plat = evaluateListingQuota(cfg, 10, { isPlatformAccount: true });
check('platform hesabı muaf', plat.allowed === true);

// 6. Hangi durumlar sayılır
check('active sayılır', countsTowardQuota('active'));
check('pending_approval sayılır', countsTowardQuota('pending_approval'));
check('reserved sayılır', countsTowardQuota('reserved'));
check('maintenance sayılır', countsTowardQuota('maintenance'));
check('inactive sayılmaz', !countsTowardQuota('inactive'));
check('draft sayılmaz', !countsTowardQuota('draft'));
check('rejected sayılmaz', !countsTowardQuota('rejected'));

if (failed) {
  console.error(`\n${failed} test kırıldı.`);
  process.exit(1);
}
console.log('\nTüm ücretsiz ilan kotası testleri geçti.');
