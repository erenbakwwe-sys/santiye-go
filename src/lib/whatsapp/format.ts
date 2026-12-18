/** Yönetici ekranları için: 905321234567 -> +90 532 123 45 67 */
export function formatPhone(waId: string): string {
  const d = String(waId || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('90')) return `+90 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}`;
  return `+${d}`;
}

export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' });
}
