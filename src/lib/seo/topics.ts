/**
 * Kategori ağacında ayrı yeri olmayan ama insanların ayrı aradığı konular
 * (/istanbul/sepetli-vinc, /izmir/manitou, /samsun/hafriyat). İlanlar yine gerçek kategorilerden gelir.
 */
import { findCategoryBySlug } from '@/lib/seo/slug';

export interface SeoTopic {
  slug: string;
  name: string;
  /** İlanların alındığı gerçek kategoriler; ilki "üst sayfa" kabul edilir. */
  categories: string[];
  /** Verilirse ilan başlığı/modeli bu kalıba uymalı. */
  match?: RegExp;
}

export const SEO_TOPICS: SeoTopic[] = [
  { slug: 'sepetli-vinc', name: 'Sepetli Vinç', categories: ['vinc', 'yuk-kaldirma-sistemleri'], match: /sepetli/ },
  {
    slug: 'manitou',
    name: 'Manitou (Telehandler)',
    categories: ['forklift', 'telehandler'],
    match: /manitou|telehandler|teleskopik (forklift|yükleyici)/,
  },
  { slug: 'hafriyat', name: 'Hafriyat', categories: ['hafriyat-hizmetleri', 'hafriyat-nakliyesi'] },
];

type TopicListing = {
  title?: string | null;
  category_slug?: string | null;
  category?: { slug: string | null } | null;
  technical_specs?: unknown;
};

export function topicMatches(topic: SeoTopic, l: TopicListing): boolean {
  const cat = l.category?.slug || l.category_slug || '';
  if (!topic.categories.includes(cat)) return false;
  if (!topic.match) return true;
  const specs = (l.technical_specs || {}) as Record<string, unknown>;
  return topic.match.test([l.title, specs.brand_model, specs.vehicle_type].filter(Boolean).join(' ').toLocaleLowerCase('tr'));
}

export interface LandingSubject {
  slug: string;
  name: string;
  /** Konu ise tanımı, kategori ise undefined */
  topic?: SeoTopic;
}

/** Adresteki son parça: kategori ya da konu; tanınmıyorsa undefined (404). */
export function findLandingSubject(slug: string): LandingSubject | undefined {
  const topic = SEO_TOPICS.find((t) => t.slug === slug);
  if (topic) return { slug, name: topic.name, topic };
  const category = findCategoryBySlug(slug);
  return category ? { slug: category.slug, name: category.name } : undefined;
}
