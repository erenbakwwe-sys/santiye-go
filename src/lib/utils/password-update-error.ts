// Yeni şifre kaydedilirken gelen hatayı kullanıcının anlayacağı Türkçe yazıya çevirir.
// Sunucunun İngilizce ham mesajı ekrana çıkmaz.
export function friendlyPasswordUpdateError(err: unknown): string {
  const raw =
    err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string'
      ? (err as { message: string }).message
      : typeof err === 'string'
        ? err
        : '';
  const m = raw.toLowerCase();

  if (m.includes('session') || m.includes('jwt') || m.includes('token') || m.includes('expired')) {
    return 'Şifre sıfırlama bağlantınızın süresi dolmuş veya bağlantı geçersiz. Lütfen "Şifremi Unuttum" sayfasından yeni bir bağlantı isteyiniz.';
  }
  if (m.includes('different from the old') || m.includes('same password')) {
    return 'Yeni şifreniz eski şifrenizden farklı olmalıdır.';
  }
  if (m.includes('rate limit') || m.includes('security purposes') || m.includes('too many')) {
    return 'Çok sık denediniz. Lütfen birkaç dakika sonra tekrar deneyiniz.';
  }
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('load failed')) {
    return 'Bağlantı kurulamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyiniz.';
  }
  if (m.includes('password')) {
    return 'Bu şifre kabul edilmedi. Lütfen en az 8 karakterli, büyük harf, küçük harf ve rakam içeren daha güçlü bir şifre deneyiniz.';
  }
  return 'Şifre güncellenemedi. Lütfen biraz sonra tekrar deneyiniz.';
}
