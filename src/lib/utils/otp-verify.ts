// Onay kodu doğrulama cevabını ekranda gösterilecek sonuca çevirir.
// Cevap okunamadıysa (sunucu hata sayfası döndüyse) doğrulanmış sayılmaz
// ve İngilizce ham hata yerine Türkçe yazı çıkar.
export const OTP_VERIFY_NETWORK_MESSAGE =
  'Bağlantı kurulamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyiniz.';

export function otpVerifyOutcome(body: unknown): { ok: boolean; message: string } {
  const b = body && typeof body === 'object' ? (body as { success?: unknown; message?: unknown }) : {};
  if (b.success === true) return { ok: true, message: '' };
  const msg = typeof b.message === 'string' && b.message.trim() ? b.message : '';
  return { ok: false, message: msg || 'Kod doğrulanamadı. Lütfen kodu kontrol edip tekrar deneyiniz.' };
}
