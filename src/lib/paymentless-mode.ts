/**
 * Ödemesiz mod (varsayılan AÇIK).
 *
 * Çevrimiçi (kartlı) ödeme altyapısı henüz yok: ödeme güvencesi (escrow), kartla kredi paketi,
 * öne çıkarma reklamı ve kazanç ekranları gizlidir. Açılacağı zaman NEXT_PUBLIC_PAYMENTLESS_MODE=0
 * (veya false/off) verilir, ekranlar geri gelir.
 * İstisna: üyelik paketi ve ek teklif kredisi Havale / EFT ile alınır (/firma-paneli/uyelik);
 * yönetici onayıyla açıldığı için bu ekran ödemesiz modda da görünür.
 * Yalnız görünümü değiştirir: üyelik ayarları, ödeme kodu, teklif kredisi harcaması ve paketteki
 * ilan hakkı (src/lib/listing-quota.ts) yerinde durur.
 */
export function readPaymentlessMode(raw: string | undefined | null): boolean {
  const v = (raw ?? '').trim().toLowerCase();
  return !(v === '0' || v === 'false' || v === 'off');
}

export function isPaymentlessMode(): boolean {
  return readPaymentlessMode(process.env.NEXT_PUBLIC_PAYMENTLESS_MODE);
}
