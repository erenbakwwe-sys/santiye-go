/**
 * ŞantiyeGO – GERÇEK DOSYA VE GÖRSEL DEPOLAMA SERVİSİ
 * Prompt 8: Supabase Storage entegrasyonu, dosya boyutu ve MIME türü denetimi,
 * güvenli yükleme, silme ve URL çözümleme.
 */

import { documentUploadErrorMessage } from '@/lib/utils/document-upload-error';
import { createClient } from '@/lib/supabase/client';
import { isDemoFallbackAllowed } from '@/lib/config/runtime';
import { fitWithin, needsResize, PHOTO_MAX_SIDE } from '@/lib/utils/photo-upload';

export interface FileUploadResult {
  success: boolean;
  url?: string;
  path?: string;
  error?: string;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_DOCUMENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * İstemci tarafında görseli sıkıştırıp optimize eden yardımcı fonksiyon
 */
export async function compressImageToDataUrl(file: File, maxWidth = 1280, maxHeight = 960, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      return reject(new Error('Window nesnesi bulunamadı'));
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return resolve(e.target?.result as string);
        }

        ctx.drawImage(img, 0, 0, width, height);
        // Tercihen webp veya jpeg
        try {
          const webpData = canvas.toDataURL('image/webp', quality);
          if (webpData.startsWith('data:image/webp')) {
            return resolve(webpData);
          }
        } catch {
          // fallback jpeg
        }
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Görsel yüklenemedi.'));
      img.src = e.target?.result as string;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Telefondan gelen büyük fotoğrafı yüklemeden önce küçültüp JPEG'e çevirir
 * (uzun kenar en çok 2048 px). Şantiyede mobil veriyle yükleme hızlanır ve
 * 10 MB sınırını aşan fotoğraflar da kabul edilir. Küçültme olmazsa dosya aynen döner.
 */
export async function shrinkPhotoForUpload(file: File, quality = 0.85): Promise<File> {
  if (typeof window === 'undefined' || typeof createImageBitmap !== 'function') return file;
  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    if (!needsResize(file.size, bitmap.width, bitmap.height)) return file;
    const { width, height } = fitWithin(bitmap.width, bitmap.height, PHOTO_MAX_SIDE);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    // Saydam PNG JPEG'e çevrilince siyah çıkmasın
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'foto';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

/**
 * 1. İLAN FOTOĞRAFI YÜKLEME (Listing Photos)
 * Supabase Storage'a yüklemeyi dener; RLS veya storage kısıtı varsa optimize edilmiş güvenli Data URL'e fallback yapar.
 */
export async function uploadListingPhoto(originalFile: File, listingId?: string): Promise<FileUploadResult> {
  // A. Tür Kontrolü
  if (!ALLOWED_IMAGE_TYPES.has(originalFile.type)) {
    return {
      success: false,
      error: 'Geçersiz dosya formatı. Yalnızca JPEG, PNG veya WebP fotoğrafları yüklenebilir.',
    };
  }

  // B. Büyük fotoğrafı küçült, sonra boyut kontrolü (depo sınırı 10 MB)
  const file = await shrinkPhotoForUpload(originalFile);
  if (file.size > 10 * 1024 * 1024) {
    return {
      success: false,
      error: 'Dosya boyutu çok büyük. İlan fotoğrafları en fazla 10 MB olabilir.',
    };
  }

  const supabase = createClient();
  const isSupabaseConfigured =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  // Benzersiz dosya yolu üretimi
  const cleanListingId = listingId ? listingId.replace(/[^a-zA-Z0-9_-]/g, '') : 'taslak';
  const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
  const filePath = `${cleanListingId}/${fileName}`;

  // 1. Önce doğrudan Supabase Storage'a yüklemeyi dene
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase.storage
        .from('listing-photos')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (!error && data) {
        const { data: publicUrlData } = supabase.storage
          .from('listing-photos')
          .getPublicUrl(data.path);

        return {
          success: true,
          url: publicUrlData.publicUrl,
          path: data.path,
        };
      }
      console.warn('[uploadListingPhoto] Supabase Storage upload hatası, optimize data URL fallback uygulanıyor:', error?.message);
    } catch (err: any) {
      console.warn('[uploadListingPhoto] Storage çağrı hatası, fallback uygulanıyor:', err?.message);
    }
  }

