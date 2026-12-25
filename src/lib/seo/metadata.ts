import type { Metadata } from 'next';
import { SITE_NAME } from '@/lib/seo/site';
import { clip } from '@/lib/seo/turkish';

/** Google başlığı ~60 karakterde keser; uzun başlıkta " | ŞantiyeGO" eki atılır. */
export function seoTitle(title: string): Metadata['title'] {
  return title.length > 48 ? { absolute: title } : title;
}

interface PageSeo {
  title: string;
  description: string;
  /** Kanonik adres (site içi yol) */
  path: string;
  /** false: sayfa açılır ama arama motorunda listelenmez */
  index?: boolean;
  image?: string;
  type?: 'website' | 'article';
  publishedTime?: string;
  modifiedTime?: string;
}

/** Herkese açık tüm sayfaların ortak SEO etiketi üreticisi: başlık, açıklama, kanonik, robots, OG, Twitter. */
export function pageMetadata({
  title,
  description,
  path,
  index = true,
  image,
  type = 'website',
  publishedTime,
  modifiedTime,
}: PageSeo): Metadata {
  const desc = clip(description, 160);
  const images = [{ url: image || '/og-image.png', alt: title }];
  return {
    title: seoTitle(title),
    description: desc,
    alternates: { canonical: path },
    ...(index ? {} : { robots: { index: false, follow: true } }),
    openGraph: {
      type,
      locale: 'tr_TR',
      siteName: SITE_NAME,
      url: path,
      title,
      description: desc,
      images,
      ...(type === 'article' ? { publishedTime, modifiedTime: modifiedTime || publishedTime } : {}),
    } as Metadata['openGraph'],
    twitter: { card: 'summary_large_image', title, description: desc, images: images.map((i) => i.url) },
  };
}
