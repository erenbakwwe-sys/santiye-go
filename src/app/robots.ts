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
          '/admin',
          '/firma-paneli',
          '/alici-paneli',
          '/operator-paneli',
          '/odeme/',
          '/mesajlar',
          '/favorilerim',
          '/hesabim',
          '/bildirimler',
          '/teslimat-onay',
          '/dogrula/',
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
