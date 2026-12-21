/**
 * ŞantiyeGO Express: müteahhit işi bize bırakır; talep tedarikçilere gitmez, ekip makineyi
 * bulur ve fiyatı (hizmet bedeli dahil) ŞantiyeGO Tedarik hesabından teklif olarak iletir.
 *
 * Veritabanı eşi: supabase/migrations/50_express_requests.sql
 * (system_settings.express_config, express_category_allowed, convert_quote_request_to_express).
 * Asıl kural veritabanındadır; buradaki liste yalnızca formda seçeneği göstermek içindir.
 */
import { CATEGORIES } from '@/lib/mock-data';

export type Fulfillment = 'standard' | 'express';

/** Express'in sunulduğu ana kategoriler (veritabanındaki express_config ile aynı tutulmalı). */
export const EXPRESS_ROOT_SLUGS = ['is-makineleri', 'nakliye'] as const;

export type ExpressJobStatus = 'new' | 'contacted' | 'offered' | 'won' | 'lost';

export const EXPRESS_STATUS_LABEL: Record<ExpressJobStatus, string> = {
  new: 'Yeni – aranmadı',
  contacted: 'Müşteri arandı',
  offered: 'Fiyat verildi',
  won: 'İş alındı',
  lost: 'Kaybedildi',
};

export const EXPRESS_STATUSES = Object.keys(EXPRESS_STATUS_LABEL) as ExpressJobStatus[];

/** Kategori (ana veya alt) Express'e uygun mu? */
export function isExpressCategory(categoryId: string | null | undefined): boolean {
  if (!categoryId) return false;
  for (const main of CATEGORIES) {
    const isMain = main.id === categoryId;
    const isSub = main.subcategories?.some((s) => s.id === categoryId) ?? false;
    if (isMain || isSub) return (EXPRESS_ROOT_SLUGS as readonly string[]).includes(main.slug);
  }
  return false;
}

/** Ana kategori Express'e uygun mu? (formdaki ana kategori düğmeleri için) */
export function isExpressMainCategory(mainCategoryId: string): boolean {
  const main = CATEGORIES.find((c) => c.id === mainCategoryId);
  return !!main && (EXPRESS_ROOT_SLUGS as readonly string[]).includes(main.slug);
}

type RequestLike = {
  fulfillment?: string | null;
  status?: string | null;
  request_type?: string | null;
  listing_id?: string | null;
  category_id?: string | null;
  expires_at?: string | null;
};
type QuoteLike = { company?: { is_platform?: boolean | null } | null; company_id?: string | null };

/**
 * Alıcının "Express'e devret" düğmesini görmesi için: standart, açık, genel bir talep olmalı,
 * kategori uygun olmalı ve hiçbir tedarikçi teklif vermemiş olmalı.
 * (Platform hesabının teklifi engel değildir; son karar veritabanındadır.)
 */
export function canConvertToExpress(req: RequestLike, quotes: QuoteLike[] = [], now: Date = new Date()): boolean {
  if ((req.fulfillment ?? 'standard') !== 'standard') return false;
  if (!['sent', 'quotes_received'].includes(req.status ?? '')) return false;
  if (req.request_type === 'single_listing' || req.listing_id) return false;
  if (req.expires_at && new Date(req.expires_at).getTime() < now.getTime()) return false;
  if (!isExpressCategory(req.category_id)) return false;
  return !quotes.some((q) => !q.company?.is_platform);
}

/** Express işinde brüt kâr (satış – tedarikçi maliyeti). İkisi de girilmemişse null. */
export function expressGrossProfit(sale: number | null | undefined, cost: number | null | undefined): number | null {
  if (sale == null || cost == null || !Number.isFinite(sale) || !Number.isFinite(cost)) return null;
  return Math.round((sale - cost) * 100) / 100;
}

/**
 * Yöneticinin yazdığı tutarı sayıya çevirir. Türkçe yazımı kabul eder:
 * "45000", "45.000", "45.000,50", "45000,5", "45000.5". Boş → null, geçersiz → NaN.
 */
export function parseTryAmount(raw: string): number | null {
  const t = raw.trim().replace(/[\s₺]/g, '');
  if (!t) return null;
  let normalized: string;
  if (t.includes(',')) normalized = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) normalized = t.replace(/\./g, '');
  else normalized = t;
  if (!/^\d+(\.\d+)?$/.test(normalized)) return NaN;
  return Number(normalized);
}
