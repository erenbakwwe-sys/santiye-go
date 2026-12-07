// İlan kaydı başarısız olunca kullanıcıya veritabanının teknik (İngilizce) hatası yerine
// ne yapacağını söyleyen sade bir Türkçe mesaj gösterir. Taslak saklandığı için bunu da söyler.
const KEPT_NOTE = 'Yazdıklarınız ve fotoğraflarınız saklandı.';

// kept=false: taslak tutulmayan durumlar (ilan düzenleme); "saklandı" denmez.
export function friendlyListingSaveError(err: unknown, kept = true): string {
  const KEPT = kept ? KEPT_NOTE : 'Sayfayı kapatmadan tekrar deneyin.';
  const e = (err && typeof err === 'object' ? err : {}) as { code?: unknown; message?: unknown };
  const code = typeof e.code === 'string' ? e.code : '';
  const message = typeof e.message === 'string' ? e.message : '';
  const lower = message.toLowerCase();

  // Veritabanının kendi Türkçe kural mesajı (ör. ücretsiz ilan kotası) zaten kullanıcıya yazılmış.
  if (code === 'P0001' && message.trim()) return message.trim();

  if (code === 'PGRST301' || /jwt|not authenticated|session/.test(lower)) {
    return `Oturumunuz sona ermiş. Lütfen tekrar giriş yapın. ${KEPT}`;
  }
  if (code === '42501' || lower.includes('row-level security') || lower.includes('permission denied')) {
    return `Bu hesapla ilan kaydedilemedi. Firma hesabınızla giriş yaptığınızdan emin olun. ${KEPT}`;
  }
  if (/failed to fetch|networkerror|network request failed|load failed/.test(lower)) {
    return `İnternet bağlantısı kurulamadı. Bağlantınızı kontrol edip tekrar deneyin. ${KEPT}`;
  }
  if (code === '22001' || lower.includes('value too long')) {
    return `Yazdığınız alanlardan biri çok uzun. Başlığı veya açıklamayı kısaltıp tekrar deneyin. ${KEPT}`;
  }
  return `İlan kaydedilemedi. Biraz sonra tekrar deneyin. ${KEPT}`;
}
