/**
 * Paketteki ilan hakkı (Ücretsiz 3, Pro 15, Filo sınırsız). Burası yalnızca bilgi verir;
 * asıl karar veritabanındadır (listings_quota_guard, migration 53).
 */
export type ListingAllowance = {
  plan_name: string;
  limit: number;
  unlimited: boolean;
  /** Yayında, onay bekleyen, rezerve veya bakımdaki ilan sayısı */
  used: number;
};

export type ListingQuotaNotice = { allowed: boolean; text: string };

/** Gösterilecek bir sınır yoksa (sınırsız paket, bilgi alınamadı) null döner. */
export function describeListingQuota(a: ListingAllowance | null): ListingQuotaNotice | null {
  if (!a || a.unlimited) return null;
  if (a.used >= a.limit) {
    return {
      allowed: false,
      text: `Paketinizin ilan hakkı doldu (${a.used}/${a.limit}). Bir ilanınızı yayından kaldırın ya da paketinizi yükseltin.`,
    };
  }
  return {
    allowed: true,
    text: `İlan hakkınız: ${a.limit} ilandan ${a.used} tanesi kullanıldı, ${a.limit - a.used} hakkınız kaldı.`,
  };
}
