/**
 * Karşılaştırma penceresi için fiyat kuralı (ilan kartı ve ilan detayıyla aynı):
 * - satılık ilan  -> yalnız satış fiyatı (ListingCard.tsx, ListingActionBox.tsx)
 * - kiralık/hizmet -> yalnız kira fiyatları; satış fiyatı gösterilmez
 * 0, negatif, NaN veya sayı olmayan değer "fiyat yok" (null) sayılır.
 */

export interface PriceSource {
  listing_type?: string | null;
  price_daily?: number | string | null;
  price_weekly?: number | string | null;
  price_monthly?: number | string | null;
  price_sale?: number | string | null;
  pricing_type?: string | null;
  price_unit?: string | null;
}

export interface ComparablePrices {
  daily: number | null;
  weekly: number | null;
  monthly: number | null;
  sale: number | null;
}

function valid(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Birim fiyat (ListingCard.renderPrice ile aynı kural): unit_rate ise (tür fark etmez)
 * price_daily || price_sale, birim price_unit || 'm²'. Aksi halde null.
 * Kira/satış kıyasına (comparablePrices, cheapestId) KARIŞMAZ.
 */
const UNIT_LABELS: Record<string, string> = {
  m2: 'm²',
  m3: 'm³',
  m2_ay: 'm²/ay',
  m2_gun: 'm²/gün',
  m2_hafta: 'm²/hafta',
  m_ay: 'm/ay',
  mt: 'm',
  gun: 'gün',
  gün: 'gün',
  ay: 'ay',
  saat: 'saat',
  ton: 'ton',
  adet: 'adet',
};

/** price_unit ham değerini okunur etikete çevirir; bilinmeyende "_" -> "/", boşsa ''. */
export function unitLabel(raw: string | null | undefined): string {
  const t = (raw ?? '').trim();
  if (!t) return '';
  const known = UNIT_LABELS[t.toLowerCase()];
  return known ?? t.replace(/_+/g, '/');
}

export function unitRatePrice(l: PriceSource): { amount: number; unit: string } | null {
  if (l.pricing_type !== 'unit_rate') return null;
  const amount = valid(l.price_daily) ?? valid(l.price_sale);
  return amount === null ? null : { amount, unit: unitLabel(l.price_unit) || 'm²' };
}

export function comparablePrices(l: PriceSource): ComparablePrices {
  if (l.pricing_type === 'unit_rate') {
    return { daily: null, weekly: null, monthly: null, sale: null };
  }
  if (l.listing_type === 'sale') {
    return { daily: null, weekly: null, monthly: null, sale: valid(l.price_sale) };
  }
  return {
    daily: valid(l.price_daily),
    weekly: valid(l.price_weekly),
    monthly: valid(l.price_monthly),
    sale: null,
  };
}

/** Fiyat yazılmamış ilan: alıcıya fiyat yerine "Teklif al" gösterilir, tarih seçip rezervasyon yapılamaz. */
export function isQuoteOnly(l: PriceSource): boolean {
  if (l.pricing_type === 'custom_quote') return true;
  if (unitRatePrice(l)) return false;
  return Object.values(comparablePrices(l)).every((p) => p === null);
}

/** Kaydedilecek fiyat sütunları; "teklif al" seçildiyse formda kalmış eski fiyatlar da silinir. */
export function priceColumns(f: { pricingType: string; priceDaily: string; priceWeekly: string; priceMonthly: string; priceSale: string }) {
  const n = (v: string) => (f.pricingType === 'custom_quote' || !v ? null : Number(v));
  return {
    pricing_type: f.pricingType,
    price_daily: n(f.priceDaily),
    price_weekly: n(f.priceWeekly),
    price_monthly: n(f.priceMonthly),
    price_sale: n(f.priceSale),
  };
}

/**
 * En ucuz ilanın id'si. Rozet için en az iki geçerli fiyat gerekir ve en düşük fiyat tek bir
 * ilana ait olmalıdır; tek fiyat ya da en düşükte eşitlik varsa null.
 */
export function cheapestId(
  listings: ReadonlyArray<PriceSource & { id: string }>,
  kind: 'daily' | 'sale',
): string | null {
  const priced: { id: string; p: number }[] = [];
  for (const l of listings) {
    const p = comparablePrices(l)[kind];
    if (p !== null) priced.push({ id: l.id, p });
  }
  if (priced.length < 2) return null;
  const min = Math.min(...priced.map((x) => x.p));
  const lowest = priced.filter((x) => x.p === min);
  return lowest.length === 1 ? lowest[0].id : null;
}

/** Firma panelindeki tür etiketi. Hizmet ilanı "Satılık" diye görünmemeli. */
export function listingTypeLabel(type: string | null | undefined): string {
  if (type === 'rental') return 'Kiralık';
  if (type === 'sale') return 'Satılık';
  if (type === 'service') return 'Hizmet';
  return 'İlan';
}

/**
 * Firma panelindeki fiyat metni; ilan kartıyla (ListingCard.renderPrice) aynı sıra.
 * Fiyat yoksa "0 ₺" yerine firmaya eksik olduğunu söyler.
 */
export function panelPriceText(l: PriceSource): string {
  const fmt = (n: number) => n.toLocaleString('tr-TR');
  const unitRate = unitRatePrice(l);
  if (unitRate) return `${fmt(unitRate.amount)} ₺ / ${unitRate.unit}`;
  if (l.listing_type === 'service' || l.pricing_type === 'custom_quote') return 'Teklif usulü';
  if (l.listing_type === 'sale') {
    const sale = valid(l.price_sale);
    return sale === null ? 'Fiyat girilmedi' : `${fmt(sale)} ₺`;
  }
  const daily = valid(l.price_daily);
  if (daily !== null) return `${fmt(daily)} ₺ / gün`;
  const monthly = valid(l.price_monthly);
  if (monthly !== null) return `${fmt(monthly)} ₺ / ay`;
  return 'Fiyat girilmedi';
}
