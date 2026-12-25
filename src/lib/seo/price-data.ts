/** Fiyat sayfasının verisi: yayındaki ilanlardan süzülür. */
import { pricePoints, priceStats, type PricedListing } from '@/lib/seo/prices';
import type { PricePage } from '@/lib/seo/price-pages';
import { SEO_TOPICS, topicMatches } from '@/lib/seo/topics';

type Row = PricedListing & {
  title?: string | null;
  category?: { slug: string | null } | null;
  updated_at?: string | null;
  created_at?: string | null;
};

export function getPriceData<T extends Row>(page: PricePage, listings: T[]) {
  const topic = page.topic ? SEO_TOPICS.find((t) => t.slug === page.topic) : undefined;
  const inPage = listings.filter(
    (l) =>
      page.categories.includes(l.category?.slug || '') &&
      (!page.listingType || l.listing_type === page.listingType) &&
      (!topic || topicMatches(topic, l)),
  );
  const priced = inPage.filter((l) => pricePoints(l).length > 0);
  return {
    listings: inPage,
    priced,
    stats: priceStats(priced),
    updatedAt: priced.map((l) => l.updated_at || l.created_at || '').sort().at(-1) || null,
  };
}
