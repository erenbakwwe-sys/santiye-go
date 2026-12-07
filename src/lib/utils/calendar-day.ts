// Onaylanan rezervasyon, takvim gününe "Rezervasyon #..." notuyla işlenir (veritabanı tetikleyicisi).
// Firma bu günü elle değiştirirse rezervasyonun kaydı takvimden silinir; o yüzden kilitli tutulur.
type DayEntry = { status: string; stock_booked: number; notes?: string | null };

export function isReservationDay(entry: DayEntry | null | undefined): boolean {
  if (!entry) return false;
  if (entry.status !== 'booked') return false;
  if (!(entry.stock_booked > 0)) return false;
  return (entry.notes ?? '').startsWith('Rezervasyon #');
}
