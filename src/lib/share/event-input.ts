import { SHARE_CHANNELS, type ShareChannel } from './links';

/** Tarayıcıdan gelebilen olaylar. "visit" yalnız kısa bağlantı açılınca sunucuda yazılır. */
export const CLIENT_EVENTS = ['share_click', 'image_download', 'link_copy', 'text_copy', 'quote_request', 'booking'] as const;
export type ClientShareEvent = (typeof CLIENT_EVENTS)[number];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ShareEventInput {
  listingId: string;
  event: ClientShareEvent;
  channel: ShareChannel;
  format: 'story' | 'whatsapp' | 'post' | null;
  template: 'dark' | 'light' | 'photo' | null;
  refId: string | null;
}

const oneOf = <T extends string>(list: readonly T[], v: unknown): T | null =>
  list.includes(v as T) ? (v as T) : null;

export function parseShareEvent(body: unknown): ShareEventInput | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const event = oneOf(CLIENT_EVENTS, b.event);
  if (!event || typeof b.listingId !== 'string' || !UUID_RE.test(b.listingId)) return null;
  const refId = typeof b.refId === 'string' && UUID_RE.test(b.refId) ? b.refId : null;
  if ((event === 'quote_request' || event === 'booking') && !refId) return null;
  return {
    listingId: b.listingId,
    event,
    channel: oneOf(SHARE_CHANNELS, b.channel) ?? 'direct',
    format: oneOf(['story', 'whatsapp', 'post'] as const, b.format),
    template: oneOf(['dark', 'light', 'photo'] as const, b.template),
    refId,
  };
}
