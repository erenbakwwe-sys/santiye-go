/** Metinlerde kullanılan küçük Türkçe yardımcılar. */

/** "İstanbul" → "İstanbul'da", "Tokat" → "Tokat'ta" */
export function locative(name: string): string {
  const lower = name.trim().toLocaleLowerCase('tr').replace(/â/g, 'a').replace(/î/g, 'i');
  const vowels = lower.match(/[aıoueiöü]/g);
  const last = vowels ? vowels[vowels.length - 1] : 'e';
  const vowel = 'aıou'.includes(last) ? 'a' : 'e';
  const consonant = /[fstkçşhp]$/.test(lower) ? 't' : 'd';
  return `${name.trim()}'${consonant}${vowel}`;
}

export const formatTL = (n: number) => `${n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} TL`;

/** Kelime ortasından kesmeden kısaltır. */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:–|-]+$/, '')}…`;
}
