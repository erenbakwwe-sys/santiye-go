// İlan fotoğrafı yükleme yardımcıları (tarayıcıdan bağımsız, test edilebilir kısım).

/** Telefondan gelen büyük fotoğraflar bu uzun kenara indirilir. */
export const PHOTO_MAX_SIDE = 2048;
/** Bundan büyük dosyalar boyutu küçük olsa da yeniden sıkıştırılır. */
export const PHOTO_RECOMPRESS_BYTES = 1.5 * 1024 * 1024;

export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function needsResize(bytes: number, width: number, height: number): boolean {
  return bytes > PHOTO_RECOMPRESS_BYTES || Math.max(width, height) > PHOTO_MAX_SIDE;
}

interface UploadResult {
  success: boolean;
  url?: string;
  error?: string;
}

export interface BatchResult {
  urls: string[];
  failed: { name: string; error: string }[];
  /** Kullanıcıya gösterilecek mesaj; hepsi yüklendiyse boş. */
  message: string;
}

/**
 * Fotoğrafları sırayla yükler. Biri başarısız olsa da diğerleri eklenir;
 * başarısızlar adıyla birlikte tek mesajda bildirilir.
 */
export async function uploadPhotoBatch<F>(
  files: F[],
  upload: (file: F) => Promise<UploadResult>,
  nameOf: (file: F) => string,
): Promise<BatchResult> {
  const urls: string[] = [];
  const failed: { name: string; error: string }[] = [];
  for (const file of files) {
    let res: UploadResult;
    try {
      res = await upload(file);
    } catch {
      res = { success: false };
    }
    if (res.success && res.url) urls.push(res.url);
    else failed.push({ name: nameOf(file), error: res.error || 'Fotoğraf yüklenemedi.' });
  }

  let message = '';
  if (failed.length > 0) {
    const names = failed.map((f) => f.name).join(', ');
    const reason = failed.length === 1 ? failed[0].error : 'Lütfen bu fotoğrafları tekrar deneyin.';
    message = `Yüklenemedi: ${names}. ${reason}`;
    if (urls.length > 0) message += ` Diğer ${urls.length} fotoğraf eklendi.`;
  }
  return { urls, failed, message };
}
