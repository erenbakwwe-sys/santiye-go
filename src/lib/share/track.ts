import type { AdFormat, AdTemplate } from './ad-renderer';
import type { ClientShareEvent } from './event-input';
import { channelFromSearch, type ShareChannel } from './links';

/** Ölçüm hiçbir zaman kullanıcı işlemini bekletmez ya da bozmaz. */
export function trackShare(
  listingId: string,
  event: ClientShareEvent,
  extra: { channel?: ShareChannel; format?: AdFormat; template?: AdTemplate; refId?: string } = {}
): void {
  try {
    void fetch('/api/paylasim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId, event, ...extra }),
      keepalive: true,
    }).catch(() => {});
  } catch {}
}

const KEY = 'sg_share_source';

/**
 * Paylaşım bağlantısıyla gelindiyse kaynağı bu sekme boyunca hatırlar (giriş yapıp dönünce de
 * teklif doğru kanala yazılsın). Yalnız "Tümünü kabul et" denmişse saklanır.
 */
export function rememberShareSource(listingId: string): void {
  try {
    const channel = channelFromSearch(window.location.search);
    if (channel && localStorage.getItem('sg_cookie_consent') === 'all') {
      sessionStorage.setItem(KEY, JSON.stringify({ listingId, channel }));
    }
  } catch {}
}

/** Teklif / rezervasyon paylaşım bağlantısından geldiyse dönüşüm olarak bildirir. */
export function trackConversion(listingId: string, event: 'quote_request' | 'booking', refId?: string): void {
  if (!refId) return;
  let channel: ShareChannel | null = null;
  try {
    channel = channelFromSearch(window.location.search);
    if (!channel) {
      const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (saved?.listingId === listingId) channel = saved.channel;
    }
  } catch {}
  if (channel) trackShare(listingId, event, { channel, refId });
}
