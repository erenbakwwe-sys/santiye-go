/**
 * Herkese açık firma profilleri (/firma/...). Yalnız public_companies görünümü okunur:
 * telefon, vergi numarası, adres gibi özel bilgiler bu görünümde yoktur.
 */
import { createClient } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '@/lib/config/runtime';
import { slugifyTR } from '@/lib/seo/slug';

export interface PublicCompany {
  id: string;
  name: string;
  logo_url: string | null;
  city_id: number | null;
  district_id: number | null;
  is_verified: boolean;
  is_platform: boolean;
  created_at: string;
  slug?: string | null;
  public_description?: string | null;
}

function db() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!,
    { auth: { persistSession: false } },
  );
}

/** Kalıcı adres veritabanındaki slug'dır; henüz yoksa ad + kimliğin ilk 8 hanesi kullanılır. */
export function companyPath(c: Pick<PublicCompany, 'id' | 'name' | 'slug'>): string {
  return `/firma/${c.slug || `${slugifyTR(c.name) || 'firma'}-${c.id.slice(0, 8)}`}`;
}

export async function getPublicCompanies(ids: string[]): Promise<PublicCompany[]> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!isSupabaseConfigured() || unique.length === 0) return [];
  const out: PublicCompany[] = [];
  for (let i = 0; i < unique.length; i += 200) {
    const { data, error } = await db().from('public_companies').select('*').in('id', unique.slice(i, i + 200));
    if (error) {
      console.error('Firma bilgisi okunamadı:', error.message);
      break;
    }
    out.push(...((data || []) as PublicCompany[]));
  }
  return out;
}

export async function getPublicCompanyBySlug(slug: string, activeCompanyIds: () => Promise<string[]>): Promise<PublicCompany | null> {
  if (!isSupabaseConfigured() || !/^[a-z0-9-]{1,90}$/.test(slug)) return null;
  const { data, error } = await db().from('public_companies').select('*').eq('slug', slug).maybeSingle();
  if (!error && data) return data as PublicCompany;
  // slug sütunu henüz yoksa: ilanı olan firmalar arasında ad + kimlik ile bul
  const idPart = slug.match(/-([0-9a-f]{8})$/)?.[1];
  if (!idPart) return null;
  const ids = (await activeCompanyIds()).filter((id) => id.startsWith(idPart));
  return (await getPublicCompanies(ids))[0] ?? null;
}

/** Google'da listelenen profil: doğrulanmış firma + en az bir yayındaki ilan. Boş/doğrulanmamış profil listelenmez. */
export const isIndexableCompany = (c: Pick<PublicCompany, 'is_verified'>, activeListings: number) =>
  c.is_verified === true && activeListings > 0;
