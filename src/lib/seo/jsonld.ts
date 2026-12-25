/**
 * ŞantiyeGO – SCHEMA.ORG (JSON-LD) YAPILANDIRILMIŞ VERİ ÜRETİCİSİ
 * Google zengin sonuçları (Rich Snippets) için doğrulanmış şema çıktıları üretir.
 * KURAL: Uydurma puan/yorum veya sahte fiyat kesinlikle yazılmaz.
 */

import { Listing } from '@/types/database';
import { pricePoints, type PricedListing } from '@/lib/seo/prices';
import { SITE_URL, SITE_NAME, SITE_ALTERNATE_NAMES, SITE_DESCRIPTION, absoluteUrl } from '@/lib/seo/site';

export function getOrganizationSchema() {
  const phone = process.env.NEXT_PUBLIC_SUPPORT_PHONE?.trim();
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  // Sosyal medya hesapları yalnızca gerçekten varsa (virgülle ayrılmış adresler) eklenir.
  const sameAs = (process.env.NEXT_PUBLIC_SOCIAL_LINKS || '')
    .split(',')
    .map((u) => u.trim())
    .filter((u) => /^https:\/\//.test(u));
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    url: SITE_URL,
    logo: absoluteUrl('/brand/logo-full.png'),
    description: SITE_DESCRIPTION,
  };
  if (phone || email) {
    schema.contactPoint = {
      '@type': 'ContactPoint',
      ...(phone ? { telephone: phone } : {}),
      ...(email ? { email } : {}),
      contactType: 'customer service',
      areaServed: 'TR',
      availableLanguage: 'Turkish',
    };
  }
  if (sameAs.length) schema.sameAs = sameAs;
  return schema;
}

/** Site içi arama kutusu (Google "Sitelinks searchbox") için WebSite şeması. */
export function getWebsiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    url: SITE_URL,
    inLanguage: 'tr-TR',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/ilanlar?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function getBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

const imagesOf = (listing: Listing) => (listing.images || []).filter((u) => /^https?:\/\//.test(u));
const companyNameOf = (listing: Listing) => (listing.company?.name || listing.company_name || '').trim();

/** Gerçek yorum varsa puan alanı; yoksa hiçbir şey. */
function realRating(ratingAvg?: number | null, reviewCount?: number | null) {
  if (!ratingAvg || !reviewCount || reviewCount <= 0) return {};
  return {
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: ratingAvg.toFixed(1),
      reviewCount,
      bestRating: '5',
      worstRating: '1',
    },
  };
}

/** schema.org / UN-CEFACT birim kodları; bilinmeyen birimde yalnız metin yazılır. */
const UNIT_CODES: Record<string, string> = {
  saat: 'HUR', gün: 'DAY', hafta: 'WEE', ay: 'MON', ton: 'TNE', kg: 'KGM', 'm²': 'MTK', 'm³': 'MTQ', m: 'MTR', adet: 'C62',
};

/**
 * Yalnız SATILIK ilanlar için Product. Fiyatı da puanı da olmayan ilanda null döner: Google, Product için
 * bunlardan en az birini şart koşar. Kiralık makine "satılık ürün" gibi işaretlenmez (→ getListingServiceSchema).
 * Kargo, iade, GTIN, stok adedi gibi elimizde olmayan bilgiler bilerek yazılmaz.
 */
export function getListingProductSchema(listing: Listing): Record<string, any> | null {
  if (listing.listing_type && listing.listing_type !== 'sale') return null;
  const point = pricePoints(listing as unknown as PricedListing)[0];
  const companyName = companyNameOf(listing);
  const images = imagesOf(listing);
  const specs = (listing.technical_specs || {}) as Record<string, unknown>;
  const brand = typeof specs.brand === 'string' ? specs.brand.trim() : '';

  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: listing.description || listing.title,
    image: images.length ? images : [absoluteUrl('/og-image.png')],
    category: listing.category?.name || listing.category_name || undefined,
    ...(brand ? { brand: { '@type': 'Brand', name: brand } } : {}),
    ...realRating(listing.rating_avg, listing.review_count),
  };

  if (point) {
    schema.offers = {
      '@type': 'Offer',
      price: point.amount,
      priceCurrency: 'TRY',
      availability: listing.status === 'active' ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: absoluteUrl(`/ilan/${listing.slug || listing.id}`),
      ...(companyName ? { seller: { '@type': 'Organization', name: companyName } } : {}),
    };
  }
  return schema.offers || schema.aggregateRating ? schema : null;
}

