import { createClient } from '@/lib/supabase/client';
import { DEMO_LISTINGS } from '@/lib/mock-data';
import { countsTowardQuota, QUOTA_COUNTED_STATUSES } from '@/lib/listing-quota';

/**
 * Firmanın kotaya sayılan (yayında / onay bekleyen) ilan sayısı.
 * Supabase bağlı değilse (yerel demo) demo ilanlardan sayılır.
 * Sayım başarısız olursa null döner: arayüz engellemez, son söz veritabanı kuralındadır.
 */
export async function countCompanyQuotaListings(companyId: string): Promise<number | null> {
  const isSupabaseConfigured =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL.includes('placeholder');

  if (!isSupabaseConfigured) {
    return DEMO_LISTINGS.filter((l) => l.company_id === companyId && countsTowardQuota(l.status)).length;
  }

  try {
    const supabase = createClient();
    const { count, error } = await supabase
      .from('listings')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', companyId)
      .in('status', QUOTA_COUNTED_STATUSES);
    if (error) return null;
    return count ?? 0;
  } catch {
    return null;
  }
}
