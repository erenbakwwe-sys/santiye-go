/** Doğrulama belgesi yüklenemediğinde firmaya gösterilecek mesajı seçer. Ham sunucu hatası gösterilmez. */

export const DOCUMENT_UPLOAD_FALLBACK = 'Belge yüklenemedi. Lütfen biraz sonra tekrar deneyin.';

export const DOCUMENT_UPLOAD_NETWORK_MESSAGE =
  'Bağlantı kurulamadı. İnternetinizi kontrol edip belgeyi tekrar yükleyin.';

export const DOCUMENT_UPLOAD_SESSION_MESSAGE =
  'Oturumunuz kapanmış olabilir. Tekrar giriş yapıp belgeyi yeniden yükleyin.';

export const DOCUMENT_UPLOAD_SIZE_MESSAGE = 'Belge çok büyük. 10 MB altında bir dosya seçin.';

export const DOCUMENT_UPLOAD_TYPE_MESSAGE =
  'Bu dosya türü kabul edilmiyor. PDF, JPG, PNG veya WebP yükleyin.';

const NETWORK_HINTS = ['failed to fetch', 'load failed', 'networkerror', 'network request failed', 'fetch failed'];
const SESSION_HINTS = ['row-level security', 'jwt', 'unauthorized', 'not authenticated', 'permission denied'];
const SIZE_HINTS = ['maximum allowed size', 'too large', 'entity too large'];
const TYPE_HINTS = ['mime type', 'invalid_mime_type'];

export function documentUploadErrorMessage(err: unknown): string {
  const obj = err && typeof err === 'object' ? (err as { message?: unknown; statusCode?: unknown; status?: unknown }) : null;
  const message = typeof err === 'string' ? err : typeof obj?.message === 'string' ? obj.message : '';
  const lower = message.toLowerCase();
  const status = String(obj?.statusCode ?? obj?.status ?? '');

  if (NETWORK_HINTS.some((hint) => lower.includes(hint))) return DOCUMENT_UPLOAD_NETWORK_MESSAGE;
  if (status === '413' || SIZE_HINTS.some((hint) => lower.includes(hint))) return DOCUMENT_UPLOAD_SIZE_MESSAGE;
  if (TYPE_HINTS.some((hint) => lower.includes(hint))) return DOCUMENT_UPLOAD_TYPE_MESSAGE;
  if (status === '401' || status === '403' || SESSION_HINTS.some((hint) => lower.includes(hint))) {
    return DOCUMENT_UPLOAD_SESSION_MESSAGE;
  }
  return DOCUMENT_UPLOAD_FALLBACK;
}
