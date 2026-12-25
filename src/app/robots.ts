import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo/site';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_URL;

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          // Özel sayfalar burada BİLEREK yok: giriş ister ve X-Robots-Tag: noindex gönderirler. Buradan
          // engellenseler Google noindex'i okuyamaz ve eskiden dizine giren adresi silemez.
          '/api/',
          '/*?*min_price=*',
          '/*?*max_price=*',
          '/*?*lat=*',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
