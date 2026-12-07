// Giriş sayfasına başka bir adımdan gelindiğinde üstte gösterilecek yeşil bilgi yazısı.
// verified: onay kodu doğrulamasından, reset: şifre yenilemeden gelen adres işareti.
export function loginNotice(verified: string | null, reset: string | null): string {
  if (reset === 'success') {
    return 'Şifreniz değiştirildi. Yeni şifrenizle giriş yapabilirsiniz.';
  }
  if (verified) {
    return 'Hesabınız başarıyla doğrulandı! Şimdi giriş yapabilirsiniz.';
  }
  return '';
}
