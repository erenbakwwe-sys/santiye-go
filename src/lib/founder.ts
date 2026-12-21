/**
 * Kurucu üye programı: ilk 50 firma, yıllık paketlerde %50 indirim, fiyat 2 yıl sabit.
 * Veritabanı eşi: supabase/migrations/49_founder_members.sql (aynı sabitler).
 */
export const FOUNDER_SEATS = 50;
export const FOUNDER_DISCOUNT_PERCENT = 50;
export const FOUNDER_LOCK_MONTHS = 24;

export type FounderMember = {
  company_id: string;
  seat_no: number;
  discount_percent: number;
  price_locked_until: string;
  created_at?: string;
};

/** Kurucu indirimi hâlâ geçerli mi (fiyat sabitleme süresi dolmadıysa). */
export function isFounderActive(member: FounderMember | null | undefined, now: Date = new Date()): boolean {
  if (!member) return false;
  const until = new Date(member.price_locked_until).getTime();
  return Number.isFinite(until) && until > now.getTime();
}

/**
 * Gösterilecek/ödenecek fiyat (kuruş). İndirim yalnızca yıllık ödemede ve ücretli pakette uygulanır.
 * Sonuç tam liraya yuvarlanır (9.950 ₺ gibi).
 */
export function founderPriceCents(
  regularCents: number,
  billingCycle: 'monthly' | 'yearly',
  member: FounderMember | null | undefined,
  now: Date = new Date()
): number {
  if (billingCycle !== 'yearly' || regularCents <= 0 || !isFounderActive(member, now)) return regularCents;
  const pct = Math.min(100, Math.max(0, member!.discount_percent));
  const discounted = (regularCents * (100 - pct)) / 100;
  return Math.round(discounted / 100) * 100;
}

/** Yönetici ekranı için RPC hata kodlarını Türkçe açıklamaya çevirir. */
export function founderErrorMessage(message: string | undefined | null): string {
  const m = message || '';
  if (m.includes('FOUNDER_FULL')) return `Kurucu üye kontenjanı (${FOUNDER_SEATS} firma) doldu.`;
  if (m.includes('FOUNDER_NOT_ELIGIBLE')) return 'Platform ve demo hesapları kurucu üye olamaz.';
  if (m.includes('FOUNDER_NO_COMPANY')) return 'Firma bulunamadı.';
  if (m.includes('FOUNDER_NOT_ADMIN')) return 'Bu işlem için yönetici yetkisi gerekir.';
  return 'İşlem yapılamadı. Lütfen tekrar deneyin.';
}
