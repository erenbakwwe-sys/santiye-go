import type { SupabaseClient } from '@supabase/supabase-js';

export type PublicCompany = { id: string; name: string; logo_url: string | null; is_platform: boolean };

/**
 * Firmaların herkese açık bilgileri (telefon ve vergi bilgisi yok). companies tablosu yalnızca
 * sahibine ve yöneticiye açık olduğundan alıcı ekranları firma adını buradan okur.
 */
export async function getPublicCompanies(
  supabase: Pick<SupabaseClient, 'from'>,
  ids: Array<string | null | undefined>
): Promise<Map<string, PublicCompany>> {
  const unique = Array.from(new Set(ids.filter((id): id is string => Boolean(id))));
  if (unique.length === 0) return new Map();
  const { data } = await supabase.from('public_companies').select('id, name, logo_url, is_platform').in('id', unique);
  return new Map(((data || []) as PublicCompany[]).map((c) => [c.id, c]));
}
