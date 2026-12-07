// Giriş sırasında sunucudan gelen hatayı doğru sade Türkçe mesaja çevirir.
// Her hataya "şifre hatalı" demek, e-postasını doğrulamamış ya da interneti
// kesik kullanıcıyı yanlış yere yönlendirir.
export function friendlyLoginError(err: unknown): string {
  const raw =
    err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string'
      ? (err as { message: string }).message
      : '';
  const m = raw.toLowerCase();

  if (m.includes('not confirmed')) {
    return 'E-posta adresiniz henüz doğrulanmamış. Lütfen e-postanıza gelen doğrulama bağlantısına tıklayıp tekrar giriş yapınız.';
  }
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed') || m.includes('network request failed')) {
    return 'Sunucuya ulaşılamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyiniz.';
  }
  if (m.includes('rate limit') || m.includes('too many requests')) {
    return 'Çok fazla giriş denemesi yapıldı. Lütfen birkaç dakika sonra tekrar deneyiniz.';
  }
  return 'E-posta veya şifre hatalı. Lütfen bilgilerinizi kontrol ediniz.';
}
