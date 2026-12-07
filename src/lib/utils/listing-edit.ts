// Firma panelindeki "Düzenle": kayıtlı ilanı forma doldurur ve güncellemede
// değişmemesi gereken alanları (sahip firma, ilan adresi, durum, demo) dışarıda bırakır.

type Row = Record<string, any>;

const SPEC_KEYS = new Set([
  'pricing_type', 'unit_price_rate', 'unit_price_unit', 'min_order_quantity', 'service_area_type', 'service_radius_km',
]);

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export function listingToFormValues(row: Row) {
  const specs: Row = row.technical_specs && typeof row.technical_specs === 'object' ? row.technical_specs : {};
  const dynamicSpecs: Row = {};
  for (const [k, v] of Object.entries(specs)) if (!SPEC_KEYS.has(k)) dynamicSpecs[k] = v;
  const type = row.listing_type;
  return {
    title: str(row.title),
    description: str(row.description),
    categoryId: str(row.category_id),
    listingType: (type === 'sale' || type === 'service' ? type : 'rental') as 'rental' | 'sale' | 'service',
    priceDaily: str(row.price_daily),
    priceWeekly: str(row.price_weekly),
    priceMonthly: str(row.price_monthly),
    priceSale: str(row.price_sale),
    pricingType: (['fixed', 'custom_quote', 'unit_rate'].includes(specs.pricing_type) ? specs.pricing_type : 'fixed') as
      'fixed' | 'custom_quote' | 'unit_rate',
    priceUnitRate: str(specs.unit_price_rate),
    priceUnit: str(specs.unit_price_unit) || 'm² başına',
    minOrderQty: str(specs.min_order_quantity),
    serviceAreaType: (specs.service_area_type === 'cities' ? 'cities' : 'radius') as 'radius' | 'cities',
    serviceRadiusKm: str(specs.service_radius_km) || '100',
    isOperatorIncluded: !!row.is_operator_included,
    isFuelIncluded: !!row.is_fuel_included,
    isTransportIncluded: !!row.is_transport_included,
    cityId: str(row.city_id) || '34',
    districtId: str(row.district_id) || '104',
    addressDetail: str(row.address_detail),
    images: Array.isArray(row.images) ? row.images.filter((x: unknown) => typeof x === 'string') : [],
    dynamicSpecs,
  };
}

// "Kopyala": aynı ilan yeni ilan olarak açılır; karışmasın diye başlığa (kopya) eklenir.
export function toCopyValues<T extends { title: string }>(values: T): T {
  const t = values.title.trim();
  if (!t || t.endsWith('(kopya)')) return values;
  return { ...values, title: `${t} (kopya)` };
}

export function toListingUpdate(data: Row, originalStatus?: string): Row {
  const { company_id: _c, slug: _s, status: _st, is_demo: _d, ...rest } = data;
  // Reddedilen ilan düzeltilince yeniden yönetici onayına düşer (DB kuralı bu geçişe izin veriyor).
  if (originalStatus === 'rejected') return { ...rest, status: 'pending_approval' };
  return rest;
}
