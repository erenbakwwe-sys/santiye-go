/**
 * Ödemesiz mod (varsayılan AÇIK).
 *
 * Paralı üyelik henüz yok: firma panelinde Pro/Premium satın alma çağrıları ve ödeme girişleri
 * (paket, kredi paketi, öne çıkarma reklamı) gizlidir. Paralı üyelik açılacağı zaman
 * NEXT_PUBLIC_PAYMENTLESS_MODE=0 (veya false/off) verilir, ekranlar geri gelir.
 * Yalnız görünümü değiştirir: üyelik ayarları, ödeme kodu, teklif kredisi harcaması ve ücretsiz
 * ilan kotası (src/lib/listing-quota.ts) yerinde durur.
 */
export function readPaymentlessMode(raw: string | undefined | null): boolean {
  const v = (raw ?? '').trim().toLowerCase();
  return !(v === '0' || v === 'false' || v === 'off');
}

export function isPaymentlessMode(): boolean {
  return readPaymentlessMode(process.env.NEXT_PUBLIC_PAYMENTLESS_MODE);
}
