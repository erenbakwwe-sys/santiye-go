/**
 * İlanlardaki GERÇEK fiyatların karşılaştırılması.
 * Kural: günlük/haftalık/aylık/birim/satış fiyatları ve farklı kapsamlar (operatör, yakıt, nakliye)
 * birbirine karıştırılmaz; yeterli örnek yoksa istatistik üretilmez.
 */
import { comparablePrices, unitRatePrice, type PriceSource } from '@/lib/utils/listing-price';

export interface PricedListing extends PriceSource {
  id: string;
  company_id?: string | null;
  is_operator_included?: boolean | null;
  is_fuel_included?: boolean | null;
  is_transport_included?: boolean | null;
  technical_specs?: Record<string, unknown> | null;
}

export interface PricePoint {
  listingId: string;
  companyId: string;
  amount: number;
  /** "gün", "hafta", "ay", "m³", "ton", "satış" ... */
  unit: string;
}

/** Aynı sonucu "istatistik" diye sunmak için gereken en az örnek. */
export const MIN_SAMPLE = 5;
export const MIN_COMPANIES = 3;

/** Bazı sorgular fiyat türünü yalnız technical_specs içinde döndürür. */
export function withPricingType<T extends PricedListing>(l: T): T {
  if (l.pricing_type) return l;
  const s = l.technical_specs || {};
  const type = typeof s.pricing_type === 'string' ? s.pricing_type : null;
  const unit = typeof s.unit_price_unit === 'string' ? s.unit_price_unit.replace(/\s*başına$/i, '') : null;
  return type ? { ...l, pricing_type: type, price_unit: l.price_unit || unit } : l;
}

export function pricePoints(raw: PricedListing): PricePoint[] {
  const l = withPricingType(raw);
  if (l.pricing_type === 'custom_quote') return [];
  const base = { listingId: l.id, companyId: l.company_id || l.id };
  const rate = unitRatePrice(l);
  if (rate) return [{ ...base, amount: rate.amount, unit: rate.unit }];
  const p = comparablePrices(l);
  const out: PricePoint[] = [];
  if (p.daily) out.push({ ...base, amount: p.daily, unit: 'gün' });
  if (p.weekly) out.push({ ...base, amount: p.weekly, unit: 'hafta' });
  if (p.monthly) out.push({ ...base, amount: p.monthly, unit: 'ay' });
  if (p.sale) {
    const unit = l.technical_specs?.material_unit;
    out.push({ ...base, amount: p.sale, unit: typeof unit === 'string' && unit.trim() ? unit.trim().toLocaleLowerCase('tr') : 'satış' });
  }
  return out;
}

export function scopeLabel(l: PricedListing): string {
  const inc = [
    l.is_operator_included && 'operatör',
    l.is_fuel_included && 'yakıt',
    l.is_transport_included && 'nakliye',
  ].filter(Boolean);
  return inc.length ? `${inc.join(', ')} dahil` : 'operatör, yakıt ve nakliye hariç';
}

export interface PriceStat {
  unit: string;
  scope: string;
  count: number;
  companies: number;
  min: number;
  median: number;
  max: number;
}

export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Yalnız aynı birim + aynı kapsamdaki, yeterli sayıda ve farklı firmadan gelen fiyatlar için. */
export function priceStats(listings: PricedListing[]): PriceStat[] {
  const groups = new Map<string, { unit: string; scope: string; points: PricePoint[] }>();
  for (const l of listings) {
    const scope = l.listing_type === 'sale' ? 'satış fiyatı' : scopeLabel(l);
    for (const p of pricePoints(l)) {
      const key = `${l.listing_type}|${p.unit}|${scope}`;
      const g = groups.get(key) || { unit: p.unit, scope, points: [] };
      g.points.push(p);
      groups.set(key, g);
    }
  }
  const out: PriceStat[] = [];
  for (const g of groups.values()) {
    const companies = new Set(g.points.map((p) => p.companyId)).size;
    if (g.points.length < MIN_SAMPLE || companies < MIN_COMPANIES) continue;
    const amounts = g.points.map((p) => p.amount);
    out.push({
      unit: g.unit,
      scope: g.scope,
      count: amounts.length,
      companies,
      min: Math.min(...amounts),
      median: median(amounts),
      max: Math.max(...amounts),
    });
  }
  return out.sort((a, b) => b.count - a.count);
}
