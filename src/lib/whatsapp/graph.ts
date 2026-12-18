/**
 * WhatsApp Cloud API (Graph API) istemcisi: mesaj gönderme, okundu işaretleme, medya indirme.
 * Resmi uç noktalar kullanılır; erişim anahtarı yalnızca Authorization başlığında gider, loglanmaz.
 */
import type { WhatsappConfig } from './config';
import type { OutboundMessage } from './types';
import { truncate } from './text';

const GRAPH = 'https://graph.facebook.com';
const TIMEOUT_MS = 15000;

export type FetchLike = typeof fetch;

async function withTimeout<T>(fn: (signal: AbortSignal) => Promise<T>, ms = TIMEOUT_MS): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fn(ctrl.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** WhatsApp sınırlarına göre gövde: düğme ≤ 3 (başlık ≤ 20), liste ≤ 10 satır (başlık ≤ 24, açıklama ≤ 72). */
export function buildMessagePayload(to: string, msg: OutboundMessage): Record<string, unknown> {
  const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to };
  if (msg.type === 'text') {
    return { ...base, type: 'text', text: { body: truncate(msg.body, 4096), preview_url: false } };
  }
  if (msg.type === 'buttons') {
    return {
      ...base,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: truncate(msg.body, 1024) },
        action: {
          buttons: msg.buttons.slice(0, 3).map((b) => ({
            type: 'reply',
            reply: { id: b.id.slice(0, 256), title: truncate(b.title, 20) },
          })),
        },
      },
    };
  }
  return {
    ...base,
    type: 'interactive',
    interactive: {
      type: 'list',
      body: { text: truncate(msg.body, 1024) },
      action: {
        button: truncate(msg.button, 20),
        sections: [
          {
            title: 'Seçenekler',
            rows: msg.rows.slice(0, 10).map((r) => ({
              id: r.id.slice(0, 200),
              title: truncate(r.title, 24),
              ...(r.description ? { description: truncate(r.description, 72) } : {}),
            })),
          },
        ],
      },
    },
  };
}

export interface Sender {
  send(to: string, msg: OutboundMessage): Promise<{ wamid: string | null; error?: string }>;
  markRead(wamid: string): Promise<void>;
}

export interface MediaDownloader {
  download(mediaId: string): Promise<{ data: Buffer; mimeType: string } | null>;
}

export function createGraphClient(cfg: WhatsappConfig, fetchImpl: FetchLike = fetch): Sender & MediaDownloader {
  const auth = { Authorization: `Bearer ${cfg.accessToken}` };
  const messagesUrl = `${GRAPH}/${cfg.graphVersion}/${cfg.phoneNumberId}/messages`;

  return {
    async send(to, msg) {
      try {
        const res = await withTimeout((signal) =>
          fetchImpl(messagesUrl, {
            method: 'POST',
            headers: { ...auth, 'Content-Type': 'application/json' },
            body: JSON.stringify(buildMessagePayload(to, msg)),
            signal,
          })
        );
        const json = (await res.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { message?: string; code?: number } };
        if (!res.ok) {
          const err = `${res.status} ${json.error?.code ?? ''} ${json.error?.message ?? ''}`.trim();
          return { wamid: null, error: err.slice(0, 300) };
        }
        return { wamid: json.messages?.[0]?.id || null };
      } catch (e) {
        return { wamid: null, error: e instanceof Error ? e.message.slice(0, 200) : 'send failed' };
      }
    },

    async markRead(wamid) {
      try {
        await withTimeout((signal) =>
          fetchImpl(messagesUrl, {
            method: 'POST',
            headers: { ...auth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ messaging_product: 'whatsapp', status: 'read', message_id: wamid }),
            signal,
          })
        );
      } catch {
        /* okundu bilgisi kritik değil */
      }
    },

    async download(mediaId) {
      try {
        // 1) Medya kimliğinden kısa ömürlü URL al  2) Aynı anahtarla hemen indir
        const metaRes = await withTimeout((signal) =>
          fetchImpl(`${GRAPH}/${cfg.graphVersion}/${encodeURIComponent(mediaId)}`, { headers: auth, signal })
        );
        if (!metaRes.ok) return null;
        const meta = (await metaRes.json()) as { url?: string; mime_type?: string; file_size?: number };
        if (!meta.url || !/^https:\/\//.test(meta.url)) return null;
        if (meta.file_size && meta.file_size > 16 * 1024 * 1024) return null;
        const fileRes = await withTimeout((signal) => fetchImpl(meta.url as string, { headers: auth, signal }), 30000);
        if (!fileRes.ok) return null;
        const data = Buffer.from(await fileRes.arrayBuffer());
        if (data.length > 16 * 1024 * 1024) return null;
        return { data, mimeType: (meta.mime_type || fileRes.headers.get('content-type') || 'application/octet-stream').split(';')[0] };
      } catch {
        return null;
      }
    },
  };
}
