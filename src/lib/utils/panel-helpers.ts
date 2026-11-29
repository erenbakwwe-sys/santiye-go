/** 'YYYY-MM-DD' günü, verilen anın yerel gününden önce mi? Geçersiz girdi false. */
export function isPastDate(dateStr: string, today: Date): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m || Number.isNaN(today.getTime())) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return false;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return date.getTime() < start.getTime();
}

/** Yenilenme satırı yalnız ücretli planda gösterilir (ücretsiz planın bitiş tarihi anlamsız). */
export function showRenewal(
  plan: { id?: string; price_monthly_cents?: number | null } | null | undefined
): boolean {
  if (!plan) return false;
  if (plan.id === 'free') return false;
  if (plan.price_monthly_cents === 0) return false;
  return true;
}
