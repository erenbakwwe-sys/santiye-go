/** "İlanınız yayında!" ekranı her ilan için bir kez kendiliğinden açılır. */
const KEY = 'sg_share_prompted';
const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function prompted(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function markSharePrompted(id: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...prompted().filter((x) => x !== id)].slice(0, 50)));
  } catch {}
}

/**
 * Açılacak ilan: bildirimden gelindiyse (?paylas=ID) o ilan, yoksa son bir haftada onaylanıp
 * henüz gösterilmemiş en yeni ilan. Yalnız yayındaki ve bu firmaya ait listedeki ilanlar.
 */
export function pickListingToCelebrate(
  listings: { id: string; status: string; is_demo?: boolean; approved_at?: string | null }[],
  search: string,
  now = Date.now(),
  seen: string[] = prompted()
): string | null {
  const live = listings.filter((l) => l.status === 'active' && !l.is_demo);
  const asked = new URLSearchParams(search).get('paylas');
  if (asked) return live.find((l) => l.id === asked)?.id ?? null;
  const fresh = live
    .filter((l) => l.approved_at && now - Date.parse(l.approved_at) < WINDOW_MS && !seen.includes(l.id))
    .sort((a, b) => Date.parse(b.approved_at!) - Date.parse(a.approved_at!));
  return fresh[0]?.id ?? null;
}
