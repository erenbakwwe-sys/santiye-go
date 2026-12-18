/**
 * WhatsApp botu – metin yardımcıları (Türkçe normalizasyon, sayı okuma, niyet anahtar kelimeleri).
 */
import { normalizeTurkish } from '../turkish';

export function norm(text: string): string {
  return normalizeTurkish(text || '')
    .replace(/[^a-z0-9.,/\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasWord(normalized: string, words: string[]): boolean {
  const padded = ` ${normalized} `;
  return words.some((w) => padded.includes(` ${w} `) || padded.includes(` ${w}.`) || padded.includes(` ${w},`));
}

function hasPrefix(normalized: string, prefixes: string[]): boolean {
  return normalized.split(' ').some((tok) => prefixes.some((p) => tok.startsWith(p)));
}

/** Kullanıcı insanla görüşmek / şikayet etmek istiyor mu? ("operatör" iş makinesi bağlamında anlam taşıdığı için yok.) */
export function wantsHuman(text: string): boolean {
  const n = norm(text);
  if (!n) return false;
  if (hasPrefix(n, ['yetkili', 'sikayet', 'temsilci'])) return true;
  return (
    hasWord(n, ['insan', 'insanla', 'canli destek', 'musteri hizmetleri', 'gercek kisi', 'biriyle']) ||
    n.includes('canli destek') ||
    n.includes('musteri hizmet') ||
    n.includes('gercek bir kisi') ||
    n.includes('beni arayin') ||
    n.includes('beni arasin')
  );
}

export function isCancel(text: string): boolean {
  const n = norm(text);
  return n === 'iptal' || hasWord(n, ['iptal', 'vazgectim', 'vazgec', 'istemiyorum']) || n.includes('iptal et');
}

export function isDone(text: string): boolean {
  const n = norm(text);
  return ['tamam', 'tamamdir', 'bitti', 'bu kadar', 'tamam bitti', 'ok', 'okey', 'yeter', 'hepsi bu'].includes(n) ||
    n.startsWith('tamam') || n.startsWith('bitti');
}

export function isSkip(text: string): boolean {
  const n = norm(text);
  return ['gec', 'atla', 'bilmiyorum', 'yok', 'bilmiyom', 'emin degilim', 'pas', '-', 'hayir yok'].includes(n) ||
    n.startsWith('gec ') || n.startsWith('bilmiyorum');
}

export function isYes(text: string): boolean {
  const n = norm(text);
  return ['evet', 'e', 'olur', 'tamam', 'dogru', 'onayliyorum', 'gonder', 'evet gonder', 'aynen', 'uygun', 'he', 'tabi', 'tabii'].includes(n) ||
    n.startsWith('evet');
}

export function isNo(text: string): boolean {
  const n = norm(text);
  return ['hayir', 'yok', 'degil', 'olmaz', 'yanlis'].includes(n) || n.startsWith('hayir');
}

export function isGreeting(text: string): boolean {
  const n = norm(text);
  return /^(merhaba|merhabalar|selam|selamlar|slm|mrb|iyi gunler|gunaydin|iyi aksamlar|sa|selamun aleykum|selamin aleykum|hey|hello|hi)\b/.test(n) &&
    n.split(' ').length <= 4;
}

/** Kaba/küfürlü ifade (kısa, bilinçli olarak tutucu liste; yanlış alarm yerine kaçırmayı tercih eder). */
const ABUSIVE = ['amk', 'aq', 'sik', 'siktir', 'orospu', 'pic', 'yarrak', 'amina', 'gotveren', 'serefsiz', 'pezevenk', 'kahpe', 'ibne', 'salak', 'gerizekali'];
export function isAbusive(text: string): boolean {
  const n = norm(text);
  if (!n) return false;
  const toks = n.split(' ');
  return toks.some((t) => ABUSIVE.includes(t) || t.startsWith('siktir') || t.startsWith('amina') || t.startsWith('orospu'));
}

/** Ücret/komisyon/üyelik gibi botun bilmediği bir soru mu? */
export function isStaffQuestion(text: string): boolean {
  const n = norm(text);
  return (
    hasPrefix(n, ['komisyon', 'ucret', 'uyelik', 'abonelik', 'fatura', 'odeme', 'iade', 'sozlesme']) ||
    n.includes('ne kadar aliyorsunuz') ||
    n.includes('para aliyor') ||
    n.includes('ucretli mi') ||
    n.includes('bedava mi') ||
    n.includes('ucretsiz mi')
  );
}

/**
 * Türkçe fiyat/miktar okuma: "1.2 milyon" -> 1200000, "850 bin" -> 850000, "1.200.000 TL" -> 1200000,
 * "8.000" -> 8000, "12,5" -> 12.5, "5k" -> 5000. Sayı yoksa null.
 */
export function parseTurkishNumber(input: string): number | null {
  if (!input) return null;
  const n = normalizeTurkish(input).replace(/\s+/g, ' ');
  const m = n.match(/(\d+(?:[.,]\d+)*)\s*(milyar|milyon|mn|bin|k)?\b/);
  if (!m) return null;
  let raw = m[1];
  const mult = m[2];
  let value: number;
  if (mult) {
    // Çarpanlı yazımda ayraç ondalıktır: 1.2 milyon / 1,2 milyon
    if (/^\d{1,3}(\.\d{3})+$/.test(raw)) raw = raw.replace(/\./g, '');
    value = parseFloat(raw.replace(',', '.'));
    const factor = mult === 'milyar' ? 1e9 : mult === 'milyon' || mult === 'mn' ? 1e6 : 1e3;
    value = value * factor;
  } else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(raw)) {
    value = parseFloat(raw.replace(/\./g, '').replace(',', '.'));
  } else if (/^\d{1,3}(,\d{3})+$/.test(raw)) {
    value = parseFloat(raw.replace(/,/g, ''));
  } else if (raw.includes(',')) {
    value = parseFloat(raw.replace(/\./g, '').replace(',', '.'));
  } else {
    value = parseFloat(raw);
  }
  if (!Number.isFinite(value)) return null;
  return Math.round(value * 100) / 100;
}

/** Metinde geçen 1950–(bu yıl+1) aralığındaki yılı bulur. */
export function findYear(input: string, now: Date): number | null {
  const max = now.getFullYear() + 1;
  const matches = (input || '').match(/\b(19[5-9]\d|20\d\d)\b/g);
  if (!matches) return null;
  for (const m of matches) {
    const y = Number(m);
    if (y >= 1950 && y <= max) return y;
  }
  return null;
}

export function formatTL(value: number): string {
  return `${value.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} TL`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
}

export function truncate(text: string, max: number): string {
  const t = (text || '').trim();
  if (t.length <= max) return t;
  return `${t.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

/** İlan bağlantısı için sade slug (ilan formuyla aynı kural). */
export function toSlug(text: string): string {
  return (text || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
