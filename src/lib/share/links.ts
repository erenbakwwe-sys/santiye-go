/**
 * İlan kısa bağlantıları: santiyego.com/i/AB12CD[/kanal]
 * Kanal eki yalnız "ziyaret nereden geldi" sorusuna cevap verir; kişiye özel bilgi taşımaz.
 */
export const SHARE_CHANNELS = ['instagram', 'whatsapp', 'qr', 'share_menu', 'direct'] as const;
export type ShareChannel = (typeof SHARE_CHANNELS)[number];

const SUFFIX: Record<ShareChannel, string> = {
  instagram: 'ig',
  whatsapp: 'wa',
  qr: 'qr',
  share_menu: 'pm',
  direct: '',
};

/** Yönlendirmede ilan adresine eklenen kaynak bilgisi (utm_source). */
export const UTM_SOURCE: Record<ShareChannel, string> = {
  instagram: 'instagram',
  whatsapp: 'whatsapp',
  qr: 'qr',
  share_menu: 'paylasim-menusu',
  direct: 'kisa-baglanti',
};
export const UTM_CAMPAIGN = 'ilan-paylasim';

/** 0/O, 1/I/L yok: görselden bakıp elle yazılabilsin. */
export const SHARE_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;

export function channelFromSuffix(suffix: string | undefined | null): ShareChannel {
  const s = (suffix || '').toLowerCase();
  return SHARE_CHANNELS.find((c) => SUFFIX[c] !== '' && SUFFIX[c] === s) ?? 'direct';
}

export function shareTarget(slugOrId: string, channel: ShareChannel): string {
  const q = new URLSearchParams({
    utm_source: UTM_SOURCE[channel],
    utm_medium: 'social',
    utm_campaign: UTM_CAMPAIGN,
  });
  return `/ilan/${encodeURIComponent(slugOrId)}?${q.toString()}`;
}

/** Paylaşılan tam adres. Kısa kod henüz yoksa ilanın normal adresine düşer; bağlantı hiçbir zaman boşa gitmez. */
export function shareUrl(siteUrl: string, code: string | null, slugOrId: string, channel: ShareChannel): string {
  if (code && SHARE_CODE_RE.test(code)) {
    return `${siteUrl}/i/${code}${SUFFIX[channel] ? `/${SUFFIX[channel]}` : ''}`;
  }
  return `${siteUrl}${shareTarget(slugOrId, channel)}`;
}

/** Görselin üstüne yazılan, okunabilir adres. */
export function shareLabel(siteUrl: string, code: string | null): string {
  const host = siteUrl.replace(/^https?:\/\//, '').replace(/^www\./, '');
  return code && SHARE_CODE_RE.test(code) ? `${host}/i/${code}` : host;
}

/** Ziyaret sayfasındaki utm_source değerinden kanalı geri çözer; bizim bağlantımız değilse null. */
export function channelFromSearch(search: string): ShareChannel | null {
  const q = new URLSearchParams(search);
  if (q.get('utm_campaign') !== UTM_CAMPAIGN) return null;
  const src = q.get('utm_source');
  return SHARE_CHANNELS.find((c) => UTM_SOURCE[c] === src) ?? null;
}

/** Eksiz bağlantıda tarayıcı / yönlendiren bilgisinden kanal tahmini. */
export function inferChannel(userAgent: string, referer: string): ShareChannel {
  if (/instagram/i.test(userAgent) || /(^|\.)instagram\.com/i.test(hostOf(referer))) return 'instagram';
  if (/whatsapp\.com$|^wa\.me$/i.test(hostOf(referer))) return 'whatsapp';
  return 'direct';
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

/** Önizleme çekiciler ve arama robotları ziyaretçi sayılmaz. */
export function isBot(userAgent: string): boolean {
  if (!userAgent) return true;
  return /bot|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|meta-external|^whatsapp\/|telegram|skype|embedly|curl|wget|python|axios|node-fetch|go-http|headless|lighthouse|monitor|uptime/i.test(
    userAgent
  );
}
