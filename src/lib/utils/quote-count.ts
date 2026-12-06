/**
 * Firmanın henüz teklif vermediği (yanıt bekleyen) talep sayısı.
 * Talepler sayfasındaki "Bekleyen" süzgeciyle aynı kural.
 */
export function countUnansweredRequests(
  requests: ReadonlyArray<{ quotes?: readonly unknown[] | null }> | null | undefined
): number {
  if (!requests) return 0;
  return requests.filter((r) => !r.quotes || r.quotes.length === 0).length;
}
