/** Türkçe sayı okuma/yazma: "1.250,5" → 1250.5 ; "12.5" → 12.5 ; "1.250" → 1250 */
export function parseTr(input: string): number | null {
  const t = input.replace(/\s/g, '');
  if (!/^\d[\d.]*(,\d*)?$/.test(t)) return null;
  let normalized: string;
  if (t.includes(',')) {
    const [whole, frac] = t.split(',');
    if (whole.includes('.') && !/^\d{1,3}(\.\d{3})+$/.test(whole)) return null;
    normalized = `${whole.replace(/\./g, '')}.${frac || '0'}`;
  } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(t)) {
    normalized = t.replace(/\./g, '');
  } else {
    if ((t.match(/\./g) || []).length > 1) return null;
    normalized = t;
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

export const formatTr = (n: number, digits = 2) => n.toLocaleString('tr-TR', { maximumFractionDigits: digits });
