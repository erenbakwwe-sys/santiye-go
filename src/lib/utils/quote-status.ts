export type QuoteStatusView = { label: string; tone: 'good' | 'bad' | 'wait' };

/** Firmanın verdiği teklifin durumunu yazı ve renk tonuna çevirir. */
export function quoteStatusView(status: string | null | undefined): QuoteStatusView {
  if (status === 'accepted') return { label: 'Kabul edildi', tone: 'good' };
  if (status === 'rejected') return { label: 'Alıcı kabul etmedi', tone: 'bad' };
  return { label: 'Alıcı değerlendiriyor', tone: 'wait' };
}
