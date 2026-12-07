/**
 * Ödemesiz mod (varsayılan KAPALI).
 *
 * NEXT_PUBLIC_PAYMENTLESS_MODE=1 (veya true/on) iken firma panelinde Pro/Premium satın alma
 * çağrıları ve ödeme girişleri (paket, kredi paketi, öne çıkarma reklamı) gizlenir.
 * Ayar yoksa (üretimdeki durum) her şey eskisi gibi görünür.
 * Yalnız görünümü değiştirir: ödeme kodu, teklif kredisi harcaması ve ücretsiz ilan kotası
 * (src/lib/listing-quota.ts) bundan bağımsızdır.
 */
export function readPaymentlessMode(raw: string | undefined | null): boolean {
  const v = (raw ?? '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'on';
}

export function isPaymentlessMode(): boolean {
  return readPaymentlessMode(process.env.NEXT_PUBLIC_PAYMENTLESS_MODE);
}
