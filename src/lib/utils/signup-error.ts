// Kayıt (üye olma) sırasında sunucudan gelen teknik hatayı sade Türkçeye çevirir.
// Firma ya da alıcı İngilizce hata veya yönetici talimatı görmemeli.
export function friendlySignupError(err: unknown): string {
  const raw =
    err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string'
      ? ((err as { message: string }).message)
      : '';
  const m = raw.toLowerCase();

  if (m.includes('already registered') || m.includes('already been registered') || m.includes('user already exists')) {
    return 'Bu e-posta adresiyle kayıtlı bir hesap zaten bulunmaktadır. Lütfen giriş yapınız.';
  }
  if (m.includes('rate limit') || m.includes('for security purposes') || m.includes('too many requests')) {
    return 'Şu anda çok fazla kayıt denemesi var. Lütfen birkaç dakika sonra tekrar deneyiniz.';
  }
  if (m.includes('password')) {
    return 'Şifreniz yeterince güçlü değil. Lütfen daha uzun ve tahmin edilmesi zor bir şifre seçiniz.';
  }
  if (m.includes('email') && (m.includes('invalid') || m.includes('validate'))) {
    return 'E-posta adresiniz geçersiz görünüyor. Lütfen e-posta adresinizi kontrol ediniz.';
  }
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed') || m.includes('network request failed')) {
    return 'Sunucuya ulaşılamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyiniz.';
  }
  return 'Kayıt oluşturulamadı. Lütfen birkaç dakika sonra tekrar deneyiniz. Sorun sürerse bizimle iletişime geçiniz.';
}