/** Kiralama ve hizmet ilanları: Service. Fiyat yalnız sayfada görünüyorsa ve kendi birimiyle yazılır. */
export function getListingServiceSchema(listing: Listing): Record<string, any> | null {
  if (listing.listing_type !== 'rental' && listing.listing_type !== 'service') return null;
  const companyName = companyNameOf(listing);
  const images = imagesOf(listing);
  const url = absoluteUrl(`/ilan/${listing.slug || listing.id}`);
  const area = [listing.district_name, listing.city_name].filter(Boolean).join(', ');
  const offers = pricePoints(listing as unknown as PricedListing).map((p) => ({
    '@type': 'Offer',
    url,
    price: p.amount,
    priceCurrency: 'TRY',
    ...(listing.listing_type === 'rental' ? { businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut' } : {}),
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      price: p.amount,
      priceCurrency: 'TRY',
      unitText: p.unit,
      ...(UNIT_CODES[p.unit] ? { unitCode: UNIT_CODES[p.unit] } : {}),
    },
  }));
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: listing.title,
    description: listing.description || listing.title,
    serviceType: listing.category?.name || listing.category_name || undefined,
    url,
    ...(images.length ? { image: images } : {}),
    ...(area ? { areaServed: { '@type': 'AdministrativeArea', name: area } } : {}),
    ...(companyName ? { provider: { '@type': 'Organization', name: companyName } } : {}),
    ...(offers.length ? { offers: offers.length === 1 ? offers[0] : offers } : {}),
  };
}

/** Kategori, lokasyon ve fiyat sayfaları: sayfada görünen ilanların listesi. */
export function getCollectionSchema(page: {
  name: string;
  description: string;
  url: string;
  items: { name: string; url: string }[];
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: page.name,
    description: page.description,
    url: absoluteUrl(page.url),
    inLanguage: 'tr-TR',
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE_URL },
    ...(page.items.length
      ? {
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: page.items.length,
            itemListElement: page.items.map((item, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: item.name,
              url: absoluteUrl(item.url),
            })),
          },
        }
      : {}),
  };
}

export function getArticleSchema(a: { title: string; description: string; url: string; date: string; modified?: string }) {
  const org = { '@type': 'Organization', name: SITE_NAME, url: SITE_URL };
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title,
    description: a.description,
    image: [absoluteUrl('/og-image.png')],
    datePublished: a.date,
    dateModified: a.modified || a.date,
    inLanguage: 'tr-TR',
    mainEntityOfPage: absoluteUrl(a.url),
    // Yazar uydurma bir uzman değil, içeriği yayımlayan kurumdur.
    author: org,
    publisher: { ...org, logo: { '@type': 'ImageObject', url: absoluteUrl('/brand/logo-full.png') } },
  };
}

export function getCalculatorSchema(c: { name: string; description: string; url: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: c.name,
    description: c.description,
    url: absoluteUrl(c.url),
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Web',
    browserRequirements: 'JavaScript',
    inLanguage: 'tr-TR',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'TRY' },
    provider: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
  };
}

/**
 * Firma profili. Açık adresi/telefonu yayımlamadığımız için LocalBusiness (adres ister) değil Organization;
 * ŞantiyeGO'nun kendi hesabında da aynıdır.
 */
export function getCompanySchema(c: {
  name: string;
  url: string;
  description?: string | null;
  logo?: string | null;
  city?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: c.name,
    url: absoluteUrl(c.url),
    ...(c.description ? { description: c.description } : {}),
    ...(c.logo ? { logo: c.logo } : {}),
    ...(c.city ? { areaServed: { '@type': 'AdministrativeArea', name: c.city } } : {}),
    ...realRating(c.rating, c.reviewCount),
  };
}

/**
 * <script type="application/ld+json"> içine güvenle gömülecek JSON.
 * "<" karakteri kaçışlanır; böylece veride "</script>" geçse bile betik kapanamaz (XSS koruması).
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
