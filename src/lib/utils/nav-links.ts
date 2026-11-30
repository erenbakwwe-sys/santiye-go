/**
 * "İlan Ver" bağlantısının hedefi.
 * - giriş yok → giriş sayfası (sonra yeni ilana döner)
 * - firma → yeni ilan formu
 * - yönetici → /admin (firma paneli değil)
 * - giriş yapmış ama firma olmayan (alıcı vb.) → kayıt sayfası, "firma hesabı gerekir" açıklamasıyla
 */
export function postListingHref(profile: { role?: string | null } | null | undefined): string {
  if (!profile) return '/giris?redirect=/firma-paneli/yeni-ilan';
  if (profile.role === 'company') return '/firma-paneli/yeni-ilan';
  if (profile.role === 'admin' || profile.role === 'super_admin') return '/admin';
  return '/kayit?role=company&neden=ilan-ver';
}
