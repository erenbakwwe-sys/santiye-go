import { createClient } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/lib/config/runtime';

/**
 * Operatör havuzu ve artan malzeme pazarı boşken arama motorunda listelenmez; ilk kayıtla kendiliğinden açılır.
 * Sayı okunamazsa true döner: geçici bir hata sayfayı dizinden düşürmesin.
 */
export async function isDirectoryFilled(view: 'operator_directory' | 'circular_market'): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;
  try {
    const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
      { auth: { persistSession: false } },
    );
    const { data, error } = await db.from(view).select('id').limit(1);
    return !!error || !data || data.length > 0;
  } catch {
    return true;
  }
}
