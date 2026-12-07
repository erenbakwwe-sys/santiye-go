import type { ListingStatus } from '@/types/database';

/**
 * Ücretsiz ilan kotası.
 *
 * Varsayılan KAPALI: NEXT_PUBLIC_FREE_LISTING_QUOTA ayarlanmamışsa (üretimdeki durum)
 * hiçbir sınır uygulanmaz. Pozitif tam sayı verilirse her firma en çok o kadar
 * yayında/onay bekleyen ilan tutabilir. Veritabanı tarafındaki eşi:
 * supabase/migrations/46_free_listing_quota.sql (system_settings.free_listing_quota).
 *
 * Ücretli paketler (membership-service) ve teklif kredileri (credit-service) bu kuraldan bağımsızdır.
 */

export type FreeListingQuota = { enabled: false } | { enabled: true; limit: number };

/** Kotaya sayılan durumlar: yayında olan veya yayına girmek üzere olan ilanlar. */
const COUNTED_STATUSES: ReadonlySet<ListingStatus> = new Set<ListingStatus>([
  'active',
  'pending_approval',
  'reserved',
  'maintenance',
]);

export function countsTowardQuota(status: ListingStatus | string): boolean {
  return COUNTED_STATUSES.has(status as ListingStatus);
}

export const QUOTA_COUNTED_STATUSES: ListingStatus[] = Array.from(COUNTED_STATUSES);

export function readFreeListingQuota(raw: string | undefined | null): FreeListingQuota {
  const text = (raw ?? '').trim();
  if (!/^\d+$/.test(text)) return { enabled: false };
  const limit = Number(text);
  if (!Number.isSafeInteger(limit) || limit <= 0) return { enabled: false };
  return { enabled: true, limit };
}

/** Uygulamanın kullandığı ayar (derleme anında gömülür). */
export function getFreeListingQuota(): FreeListingQuota {
  return readFreeListingQuota(process.env.NEXT_PUBLIC_FREE_LISTING_QUOTA);
}

export type QuotaDecision = {
  allowed: boolean;
  limit: number | null;
  used: number;
  remaining: number | null;
  message?: string;
};

export function evaluateListingQuota(
  quota: FreeListingQuota,
  usedCount: number,
  opts: { isPlatformAccount?: boolean } = {}
): QuotaDecision {
  const used = Math.max(0, Math.floor(usedCount || 0));
  if (!quota.enabled || opts.isPlatformAccount) {
    return { allowed: true, limit: null, used, remaining: null };
  }
  const remaining = Math.max(0, quota.limit - used);
  if (used >= quota.limit) {
    return {
      allowed: false,
      limit: quota.limit,
      used,
      remaining: 0,
      message: `Ücretsiz ilan hakkınız doldu (${used}/${quota.limit}). Yeni ilan eklemek için yayındaki veya onay bekleyen bir ilanınızı pasife alın.`,
    };
  }
  return { allowed: true, limit: quota.limit, used, remaining };
}
