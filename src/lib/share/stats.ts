export interface ShareStatsNumbers {
  image_downloads: number;
  share_clicks: number;
  copies: number;
  visits: number;
  unique_visitors: number;
  qr_visitors: number;
  instagram_visits: number;
  whatsapp_visits: number;
  other_visits: number;
  share_quotes: number;
  share_bookings: number;
  total_quotes: number;
  total_bookings: number;
}

export interface ShareStatsRow extends ShareStatsNumbers {
  listing_id: string;
  title: string;
  slug: string;
  status: string;
  company_name: string;
  code: string | null;
}

/** Paylaşımdan gelen talep / tekil ziyaretçi (yüzde). Ziyaretçi yoksa oran yoktur (null). */
export function conversionRate(
  r: Pick<ShareStatsNumbers, 'share_quotes' | 'share_bookings' | 'unique_visitors' | 'visits'>
): number | null {
  const people = r.unique_visitors || r.visits;
  if (people <= 0) return null;
  return Math.min(100, ((r.share_quotes + r.share_bookings) / people) * 100);
}

export function sumStats(rows: ShareStatsNumbers[]): ShareStatsNumbers {
  const keys: (keyof ShareStatsNumbers)[] = [
    'image_downloads', 'share_clicks', 'copies', 'visits', 'unique_visitors', 'qr_visitors', 'instagram_visits',
    'whatsapp_visits', 'other_visits', 'share_quotes', 'share_bookings', 'total_quotes', 'total_bookings',
  ];
  return Object.fromEntries(keys.map((k) => [k, rows.reduce((a, r) => a + Number(r[k] || 0), 0)])) as unknown as ShareStatsNumbers;
}
