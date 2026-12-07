/**
 * İlk ziyaret tanıtımı kendiliğinden açılsın mı?
 * Mobilde açılmaz: telefonda ekranın yarısını kaplayıp arama kutusunu örtüyordu.
 * Telefondaki kullanıcı tanıtımı her zaman "Yardım" düğmesinden açabilir.
 */
export function shouldAutoOpenIntro({
  pathname,
  seen,
  isMobile,
}: {
  pathname: string | null;
  seen: boolean;
  isMobile: boolean;
}): boolean {
  if (pathname !== '/') return false;
  if (seen) return false;
  if (isMobile) return false;
  return true;
}

/** Tailwind'in sm kırılımı (640 px) altı mobil sayılır. */
export const INTRO_MOBILE_QUERY = '(max-width: 639px)';
