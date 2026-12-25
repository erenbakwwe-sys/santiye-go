import type { SearchParams } from '@/types/database';

/** Adres çubuğundaki filtreleri arama parametrelerine çevirir (sunucu ve tarayıcı aynı kuralı kullanır). */
export function parseListingQuery(get: (key: string) => string | null | undefined, view?: string): SearchParams {
  const num = (key: string) => {
    const n = Number(get(key) || undefined);
    return Number.isFinite(n) ? n : undefined;
  };
  const bool = (key: string) => (get(key) ? get(key) === 'true' : undefined);
  const radius = get('radius') || '25';
  const sort = get('sort');
  return {
    q: get('q') || undefined,
    category: get('category') || undefined,
    subcategory: get('subcategory') || undefined,
    city: num('city'),
    district: num('district'),
    neighborhood: num('neighborhood'),
    postal_code: get('postal_code') || undefined,
    radius: radius === 'all' ? undefined : Number(radius) || undefined,
    lat: num('lat'),
    lng: num('lng'),
    min_price: num('min_price'),
    max_price: num('max_price'),
    listing_type: (get('listing_type') as SearchParams['listing_type']) || undefined,
    operator_included: bool('operator'),
    fuel_included: bool('fuel'),
    transport_included: bool('transport'),
    sort: sort === 'price_asc' || sort === 'newest' ? sort : 'distance',
    page: Math.max(1, Math.floor(num('page') || 1)),
    limit: (view ?? get('view')) === 'split' ? 8 : 12,
  };
}
