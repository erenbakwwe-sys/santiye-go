/**
 * Oturum koruma kararları (saf fonksiyonlar; tarayıcı/ağ erişimi yok).
 */

export interface CachedProfileCheck {
  /** Supabase gerçek bir projeye bağlı mı */
  supabaseConfigured: boolean;
  /** Supabase istemcisindeki geçerli oturumun kullanıcı id'si (oturum yoksa boş) */
  sessionUserId: string | null | undefined;
  /** localStorage'daki önbellek kaydının id'si */
  cachedProfileId: string | null | undefined;
}

/**
 * localStorage'daki profil kaydı profil olarak kullanılabilir mi?
 * - Supabase yapılandırılmamışsa (yerel demo modu): evet.
 * - Yapılandırılmışsa: yalnız geçerli bir oturum varken ve kayıt o oturumun
 *   kullanıcısına aitken (önbellek olarak). Aksi halde hayır.
 */
export function canUseCachedProfile({
  supabaseConfigured,
  sessionUserId,
  cachedProfileId,
}: CachedProfileCheck): boolean {
  if (!supabaseConfigured) return true;
  if (!sessionUserId || !cachedProfileId) return false;
  return sessionUserId === cachedProfileId;
}

export interface AdminDecisionInput {
  /** supabase.rpc('is_admin') dönüşündeki data (yalnız boolean true geçerli sayılır) */
  rpcResult: unknown;
  /** RPC hata döndürdü ya da istisna fırlattı mı */
  rpcFailed: boolean;
  /** Veritabanından (profiles.role) okunan rol; okunamadıysa boş */
  profileRole: string | null | undefined;
}

/**
 * Yönetici kararı — src/lib/supabase/middleware.ts ile aynı kural:
 * yetkili = (RPC hatasız ve sonucu tam olarak true) VEYA (profiles.role 'admin' | 'super_admin').
 * Rol karşılaştırması birebirdir (büyük/küçük harf duyarlı), middleware'deki gibi.
 * İkisi de sağlanmazsa yetki yok (fail-closed).
 */
export function isAdminAllowed({ rpcResult, rpcFailed, profileRole }: AdminDecisionInput): boolean {
  if (!rpcFailed && rpcResult === true) return true;
  return profileRole === 'admin' || profileRole === 'super_admin';
}
