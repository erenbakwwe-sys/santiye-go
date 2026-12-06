const GENERIC = 'İlan kaydedilemedi. Bilgileri kontrol edip tekrar deneyin.';
const PREFIXES = ['İlan veritabanına kaydedilemedi: ', 'İlan güncellenemedi: '];
const TURKISH = /[çğıöşüÇĞİÖŞÜ]/;

/**
 * İlan kaydı hatasını firmaya gösterilecek sade mesaja çevirir.
 * Veritabanının Türkçe kural mesajları (ilan sınırı vb.) aynen kalır;
 * İngilizce teknik hatalar gösterilmez.
 */
export function listingSaveErrorMessage(raw: string | null | undefined): string {
  let msg = (raw || '').trim();
  for (const p of PREFIXES) {
    if (msg.startsWith(p)) msg = msg.slice(p.length).trim();
  }
  if (!msg) return GENERIC;
  if (TURKISH.test(msg)) return msg;
  if (/row-level security|permission denied/i.test(msg)) {
    return 'Bu hesapla ilan kaydetme yetkiniz yok. Firma hesabınızla giriş yaptığınızdan emin olun.';
  }
  if (/failed to fetch|network/i.test(msg)) {
    return 'Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin.';
  }
  return GENERIC;
}
