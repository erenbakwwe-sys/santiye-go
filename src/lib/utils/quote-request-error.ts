/** Teklif talebi gönderilemediğinde alıcıya gösterilecek mesajı seçer. */

export const QUOTE_REQUEST_FALLBACK = 'Teklif talebi gönderilemedi. Lütfen biraz sonra tekrar deneyiniz.';

export const QUOTE_REQUEST_NETWORK_MESSAGE =
  'Bağlantı kurulamadı. İnternetinizi kontrol edip tekrar deneyiniz. Yazdıklarınız duruyor.';

const NETWORK_HINTS = ['failed to fetch', 'load failed', 'networkerror', 'network request failed', 'fetch failed'];

function rawMessage(err: unknown): string {
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object' && typeof (err as { message?: unknown }).message === 'string') {
    return (err as { message: string }).message;
  }
  return '';
}

export function quoteRequestErrorMessage(err: unknown): string {
  const message = rawMessage(err);
  const lower = message.toLowerCase();
  if (NETWORK_HINTS.some((hint) => lower.includes(hint))) return QUOTE_REQUEST_NETWORK_MESSAGE;
  // Sunucudan gelen Türkçe mesaj alıcıya uygundur; ham İngilizce hata gösterilmez.
  if (/[ğüşıöçĞÜŞİÖÇ]/.test(message)) return message;
  return QUOTE_REQUEST_FALLBACK;
}
