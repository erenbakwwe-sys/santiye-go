// Yeni ilan formunun adım adım kontrolü. Zorunlu alan eksikse kullanıcı o adımda durdurulur;
// böylece fiyatsız veya açıklamasız ilan sessizce yayınlanmaz.

export interface ListingStepFields {
  categoryId: string;
  title: string;
  description: string;
  listingType: 'rental' | 'sale' | 'service';
  priceDaily: string;
  priceSale: string;
  /** 'custom_quote' ise firma fiyat yazmaz, alıcı teklif ister. */
  pricingType?: string;
}

const isPositive = (v: string) => {
  const n = Number(String(v).replace(',', '.'));
  return v.trim() !== '' && Number.isFinite(n) && n > 0;
};

export function validateListingStep(step: number, f: ListingStepFields): string {
  if (step === 0 && !f.categoryId) return 'Lütfen ilanınızın kategorisini seçin.';
  if (step === 1) {
    if (!f.title.trim()) return 'Lütfen ilanınıza bir başlık yazın.';
    if (!f.description.trim()) return 'Lütfen kısa bir açıklama yazın (durumu, teslimat, operatör).';
  }
  if (step === 2 && f.pricingType !== 'custom_quote') {
    if (f.listingType === 'rental' && !isPositive(f.priceDaily)) return 'Lütfen günlük fiyatı yazın ya da "Fiyat yazma, teklif al" seçeneğini seçin.';
    if (f.listingType === 'sale' && !isPositive(f.priceSale)) return 'Lütfen satış fiyatını yazın ya da "Fiyat yazma, teklif al" seçeneğini seçin.';
  }
  return '';
}

/** Gönderirken ilk eksik adımı bulur; hepsi tamamsa null. */
export function firstInvalidStep(f: ListingStepFields, stepCount = 5): { step: number; message: string } | null {
  for (let i = 0; i < stepCount; i++) {
    const message = validateListingStep(i, f);
    if (message) return { step: i, message };
  }
  return null;
}
