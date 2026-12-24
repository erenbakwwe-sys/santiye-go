// Fiyat kutuları: Türkçe yazımda nokta binlik, virgül kuruş ayracıdır ("22.000" = yirmi iki bin).
// Tarayıcının sayı kutusu "22.000" yazısını 22 sayıyordu.

/** Kullanıcının yazdığını kutuda gösterilecek hâle getirir: "22000" → "22.000", "5300,5" → "5.300,5" */
export function formatPriceText(typed: string): string {
  // Yapıştırılan "22000.50" / "22,000.50" biçimi: sondaki nokta kuruş ayracıdır.
  const pasted = typed.trim().match(/^(\d{4,}|\d{1,3}(?:,\d{3})+)\.(\d{1,2})$/);
  const text = pasted ? `${pasted[1].replace(/,/g, '')},${pasted[2]}` : typed;

  const [whole, ...rest] = text.replace(/[^\d,]/g, '').split(',');
  const digits = whole.replace(/^0+(?=\d)/, '');
  const grouped = (digits || (rest.length ? '0' : '')).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return rest.length ? `${grouped},${rest.join('').slice(0, 2)}` : grouped;
}

/** Kutudaki yazıyı Number() ile okunabilen düz sayıya çevirir: "22.000,50" → "22000.50" */
export function priceTextToValue(text: string): string {
  return text.replace(/\./g, '').replace(',', '.').replace(/\.$/, '');
}

/** Kayıtlı sayıyı kutu yazısına çevirir: "22000.00" → "22.000" */
export function valueToPriceText(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return formatPriceText(String(Math.round(n * 100) / 100).replace('.', ','));
}
