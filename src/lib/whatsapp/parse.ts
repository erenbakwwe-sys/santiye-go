/**
 * WhatsApp Cloud API webhook gövdesini sade gelen mesaj listesine çevirir.
 * Desteklenen tipler: text, audio (sesli mesaj), image, interactive (button_reply / list_reply),
 * button (şablon hızlı cevap), location. Diğerleri "unsupported" olarak işaretlenir.
 * Durum bildirimleri (statuses: sent/delivered/read) yok sayılır.
 */

export type ParsedKind = 'text' | 'audio' | 'image' | 'interactive' | 'location' | 'unsupported';

export interface ParsedInbound {
  wamid: string;
  waId: string;
  profileName: string | null;
  timestamp: number; // saniye
  kind: ParsedKind;
  rawType: string;
  text?: string;
  interactiveId?: string;
  interactiveTitle?: string;
  mediaId?: string;
  mimeType?: string;
  caption?: string;
  lat?: number;
  lng?: number;
  locationName?: string;
  locationAddress?: string;
  phoneNumberId?: string;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function parseWebhook(body: unknown): ParsedInbound[] {
  const out: ParsedInbound[] = [];
  if (!isObj(body) || body.object !== 'whatsapp_business_account') return out;
  for (const entry of arr(body.entry)) {
    if (!isObj(entry)) continue;
    for (const change of arr(entry.changes)) {
      if (!isObj(change) || change.field !== 'messages' || !isObj(change.value)) continue;
      const value = change.value;
      const phoneNumberId = isObj(value.metadata) ? str(value.metadata.phone_number_id) : undefined;
      const names = new Map<string, string>();
      for (const ct of arr(value.contacts)) {
        if (isObj(ct) && str(ct.wa_id) && isObj(ct.profile) && str(ct.profile.name)) {
          names.set(ct.wa_id as string, (ct.profile.name as string).slice(0, 80));
        }
      }
      for (const m of arr(value.messages)) {
        if (!isObj(m)) continue;
        const wamid = str(m.id);
        const waId = str(m.from);
        const type = str(m.type) || 'unknown';
        if (!wamid || !waId || !/^\d{6,20}$/.test(waId)) continue;
        const base: ParsedInbound = {
          wamid,
          waId,
          profileName: names.get(waId) || null,
          timestamp: Number(str(m.timestamp) || 0) || Math.floor(Date.now() / 1000),
          kind: 'unsupported',
          rawType: type,
          phoneNumberId,
        };
        if (type === 'text' && isObj(m.text)) {
          out.push({ ...base, kind: 'text', text: str(m.text.body) || '' });
        } else if (type === 'audio' && isObj(m.audio) && str(m.audio.id)) {
          out.push({ ...base, kind: 'audio', mediaId: str(m.audio.id), mimeType: str(m.audio.mime_type) });
        } else if (type === 'image' && isObj(m.image) && str(m.image.id)) {
          out.push({
            ...base,
            kind: 'image',
            mediaId: str(m.image.id),
            mimeType: str(m.image.mime_type),
            caption: str(m.image.caption),
          });
        } else if (type === 'interactive' && isObj(m.interactive)) {
          const it = m.interactive;
          const reply = isObj(it.button_reply) ? it.button_reply : isObj(it.list_reply) ? it.list_reply : null;
          if (reply && str(reply.id)) {
            out.push({ ...base, kind: 'interactive', interactiveId: str(reply.id), interactiveTitle: str(reply.title) || '' });
          } else {
            out.push(base);
          }
        } else if (type === 'button' && isObj(m.button)) {
          // Şablon mesajındaki hızlı cevap düğmesi: metin gibi işlenir
          out.push({ ...base, kind: 'text', text: str(m.button.text) || str(m.button.payload) || '' });
        } else if (type === 'location' && isObj(m.location)) {
          const lat = Number(m.location.latitude);
          const lng = Number(m.location.longitude);
          if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
            out.push({
              ...base,
              kind: 'location',
              lat,
              lng,
              locationName: str(m.location.name),
              locationAddress: str(m.location.address),
            });
          } else {
            out.push(base);
          }
        } else {
          out.push(base);
        }
      }
    }
  }
  return out;
}

/** Mesaj kaydı için kısa içerik özeti. */
export function inboundContent(m: ParsedInbound): string {
  switch (m.kind) {
    case 'text':
      return m.text || '';
    case 'interactive':
      return `[düğme] ${m.interactiveTitle || m.interactiveId}`;
    case 'image':
      return m.caption ? `[fotoğraf] ${m.caption}` : '[fotoğraf]';
    case 'audio':
      return '[sesli mesaj]';
    case 'location':
      return `[konum] ${m.lat},${m.lng}${m.locationName ? ` ${m.locationName}` : ''}`;
    default:
      return `[desteklenmeyen: ${m.rawType}]`;
  }
}
