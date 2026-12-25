/**
 * ŞantiyeGO – SCHEMA.ORG (JSON-LD) YAPILANDIRILMIŞ VERİ ÜRETİCİSİ
 * Google zengin sonuçları (Rich Snippets) için doğrulanmış şema çıktıları üretir.
 * KURAL: Uydurma puan/yorum veya sahte fiyat kesinlikle yazılmaz.
 */

import { Company, Listing } from '@/types/database';
import { comparablePrices, unitRatePrice } from '@/lib/utils/listing-price';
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

/**
 * Fiyatı da puanı da olmayan ilanda null döner: Google, Product için bunlardan en az birini şart koşar.
 * Fiyat, sayfada görünenle aynıdır (satılıkta satış, kiralıkta kira fiyatı).
 */
export function getListingProductSchema(listing: Listing): Record<string, any> | null {
  const shown = comparablePrices(listing);
  const price = unitRatePrice(listing)?.amount ?? shown.sale ?? shown.daily ?? shown.monthly ?? shown.weekly;
  const companyName = (listing.company?.name || listing.company_name || '').trim();
  const isAvailable = listing.status === 'active';

  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: listing.title,
    description: listing.description || listing.title,
    image: (listing.images || []).filter((u) => /^https?:\/\//.test(u)).length
      ? (listing.images || []).filter((u) => /^https?:\/\//.test(u))
      : [absoluteUrl('/og-image.png')],
    category: listing.category?.name || listing.category_name || undefined,
  };

  if (price && price > 0) {
    schema.offers = {
      '@type': 'Offer',
      price: price,
      priceCurrency: 'TRY',
      availability: isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: absoluteUrl(`/ilan/${listing.slug || listing.id}`),
      ...(companyName ? { seller: { '@type': 'Organization', name: companyName } } : {}),
    };
  }

  // SADECE ve SADECE veritabanında gerçek doğrulanmış yorum ve puan varsa ekle
  if (listing.rating_avg && listing.review_count && listing.review_count > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: listing.rating_avg.toFixed(1),
      reviewCount: listing.review_count,
      bestRating: '5',
      worstRating: '1',
    };
  }

  return schema.offers || schema.aggregateRating ? schema : null;
}

export function getLocalBusinessSchema(company: Company) {
  const schema: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: company.name,
    telephone: company.phone,
    image: company.logo_url || absoluteUrl('/brand/logo-full.png'),
    address: {
      '@type': 'PostalAddress',
      addressCountry: 'TR',
      addressLocality: 'Türkiye',
      streetAddress: company.address || undefined,
    },
  };

  if (company.rating_avg && company.review_count && company.review_count > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: company.rating_avg.toFixed(1),
      reviewCount: company.review_count,
      bestRating: '5',
      worstRating: '1',
    };
  }

  return schema;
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
