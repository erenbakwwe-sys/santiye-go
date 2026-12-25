/**
 * Sitenin kanonik adresi. Vercel'de NEXT_PUBLIC_SITE_URL ortam değişkeniyle
 * (ör. https://santiyego.com) ayarlanır; tanımlı değilse varsayılan kullanılır.
 * Arama motorlarına giden tüm mutlak adresler (canonical, sitemap, JSON-LD, OG) buradan üretilir.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://santiyego.com').replace(/\/$/, '');

export function absoluteUrl(path = '/'): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export const SITE_NAME = 'ŞantiyeGO';
/** İnsanların markayı arama kutusuna yazdığı diğer biçimler (Google: alternateName). */
export const SITE_ALTERNATE_NAMES = ['Şantiye GO', 'Santiyego', 'Santiye GO', 'santiyego.com'];
export const SITE_TITLE = 'ŞantiyeGO (Şantiye GO) – İş Makinesi, Malzeme, Nakliye';
export const SITE_DESCRIPTION =
  'İş makinesi kiralama, yapı malzemesi ve nakliye için Türkiye genelindeki firmaları şantiyelerle buluşturan pazaryeri. İlanları inceleyin ya da tek taleple birden fazla firmadan ücretsiz teklif alın.';
