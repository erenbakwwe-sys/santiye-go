/** Telefon doğrulama adımında (kod onayı, yeni kod isteme) kullanıcıya gösterilecek hata mesajını seçer. */

export const OTP_NETWORK_MESSAGE = 'Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyin.';

const NETWORK_HINTS = ['failed to fetch', 'load failed', 'networkerror', 'network request failed', 'fetch failed'];

export function otpErrorMessage(err: unknown, fallback: string): string {
  const message =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && typeof (err as { message?: unknown }).message === 'string'
        ? (err as { message: string }).message
        : '';
  const lower = message.toLowerCase();
  if (NETWORK_HINTS.some((hint) => lower.includes(hint))) return OTP_NETWORK_MESSAGE;
  // Sunucudan gelen Türkçe mesaj kullanıcıya uygundur; ham İngilizce hata gösterilmez.
  if (/[ğüşıöçĞÜŞİÖÇ]/.test(message)) return message;
  return fallback;
}
