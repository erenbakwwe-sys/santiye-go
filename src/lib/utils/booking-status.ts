const LABELS: Record<string, string> = {
  pending: 'Onay bekliyor',
  approved: 'Onaylandı',
  confirmed: 'Onaylandı',
  completed: 'Tamamlandı',
  cancelled: 'İptal edildi',
  rejected: 'Reddedildi',
  expired: 'Süresi doldu',
};

/** Rezervasyon durum kodunu firmaya gösterilecek Türkçe yazıya çevirir. */
export function bookingStatusLabel(status: string | null | undefined): string {
  return (status && LABELS[status]) || 'Durum bilinmiyor';
}
