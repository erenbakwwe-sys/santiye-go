import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/config/runtime';
import type { ListingAllowance } from '@/lib/listing-quota';

/** Oturumdaki firmanın ilan hakkı. Alınamazsa null: arayüz engellemez, son söz veritabanındadır. */
export async function getMyListingAllowance(): Promise<ListingAllowance | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { data, error } = await createClient().rpc('get_my_listing_allowance');
    return error ? null : (data as ListingAllowance | null);
  } catch {
    return null;
  }
}