  // Üretimde Supabase bağlıyken yükleme başarısızsa fotoğraf veritabanına base64 olarak
  // gömülmez (ilan kayıtlarını şişirir ve hatayı gizler); kullanıcıya açık hata gösterilir.
  if (isSupabaseConfigured && !isDemoFallbackAllowed()) {
    return {
      success: false,
      error: 'Fotoğraf yüklenemedi. Lütfen giriş yaptığınızdan emin olup tekrar deneyin.',
    };
  }

  // 2. Fallback (yalnızca yerel demo): İstemci tarafında sıkıştırılmış Data URL üret
  try {
    const dataUrl = await compressImageToDataUrl(file);
    return {
      success: true,
      url: dataUrl,
      path: filePath,
    };
  } catch (err: any) {
    // Son çare: createObjectURL
    try {
      const localPreviewUrl = URL.createObjectURL(file);
      return {
        success: true,
        url: localPreviewUrl,
        path: filePath,
      };
    } catch {
      return {
        success: false,
        error: err.message || 'Fotoğraf işlenirken bir hata oluştu.',
      };
    }
  }
}

/**
 * 2. İLAN FOTOĞRAFI SİLME
 */
export async function deleteListingPhoto(filePathOrUrl: string): Promise<{ success: boolean; error?: string }> {
  if (!filePathOrUrl) return { success: false, error: 'Dosya yolu bulunamadı.' };

  // Data URL veya Blob URL ise sunucudan silmeye gerek yok
  if (filePathOrUrl.startsWith('data:') || filePathOrUrl.startsWith('blob:')) {
    return { success: true };
  }

  const supabase = createClient();
  const isSupabaseConfigured =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  if (!isSupabaseConfigured) {
    return { success: true };
  }

  // URL'den bucket içi dosya yolunu çıkar
  let path = filePathOrUrl;
  if (filePathOrUrl.includes('/listing-photos/')) {
    path = filePathOrUrl.split('/listing-photos/')[1];
  }

  try {
    const { error } = await supabase.storage.from('listing-photos').remove([path]);
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * 3. FİRMA DOĞRULAMA BELGESİ YÜKLEME (Vergi Levhası / İmza Sirküleri / Faaliyet Belgesi)
 */
export async function uploadCompanyDocument(
  file: File,
  companyId: string,
  docType: 'tax_plate' | 'signature_circular' | 'operating_license'
): Promise<FileUploadResult> {
  if (!ALLOWED_DOCUMENT_TYPES.has(file.type)) {
    return {
      success: false,
      error: 'Geçersiz belge formatı. Lütfen PDF veya JPG/PNG/WebP formatında bir dosya yükleyin.',
    };
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      success: false,
      error: 'Belge boyutu 10 MB sınırını aşıyor.',
    };
  }

  const supabase = createClient();
  const isSupabaseConfigured =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  const fileExt = file.name.split('.').pop() || 'pdf';
  const filePath = `${companyId}/${docType}-${Date.now()}.${fileExt}`;

  if (!isSupabaseConfigured) {
    return {
      success: true,
      url: URL.createObjectURL(file),
      path: filePath,
    };
  }

  try {
    const { data, error } = await supabase.storage
      .from('company-documents')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
      });

    if (error) {
      console.error('[uploadCompanyDocument] Storage hatası:', error.message);
      return { success: false, error: documentUploadErrorMessage(error) };
    }

    // Özel (private) bucket olduğu için signed URL veya storage path döndürülür
    return {
      success: true,
      path: data.path,
      url: data.path,
    };
  } catch (err: any) {
    console.error('[uploadCompanyDocument] Çağrı hatası:', err?.message);
    return { success: false, error: documentUploadErrorMessage(err) };
  }
}
